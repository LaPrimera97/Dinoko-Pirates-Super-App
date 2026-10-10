from helpers import auth, make_message
from app.main import ACCEPTED_REACTIONS
from app.models import MessageClear

EMOJI = sorted(ACCEPTED_REACTIONS)[0]


def test_fan_reacts_in_own_thread(client, db, fan, admin):
    message = make_message(db, fan, "admin", admin=admin, content="Reply")
    response = client.post(f"/messages/{message.id}/reaction", data={"emoji": EMOJI}, headers=auth(fan.auth_uid))
    assert response.status_code == 200
    assert response.json()["user_reaction"] == EMOJI
    assert response.json()["admin_reaction"] is None


def test_admin_reaction_uses_its_own_slot(client, db, fan, admin):
    message = make_message(db, fan, "user")
    response = client.post(f"/messages/{message.id}/reaction", data={"emoji": EMOJI}, headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["admin_reaction"] == EMOJI
    assert response.json()["user_reaction"] is None


def test_empty_emoji_clears_reaction(client, db, fan):
    message = make_message(db, fan, "user")
    headers = auth(fan.auth_uid)
    client.post(f"/messages/{message.id}/reaction", data={"emoji": EMOJI}, headers=headers)
    cleared = client.post(f"/messages/{message.id}/reaction", data={"emoji": ""}, headers=headers)
    assert cleared.status_code == 200
    assert cleared.json()["user_reaction"] is None


def test_fan_cannot_react_in_another_fans_thread(client, db, fan, other_fan):
    message = make_message(db, other_fan, "user")
    response = client.post(f"/messages/{message.id}/reaction", data={"emoji": EMOJI}, headers=auth(fan.auth_uid))
    assert response.status_code == 403
    db.expire_all()
    db.refresh(message)
    assert message.user_reaction is None


def test_overlong_reaction_is_rejected(client, db, fan):
    message = make_message(db, fan, "user")
    response = client.post(f"/messages/{message.id}/reaction", data={"emoji": "x" * 40}, headers=auth(fan.auth_uid))
    assert response.status_code == 400


def test_reaction_on_missing_message(client, fan):
    response = client.post(
        "/messages/00000000-0000-0000-0000-000000000000/reaction",
        data={"emoji": EMOJI},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code == 404


def test_fan_clear_hides_thread_only_for_fan(client, db, fan, admin):
    make_message(db, fan, "user", content="one")
    make_message(db, fan, "admin", admin=admin, content="two")

    cleared = client.post("/messages/clear", headers=auth(fan.auth_uid))
    assert cleared.status_code == 200
    assert cleared.json() == {"cleared": True}

    fan_view = client.get("/messages", headers=auth(fan.auth_uid))
    assert fan_view.status_code == 200
    assert fan_view.json()["items"] == []

    admin_view = client.get(f"/messages/{fan.id}", headers=auth(admin.auth_uid))
    assert admin_view.status_code == 200
    assert admin_view.json()["total"] == 2

    db.expire_all()
    row = db.query(MessageClear).one()
    assert row.viewer == "user"
    assert row.user_id == fan.id


def test_admin_clear_hides_thread_only_for_admin(client, db, fan, admin):
    make_message(db, fan, "user", content="one")

    cleared = client.post("/messages/clear", data={"user_id": str(fan.id)}, headers=auth(admin.auth_uid))
    assert cleared.status_code == 200

    admin_view = client.get(f"/messages/{fan.id}", headers=auth(admin.auth_uid))
    assert admin_view.json()["items"] == []

    fan_view = client.get("/messages", headers=auth(fan.auth_uid))
    assert fan_view.json()["total"] == 1

    db.expire_all()
    assert db.query(MessageClear).one().viewer == "admin"


def test_admin_clear_requires_user_id(client, admin):
    response = client.post("/messages/clear", headers=auth(admin.auth_uid))
    assert response.status_code == 400


def test_admin_clear_unknown_user(client, admin):
    response = client.post(
        "/messages/clear",
        data={"user_id": "00000000-0000-0000-0000-000000000000"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 404


def test_clear_requires_login(client):
    response = client.post("/messages/clear")
    assert response.status_code in (401, 403)
