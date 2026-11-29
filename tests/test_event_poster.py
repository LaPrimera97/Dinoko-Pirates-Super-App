from datetime import datetime, timedelta

from helpers import auth, path_of
from app.models import Event

JPG = ("poster.jpg", b"fake-image-bytes", "image/jpeg")
PNG = ("poster2.png", b"other-image-bytes", "image/png")
TXT = ("notes.txt", b"hello", "text/plain")
MISSING_ID = "00000000-0000-0000-0000-000000000000"


def make_event(db, title="Derby"):
    event = Event(title=title, starts_on=datetime.utcnow().date() + timedelta(days=5))
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def put_poster(client, admin, event_id, file=JPG):
    return client.put(
        f"/admin/events/{event_id}/poster",
        files={"file": file},
        headers=auth(admin.auth_uid),
    )


def listed_poster(client, event_id):
    items = client.get("/events", params={"include_past": "true"}).json()
    return next(item["poster_url"] for item in items if item["id"] == str(event_id))


def test_new_events_have_no_poster(client, db):
    event = make_event(db)
    assert listed_poster(client, event.id) is None


def test_admin_uploads_event_poster(client, db, admin, storage):
    event = make_event(db)
    response = put_poster(client, admin, event.id)
    assert response.status_code == 200
    url = response.json()["poster_url"]
    assert len(storage.uploads) == 1
    assert path_of(url) == storage.uploads[0]
    assert listed_poster(client, event.id) == url


def test_replacing_poster_removes_the_old_file(client, db, admin, storage):
    event = make_event(db)
    first = put_poster(client, admin, event.id, JPG).json()["poster_url"]
    second = put_poster(client, admin, event.id, PNG).json()["poster_url"]
    assert first != second
    assert len(storage.uploads) == 2
    assert path_of(first) in storage.removed
    assert listed_poster(client, event.id) == second


def test_admin_removes_poster(client, db, admin, storage):
    event = make_event(db)
    url = put_poster(client, admin, event.id).json()["poster_url"]
    response = client.delete(f"/admin/events/{event.id}/poster", headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["poster_url"] is None
    assert path_of(url) in storage.removed
    assert listed_poster(client, event.id) is None


def test_deleting_event_removes_its_poster_file(client, db, admin, storage):
    event = make_event(db)
    url = put_poster(client, admin, event.id).json()["poster_url"]
    response = client.delete(f"/admin/events/{event.id}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    assert path_of(url) in storage.removed


def test_non_image_poster_is_rejected(client, db, admin, storage):
    event = make_event(db)
    response = put_poster(client, admin, event.id, TXT)
    assert 400 <= response.status_code < 500
    assert storage.uploads == []
    assert listed_poster(client, event.id) is None


def test_failed_upload_leaves_the_event_unchanged(client, db, admin, storage):
    event = make_event(db)
    storage.fail_upload = True
    response = put_poster(client, admin, event.id)
    assert response.status_code >= 400
    assert listed_poster(client, event.id) is None


def test_fan_cannot_set_a_poster(client, db, fan, storage):
    event = make_event(db)
    response = client.put(
        f"/admin/events/{event.id}/poster",
        files={"file": JPG},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code in (401, 403)
    assert storage.uploads == []


def test_anonymous_cannot_set_a_poster(client, db, storage):
    event = make_event(db)
    response = client.put(f"/admin/events/{event.id}/poster", files={"file": JPG})
    assert response.status_code in (401, 403)
    assert storage.uploads == []


def test_poster_for_missing_event_is_404(client, admin, storage):
    response = put_poster(client, admin, MISSING_ID)
    assert response.status_code == 404
