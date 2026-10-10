from datetime import datetime, timedelta

from helpers import auth, make_post
from app.main import ACCEPTED_REACTIONS
from app.models import Post

EMOJI = sorted(ACCEPTED_REACTIONS)[0]


def add_post(db, admin, caption, likes=0, comments=0, minutes_ago=0, reel=False):
    post = Post(
        admin_id=admin.id,
        caption=caption,
        like_count=likes,
        comment_count=comments,
        is_reel=reel,
        created_at=datetime.utcnow() - timedelta(minutes=minutes_ago),
    )
    db.add(post)
    db.commit()
    return post


def captions(response):
    return [item["caption"] for item in response.json()["items"]]


def test_recent_sort_is_newest_first(client, db, admin):
    add_post(db, admin, "old", minutes_ago=30)
    add_post(db, admin, "new", minutes_ago=1)
    assert captions(client.get("/posts")) == ["new", "old"]


def test_search_is_case_insensitive(client, db, admin):
    add_post(db, admin, "Derby Day")
    add_post(db, admin, "Training")
    response = client.get("/posts", params={"search": "derby"})
    assert captions(response) == ["Derby Day"]
    assert response.json()["total"] == 1


def test_search_longer_than_200_characters_rejected(client):
    response = client.get("/posts", params={"search": "a" * 201})
    assert response.status_code == 422


def test_reels_only_filter(client, db, admin):
    add_post(db, admin, "plain")
    add_post(db, admin, "reel", reel=True)
    assert captions(client.get("/posts", params={"reels_only": "true"})) == ["reel"]
    assert len(client.get("/posts").json()["items"]) == 2


def test_top_sort_ranks_by_likes_plus_comments(client, db, admin):
    add_post(db, admin, "A", likes=2, comments=0)
    add_post(db, admin, "B", likes=1, comments=3)
    add_post(db, admin, "C")
    assert captions(client.get("/posts", params={"sort": "top"})) == ["B", "A", "C"]


def test_pagination_and_validation(client, db, admin):
    for index in range(5):
        add_post(db, admin, f"post {index}", minutes_ago=index)
    page = client.get("/posts", params={"skip": 2, "limit": 2}).json()
    assert page["total"] == 5
    assert len(page["items"]) == 2
    assert client.get("/posts", params={"limit": 0}).status_code == 422
    assert client.get("/posts", params={"limit": 101}).status_code == 422
    assert client.get("/posts", params={"sort": "sideways"}).status_code == 422


def test_feed_flags_the_viewers_own_reaction(client, db, admin, fan, post):
    client.post(f"/posts/{post.id}/reaction", json={"emoji": EMOJI}, headers=auth(fan.auth_uid))
    mine = client.get("/posts", headers=auth(fan.auth_uid)).json()["items"][0]
    assert mine["liked"] is True
    assert mine["my_reaction"] == EMOJI
    assert mine["reactions"] == [{"emoji": EMOJI, "count": 1}]
    anonymous = client.get("/posts").json()["items"][0]
    assert anonymous["liked"] is False
    assert anonymous["my_reaction"] is None


def test_missing_post_is_404(client):
    assert client.get("/posts/00000000-0000-0000-0000-000000000000").status_code == 404


def test_share_page_renders_for_a_post(client, db, admin):
    post = make_post(db, admin, caption="Derby day")
    response = client.get(f"/p/{post.id}")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Derby day" in response.text


def test_share_page_missing_post(client):
    assert client.get("/p/00000000-0000-0000-0000-000000000000").status_code == 404
