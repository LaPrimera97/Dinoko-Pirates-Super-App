from app.models import User, Admin, Post, Comment, Like, Message


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def make_user(db, name):
    user = User(username=name, email=f"{name}@test.local", auth_uid=f"uid-{name}")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_admin(db, name):
    admin = Admin(username=name, auth_uid=f"uid-{name}")
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def make_post(db, admin, caption="Test post"):
    post = Post(admin_id=admin.id, caption=caption)
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


def make_comment(db, post, user, content="Nice one"):
    comment = Comment(post_id=post.id, user_id=user.id, content=content)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


def make_like(db, post, user):
    like = Like(post_id=post.id, user_id=user.id)
    db.add(like)
    db.commit()
    return like


def make_message(db, user, sender, admin=None, content="Hello"):
    message = Message(
        user_id=user.id,
        admin_id=admin.id if admin else None,
        sender=sender,
        content=content,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


def make_status(db, admin, expired=False):
    from datetime import datetime, timedelta
    from app.models import Status
    status = Status(admin_id=admin.id, media_url="http://test.local/s.jpg")
    if expired:
        status.expires_at = datetime.utcnow() - timedelta(hours=1)
    db.add(status)
    db.commit()
    db.refresh(status)
    return status


def post_comment(client, token, post, content="Nice one", parent=None):
    body = {"content": content}
    if parent:
        body["parent_comment_id"] = str(parent)
    return client.post(f"/posts/{post.id}/comments", json=body, headers=auth(token))


def at(db, row, when):
    row.created_at = when
    db.commit()


def path_of(url):
    return url.split("/post-media/", 1)[1]
