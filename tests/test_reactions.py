from helpers import auth, make_comment, make_status
from app.main import ACCEPTED_REACTIONS
from app.models import PostReaction, StatusReaction, CommentReaction

FIRST, SECOND = sorted(ACCEPTED_REACTIONS)[:2]


def test_post_reaction_add_switch_remove(client, db, fan, post):
    url = f"/posts/{post.id}/reaction"
    headers = auth(fan.auth_uid)

    first = client.post(url, json={"emoji": FIRST}, headers=headers)
    assert first.status_code == 200
    assert first.json()["my_reaction"] == FIRST
    assert first.json()["like_count"] == 1

    switched = client.post(url, json={"emoji": SECOND}, headers=headers)
    assert switched.json()["my_reaction"] == SECOND
    assert switched.json()["like_count"] == 1

    removed = client.post(url, json={"emoji": SECOND}, headers=headers)
    assert removed.json()["my_reaction"] is None
    assert removed.json()["like_count"] == 0
    db.expire_all()
    assert db.query(PostReaction).count() == 0


def test_post_reaction_counts_each_fan_once(client, db, fan, other_fan, post):
    url = f"/posts/{post.id}/reaction"
    client.post(url, json={"emoji": FIRST}, headers=auth(fan.auth_uid))
    result = client.post(url, json={"emoji": FIRST}, headers=auth(other_fan.auth_uid))
    assert result.json()["like_count"] == 2


def test_post_reaction_rejects_unknown_emoji(client, db, fan, post):
    response = client.post(f"/posts/{post.id}/reaction", json={"emoji": "not-an-emoji"}, headers=auth(fan.auth_uid))
    assert response.status_code == 400
    db.expire_all()
    assert db.query(PostReaction).count() == 0


def test_post_reaction_unknown_post(client, fan):
    response = client.post(
        "/posts/00000000-0000-0000-0000-000000000000/reaction",
        json={"emoji": FIRST},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code == 404


def test_admin_cannot_react_to_post(client, db, admin, post):
    response = client.post(f"/posts/{post.id}/reaction", json={"emoji": FIRST}, headers=auth(admin.auth_uid))
    assert response.status_code in (403, 404)
    db.expire_all()
    assert db.query(PostReaction).count() == 0


def test_post_reaction_requires_login(client, post):
    response = client.post(f"/posts/{post.id}/reaction", json={"emoji": FIRST})
    assert response.status_code in (401, 403)


def test_status_reaction_add_and_remove(client, db, admin, fan):
    status = make_status(db, admin)
    url = f"/statuses/{status.id}/reaction"
    added = client.post(url, json={"emoji": FIRST}, headers=auth(fan.auth_uid))
    assert added.status_code == 200
    assert added.json()["my_reaction"] == FIRST
    removed = client.post(url, json={"emoji": FIRST}, headers=auth(fan.auth_uid))
    assert removed.json()["my_reaction"] is None
    db.expire_all()
    assert db.query(StatusReaction).count() == 0


def test_admin_cannot_react_to_status(client, db, admin):
    status = make_status(db, admin)
    response = client.post(f"/statuses/{status.id}/reaction", json={"emoji": FIRST}, headers=auth(admin.auth_uid))
    assert response.status_code in (403, 404)
    db.expire_all()
    assert db.query(StatusReaction).count() == 0


def test_cannot_react_to_expired_status(client, db, admin, fan):
    status = make_status(db, admin, expired=True)
    response = client.post(f"/statuses/{status.id}/reaction", json={"emoji": FIRST}, headers=auth(fan.auth_uid))
    assert response.status_code == 404
    db.expire_all()
    assert db.query(StatusReaction).count() == 0


def test_comment_reaction_toggle_and_switch(client, db, fan, post):
    comment = make_comment(db, post, fan)
    url = f"/comments/{comment.id}/reaction"
    headers = auth(fan.auth_uid)
    assert client.post(url, json={"emoji": FIRST}, headers=headers).json()["my_reaction"] == FIRST
    assert client.post(url, json={"emoji": SECOND}, headers=headers).json()["my_reaction"] == SECOND
    assert client.post(url, json={"emoji": SECOND}, headers=headers).json()["my_reaction"] is None
    db.expire_all()
    assert db.query(CommentReaction).count() == 0


def test_admin_can_react_to_comment(client, db, admin, fan, post):
    comment = make_comment(db, post, fan)
    response = client.post(f"/comments/{comment.id}/reaction", json={"emoji": FIRST}, headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["my_reaction"] == FIRST
    db.expire_all()
    row = db.query(CommentReaction).one()
    assert row.admin_id == admin.id
    assert row.user_id is None


def test_comment_reaction_rejects_unknown_emoji(client, db, fan, post):
    comment = make_comment(db, post, fan)
    response = client.post(f"/comments/{comment.id}/reaction", json={"emoji": "nope"}, headers=auth(fan.auth_uid))
    assert response.status_code == 400


def test_cannot_react_to_deleted_comment(client, db, fan, post):
    comment = make_comment(db, post, fan)
    comment.is_deleted = True
    db.commit()
    response = client.post(f"/comments/{comment.id}/reaction", json={"emoji": FIRST}, headers=auth(fan.auth_uid))
    assert response.status_code == 404
