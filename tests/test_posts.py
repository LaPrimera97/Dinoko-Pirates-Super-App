from helpers import auth, make_comment, make_like
from app.models import Post, Comment, Like


def test_admin_deletes_post_and_children_go_with_it(client, db, admin, fan, post):
    make_comment(db, post, fan)
    make_like(db, post, fan)
    response = client.delete(f"/posts/{post.id}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    db.expire_all()
    assert db.query(Post).count() == 0
    assert db.query(Comment).count() == 0
    assert db.query(Like).count() == 0


def test_fan_cannot_delete_post(client, db, fan, post):
    response = client.delete(f"/posts/{post.id}", headers=auth(fan.auth_uid))
    assert response.status_code == 403
    db.expire_all()
    assert db.query(Post).count() == 1


def test_delete_post_requires_login(client, db, post):
    response = client.delete(f"/posts/{post.id}")
    assert response.status_code in (401, 403)
    db.expire_all()
    assert db.query(Post).count() == 1


def test_public_feed_lists_post(client, post):
    response = client.get("/posts")
    assert response.status_code == 200
    assert str(post.id) in response.text


def test_single_post_is_public(client, post):
    response = client.get(f"/posts/{post.id}")
    assert response.status_code == 200
    assert response.json()["caption"] == "Test post"
