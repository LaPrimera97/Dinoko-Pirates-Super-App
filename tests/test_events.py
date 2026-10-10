from datetime import datetime, timedelta

from helpers import auth
from app.models import Event


def today():
    return datetime.utcnow().date()


def make_event(db, title, starts_on, ends_on=None):
    event = Event(title=title, starts_on=starts_on, ends_on=ends_on)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def titles(response):
    return [item["title"] for item in response.json()]


def test_public_list_hides_finished_events(client, db):
    make_event(db, "past range", today() - timedelta(days=10), today() - timedelta(days=5))
    make_event(db, "past single day", today() - timedelta(days=1))
    make_event(db, "ongoing", today() - timedelta(days=1), today() + timedelta(days=1))
    make_event(db, "today", today())
    make_event(db, "future", today() + timedelta(days=10))
    response = client.get("/events")
    assert response.status_code == 200
    assert titles(response) == ["ongoing", "today", "future"]


def test_include_past_shows_everything_in_date_order(client, db):
    make_event(db, "future", today() + timedelta(days=10))
    make_event(db, "past range", today() - timedelta(days=10), today() - timedelta(days=5))
    make_event(db, "today", today())
    response = client.get("/events", params={"include_past": "true"})
    assert titles(response) == ["past range", "today", "future"]


def test_admin_creates_event_with_trimmed_fields(client, db, admin):
    response = client.post(
        "/admin/events",
        json={"title": "  Derby  ", "description": "   ", "starts_on": "2026-12-01"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Derby"
    assert body["description"] is None
    assert body["ends_on"] is None


def test_event_end_cannot_be_before_start(client, db, admin):
    response = client.post(
        "/admin/events",
        json={"title": "Derby", "starts_on": "2026-12-05", "ends_on": "2026-12-01"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 400
    assert db.query(Event).count() == 0


def test_event_title_rules(client, db, admin):
    headers = auth(admin.auth_uid)
    assert client.post("/admin/events", json={"title": "   ", "starts_on": "2026-12-01"}, headers=headers).status_code == 400
    assert client.post("/admin/events", json={"title": "", "starts_on": "2026-12-01"}, headers=headers).status_code == 422
    assert client.post("/admin/events", json={"title": "x" * 121, "starts_on": "2026-12-01"}, headers=headers).status_code == 422
    assert client.post("/admin/events", json={"title": "ok", "starts_on": "not-a-date"}, headers=headers).status_code == 422
    assert db.query(Event).count() == 0


def test_event_description_limit(client, admin):
    response = client.post(
        "/admin/events",
        json={"title": "Derby", "description": "x" * 1001, "starts_on": "2026-12-01"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 422


def test_fan_cannot_manage_events(client, db, fan):
    event = make_event(db, "Derby", today() + timedelta(days=3))
    headers = auth(fan.auth_uid)
    assert client.post("/admin/events", json={"title": "x", "starts_on": "2026-12-01"}, headers=headers).status_code == 403
    assert client.patch(f"/admin/events/{event.id}", json={"title": "x"}, headers=headers).status_code == 403
    assert client.delete(f"/admin/events/{event.id}", headers=headers).status_code == 403
    db.expire_all()
    assert db.query(Event).count() == 1


def test_event_routes_require_login(client, db):
    event = make_event(db, "Derby", today() + timedelta(days=3))
    assert client.post("/admin/events", json={"title": "x", "starts_on": "2026-12-01"}).status_code in (401, 403)
    assert client.patch(f"/admin/events/{event.id}", json={"title": "x"}).status_code in (401, 403)
    assert client.delete(f"/admin/events/{event.id}").status_code in (401, 403)


def test_partial_update_changes_only_what_was_sent(client, db, admin):
    event = make_event(db, "Derby", today() + timedelta(days=3))
    response = client.patch(f"/admin/events/{event.id}", json={"title": "Big Derby"}, headers=auth(admin.auth_uid))
    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "Big Derby"
    assert body["starts_on"] == str(today() + timedelta(days=3))


def test_update_rejects_blank_title_and_null_start(client, db, admin):
    event = make_event(db, "Derby", today() + timedelta(days=3))
    headers = auth(admin.auth_uid)
    assert client.patch(f"/admin/events/{event.id}", json={"title": "   "}, headers=headers).status_code == 400
    assert client.patch(f"/admin/events/{event.id}", json={"starts_on": None}, headers=headers).status_code == 400


def test_update_cannot_break_the_date_order(client, db, admin):
    event = make_event(db, "Derby", today() + timedelta(days=3), today() + timedelta(days=5))
    headers = auth(admin.auth_uid)
    later_start = str(today() + timedelta(days=9))
    earlier_end = str(today() + timedelta(days=1))
    assert client.patch(f"/admin/events/{event.id}", json={"starts_on": later_start}, headers=headers).status_code == 400
    assert client.patch(f"/admin/events/{event.id}", json={"ends_on": earlier_end}, headers=headers).status_code == 400
    db.expire_all()
    db.refresh(event)
    assert event.starts_on == today() + timedelta(days=3)
    assert event.ends_on == today() + timedelta(days=5)


def test_update_can_clear_end_date_and_description(client, db, admin):
    event = make_event(db, "Derby", today() + timedelta(days=3), today() + timedelta(days=5))
    event.description = "Bring a flag"
    db.commit()
    response = client.patch(
        f"/admin/events/{event.id}",
        json={"ends_on": None, "description": ""},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    assert response.json()["ends_on"] is None
    assert response.json()["description"] is None


def test_update_missing_event(client, admin):
    response = client.patch(
        "/admin/events/00000000-0000-0000-0000-000000000000",
        json={"title": "x"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 404


def test_admin_deletes_event(client, db, admin):
    event = make_event(db, "Derby", today() + timedelta(days=3))
    response = client.delete(f"/admin/events/{event.id}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    db.expire_all()
    assert db.query(Event).count() == 0


def test_delete_missing_event(client, admin):
    response = client.delete("/admin/events/00000000-0000-0000-0000-000000000000", headers=auth(admin.auth_uid))
    assert response.status_code == 404
