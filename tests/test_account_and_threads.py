from datetime import datetime, timedelta

from helpers import auth, at, make_comment, make_message
from app.models import Comment, Message, PushToken, User


def test_fan_reads_own_profile(client, fan):
    response = client.get("/users/me", headers=auth(fan.auth_uid))
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == str(fan.id)
    assert body["username"] == "fan1"
    assert body["email"] == "fan1@test.local"


def test_profile_requires_a_local_account(client):
    assert client.get("/users/me", headers=auth("ghost-uid")).status_code == 404
    assert client.get("/users/me").status_code in (401, 403)


def test_delete_account_anonymizes_but_keeps_content(client, db, fan, other_fan, post, storage):
    fan_id = fan.id
    fan_uid = fan.auth_uid
    suffix = str(fan_id)[:8]
    make_comment(db, post, fan)
    make_message(db, fan, "user")
    db.add(PushToken(user_id=fan_id, token="ExponentPushToken[abc]"))
    db.commit()

    response = client.delete("/users/me", headers=auth(fan_uid))
    assert response.status_code == 200
    assert response.json() == {"status": "deleted"}

    db.expire_all()
    user = db.query(User).filter(User.id == fan_id).one()
    assert user.username == f"deleted_user_{suffix}"
    assert user.email == f"deleted_{suffix}@deleted.local"
    assert user.auth_uid is None
    assert user.avatar_url is None
    assert db.query(Comment).count() == 1
    assert db.query(Message).count() == 1
    assert db.query(PushToken).count() == 0
    assert storage.deleted_auth_users == [fan_uid]
    assert db.query(User).filter(User.username == "fan2").count() == 1


def test_deleted_account_can_no_longer_use_the_api(client, db, fan, storage):
    fan_uid = fan.auth_uid
    client.delete("/users/me", headers=auth(fan_uid))
    assert client.get("/users/me", headers=auth(fan_uid)).status_code == 404


def test_delete_account_still_anonymizes_if_auth_removal_fails(client, db, fan, storage):
    fan_id = fan.id
    fan_uid = fan.auth_uid
    storage.fail_auth_delete = True
    response = client.delete("/users/me", headers=auth(fan_uid))
    assert response.status_code == 200
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().auth_uid is None


def test_admin_has_no_fan_account_to_delete(client, admin, storage):
    assert client.delete("/users/me", headers=auth(admin.auth_uid)).status_code == 404
    assert storage.deleted_auth_users == []


def test_delete_account_requires_login(client, storage):
    assert client.delete("/users/me").status_code in (401, 403)


def test_push_token_is_stored_once_and_replaced(client, db, fan):
    headers = auth(fan.auth_uid)
    assert client.post("/users/me/push-token", json={"token": "first"}, headers=headers).status_code == 204
    assert client.post("/users/me/push-token", json={"token": "second"}, headers=headers).status_code == 204
    db.expire_all()
    row = db.query(PushToken).one()
    assert row.token == "second"


def test_push_token_validation_and_access(client, admin):
    assert client.post("/users/me/push-token", json={"token": ""}, headers=auth("fan-uid")).status_code in (404, 422)
    assert client.post("/users/me/push-token", json={"token": "abc"}, headers=auth(admin.auth_uid)).status_code == 404
    assert client.post("/users/me/push-token", json={"token": "abc"}).status_code in (401, 403)


def test_empty_push_token_is_rejected(client, fan):
    response = client.post("/users/me/push-token", json={"token": ""}, headers=auth(fan.auth_uid))
    assert response.status_code == 422


def test_admin_me(client, admin):
    response = client.get("/admin/me", headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["id"] == str(admin.id)
    assert response.json()["username"] == "boss"


def test_admin_me_is_admin_only(client, fan):
    assert client.get("/admin/me", headers=auth(fan.auth_uid)).status_code == 403
    assert client.get("/admin/me").status_code in (401, 403)


def test_admin_threads_one_row_per_fan_newest_first(client, db, admin, fan, other_fan):
    base = datetime.utcnow() - timedelta(days=1)
    at(db, make_message(db, fan, "user", content="old"), base)
    at(db, make_message(db, fan, "admin", admin=admin, content="latest"), base + timedelta(hours=1))
    at(db, make_message(db, other_fan, "user", content="newer thread"), base + timedelta(hours=2))

    response = client.get("/admin/threads", headers=auth(admin.auth_uid))
    assert response.status_code == 200
    rows = response.json()
    assert [row["username"] for row in rows] == ["fan2", "fan1"]
    assert rows[1]["last_message"] == "latest"
    assert rows[1]["last_sender"] == "admin"
    assert rows[1]["user_id"] == str(fan.id)


def test_admin_threads_empty_when_nobody_has_messaged(client, admin):
    assert client.get("/admin/threads", headers=auth(admin.auth_uid)).json() == []


def test_admin_clear_hides_thread_until_a_new_message(client, db, admin, fan):
    base = datetime.utcnow() - timedelta(days=1)
    at(db, make_message(db, fan, "user", content="before"), base)
    client.post("/messages/clear", data={"user_id": str(fan.id)}, headers=auth(admin.auth_uid))
    assert client.get("/admin/threads", headers=auth(admin.auth_uid)).json() == []

    at(db, make_message(db, fan, "user", content="after"), datetime.utcnow() + timedelta(minutes=1))
    rows = client.get("/admin/threads", headers=auth(admin.auth_uid)).json()
    assert [row["last_message"] for row in rows] == ["after"]


def test_fan_cannot_list_threads(client, fan):
    assert client.get("/admin/threads", headers=auth(fan.auth_uid)).status_code == 403
    assert client.get("/admin/threads").status_code in (401, 403)


def test_my_thread_pages_from_the_newest_and_reads_oldest_first(client, db, fan):
    base = datetime.utcnow() - timedelta(days=1)
    at(db, make_message(db, fan, "user", content="a"), base)
    at(db, make_message(db, fan, "user", content="b"), base + timedelta(minutes=1))
    at(db, make_message(db, fan, "user", content="c"), base + timedelta(minutes=2))
    headers = auth(fan.auth_uid)

    newest = client.get("/messages", params={"limit": 2}, headers=headers).json()
    assert newest["total"] == 3
    assert [m["content"] for m in newest["items"]] == ["b", "c"]

    older = client.get("/messages", params={"limit": 2, "offset": 2}, headers=headers).json()
    assert [m["content"] for m in older["items"]] == ["a"]


def test_thread_paging_limits(client, fan):
    headers = auth(fan.auth_uid)
    assert client.get("/messages", params={"limit": 0}, headers=headers).status_code == 422
    assert client.get("/messages", params={"limit": 201}, headers=headers).status_code == 422
    assert client.get("/messages", params={"offset": -1}, headers=headers).status_code == 422


def test_fan_can_read_own_thread_by_id_but_not_anothers(client, db, fan, other_fan, admin):
    make_message(db, fan, "user", content="mine")
    make_message(db, other_fan, "user", content="theirs")
    own = client.get(f"/messages/{fan.id}", headers=auth(fan.auth_uid))
    assert own.status_code == 200
    assert own.json()["total"] == 1
    other = client.get(f"/messages/{other_fan.id}", headers=auth(fan.auth_uid))
    assert other.status_code == 403
    as_admin = client.get(f"/messages/{other_fan.id}", headers=auth(admin.auth_uid))
    assert as_admin.status_code == 200
    assert as_admin.json()["items"][0]["content"] == "theirs"
