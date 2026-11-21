from datetime import datetime, timedelta

from helpers import auth
from app.main import _record_broadcast_notification
from app.models import Notification


def add(db, user_id, title, minutes_ago=0, is_read=False, kind="message"):
    row = Notification(
        user_id=user_id,
        kind=kind,
        title=title,
        body="body",
        is_read=is_read,
        created_at=datetime.utcnow() - timedelta(minutes=minutes_ago),
    )
    db.add(row)
    db.commit()
    return str(row.id)


def test_notifications_require_login(client):
    assert client.get("/users/me/notifications").status_code == 401


def test_empty_list_and_zero_unread(client, fan):
    headers = auth(fan.auth_uid)
    assert client.get("/users/me/notifications", headers=headers).json() == []
    assert client.get("/users/me/notifications/unread-count", headers=headers).json() == {"unread": 0}


def test_list_is_newest_first(client, db, fan):
    fan_id, uid = fan.id, fan.auth_uid
    add(db, fan_id, "older", minutes_ago=10)
    add(db, fan_id, "newer", minutes_ago=1)
    rows = client.get("/users/me/notifications", headers=auth(uid)).json()
    assert [r["title"] for r in rows] == ["newer", "older"]
    assert rows[0]["is_read"] is False
    assert rows[0]["created_at"].endswith("Z")


def test_unread_count_ignores_read_rows(client, db, fan):
    fan_id, uid = fan.id, fan.auth_uid
    add(db, fan_id, "a")
    add(db, fan_id, "b")
    add(db, fan_id, "c", is_read=True)
    body = client.get("/users/me/notifications/unread-count", headers=auth(uid)).json()
    assert body == {"unread": 2}


def test_mark_one_read(client, db, fan):
    fan_id, uid = fan.id, fan.auth_uid
    first = add(db, fan_id, "a")
    add(db, fan_id, "b")
    response = client.post(f"/users/me/notifications/{first}/read", headers=auth(uid))
    assert response.status_code == 204
    body = client.get("/users/me/notifications/unread-count", headers=auth(uid)).json()
    assert body == {"unread": 1}


def test_mark_all_read(client, db, fan):
    fan_id, uid = fan.id, fan.auth_uid
    add(db, fan_id, "a")
    add(db, fan_id, "b")
    assert client.post("/users/me/notifications/read", headers=auth(uid)).status_code == 204
    body = client.get("/users/me/notifications/unread-count", headers=auth(uid)).json()
    assert body == {"unread": 0}


def test_fans_cannot_see_or_change_each_others_notifications(client, db, fan, other_fan):
    fan_id, fan_uid = fan.id, fan.auth_uid
    other_uid = other_fan.auth_uid
    mine = add(db, fan_id, "private")
    assert client.get("/users/me/notifications", headers=auth(other_uid)).json() == []
    assert client.post(f"/users/me/notifications/{mine}/read", headers=auth(other_uid)).status_code == 204
    body = client.get("/users/me/notifications/unread-count", headers=auth(fan_uid)).json()
    assert body == {"unread": 1}


def test_event_broadcast_reaches_every_fan(client, db, fan, other_fan):
    uids = [fan.auth_uid, other_fan.auth_uid]
    _record_broadcast_notification(db, "New event", "Saturday at the Hub")
    for uid in uids:
        rows = client.get("/users/me/notifications", headers=auth(uid)).json()
        assert len(rows) == 1
        assert rows[0]["kind"] == "event"
        assert rows[0]["title"] == "New event"
