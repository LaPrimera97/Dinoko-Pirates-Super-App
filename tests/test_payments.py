import hashlib
import hmac
import json

import httpx
import pytest

from app import payments

SECRET = "sk_test_secret"


@pytest.fixture()
def configured(monkeypatch):
    monkeypatch.setenv("PAYSTACK_SECRET_KEY", SECRET)


def fake_response(status_code=200, body=None, url="https://api.paystack.co/x"):
    return httpx.Response(status_code, json=body, request=httpx.Request("POST", url))


def test_initialize_sends_the_expected_request(configured, monkeypatch):
    seen = {}

    def fake_request(method, url, headers=None, json=None, timeout=None):
        seen.update({"method": method, "url": url, "headers": headers, "json": json})
        return fake_response(200, {"status": True, "data": {"authorization_url": "https://pay.test/abc", "reference": "ord_1"}})

    monkeypatch.setattr(payments.httpx, "request", fake_request)
    data = payments.initialize_transaction("fan@test.local", 59900, "ord_1", "https://app.test/merch/paid")
    assert data["authorization_url"] == "https://pay.test/abc"
    assert seen["method"] == "POST"
    assert seen["url"] == "https://api.paystack.co/transaction/initialize"
    assert seen["headers"]["Authorization"] == "Bearer " + SECRET
    assert seen["json"] == {
        "email": "fan@test.local",
        "amount": 59900,
        "currency": "ZAR",
        "reference": "ord_1",
        "callback_url": "https://app.test/merch/paid",
    }


def test_verify_and_refund_requests(configured, monkeypatch):
    calls = []

    def fake_request(method, url, headers=None, json=None, timeout=None):
        calls.append((method, url, json))
        return fake_response(200, {"status": True, "data": {"status": "success"}})

    monkeypatch.setattr(payments.httpx, "request", fake_request)
    assert payments.verify_transaction("ord_1")["status"] == "success"
    payments.create_refund("ord_1")
    assert calls[0] == ("GET", "https://api.paystack.co/transaction/verify/ord_1", None)
    assert calls[1] == ("POST", "https://api.paystack.co/refund", {"transaction": "ord_1"})


def test_http_errors_become_payment_errors(configured, monkeypatch):
    monkeypatch.setattr(payments.httpx, "request", lambda *a, **k: fake_response(500, {"message": "boom"}))
    with pytest.raises(payments.PaymentError):
        payments.verify_transaction("ord_1")

    def unreachable(*args, **kwargs):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(payments.httpx, "request", unreachable)
    with pytest.raises(payments.PaymentError):
        payments.create_refund("ord_1")


def test_provider_rejection_becomes_payment_error(configured, monkeypatch):
    monkeypatch.setattr(payments.httpx, "request", lambda *a, **k: fake_response(200, {"status": False, "message": "no"}))
    with pytest.raises(payments.PaymentError):
        payments.verify_transaction("ord_1")
    monkeypatch.setattr(payments.httpx, "request", lambda *a, **k: fake_response(200, {"status": True, "data": {}}))
    with pytest.raises(payments.PaymentError):
        payments.initialize_transaction("fan@test.local", 100, "ord_2", "https://app.test/merch/paid")


def test_missing_key_raises_not_configured(monkeypatch):
    monkeypatch.delenv("PAYSTACK_SECRET_KEY", raising=False)
    assert payments.is_configured() is False
    with pytest.raises(payments.PaymentsNotConfigured):
        payments.verify_transaction("ord_1")


def test_webhook_signature_check(configured, monkeypatch):
    raw = json.dumps({"event": "charge.success"}).encode()
    good = hmac.new(SECRET.encode(), raw, hashlib.sha512).hexdigest()
    assert payments.verify_webhook_signature(raw, good) is True
    assert payments.verify_webhook_signature(raw + b" ", good) is False
    assert payments.verify_webhook_signature(raw, "bad") is False
    assert payments.verify_webhook_signature(raw, None) is False
    monkeypatch.delenv("PAYSTACK_SECRET_KEY", raising=False)
    assert payments.verify_webhook_signature(raw, good) is False
