from helpers import auth
from app.models import Product, ProductVariant, ShippingRate


MISSING_ID = "00000000-0000-0000-0000-000000000000"


def product_body(**overrides):
    body = {
        "name": "Home jersey",
        "description": "Black and white",
        "price_cents": 25000,
        "variants": [{"label": "M", "stock": 5}, {"label": "L", "stock": 0}],
    }
    body.update(overrides)
    return body


def create_product(client, admin, **overrides):
    return client.post(
        "/admin/merch/products",
        json=product_body(**overrides),
        headers=auth(admin.auth_uid),
    )


def rate_body(**overrides):
    body = {"method": "paxi", "label": "Paxi standard", "price_cents": 9900}
    body.update(overrides)
    return body


def test_public_catalogue_hides_inactive_and_stock_numbers(client, db, admin):
    shown = create_product(client, admin).json()
    hidden = create_product(client, admin, name="Old cap").json()
    client.patch(
        f"/admin/merch/products/{hidden['id']}",
        json={"is_active": False},
        headers=auth(admin.auth_uid),
    )
    response = client.get("/merch/products")
    assert response.status_code == 200
    items = response.json()
    assert [p["name"] for p in items] == ["Home jersey"]
    assert items[0]["id"] == shown["id"]
    variants = {v["label"]: v for v in items[0]["variants"]}
    assert variants["M"]["in_stock"] is True
    assert variants["L"]["in_stock"] is False
    assert all("stock" not in v for v in items[0]["variants"])


def test_admin_creates_product_with_trimmed_fields_and_variants(client, db, admin):
    response = create_product(
        client,
        admin,
        name="  Home jersey  ",
        description="   ",
        variants=[{"label": " M ", "stock": 3}],
    )
    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Home jersey"
    assert body["description"] is None
    assert body["price_cents"] == 25000
    assert body["is_active"] is True
    assert [(v["label"], v["stock"]) for v in body["variants"]] == [("M", 3)]
    assert db.query(Product).count() == 1
    assert db.query(ProductVariant).count() == 1


def test_create_product_rejects_duplicate_or_blank_sizes(client, db, admin):
    duplicate = create_product(
        client, admin, variants=[{"label": "M", "stock": 1}, {"label": " m ", "stock": 2}]
    )
    blank = create_product(client, admin, variants=[{"label": "   ", "stock": 1}])
    assert duplicate.status_code == 400
    assert blank.status_code == 400
    assert db.query(Product).count() == 0


def test_create_product_needs_a_size_and_a_valid_price(client, db, admin):
    assert create_product(client, admin, variants=[]).status_code == 422
    assert create_product(client, admin, price_cents=-1).status_code == 422
    assert db.query(Product).count() == 0


