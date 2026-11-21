from types import SimpleNamespace

from helpers import auth


class FakeAdmin:
    def __init__(self, fail=False):
        self.calls = []
        self.fail = fail

    def update_user_by_id(self, uid, attrs):
        if self.fail:
            raise Exception("auth down")
        self.calls.append((uid, attrs))


def install(monkeypatch, correct=True, fail=False):
    admin = FakeAdmin(fail)
    monkeypatch.setattr("app.main.supabase_admin", SimpleNamespace(auth=SimpleNamespace(admin=admin)))
    monkeypatch.setattr("app.main._password_is_correct", lambda email, password: correct)
    return admin


def change(client, uid, current="old-password-1", new="new-password-1"):
    return client.post(
        "/users/me/password",
        json={"current_password": current, "new_password": new},
        headers=auth(uid),
    )


def test_requires_login(client):
    response = client.post(
        "/users/me/password",
        json={"current_password": "a", "new_password": "bbbbbbbb"},
    )
    assert response.status_code == 401


def test_changes_the_password(client, fan, monkeypatch):
    uid = fan.auth_uid
    admin = install(monkeypatch)
    assert change(client, uid).status_code == 204
    assert admin.calls == [(uid, {"password": "new-password-1"})]


def test_wrong_current_password_is_rejected_without_logging_out(client, fan, monkeypatch):
    uid = fan.auth_uid
    admin = install(monkeypatch, correct=False)
    response = change(client, uid)
    assert response.status_code == 400
    assert "incorrect" in response.json()["detail"]
    assert admin.calls == []


def test_same_password_is_rejected(client, fan, monkeypatch):
    uid = fan.auth_uid
    admin = install(monkeypatch)
    response = change(client, uid, current="same-password-1", new="same-password-1")
    assert response.status_code == 400
    assert admin.calls == []


def test_short_new_password_is_rejected(client, fan, monkeypatch):
    uid = fan.auth_uid
    admin = install(monkeypatch)
    assert change(client, uid, new="short").status_code == 422
    assert admin.calls == []


def test_update_failure_returns_400(client, fan, monkeypatch):
    uid = fan.auth_uid
    install(monkeypatch, fail=True)
    assert change(client, uid).status_code == 400
