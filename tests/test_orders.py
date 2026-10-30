import hashlib
import hmac
import json
import uuid
from datetime import datetime, timedelta

import pytest

from helpers import auth
from app import orders as order_service
from app import payments
from app.models import Order, PaymentEvent, Product, ProductVariant, ShippingRate

SECRET = "sk_test_secret"
MISSING_ID = "00000000-0000-0000-0000-000000000000"


@pytest.fixture()
def shop(db):
    product = Product(name="Home jersey", price_cents=25000, is_active=True)
    medium = ProductVariant(label="M", stock=5, position=1)
    large = ProductVariant(label="L", stock=0, position=2)
    product.variants.extend([medium, large])
    rate = ShippingRate(method="paxi", label="Paxi standard", price_cents=9900)
    db.add_all([product, rate])
    db.commit()
    for obj in (product, medium, large, rate):
        db.refresh(obj)
    return {
        "product": product,
        "medium_id": medium.id,
        "large_id": large.id,
        "rate_id": rate.id,
    }


@pytest.fixture()
def paystack(monkeypatch):
    monkeypatch.setenv("PAYSTACK_SECRET_KEY", SECRET)
    state = {
        "initialized": [],
        "verified": [],
        "refunds": [],
        "verify_data": {"status": "abandoned"},
        "fail": None,
    }

    def fake_initialize(email, amount_cents, reference, callback_url, metadata=None):
        if state["fail"] == "initialize":
            raise payments.PaymentError("provider_error")
        state["initialized"].append(
            {"email": email, "amount_cents": amount_cents, "reference": reference, "callback_url": callback_url}
        )
        return {"authorization_url": "https://checkout.paystack.test/" + reference, "reference": reference}

    def fake_verify(reference):
        state["verified"].append(reference)
        if state["fail"] == "verify":
            raise payments.PaymentError("provider_error")
        return state["verify_data"]

    def fake_refund(reference):
        if state["fail"] == "refund":
            raise payments.PaymentError("provider_error")
        state["refunds"].append(reference)
        return {"status": "pending"}

    monkeypatch.setattr(payments, "initialize_transaction", fake_initialize)
    monkeypatch.setattr(payments, "verify_transaction", fake_verify)
    monkeypatch.setattr(payments, "create_refund", fake_refund)
    return state


def sign(raw):
    return hmac.new(SECRET.encode(), raw, hashlib.sha512).hexdigest()


def send_event(client, event, data, signature=None):
    raw = json.dumps({"event": event, "data": data}).encode()
    return client.post(
        "/merch/paystack/webhook",
        content=raw,
        headers={"x-paystack-signature": signature or sign(raw), "content-type": "application/json"},
    )


def place_order(client, fan, shop, quantity=2, **overrides):
    body = {
        "items": [{"variant_id": str(shop["medium_id"]), "quantity": quantity}],
        "shipping_rate_id": str(shop["rate_id"]),
        "recipient_name": "Thabo",
        "recipient_phone": "071 000 0000",
        "delivery_area": "Atok",
        "collection_point": "Paxi at Atok Spar",
    }
    body.update(overrides)
    return client.post("/merch/orders", json=body, headers=auth(fan.auth_uid))


def stock_of(db, variant_id):
    db.expire_all()
    return db.query(ProductVariant).filter(ProductVariant.id == variant_id).first().stock


def order_row(db, order_id):
    db.expire_all()
    return db.query(Order).filter(Order.id == uuid.UUID(order_id)).first()


def pay(client, order):
    return send_event(
        client,
        "charge.success",
        {"id": 111, "reference": order["reference"], "amount": order["total_cents"], "currency": "ZAR"},
    )


def make_paid_order(client, fan, shop, quantity=2):
    order = place_order(client, fan, shop, quantity=quantity).json()["order"]
    assert pay(client, order).status_code == 200
    return order


def test_order_totals_come_from_the_database_and_stock_is_reserved(client, db, fan, shop, paystack):
    response = place_order(client, fan, shop, quantity=2)
    assert response.status_code == 201
    body = response.json()
    order = body["order"]
    assert order["subtotal_cents"] == 50000
    assert order["shipping_cents"] == 9900
    assert order["total_cents"] == 59900
    assert order["status"] == "pending_payment"
    assert order["items"][0]["product_name"] == "Home jersey"
    assert body["payment_url"] == "https://checkout.paystack.test/" + order["reference"]
    started = paystack["initialized"][0]
    assert started["amount_cents"] == 59900
    assert started["email"] == fan.email
    assert started["callback_url"].endswith("/merch/paid")
    assert stock_of(db, shop["medium_id"]) == 3
    assert db.query(Order).count() == 1


def test_order_rejects_bad_requests_without_changing_stock(client, db, fan, shop, paystack):
    attempts = [
        place_order(client, fan, shop, items=[{"variant_id": str(shop["large_id"]), "quantity": 1}]),
        place_order(client, fan, shop, quantity=6),
        place_order(client, fan, shop, items=[{"variant_id": MISSING_ID, "quantity": 1}]),
        place_order(client, fan, shop, recipient_name="   "),
        place_order(client, fan, shop, recipient_phone="abc"),
        place_order(client, fan, shop, shipping_rate_id=MISSING_ID),
    ]
    assert [r.status_code for r in attempts] == [400, 400, 400, 400, 400, 400]
    assert db.query(Order).count() == 0
    assert stock_of(db, shop["medium_id"]) == 5
    assert paystack["initialized"] == []


