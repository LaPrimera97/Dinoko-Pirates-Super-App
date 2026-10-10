from datetime import datetime, timedelta

from helpers import auth, make_post, make_status, path_of
from app.main import ACCEPTED_REACTIONS
from app.models import Post, PostImage, StatusReaction

JPG = ("pic.jpg", b"fake-image-bytes", "image/jpeg")
MP4 = ("clip.mp4", b"fake-video-bytes", "video/mp4")
TXT = ("notes.txt", b"hello", "text/plain")
EMOJI = sorted(ACCEPTED_REACTIONS)[0]


def new_post(client, admin, file=JPG, **data):
    return client.post("/posts", files={"file": file}, data=data, headers=auth(admin.auth_uid))


def new_status(client, admin, file=JPG, **data):
    return client.post("/statuses", files={"file": file}, data=data, headers=auth(admin.auth_uid))


def test_admin_creates_photo_post(client, db, admin, storage):
    response = new_post(client, admin, caption="  Match day  ")
    assert response.status_code == 201
    body = response.json()
    assert body["caption"] == "Match day"
    assert body["media_type"] == "image"
    assert body["is_reel"] is False
    assert body["admin_username"] == "boss"
    assert body["media_urls"] == [body["media_url"]]
    assert len(storage.uploads) == 1
    assert path_of(body["media_url"]) == storage.uploads[0]


def test_blank_caption_is_stored_as_none(client, db, admin, storage):
    response = new_post(client, admin, caption="   ")
    assert response.status_code == 201
    assert response.json()["caption"] is None


def test_caption_over_2000_characters_rejected(client, db, admin, storage):
    response = new_post(client, admin, caption="a" * 2001)
    assert response.status_code == 400
    assert storage.uploads == []
    assert db.query(Post).count() == 0


def test_admin_creates_video_post(client, db, admin, storage):
    body = new_post(client, admin, file=MP4).json()
    assert body["media_type"] == "video"
    assert body["is_reel"] is False
    assert body["media_urls"] == []


def test_admin_creates_reel(client, db, admin, storage):
    response = new_post(client, admin, file=MP4, is_reel="true")
    assert response.status_code == 201
    assert response.json()["is_reel"] is True


def test_reel_must_be_a_video(client, db, admin, storage):
    response = new_post(client, admin, file=JPG, is_reel="true")
    assert response.status_code == 400
    assert storage.uploads == []
    assert db.query(Post).count() == 0


def test_unsupported_file_type_rejected(client, db, admin, storage):
    response = new_post(client, admin, file=TXT)
    assert response.status_code == 400
    assert storage.uploads == []
    assert db.query(Post).count() == 0


def test_oversized_image_rejected(client, db, admin, storage, monkeypatch):
    monkeypatch.setattr("app.main.MAX_IMAGE_SIZE_BYTES", 10)
    response = new_post(client, admin, file=("big.jpg", b"x" * 11, "image/jpeg"))
    assert response.status_code == 400
    assert storage.uploads == []


def test_oversized_video_rejected(client, db, admin, storage, monkeypatch):
    monkeypatch.setattr("app.main.MAX_VIDEO_SIZE_BYTES", 10)
    response = new_post(client, admin, file=("big.mp4", b"x" * 11, "video/mp4"))
    assert response.status_code == 400
    assert storage.uploads == []


def test_storage_failure_returns_502_and_creates_nothing(client, db, admin, storage):
    storage.fail_upload = True
    response = new_post(client, admin)
    assert response.status_code == 502
    assert db.query(Post).count() == 0


def test_fan_cannot_create_post(client, db, fan, storage):
    response = client.post("/posts", files={"file": JPG}, headers=auth(fan.auth_uid))
    assert response.status_code == 403
    assert storage.uploads == []
    assert db.query(Post).count() == 0


def test_create_post_requires_login(client, storage):
    response = client.post("/posts", files={"file": JPG})
    assert response.status_code in (401, 403)


def test_thumbnail_replaces_and_removes_old_file(client, db, admin, storage):
    video = new_post(client, admin, file=MP4).json()
    url = f"/posts/{video['id']}/thumbnail"
    first = client.post(url, files={"file": JPG}, headers=auth(admin.auth_uid))
    assert first.status_code == 200
    assert path_of(first.json()["thumbnail_url"]) == storage.uploads[1]
    second = client.post(url, files={"file": JPG}, headers=auth(admin.auth_uid))
    assert path_of(second.json()["thumbnail_url"]) == storage.uploads[2]
    assert storage.removed == [storage.uploads[1]]


def test_thumbnail_only_for_video_posts(client, db, admin, storage):
    photo = new_post(client, admin).json()
    response = client.post(f"/posts/{photo['id']}/thumbnail", files={"file": JPG}, headers=auth(admin.auth_uid))
    assert response.status_code == 400


