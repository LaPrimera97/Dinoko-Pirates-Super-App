from helpers import auth, make_comment, make_post
from app.models import Comment


def post_comment(client, token, post, content="Nice one", parent=None):
    body = {"content": content}
    if parent:
        body["parent_comment_id"] = str(parent)
    return client.post(f"/posts/{post.id}/comments", json=body, headers=auth(token))


def comment_count(db, post):
    db.expire_all()
    db.refresh(post)
    return post.comment_count


def test_fan_comments_and_count_goes_up(client, db, fan, post):
    response = post_comment(client, fan.auth_uid, post)
    assert response.status_code == 201
    body = response.json()
    assert body["author_type"] == "user"
    assert body["author_username"] == "fan1"
    assert body["content"] == "Nice one"
    assert body["is_deleted"] is False
    assert comment_count(db, post) == 1


def test_admin_comments_as_admin(client, db, admin, post):
    response = post_comment(client, admin.auth_uid, post, content="Welcome")
    assert response.status_code == 201
    assert response.json()["author_type"] == "admin"
    assert response.json()["author_username"] == "boss"


def test_comment_rejects_empty_and_whitespace(client, db, fan, post):
    assert post_comment(client, fan.auth_uid, post, content="").status_code == 422
    assert post_comment(client, fan.auth_uid, post, content="     ").status_code == 422
    assert comment_count(db, post) == 0


def test_comment_rejects_over_2000_characters(client, db, fan, post):
    response = post_comment(client, fan.auth_uid, post, content="a" * 2001)
    assert response.status_code == 422
    assert comment_count(db, post) == 0


def test_comment_on_missing_post(client, fan):
    response = client.post(
        "/posts/00000000-0000-0000-0000-000000000000/comments",
        json={"content": "hello"},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code == 404


def test_comment_requires_login(client, post):
    response = client.post(f"/posts/{post.id}/comments", json={"content": "hello"})
    assert response.status_code in (401, 403)


def test_account_without_profile_cannot_comment(client, post):
    response = post_comment(client, "ghost-uid", post)
    assert response.status_code == 404


def test_reply_must_belong_to_same_post(client, db, admin, fan, post):
    other_post = make_post(db, admin, caption="Another post")
    elsewhere = make_comment(db, other_post, fan)
    response = post_comment(client, fan.auth_uid, post, parent=elsewhere.id)
    assert response.status_code == 404


def test_comment_tree_nests_replies(client, db, admin, fan, other_fan, post):
    top = post_comment(client, fan.auth_uid, post, content="top").json()
    reply = post_comment(client, other_fan.auth_uid, post, content="reply", parent=top["id"]).json()
    post_comment(client, admin.auth_uid, post, content="deep reply", parent=reply["id"])

    listing = client.get(f"/posts/{post.id}/comments")
    assert listing.status_code == 200
    data = listing.json()
    assert data["total"] == 1
    top_node = data["items"][0]
    assert top_node["content"] == "top"
    assert len(top_node["replies"]) == 1
    assert top_node["replies"][0]["content"] == "reply"
    assert top_node["replies"][0]["replies"][0]["content"] == "deep reply"
    assert comment_count(db, post) == 3


def test_comment_list_paginates_by_thread(client, db, fan, post):
    first = post_comment(client, fan.auth_uid, post, content="first").json()
    post_comment(client, fan.auth_uid, post, content="second")
    post_comment(client, fan.auth_uid, post, content="first reply", parent=first["id"])

    page = client.get(f"/posts/{post.id}/comments", params={"limit": 1, "offset": 0}).json()
    assert page["total"] == 2
    assert len(page["items"]) == 1
    assert page["items"][0]["content"] == "first"
    assert len(page["items"][0]["replies"]) == 1
    next_page = client.get(f"/posts/{post.id}/comments", params={"limit": 1, "offset": 1}).json()
    assert next_page["items"][0]["content"] == "second"


def test_comment_list_unknown_post(client):
    response = client.get("/posts/00000000-0000-0000-0000-000000000000/comments")
    assert response.status_code == 404


def test_owner_deletes_own_comment_softly(client, db, fan, post):
    created = post_comment(client, fan.auth_uid, post, content="oops").json()
    response = client.delete(f"/comments/{created['id']}", headers=auth(fan.auth_uid))
    assert response.status_code == 204

    db.expire_all()
    row = db.query(Comment).one()
    assert row.is_deleted is True
    assert row.content == ""
    assert comment_count(db, post) == 0

    listing = client.get(f"/posts/{post.id}/comments").json()
    assert listing["items"][0]["content"] == "[deleted]"
    assert listing["items"][0]["is_deleted"] is True


def test_deleting_twice_only_lowers_count_once(client, db, fan, other_fan, post):
    first = post_comment(client, fan.auth_uid, post).json()
    post_comment(client, other_fan.auth_uid, post)
    client.delete(f"/comments/{first['id']}", headers=auth(fan.auth_uid))
    client.delete(f"/comments/{first['id']}", headers=auth(fan.auth_uid))
    assert comment_count(db, post) == 1


def test_deleted_parent_keeps_its_replies(client, db, fan, other_fan, post):
    top = post_comment(client, fan.auth_uid, post, content="top").json()
    post_comment(client, other_fan.auth_uid, post, content="kept reply", parent=top["id"])
    client.delete(f"/comments/{top['id']}", headers=auth(fan.auth_uid))

    node = client.get(f"/posts/{post.id}/comments").json()["items"][0]
    assert node["content"] == "[deleted]"
    assert node["replies"][0]["content"] == "kept reply"


def test_fan_cannot_delete_another_fans_comment(client, db, fan, other_fan, post):
    created = post_comment(client, other_fan.auth_uid, post).json()
    response = client.delete(f"/comments/{created['id']}", headers=auth(fan.auth_uid))
    assert response.status_code == 403
    db.expire_all()
    assert db.query(Comment).one().is_deleted is False


def test_admin_can_delete_any_comment(client, db, admin, fan, post):
    created = post_comment(client, fan.auth_uid, post).json()
    response = client.delete(f"/comments/{created['id']}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    db.expire_all()
    assert db.query(Comment).one().is_deleted is True


def test_delete_missing_comment(client, fan):
    response = client.delete("/comments/00000000-0000-0000-0000-000000000000", headers=auth(fan.auth_uid))
    assert response.status_code == 404


def test_delete_comment_requires_login(client, db, fan, post):
    comment = make_comment(db, post, fan)
    response = client.delete(f"/comments/{comment.id}")
    assert response.status_code in (401, 403)
    db.expire_all()
    assert db.query(Comment).one().is_deleted is False


def test_admin_reply_pushes_to_the_fan_who_was_replied_to(client, db, admin, fan, post, monkeypatch):
    calls = []
    monkeypatch.setattr("app.main._send_push_notification", lambda *args, **kwargs: calls.append(args))
    top = post_comment(client, fan.auth_uid, post, content="question").json()
    assert calls == []
    post_comment(client, admin.auth_uid, post, content="answer", parent=top["id"])
    assert len(calls) == 1
    assert calls[0][1] == fan.id


def test_fan_reply_to_admin_sends_no_push(client, db, admin, fan, post, monkeypatch):
    calls = []
    monkeypatch.setattr("app.main._send_push_notification", lambda *args, **kwargs: calls.append(args))
    top = post_comment(client, admin.auth_uid, post, content="announcement").json()
    post_comment(client, fan.auth_uid, post, content="thanks", parent=top["id"])
    assert calls == []