def test_inactive_product_cannot_be_ordered(client, db, fan, shop, paystack):
    product = db.query(Product).first()
    product.is_active = False
    db.commit()
    response = place_order(client, fan, shop)
    assert response.status_code == 400
    assert db.query(Order).count() == 0
    assert stock_of(db, shop["medium_id"]) == 5


def test_ordering_needs_payments_configured(client, db, fan, shop, monkeypatch):
    monkeypatch.delenv("PAYSTACK_SECRET_KEY", raising=False)
    response = place_order(client, fan, shop)
    assert response.status_code == 503
    assert db.query(Order).count() == 0
    assert stock_of(db, shop["medium_id"]) == 5


def test_failed_payment_start_releases_stock_and_cancels(client, db, fan, shop, paystack):
    paystack["fail"] = "initialize"
    response = place_order(client, fan, shop, quantity=2)
    assert response.status_code == 502
    assert stock_of(db, shop["medium_id"]) == 5
    row = db.query(Order).first()
    assert row.status == "cancelled"


def test_unpaid_order_limit(client, db, fan, shop, paystack):
    for _ in range(3):
        assert place_order(client, fan, shop, quantity=1).status_code == 201
    fourth = place_order(client, fan, shop, quantity=1)
    assert fourth.status_code == 400
    assert stock_of(db, shop["medium_id"]) == 2
    assert db.query(Order).count() == 3


def test_fan_only_sees_own_orders(client, db, fan, other_fan, shop, paystack):
    order = place_order(client, fan, shop).json()["order"]
    mine = client.get("/merch/orders", headers=auth(fan.auth_uid))
    theirs = client.get("/merch/orders", headers=auth(other_fan.auth_uid))
    assert [o["id"] for o in mine.json()] == [order["id"]]
    assert theirs.json() == []
    assert client.get("/merch/orders/" + order["id"], headers=auth(fan.auth_uid)).status_code == 200
    assert client.get("/merch/orders/" + order["id"], headers=auth(other_fan.auth_uid)).status_code == 404


def test_webhook_marks_paid_once(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop).json()["order"]
    assert pay(client, order).status_code == 200
    row = order_row(db, order["id"])
    assert row.status == "paid"
    assert row.paid_at is not None
    assert pay(client, order).status_code == 200
    assert order_row(db, order["id"]).status == "paid"
    assert db.query(PaymentEvent).count() == 1


def test_webhook_rejects_bad_signature_and_amount_mismatch(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop).json()["order"]
    data = {"id": 5, "reference": order["reference"], "amount": order["total_cents"], "currency": "ZAR"}
    assert send_event(client, "charge.success", data, signature="bad").status_code == 401
    assert order_row(db, order["id"]).status == "pending_payment"
    short = {"id": 6, "reference": order["reference"], "amount": 100, "currency": "ZAR"}
    assert send_event(client, "charge.success", short).status_code == 200
    assert order_row(db, order["id"]).status == "pending_payment"


def test_webhook_unconfigured_returns_503(client, db, monkeypatch):
    monkeypatch.delenv("PAYSTACK_SECRET_KEY", raising=False)
    response = client.post("/merch/paystack/webhook", content=b"{}", headers={"x-paystack-signature": "x"})
    assert response.status_code == 503


def test_verify_payment_marks_paid_only_on_success(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop).json()["order"]
    url = "/merch/orders/" + order["id"] + "/verify-payment"
    waiting = client.post(url, headers=auth(fan.auth_uid))
    assert waiting.status_code == 200
    assert waiting.json()["status"] == "pending_payment"
    paystack["verify_data"] = {"status": "success", "amount": order["total_cents"], "currency": "ZAR"}
    done = client.post(url, headers=auth(fan.auth_uid))
    assert done.json()["status"] == "paid"
    assert paystack["verified"] == [order["reference"], order["reference"]]
    paystack["fail"] = "verify"
    again = client.post(url, headers=auth(fan.auth_uid))
    assert again.json()["status"] == "paid"


def test_expiry_restocks_only_old_unpaid_orders(client, db, fan, shop, paystack):
    old = place_order(client, fan, shop, quantity=2).json()["order"]
    fresh = place_order(client, fan, shop, quantity=1).json()["order"]
    row = order_row(db, old["id"])
    row.created_at = datetime.utcnow() - timedelta(minutes=45)
    db.commit()
    assert order_service.expire_unpaid_orders(db) == 1
    assert order_row(db, old["id"]).status == "expired"
    assert order_row(db, fresh["id"]).status == "pending_payment"
    assert stock_of(db, shop["medium_id"]) == 4
    assert order_service.expire_unpaid_orders(db) == 0


