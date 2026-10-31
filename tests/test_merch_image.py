from helpers import auth, path_of
from app.models import Product

JPG = ("shirt.jpg", b"fake-image-bytes", "image/jpeg")
PNG = ("shirt2.png", b"other-image-bytes", "image/png")
TXT = ("notes.txt", b"hello", "text/plain")
MISSING_ID = "00000000-0000-0000-0000-000000000000"


def make_product(client, admin, **overrides):
    body = {
        "name": "Home jersey",
        "description": "Black and white",
        "price_cents": 25000,
        "variants": [{"label": "M", "stock": 5}],
    }
    body.update(overrides)
    return client.post("/admin/merch/products", json=body, headers=auth(admin.auth_uid)).json()


def put_image(client, admin, product_id, file=JPG):
    return client.put(
        f"/admin/merch/products/{product_id}/image",
        files={"file": file},
        headers=auth(admin.auth_uid),
    )


def test_admin_uploads_product_image(client, db, admin, storage):
    product = make_product(client, admin)
    response = put_image(client, admin, product["id"])
    assert response.status_code == 200
    url = response.json()["image_url"]
    assert len(storage.uploads) == 1
    assert path_of(url) == storage.uploads[0]
    shop = client.get("/merch/products").json()
    assert shop[0]["image_url"] == url


def test_replacing_product_image_removes_the_old_file(client, db, admin, storage):
    product = make_product(client, admin)
    first = put_image(client, admin, product["id"], JPG).json()["image_url"]
    second = put_image(client, admin, product["id"], PNG).json()["image_url"]
    assert first != second
    assert len(storage.uploads) == 2
    assert storage.removed == [path_of(first)]


def test_removing_product_image_clears_it_and_deletes_the_file(client, db, admin, storage):
    product = make_product(client, admin)
    url = put_image(client, admin, product["id"]).json()["image_url"]
    response = client.delete(
        f"/admin/merch/products/{product['id']}/image", headers=auth(admin.auth_uid)
    )
    assert response.status_code == 200
    assert response.json()["image_url"] is None
    assert storage.removed == [path_of(url)]


def test_removing_when_there_is_no_image_is_harmless(client, admin, storage):
    product = make_product(client, admin)
    response = client.delete(
        f"/admin/merch/products/{product['id']}/image", headers=auth(admin.auth_uid)
    )
    assert response.status_code == 200
    assert response.json()["image_url"] is None
    assert storage.removed == []


def test_replacing_a_pasted_link_does_not_touch_storage(client, admin, storage):
    product = make_product(client, admin, image_url="https://example.com/shirt.jpg")
    response = put_image(client, admin, product["id"])
    assert response.status_code == 200
    assert response.json()["image_url"] != "https://example.com/shirt.jpg"
    assert storage.removed == []


def test_unsupported_file_type_is_rejected_and_image_unchanged(client, db, admin, storage):
    product = make_product(client, admin, image_url="https://example.com/shirt.jpg")
    response = put_image(client, admin, product["id"], TXT)
    assert response.status_code == 400
    assert storage.uploads == []
    db.expire_all()
    stored = db.query(Product).filter(Product.name == "Home jersey").one()
    assert stored.image_url == "https://example.com/shirt.jpg"


def test_unknown_product_returns_404_without_uploading(client, admin, storage):
    response = put_image(client, admin, MISSING_ID)
    assert response.status_code == 404
    assert storage.uploads == []


def test_fan_cannot_upload_product_image(client, admin, fan, storage):
    product = make_product(client, admin)
    response = client.put(
        f"/admin/merch/products/{product['id']}/image",
        files={"file": JPG},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code in (401, 403)
    assert storage.uploads == []
