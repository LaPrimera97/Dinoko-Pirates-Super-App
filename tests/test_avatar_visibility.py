from helpers import auth, make_message, post_comment

AVATAR = "http://storage.test/public/post-media/avatars/fan.jpg"
ADMIN_AVATAR = "http://storage.test/public/post-media/avatars/boss.jpg"


def set_avatar(db, row, url):
    row.avatar_url = url
    db.commit()


def test_new_fan_comment_carries_the_fans_avatar(client, db, fan, post):
    set_avatar(db, fan, AVATAR)
    body = post_comment(client, fan.auth_uid, post).json()
    assert body["author_avatar_url"] == AVATAR


def test_new_comment_without_a_photo_has_no_avatar(client, db, fan, post):
    body = post_comment(client, fan.auth_uid, post).json()
    assert body["author_avatar_url"] is None


def test_new_admin_comment_carries_the_admins_avatar(client, db, admin, post):
    set_avatar(db, admin, ADMIN_AVATAR)
    body = post_comment(client, admin.auth_uid, post, content="Welcome").json()
    assert body["author_avatar_url"] == ADMIN_AVATAR


def test_comment_list_carries_avatars_for_fans_and_admin(client, db, admin, fan, other_fan, post):
    set_avatar(db, fan, AVATAR)
    set_avatar(db, admin, ADMIN_AVATAR)
    post_comment(client, fan.auth_uid, post, content="with photo")
    post_comment(client, other_fan.auth_uid, post, content="no photo")
    post_comment(client, admin.auth_uid, post, content="from admin")
    response = client.get(f"/posts/{post.id}/comments", headers=auth(fan.auth_uid))
    assert response.status_code == 200
    by_content = {c["content"]: c for c in response.json()["items"]}
    assert by_content["with photo"]["author_avatar_url"] == AVATAR
    assert by_content["no photo"]["author_avatar_url"] is None
    assert by_content["from admin"]["author_avatar_url"] == ADMIN_AVATAR


def test_replies_carry_avatars_too(client, db, fan, other_fan, post):
    parent = post_comment(client, other_fan.auth_uid, post, content="top").json()
    set_avatar(db, fan, AVATAR)
    post_comment(client, fan.auth_uid, post, content="reply", parent=parent["id"])
    items = client.get(f"/posts/{post.id}/comments", headers=auth(fan.auth_uid)).json()["items"]
    assert items[0]["replies"][0]["author_avatar_url"] == AVATAR


def test_admin_threads_include_the_fans_avatar(client, db, admin, fan, other_fan):
    set_avatar(db, fan, AVATAR)
    make_message(db, fan, "user", content="hi")
    make_message(db, other_fan, "user", content="yo")
    rows = {
        row["username"]: row
        for row in client.get("/admin/threads", headers=auth(admin.auth_uid)).json()
    }
    assert rows["fan1"]["avatar_url"] == AVATAR
    assert rows["fan2"]["avatar_url"] is None