def test_late_payment_after_expiry_reserves_stock_again(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop, quantity=2).json()["order"]
    row = order_row(db, order["id"])
    row.created_at = datetime.utcnow() - timedelta(minutes=45)
    db.commit()
    order_service.expire_unpaid_orders(db)
    assert stock_of(db, shop["medium_id"]) == 5
    assert pay(client, order).status_code == 200
    assert order_row(db, order["id"]).status == "paid"
    assert stock_of(db, shop["medium_id"]) == 3


def test_late_payment_without_stock_needs_refund(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop, quantity=2).json()["order"]
    row = order_row(db, order["id"])
    row.created_at = datetime.utcnow() - timedelta(minutes=45)
    db.commit()
    order_service.expire_unpaid_orders(db)
    variant = db.query(ProductVariant).filter(ProductVariant.id == shop["medium_id"]).first()
    variant.stock = 1
    db.commit()
    assert pay(client, order).status_code == 200
    assert order_row(db, order["id"]).status == "needs_refund"
    assert stock_of(db, shop["medium_id"]) == 1


def test_admin_moves_order_through_fulfilment(client, db, admin, fan, shop, paystack, monkeypatch):
    calls = []
    monkeypatch.setattr("app.main._send_push_notification", lambda *args, **kwargs: calls.append(args))
    order = make_paid_order(client, fan, shop)
    url = "/admin/merch/orders/" + order["id"]
    headers = auth(admin.auth_uid)
    packed = client.patch(url, json={"status": "packed"}, headers=headers)
    assert packed.status_code == 200
    assert packed.json()["status"] == "packed"
    shipped = client.patch(url, json={"status": "shipped", "tracking_number": " PX123 "}, headers=headers)
    assert shipped.status_code == 200
    assert shipped.json()["tracking_number"] == "PX123"
    assert calls[-1][1] == fan.id
    assert "shipped" in calls[-1][3]
    delivered = client.patch(url, json={"status": "delivered"}, headers=headers)
    assert delivered.json()["status"] == "delivered"
    assert client.patch(url, json={"status": "packed"}, headers=headers).status_code == 400
    assert client.patch(url, json={"status": "cancelled"}, headers=headers).status_code == 422


def test_admin_refund_flow(client, db, admin, fan, shop, paystack):
    order = make_paid_order(client, fan, shop, quantity=2)
    assert stock_of(db, shop["medium_id"]) == 3
    response = client.post("/admin/merch/orders/" + order["id"] + "/refund", headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["status"] == "refund_pending"
    assert paystack["refunds"] == [order["reference"]]
    assert stock_of(db, shop["medium_id"]) == 5
    done = send_event(client, "refund.processed", {"transaction_reference": order["reference"], "amount": "59900"})
    assert done.status_code == 200
    assert order_row(db, order["id"]).status == "refunded"


def test_refund_rules_and_provider_failure(client, db, admin, fan, shop, paystack):
    headers = auth(admin.auth_uid)
    unpaid = place_order(client, fan, shop, quantity=1).json()["order"]
    assert client.post("/admin/merch/orders/" + unpaid["id"] + "/refund", headers=headers).status_code == 400
    paid = make_paid_order(client, fan, shop, quantity=2)
    paystack["fail"] = "refund"
    failed = client.post("/admin/merch/orders/" + paid["id"] + "/refund", headers=headers)
    assert failed.status_code == 502
    assert order_row(db, paid["id"]).status == "paid"
    assert stock_of(db, shop["medium_id"]) == 2
    paystack["fail"] = None
    assert client.post("/admin/merch/orders/" + paid["id"] + "/refund", headers=headers).status_code == 200
    send_event(client, "refund.failed", {"transaction_reference": paid["reference"]})
    assert order_row(db, paid["id"]).status == "refund_failed"
    retry = client.post("/admin/merch/orders/" + paid["id"] + "/refund", headers=headers)
    assert retry.status_code == 200


def test_admin_lists_orders_with_customer_and_filter(client, db, admin, fan, shop, paystack):
    paid = make_paid_order(client, fan, shop, quantity=1)
    place_order(client, fan, shop, quantity=1)
    headers = auth(admin.auth_uid)
    everything = client.get("/admin/merch/orders", headers=headers)
    assert everything.status_code == 200
    assert len(everything.json()) == 2
    only_paid = client.get("/admin/merch/orders", params={"status": "paid"}, headers=headers)
    assert [o["id"] for o in only_paid.json()] == [paid["id"]]
    assert only_paid.json()[0]["customer_username"] == fan.username


def test_fan_cannot_use_admin_order_endpoints(client, db, fan, shop, paystack):
    order = place_order(client, fan, shop).json()["order"]
    headers = auth(fan.auth_uid)
    attempts = [
        client.get("/admin/merch/orders", headers=headers),
        client.patch("/admin/merch/orders/" + order["id"], json={"status": "packed"}, headers=headers),
        client.post("/admin/merch/orders/" + order["id"] + "/refund", headers=headers),
    ]
    assert all(r.status_code in (401, 403) for r in attempts)
    assert order_row(db, order["id"]).status == "pending_payment"