def test_thumbnail_missing_post(client, admin, storage):
    response = client.post(
        "/posts/00000000-0000-0000-0000-000000000000/thumbnail",
        files={"file": JPG},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 404


def test_fan_cannot_set_thumbnail(client, db, admin, fan, storage):
    video = new_post(client, admin, file=MP4).json()
    response = client.post(f"/posts/{video['id']}/thumbnail", files={"file": JPG}, headers=auth(fan.auth_uid))
    assert response.status_code == 403


def test_photo_post_holds_up_to_ten_photos(client, db, admin, storage):
    photo = new_post(client, admin).json()
    url = f"/posts/{photo['id']}/images"
    for count in range(2, 11):
        response = client.post(url, files={"file": JPG}, headers=auth(admin.auth_uid))
        assert response.status_code == 200
        assert len(response.json()["media_urls"]) == count
    extra = client.post(url, files={"file": JPG}, headers=auth(admin.auth_uid))
    assert extra.status_code == 400
    db.expire_all()
    assert db.query(PostImage).count() == 9


def test_extra_photos_not_allowed_on_video_post(client, db, admin, storage):
    video = new_post(client, admin, file=MP4).json()
    response = client.post(f"/posts/{video['id']}/images", files={"file": JPG}, headers=auth(admin.auth_uid))
    assert response.status_code == 400


def test_extra_photos_need_a_cover_photo(client, db, admin, storage):
    empty = make_post(db, admin)
    response = client.post(f"/posts/{empty.id}/images", files={"file": JPG}, headers=auth(admin.auth_uid))
    assert response.status_code == 400


def test_fan_cannot_add_extra_photos(client, db, admin, fan, storage):
    photo = new_post(client, admin).json()
    response = client.post(f"/posts/{photo['id']}/images", files={"file": JPG}, headers=auth(fan.auth_uid))
    assert response.status_code == 403


def test_deleting_photo_post_removes_every_stored_file(client, db, admin, storage):
    photo = new_post(client, admin).json()
    client.post(f"/posts/{photo['id']}/images", files={"file": JPG}, headers=auth(admin.auth_uid))
    assert len(storage.uploads) == 2
    response = client.delete(f"/posts/{photo['id']}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    assert sorted(storage.removed) == sorted(storage.uploads)


def test_deleting_video_post_removes_video_and_thumbnail(client, db, admin, storage):
    video = new_post(client, admin, file=MP4).json()
    client.post(f"/posts/{video['id']}/thumbnail", files={"file": JPG}, headers=auth(admin.auth_uid))
    client.delete(f"/posts/{video['id']}", headers=auth(admin.auth_uid))
    assert sorted(storage.removed) == sorted(storage.uploads)


def test_admin_creates_status_that_expires_in_24_hours(client, db, admin, storage):
    response = new_status(client, admin, caption="  Training tonight  ")
    assert response.status_code == 201
    body = response.json()
    assert body["caption"] == "Training tonight"
    lifetime = datetime.fromisoformat(body["expires_at"]) - datetime.fromisoformat(body["created_at"])
    assert timedelta(hours=23, minutes=59) < lifetime < timedelta(hours=24, minutes=1)
    assert len(storage.uploads) == 1


def test_status_blank_caption_becomes_none(client, db, admin, storage):
    assert new_status(client, admin, caption="  ").json()["caption"] is None


def test_status_caption_over_2000_characters_rejected(client, db, admin, storage):
    response = new_status(client, admin, caption="a" * 2001)
    assert response.status_code == 400
    assert storage.uploads == []


def test_status_must_be_an_image(client, db, admin, storage):
    response = new_status(client, admin, file=MP4)
    assert response.status_code == 400
    assert storage.uploads == []


def test_fan_cannot_create_status(client, db, fan, storage):
    response = client.post("/statuses", files={"file": JPG}, headers=auth(fan.auth_uid))
    assert response.status_code == 403
    assert storage.uploads == []


def test_status_list_hides_expired(client, db, admin):
    active = make_status(db, admin)
    make_status(db, admin, expired=True)
    response = client.get("/statuses")
    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [str(active.id)]


def test_status_list_shows_my_reaction_and_counts(client, db, admin, fan):
    status = make_status(db, admin)
    client.post(f"/statuses/{status.id}/reaction", json={"emoji": EMOJI}, headers=auth(fan.auth_uid))
    mine = client.get("/statuses", headers=auth(fan.auth_uid)).json()[0]
    assert mine["my_reaction"] == EMOJI
    assert mine["reactions"] == [{"emoji": EMOJI, "count": 1}]
    anonymous = client.get("/statuses").json()[0]
    assert anonymous["my_reaction"] is None


def test_admin_deletes_status_file_and_reactions(client, db, admin, fan, storage):
    status = new_status(client, admin).json()
    client.post(f"/statuses/{status['id']}/reaction", json={"emoji": EMOJI}, headers=auth(fan.auth_uid))
    response = client.delete(f"/statuses/{status['id']}", headers=auth(admin.auth_uid))
    assert response.status_code == 204
    assert storage.removed == storage.uploads
    db.expire_all()
    assert db.query(StatusReaction).count() == 0


def test_fan_cannot_delete_status(client, db, admin, fan, storage):
    status = new_status(client, admin).json()
    response = client.delete(f"/statuses/{status['id']}", headers=auth(fan.auth_uid))
    assert response.status_code == 403
    assert storage.removed == []


def test_delete_missing_status(client, admin):
    response = client.delete("/statuses/00000000-0000-0000-0000-000000000000", headers=auth(admin.auth_uid))
    assert response.status_code == 404
