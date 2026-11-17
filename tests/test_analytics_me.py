from datetime import datetime, timedelta
from helpers import auth
from app.models import AnalyticsEvent


def add(db, name, user_id, target_id=None, value=None, age_days=0):
    db.add(AnalyticsEvent(
        user_id=user_id,
        session_id="s1",
        name=name,
        target_id=target_id,
        value=value,
        platform="web",
        created_at=datetime.utcnow() - timedelta(days=age_days),
    ))


def mine(client, fan, days=None):
    url = "/users/me/activity" + (f"?days={days}" if days is not None else "")
    return client.get(url, headers=auth(fan.auth_uid))


def test_requires_login(client):
    response = client.get("/users/me/activity")
    assert response.status_code in (401, 403)


def test_empty_activity(client, fan):
    body = mine(client, fan).json()
    assert body["days"] == 30
    for key in ("active_days", "posts_viewed", "reels_watched", "reel_seconds", "reactions", "shares", "orders"):
        assert body[key] == 0
    assert len(body["daily"]) == 30


def test_counts_only_my_events(client, db, fan, other_fan):
    fan_id = fan.id
    other_id = other_fan.id
    add(db, "post_view", fan_id, "a")
    add(db, "post_view", fan_id, "a")
    add(db, "post_view", fan_id, "b")
    add(db, "reaction", fan_id, "a")
    add(db, "share", fan_id, "a")
    add(db, "reel_watched", fan_id, "r1", 4000)
    add(db, "reel_watched", fan_id, "r1", 6000)
    add(db, "reel_watched", fan_id, "r2", 2000)
    add(db, "post_view", other_id, "z")
    for _ in range(3):
        add(db, "reaction", other_id, "z")
    db.commit()
    body = mine(client, fan).json()
    assert body["posts_viewed"] == 2
    assert body["reactions"] == 1
    assert body["shares"] == 1
    assert body["reels_watched"] == 2
    assert body["reel_seconds"] == 12
    assert body["active_days"] == 1


def test_active_days_counts_distinct_days(client, db, fan):
    fan_id = fan.id
    add(db, "post_view", fan_id, "a")
    add(db, "post_view", fan_id, "a", age_days=2)
    add(db, "post_view", fan_id, "a", age_days=40)
    db.commit()
    assert mine(client, fan, 30).json()["active_days"] == 2
    assert mine(client, fan, 90).json()["active_days"] == 3


def test_daily_series_is_mine(client, db, fan, other_fan):
    fan_id = fan.id
    other_id = other_fan.id
    add(db, "post_view", fan_id, "a")
    add(db, "post_view", other_id, "a")
    add(db, "post_view", other_id, "a")
    db.commit()
    daily = mine(client, fan, 7).json()["daily"]
    assert len(daily) == 7
    assert daily[-1]["engagement"] == 1


def test_rejects_bad_range(client, fan):
    assert mine(client, fan, 0).status_code == 422
    assert mine(client, fan, 91).status_code == 422
