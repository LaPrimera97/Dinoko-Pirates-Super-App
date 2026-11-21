from helpers import auth
from app.main import _broadcast_push, _record_broadcast_notification, _wants_notification
from app.models import Notification, NotificationPreference, PushToken


def test_settings_require_login(client):
    assert client.get("/users/me/notification-settings").status_code == 401
    assert client.patch("/users/me/notification-settings", json={"events": False}).status_code == 401


def test_defaults_are_all_on(client, fan):
    body = client.get("/users/me/notification-settings", headers=auth(fan.auth_uid)).json()
    assert body == {"messages": True, "comment_replies": True, "events": True, "orders": True}


def test_update_changes_only_the_given_keys(client, fan):
    uid = fan.auth_uid
    response = client.patch("/users/me/notification-settings", json={"events": False}, headers=auth(uid))
    assert response.status_code == 200
    assert response.json() == {"messages": True, "comment_replies": True, "events": False, "orders": True}
    response = client.patch("/users/me/notification-settings", json={"orders": False}, headers=auth(uid))
    assert response.json() == {"messages": True, "comment_replies": True, "events": False, "orders": False}
    body = client.get("/users/me/notification-settings", headers=auth(uid)).json()
    assert body["events"] is False and body["orders"] is False and body["messages"] is True


def test_settings_are_per_fan(client, fan, other_fan):
    client.patch("/users/me/notification-settings", json={"messages": False}, headers=auth(fan.auth_uid))
    body = client.get("/users/me/notification-settings", headers=auth(other_fan.auth_uid)).json()
    assert body["messages"] is True


def test_wants_notification_follows_the_saved_row(db, fan):
    fan_id = fan.id
    assert _wants_notification(db, fan_id, "message") is True
    db.add(NotificationPreference(user_id=fan_id, messages=False, comment_replies=True, events=True, orders=True))
    db.commit()
    assert _wants_notification(db, fan_id, "message") is False
    assert _wants_notification(db, fan_id, "event") is True


def test_broadcast_notification_skips_opted_out_fans(db, fan, other_fan):
    fan_id, other_id = fan.id, other_fan.id
    db.add(NotificationPreference(user_id=fan_id, messages=True, comment_replies=True, events=False, orders=True))
    db.commit()
    _record_broadcast_notification(db, "New event", "Saturday")
    assert db.query(Notification).filter(Notification.user_id == fan_id).count() == 0
    assert db.query(Notification).filter(Notification.user_id == other_id).count() == 1


def test_broadcast_push_skips_opted_out_fans(db, fan, other_fan, monkeypatch):
    fan_id, other_id = fan.id, other_fan.id
    db.add(PushToken(user_id=fan_id, token="ExponentPushToken[fan]"))
    db.add(PushToken(user_id=other_id, token="ExponentPushToken[other]"))
    db.add(NotificationPreference(user_id=fan_id, messages=True, comment_replies=True, events=False, orders=True))
    db.commit()
    sent = []

    def fake_post(url, json=None, timeout=None):
        sent.extend(json)

    monkeypatch.setattr("app.main.httpx.post", fake_post)
    count = _broadcast_push(db, "New event", "Saturday")
    assert count == 1
    assert [item["to"] for item in sent] == ["ExponentPushToken[other]"]


