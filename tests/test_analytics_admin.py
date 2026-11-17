from datetime import datetime, timedelta
from helpers import auth
from app.models import AnalyticsEvent


def add(db, name, user_id=None, target_id=None, value=None, age_days=0):
    db.add(AnalyticsEvent(
        user_id=user_id,
        session_id="s1",
        name=name,
        target_id=target_id,
        value=value,
        platform="web",
        created_at=datetime.utcnow() - timedelta(days=age_days),
    ))


def summary(client, admin, days=None):
    url = "/admin/analytics/summary" + (f"?days={days}" if days is not None else "")
    return client.get(url, headers=auth(admin.auth_uid))


def test_requires_admin(client, fan):
    response = client.get("/admin/analytics/summary", headers=auth(fan.auth_uid))
    assert response.status_code in (401, 403)


def test_empty_summary(client, admin):
    response = summary(client, admin)
    assert response.status_code == 200
    body = response.json()
    assert body["active_fans"] == {"day": 0, "week": 0, "month": 0}
    assert body["top_posts"] == []
    assert body["top_reels"] == []
    assert body["shop"] == {"product_views": 0, "checkout_starts": 0, "paid_orders": 0}


def test_top_posts_with_engagement(client, db, admin, fan, post):
    fan_id = fan.id
    post_id = str(post.id)
    for _ in range(3):
        add(db, "post_view", fan_id, post_id)
    add(db, "reaction", fan_id, post_id)
    add(db, "share", fan_id, post_id)
    db.commit()
    body = summary(client, admin).json()
    top = body["top_posts"][0]
    assert top["id"] == post_id
    assert top["views"] == 3
    assert top["reactions"] == 1
    assert top["shares"] == 1
    assert body["totals"]["post_views"] == 3


def test_top_reels_by_watch_time(client, db, admin, fan, post):
    fan_id = fan.id
    post_id = str(post.id)
    add(db, "reel_watched", fan_id, post_id, 4000)
    add(db, "reel_watched", fan_id, post_id, 6000)
    db.commit()
    reel = summary(client, admin).json()["top_reels"][0]
    assert reel["id"] == post_id
    assert reel["plays"] == 2
    assert reel["watch_seconds"] == 10
    assert reel["avg_seconds"] == 5


def test_active_fans_windows(client, db, admin, fan, other_fan):
    fan_id = fan.id
    other_id = other_fan.id
    add(db, "app_open", fan_id)
    add(db, "app_open", other_id, age_days=3)
    db.commit()
    body = summary(client, admin).json()
    assert body["active_fans"] == {"day": 1, "week": 2, "month": 2}


def test_range_excludes_old_events(client, db, admin, fan):
    fan_id = fan.id
    add(db, "product_view", fan_id, "p1", age_days=30)
    add(db, "product_view", fan_id, "p1")
    db.commit()
    assert summary(client, admin, 7).json()["shop"]["product_views"] == 1
    assert summary(client, admin, 90).json()["shop"]["product_views"] == 2


def test_rejects_bad_range(client, admin):
    assert summary(client, admin, 0).status_code == 422
    assert summary(client, admin, 91).status_code == 422