def test_admin_updates_product_and_deactivates(client, db, admin):
    product = create_product(client, admin).json()
    response = client.patch(
        f"/admin/merch/products/{product['id']}",
        json={"name": "  Away jersey ", "price_cents": 27500, "description": None, "is_active": False},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Away jersey"
    assert body["price_cents"] == 27500
    assert body["description"] is None
    assert body["is_active"] is False
    listing = client.get("/admin/merch/products", headers=auth(admin.auth_uid))
    assert [p["name"] for p in listing.json()] == ["Away jersey"]


def test_update_rejects_blank_name_and_empty_price(client, db, admin):
    product = create_product(client, admin).json()
    url = f"/admin/merch/products/{product['id']}"
    headers = auth(admin.auth_uid)
    assert client.patch(url, json={"name": "   "}, headers=headers).status_code == 400
    assert client.patch(url, json={"price_cents": None}, headers=headers).status_code == 400
    assert client.patch(url, json={"price_cents": -5}, headers=headers).status_code == 422
    row = db.query(Product).first()
    assert row.name == "Home jersey"
    assert row.price_cents == 25000


def test_admin_adds_variant_and_rejects_duplicate(client, db, admin):
    product = create_product(client, admin).json()
    url = f"/admin/merch/products/{product['id']}/variants"
    added = client.post(url, json={"label": "XL", "stock": 2}, headers=auth(admin.auth_uid))
    assert added.status_code == 201
    assert [v["label"] for v in added.json()["variants"]] == ["M", "L", "XL"]
    duplicate = client.post(url, json={"label": "xl", "stock": 1}, headers=auth(admin.auth_uid))
    assert duplicate.status_code == 400


def test_admin_updates_variant_stock_and_label(client, db, admin):
    product = create_product(client, admin).json()
    variant = product["variants"][1]
    response = client.patch(
        f"/admin/merch/variants/{variant['id']}",
        json={"stock": 12, "label": " Large "},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    assert response.json()["stock"] == 12
    assert response.json()["label"] == "Large"


def test_variant_update_rejects_negative_stock_and_duplicate_label(client, db, admin):
    product = create_product(client, admin).json()
    second = product["variants"][1]
    url = f"/admin/merch/variants/{second['id']}"
    headers = auth(admin.auth_uid)
    assert client.patch(url, json={"stock": -1}, headers=headers).status_code == 422
    assert client.patch(url, json={"label": "m"}, headers=headers).status_code == 400
    assert client.patch(url, json={"label": "   "}, headers=headers).status_code == 400
    row = db.query(ProductVariant).filter(ProductVariant.label == "L").first()
    assert row is not None
    assert row.stock == 0


def test_shipping_rates_admin_and_public(client, db, admin):
    headers = auth(admin.auth_uid)
    paxi = client.post("/admin/merch/shipping-rates", json=rate_body(), headers=headers)
    postnet = client.post(
        "/admin/merch/shipping-rates",
        json=rate_body(method="postnet", label="PostNet standard", price_cents=11000),
        headers=headers,
    )
    assert paxi.status_code == 201
    assert postnet.status_code == 201
    updated = client.patch(
        f"/admin/merch/shipping-rates/{paxi.json()['id']}",
        json={"price_cents": 8900},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["price_cents"] == 8900
    client.patch(
        f"/admin/merch/shipping-rates/{postnet.json()['id']}",
        json={"is_active": False},
        headers=headers,
    )
    public = client.get("/merch/shipping-rates")
    assert public.status_code == 200
    assert [(r["method"], r["price_cents"]) for r in public.json()] == [("paxi", 8900)]
    everything = client.get("/admin/merch/shipping-rates", headers=headers)
    assert len(everything.json()) == 2


def test_shipping_rate_rejects_unknown_method_and_duplicates(client, db, admin):
    headers = auth(admin.auth_uid)
    bad_method = client.post("/admin/merch/shipping-rates", json=rate_body(method="courier"), headers=headers)
    assert bad_method.status_code == 422
    created = client.post("/admin/merch/shipping-rates", json=rate_body(), headers=headers)
    assert created.status_code == 201
    duplicate = client.post(
        "/admin/merch/shipping-rates", json=rate_body(label=" paxi STANDARD "), headers=headers
    )
    assert duplicate.status_code == 400
    negative = client.post(
        "/admin/merch/shipping-rates", json=rate_body(label="Other", price_cents=-1), headers=headers
    )
    assert negative.status_code == 422
    assert db.query(ShippingRate).count() == 1


def test_fan_cannot_manage_merch(client, db, fan):
    headers = auth(fan.auth_uid)
    attempts = [
        client.post("/admin/merch/products", json=product_body(), headers=headers),
        client.get("/admin/merch/products", headers=headers),
        client.post("/admin/merch/shipping-rates", json=rate_body(), headers=headers),
        client.get("/admin/merch/shipping-rates", headers=headers),
    ]
    assert all(r.status_code in (401, 403) for r in attempts)
    assert db.query(Product).count() == 0
    assert db.query(ShippingRate).count() == 0


def test_unknown_ids_return_404(client, db, admin):
    headers = auth(admin.auth_uid)
    assert client.patch(f"/admin/merch/products/{MISSING_ID}", json={"name": "x"}, headers=headers).status_code == 404
    assert client.post(
        f"/admin/merch/products/{MISSING_ID}/variants", json={"label": "M", "stock": 1}, headers=headers
    ).status_code == 404
    assert client.patch(f"/admin/merch/variants/{MISSING_ID}", json={"stock": 1}, headers=headers).status_code == 404
    assert client.patch(
        f"/admin/merch/shipping-rates/{MISSING_ID}", json={"price_cents": 1}, headers=headers
    ).status_code == 404
