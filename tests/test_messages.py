from helpers import auth, make_message
from app.models import Message


def test_fan_deletes_own_message(client, db, fan):
    message = make_message(db, fan, "user")
    response = client.delete(f"/messages/{message.id}", headers=auth(fan.auth_uid))
    assert response.status_code == 204
    db.expire_all()
    assert db.query(Message).count() == 0


def test_fan_cannot_delete_another_fans_message(client, db, fan, other_fan):
    message = make_message(db, other_fan, "user")
    response = client.delete(f"/messages/{message.id}", headers=auth(fan.auth_uid))
    assert response.status_code in (403, 404)
    db.expire_all()
    assert db.query(Message).count() == 1


def test_fan_cannot_delete_admin_message_in_own_thread(client, db, fan, admin):
    message = make_message(db, fan, "admin", admin=admin, content="Reply")
    response = client.delete(f"/messages/{message.id}", headers=auth(fan.auth_uid))
    assert response.status_code in (403, 404)
    db.expire_all()
    assert db.query(Message).count() == 1


def test_admin_deletes_any_message_in_a_thread(client, db, fan, admin):
    message = make_message(db, fan, "user")
    response = client.delete(f"/messages/{message.id}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    db.expire_all()
    assert db.query(Message).count() == 0


def test_delete_message_requires_login(client, db, fan):
    message = make_message(db, fan, "user")
    response = client.delete(f"/messages/{message.id}")
    assert response.status_code in (401, 403)
    db.expire_all()
    assert db.query(Message).count() == 1
