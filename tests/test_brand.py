import pytest

from helpers import auth, post_comment, make_comment
from app.models import BrandProfile


def test_brand_is_empty_before_anything_is_saved(client):
    response = client.get("/brand")
    assert response.status_code == 200
    body = response.json()
    assert body["display_name"] is None
    assert body["bio"] is None
    assert body["verified"] is False


def test_brand_shows_verified_when_an_admin_is_verified(client, db, admin):
    admin.is_verified = True
    db.commit()
    assert client.get("/brand").json()["verified"] is True


def test_admin_updates_brand_and_values_are_trimmed(client, db, admin):
    response = client.patch(
        "/admin/brand",
        data={"display_name": "  Zebra FC  ", "bio": "Since 1976", "contact_phone": " 071 000 0000 "},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    body = client.get("/brand").json()
    assert body["display_name"] == "Zebra FC"
    assert body["bio"] == "Since 1976"
    assert body["contact_phone"] == "071 000 0000"


def test_partial_update_keeps_other_fields(client, db, admin):
    client.patch("/admin/brand", data={"display_name": "Zebra FC", "bio": "Since 1976"}, headers=auth(admin.auth_uid))
    client.patch("/admin/brand", data={"bio": "New bio"}, headers=auth(admin.auth_uid))
    body = client.get("/brand").json()
    assert body["display_name"] == "Zebra FC"
    assert body["bio"] == "New bio"
    db.expire_all()
    assert db.query(BrandProfile).count() == 1


def test_empty_value_clears_a_field(client, db, admin):
    client.patch("/admin/brand", data={"bio": "Since 1976"}, headers=auth(admin.auth_uid))
    client.patch("/admin/brand", data={"bio": ""}, headers=auth(admin.auth_uid))
    assert client.get("/brand").json()["bio"] is None


@pytest.mark.parametrize(
    "field,limit",
    [
        ("display_name", 60),
        ("bio", 500),
        ("ground_name", 120),
        ("ground_address", 250),
        ("contact_phone", 40),
        ("contact_email", 120),
    ],
)
def test_brand_field_length_limits(client, admin, field, limit):
    allowed = client.patch("/admin/brand", data={field: "x" * limit}, headers=auth(admin.auth_uid))
    assert allowed.status_code == 200
    rejected = client.patch("/admin/brand", data={field: "x" * (limit + 1)}, headers=auth(admin.auth_uid))
    assert rejected.status_code == 400


def test_brand_photo_upload(client, db, admin, storage):
    response = client.patch(
        "/admin/brand",
        data={"display_name": "Zebra FC"},
        files={"file": ("logo.png", b"fake-image", "image/png")},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    assert response.json()["photo_url"].startswith("http://storage.test/")
    assert len(storage.uploads) == 1


def test_brand_photo_must_be_an_image(client, admin, storage):
    response = client.patch(
        "/admin/brand",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 400
    assert storage.uploads == []


def test_fan_cannot_update_brand(client, fan):
    response = client.patch("/admin/brand", data={"display_name": "Hacked"}, headers=auth(fan.auth_uid))
    assert response.status_code == 403
    assert client.get("/brand").json()["display_name"] is None


def test_brand_update_requires_login(client):
    response = client.patch("/admin/brand", data={"display_name": "Hacked"})
    assert response.status_code in (401, 403)


def test_push_title_uses_the_brand_name(client, db, admin, fan, post, monkeypatch):
    calls = []
    monkeypatch.setattr("app.main._send_push_notification", lambda *args, **kwargs: calls.append(args))
    top = post_comment(client, fan.auth_uid, post, content="question").json()
    post_comment(client, admin.auth_uid, post, content="one", parent=top["id"])
    assert calls[-1][2] == "Dinoko Pirates replied to your comment"
    client.patch("/admin/brand", data={"display_name": "Zebra FC"}, headers=auth(admin.auth_uid))
    post_comment(client, admin.auth_uid, post, content="two", parent=top["id"])
    assert calls[-1][2] == "Zebra FC replied to your comment"
