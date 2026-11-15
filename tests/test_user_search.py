from helpers import auth, make_user
from app.models import User


def search(client, who, q):
    return client.get("/admin/users/search", params={"q": q}, headers=auth(who.auth_uid))


def test_admin_finds_fans_by_part_of_the_username(client, admin, fan, other_fan):
    response = search(client, admin, "fan")
    assert response.status_code == 200
    assert sorted(item["username"] for item in response.json()) == ["fan1", "fan2"]


def test_result_has_the_fields_the_picker_needs(client, admin, fan):
    body = search(client, admin, "fan1").json()
    assert body == [{"user_id": str(fan.id), "username": "fan1", "avatar_url": None}]


def test_names_starting_with_the_text_come_first(client, db, admin):
    make_user(db, "xalpha")
    make_user(db, "alpha_fan")
    names = [item["username"] for item in search(client, admin, "alp").json()]
    assert names == ["alpha_fan", "xalpha"]


def test_search_ignores_case_and_a_leading_at_sign(client, admin, fan):
    assert [i["username"] for i in search(client, admin, "@FAN1").json()] == ["fan1"]


def test_empty_search_returns_nothing(client, admin, fan):
    assert search(client, admin, "").json() == []
    assert search(client, admin, "   ").json() == []


def test_wildcard_characters_are_treated_as_plain_text(client, admin, fan, other_fan):
    assert search(client, admin, "%").json() == []
    assert search(client, admin, "_").json() == []


def test_deleted_accounts_are_hidden(client, db, admin, fan):
    ghost = User(username="deleted_user_abcd1234", email="deleted_abcd1234@deleted.local", auth_uid=None)
    db.add(ghost)
    db.commit()
    assert search(client, admin, "deleted").json() == []


def test_admins_are_never_listed(client, admin, fan):
    assert search(client, admin, "boss").json() == []


def test_results_are_capped_at_twenty(client, db, admin):
    for i in range(25):
        make_user(db, f"bulk{i:02d}")
    assert len(search(client, admin, "bulk").json()) == 20


def test_fans_cannot_search_other_fans(client, fan, other_fan):
    assert search(client, fan, "fan").status_code in (401, 403)


def test_search_requires_login(client):
    assert client.get("/admin/users/search", params={"q": "fan"}).status_code in (401, 403)
