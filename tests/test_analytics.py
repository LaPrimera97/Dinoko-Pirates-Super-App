from helpers import auth
from app.models import AnalyticsEvent


def event(name="screen_view", **extra):
    return {"name": name, "session_id": "sess1", "platform": "web", **extra}


def send(client, fan, events):
    return client.post("/analytics/events", json={"events": events}, headers=auth(fan.auth_uid))


def test_fan_records_a_batch(client, db, fan):
    fan_id = fan.id
    response = send(client, fan, [
        event("app_open"),
        event("screen_view", screen="Feed"),
        event("reel_watched", target_id="abc", value=12000),
    ])
    assert response.status_code == 204
    db.expire_all()
    rows = db.query(AnalyticsEvent).order_by(AnalyticsEvent.name).all()
    assert [r.name for r in rows] == ["app_open", "reel_watched", "screen_view"]
    assert all(r.user_id == fan_id for r in rows)
    by_name = {r.name: r for r in rows}
    assert by_name["screen_view"].screen == "Feed"
    assert by_name["reel_watched"].target_id == "abc"
    assert by_name["reel_watched"].value == 12000
    assert by_name["app_open"].platform == "web"


def test_events_belong_to_the_calling_fan(client, db, fan, other_fan):
    fan_id = fan.id
    other_id = other_fan.id
    send(client, fan, [event("app_open")])
    send(client, other_fan, [event("app_open"), event("screen_view", screen="Shop")])
    db.expire_all()
    assert db.query(AnalyticsEvent).filter(AnalyticsEvent.user_id == fan_id).count() == 1
    assert db.query(AnalyticsEvent).filter(AnalyticsEvent.user_id == other_id).count() == 2


def test_rejects_bad_event_names(client, db, fan):
    for name in ["Screen View", "screen-view", "", "x" * 41]:
        response = send(client, fan, [event(name)])
        assert response.status_code == 422
    assert db.query(AnalyticsEvent).count() == 0


def test_rejects_negative_value(client, db, fan):
    response = send(client, fan, [event("reel_watched", value=-5)])
    assert response.status_code == 422
    assert db.query(AnalyticsEvent).count() == 0


def test_rejects_empty_batch(client, fan):
    response = send(client, fan, [])
    assert response.status_code == 422


def test_rejects_oversized_batch(client, db, fan):
    response = send(client, fan, [event() for _ in range(51)])
    assert response.status_code == 422
    assert db.query(AnalyticsEvent).count() == 0


def test_accepts_a_full_batch_of_fifty(client, db, fan):
    response = send(client, fan, [event() for _ in range(50)])
    assert response.status_code == 204
    assert db.query(AnalyticsEvent).count() == 50


def test_requires_login(client, db):
    response = client.post("/analytics/events", json={"events": [event()]})
    assert response.status_code in (401, 403)
    assert db.query(AnalyticsEvent).count() == 0
