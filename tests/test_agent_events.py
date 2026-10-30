import json

import pytest

from helpers import auth
from app.models import Event, PushToken


class FakeResponse:
    def __init__(self, content):
        self.content = content

    def raise_for_status(self):
        return None

    def json(self):
        return {"choices": [{"message": {"content": self.content}}]}


GOOD_DRAFT = {
    "title": "Home game vs Mamelodi",
    "description": "Kick-off 15:00",
    "location": "Dinoko Pirates Sports Hub",
    "starts_on": "2026-12-05",
    "ends_on": None,
    "announcement": "Home game vs Mamelodi on Saturday at 15:00",
}


@pytest.fixture()
def http(monkeypatch):
    state = {"calls": [], "reply": json.dumps(GOOD_DRAFT)}

    def fake_post(url, **kwargs):
        state["calls"].append((url, kwargs))
        if "openrouter.ai" in url:
            return FakeResponse(state["reply"])
        return FakeResponse("{}")

    monkeypatch.setattr("app.main.httpx.post", fake_post)
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setenv("OPENROUTER_MODEL", "test/model")
    return state


def urls(state):
    return [url for url, _ in state["calls"]]


def test_draft_returns_event_and_writes_nothing(client, db, admin, http):
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "Home game vs Mamelodi on Saturday 3pm at the Sports Hub"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["event"]["title"] == "Home game vs Mamelodi"
    assert body["event"]["starts_on"] == "2026-12-05"
    assert body["announcement"].startswith("Home game")
    assert db.query(Event).count() == 0
    assert not any("exp.host" in u for u in urls(http))


def test_draft_with_unreadable_reply_gives_friendly_error(client, db, admin, http):
    http["reply"] = "sorry, I cannot help with that"
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "something unclear"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 422
    assert "could not work out" in response.json()["detail"]
    assert db.query(Event).count() == 0


def test_draft_with_missing_date_is_rejected(client, db, admin, http):
    http["reply"] = json.dumps({**GOOD_DRAFT, "starts_on": None})
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "a game sometime"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 422


def test_draft_without_key_reports_not_set_up(client, admin, monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_MODEL", raising=False)
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "Home game on Saturday"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 503


def test_confirm_creates_event_and_broadcasts_one_push(client, db, admin, fan, other_fan, http):
    db.add(PushToken(user_id=fan.id, token="ExponentPushToken[aaa]"))
    db.add(PushToken(user_id=other_fan.id, token="ExponentPushToken[bbb]"))
    db.commit()
    response = client.post(
        "/admin/agent/event-confirm",
        json={
            "event": {
                "title": "  Home game vs Mamelodi  ",
                "description": "Kick-off 15:00",
                "location": "Sports Hub",
                "starts_on": "2026-12-05",
                "ends_on": None,
            },
            "announcement": "Home game on Saturday at 15:00",
        },
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 201
    assert response.json()["title"] == "Home game vs Mamelodi"
    assert db.query(Event).count() == 1
    push_calls = [kw for url, kw in http["calls"] if "exp.host" in url]
    assert len(push_calls) == 1
    messages = push_calls[0]["json"]
    assert sorted(m["to"] for m in messages) == ["ExponentPushToken[aaa]", "ExponentPushToken[bbb]"]
    assert all(m["body"] == "Home game on Saturday at 15:00" for m in messages)


def test_confirm_rejects_end_before_start_and_sends_nothing(client, db, admin, http):
    response = client.post(
        "/admin/agent/event-confirm",
        json={
            "event": {"title": "Bad dates", "starts_on": "2026-12-05", "ends_on": "2026-12-01"},
            "announcement": "Bad dates",
        },
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 400
    assert db.query(Event).count() == 0
    assert not any("exp.host" in u for u in urls(http))


def test_fan_cannot_use_draft_or_confirm(client, db, fan, http):
    draft = client.post(
        "/admin/agent/event-draft",
        json={"request": "Home game on Saturday"},
        headers=auth(fan.auth_uid),
    )
    confirm = client.post(
        "/admin/agent/event-confirm",
        json={"event": {"title": "x", "starts_on": "2026-12-05"}, "announcement": "x"},
        headers=auth(fan.auth_uid),
    )
    assert draft.status_code in (401, 403)
    assert confirm.status_code in (401, 403)
    assert db.query(Event).count() == 0
    assert http["calls"] == []

def test_draft_reports_busy_when_model_is_rate_limited(client, db, admin, monkeypatch):
    import httpx

    def fake_post(url, **kwargs):
        return httpx.Response(429, request=httpx.Request("POST", url), text="rate limited")

    monkeypatch.setattr("app.main.httpx.post", fake_post)
    monkeypatch.setattr("time.sleep", lambda seconds: None)
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setenv("OPENROUTER_MODEL", "test/model")
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "Home game on Saturday"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 503
    assert "busy" in response.json()["detail"]
    assert db.query(Event).count() == 0


def test_draft_falls_back_to_next_model(client, db, admin, monkeypatch):
    import httpx

    seen = []

    def fake_post(url, **kwargs):
        model = kwargs["json"]["model"]
        seen.append(model)
        if model == "busy/model:free":
            return httpx.Response(429, request=httpx.Request("POST", url), text="rate limited")
        return FakeResponse(json.dumps(GOOD_DRAFT))

    monkeypatch.setattr("app.main.httpx.post", fake_post)
    monkeypatch.setattr("time.sleep", lambda seconds: None)
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setenv("OPENROUTER_MODEL", "busy/model:free, good/model:free")
    response = client.post(
        "/admin/agent/event-draft",
        json={"request": "Home game on Saturday"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 200
    assert seen == ["busy/model:free", "good/model:free"]
    assert db.query(Event).count() == 0
