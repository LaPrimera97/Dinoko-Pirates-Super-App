from helpers import auth, path_of
from app.models import User

JPG = ("me.jpg", b"fake-image-bytes", "image/jpeg")
PNG = ("me2.png", b"other-image-bytes", "image/png")
TXT = ("notes.txt", b"hello", "text/plain")


def put_avatar(client, fan, file=JPG):
    return client.put("/users/me/avatar", files={"file": file}, headers=auth(fan.auth_uid))


def test_profile_has_no_avatar_by_default(client, fan):
    body = client.get("/users/me", headers=auth(fan.auth_uid)).json()
    assert body["avatar_url"] is None


def test_fan_uploads_avatar(client, db, fan, storage):
    fan_id = fan.id
    response = put_avatar(client, fan)
    assert response.status_code == 200
    url = response.json()["avatar_url"]
    assert len(storage.uploads) == 1
    assert path_of(url) == storage.uploads[0]
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().avatar_url == url


def test_profile_returns_avatar_after_upload(client, fan, storage):
    url = put_avatar(client, fan).json()["avatar_url"]
    body = client.get("/users/me", headers=auth(fan.auth_uid)).json()
    assert body["avatar_url"] == url


def test_replacing_avatar_removes_the_old_file(client, db, fan, storage):
    fan_id = fan.id
    first = put_avatar(client, fan, JPG).json()["avatar_url"]
    second = put_avatar(client, fan, PNG).json()["avatar_url"]
    assert first != second
    assert len(storage.uploads) == 2
    assert storage.removed == [path_of(first)]
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().avatar_url == second


def test_fan_removes_avatar(client, db, fan, storage):
    fan_id = fan.id
    url = put_avatar(client, fan).json()["avatar_url"]
    response = client.delete("/users/me/avatar", headers=auth(fan.auth_uid))
    assert response.status_code == 204
    assert storage.removed == [path_of(url)]
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().avatar_url is None
    assert client.get("/users/me", headers=auth(fan.auth_uid)).json()["avatar_url"] is None


def test_removing_when_there_is_no_avatar_is_harmless(client, fan, storage):
    response = client.delete("/users/me/avatar", headers=auth(fan.auth_uid))
    assert response.status_code == 204
    assert storage.removed == []


def test_deleting_account_removes_the_avatar_file(client, db, fan, storage):
    fan_uid = fan.auth_uid
    url = put_avatar(client, fan).json()["avatar_url"]
    response = client.delete("/users/me", headers=auth(fan_uid))
    assert response.status_code == 200
    assert path_of(url) in storage.removed


def test_non_image_avatar_is_rejected(client, db, fan, storage):
    fan_id = fan.id
    response = put_avatar(client, fan, TXT)
    assert response.status_code == 400
    assert storage.uploads == []
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().avatar_url is None


def test_failed_storage_upload_keeps_existing_avatar(client, db, fan, storage):
    fan_id = fan.id
    first = put_avatar(client, fan, JPG).json()["avatar_url"]
    storage.fail_upload = True
    response = put_avatar(client, fan, PNG)
    assert response.status_code >= 400
    db.expire_all()
    assert db.query(User).filter(User.id == fan_id).one().avatar_url == first
    assert storage.removed == []


def test_avatar_only_changes_the_callers_account(client, db, fan, other_fan, storage):
    other_id = other_fan.id
    put_avatar(client, fan)
    db.expire_all()
    assert db.query(User).filter(User.id == other_id).one().avatar_url is None


def test_avatar_endpoints_need_a_local_account(client, storage):
    ghost = {"Authorization": "Bearer ghost-uid"}
    assert client.put("/users/me/avatar", files={"file": JPG}, headers=ghost).status_code == 404
    assert client.delete("/users/me/avatar", headers=ghost).status_code == 404
    assert client.put("/users/me/avatar", files={"file": JPG}).status_code in (401, 403)
    assert client.delete("/users/me/avatar").status_code in (401, 403)
    assert storage.uploads == []
