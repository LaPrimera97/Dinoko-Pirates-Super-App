import pytest

from helpers import auth, make_admin, path_of
from app.models import Message, MessageImage

JPG = ("pic.jpg", b"fake-image-bytes", "image/jpeg")
PDF = ("doc.pdf", b"%PDF-fake", "application/pdf")
MP3 = ("note.mp3", b"fake-audio", "audio/mpeg")
MP4 = ("clip.mp4", b"fake-video", "video/mp4")
TXT = ("notes.txt", b"hello", "text/plain")


def send(client, who, content=None, file=None, user_id=None):
    data = {}
    if content is not None:
        data["content"] = content
    if user_id is not None:
        data["user_id"] = str(user_id)
    files = {"file": file} if file else None
    return client.post("/messages", data=data, files=files, headers=auth(who.auth_uid))


def add_image(client, who, message_id, file=JPG):
    return client.post(f"/messages/{message_id}/images", files={"file": file}, headers=auth(who.auth_uid))


def set_thumbnail(client, who, message_id, file=JPG):
    return client.post(f"/messages/{message_id}/thumbnail", files={"file": file}, headers=auth(who.auth_uid))


def record_pushes(monkeypatch):
    calls = []
    monkeypatch.setattr("app.main._send_push_notification", lambda *args, **kwargs: calls.append(args))
    return calls


def test_fan_sends_text_to_own_thread(client, db, fan, storage):
    response = send(client, fan, content="  hello  ")
    assert response.status_code == 201
    body = response.json()
    assert body["content"] == "hello"
    assert body["sender"] == "user"
    assert body["user_id"] == str(fan.id)
    assert body["admin_id"] is None
    assert body["media_url"] is None
    assert storage.uploads == []


def test_fan_cannot_aim_a_message_at_someone_elses_thread(client, db, fan, other_fan, storage):
    response = send(client, fan, content="hi", user_id=other_fan.id)
    assert response.status_code == 201
    assert response.json()["user_id"] == str(fan.id)
    db.expire_all()
    assert db.query(Message).filter(Message.user_id == other_fan.id).count() == 0


@pytest.mark.parametrize("content", ["", "   "])
def test_empty_message_without_file_is_rejected(client, db, fan, storage, content):
    response = send(client, fan, content=content)
    assert response.status_code == 400
    db.expire_all()
    assert db.query(Message).count() == 0


def test_message_over_5000_characters_rejected(client, db, fan, storage):
    response = send(client, fan, content="a" * 5001)
    assert response.status_code == 400
    db.expire_all()
    assert db.query(Message).count() == 0


def test_message_of_exactly_5000_characters_is_accepted(client, db, fan, storage):
    assert send(client, fan, content="a" * 5000).status_code == 201


@pytest.mark.parametrize(
    "file,label",
    [(JPG, "image"), (PDF, "pdf"), (MP3, "voice"), (MP4, "video")],
)
def test_attachment_types_are_labelled(client, db, fan, storage, file, label):
    response = send(client, fan, file=file)
    assert response.status_code == 201
    body = response.json()
    assert body["media_type"] == label
    assert body["content"] is None
    assert len(storage.uploads) == 1
    assert path_of(body["media_url"]) == storage.uploads[0]
    expected_urls = [body["media_url"]] if label == "image" else []
    assert body["media_urls"] == expected_urls


def test_text_and_file_can_travel_together(client, db, fan, storage):
    body = send(client, fan, content="look at this", file=JPG).json()
    assert body["content"] == "look at this"
    assert body["media_type"] == "image"


def test_unsupported_attachment_type_rejected(client, db, fan, storage):
    response = send(client, fan, file=TXT)
    assert response.status_code == 400
    assert storage.uploads == []
    db.expire_all()
    assert db.query(Message).count() == 0


def test_oversized_attachment_rejected(client, db, fan, storage, monkeypatch):
    monkeypatch.setattr("app.main.MAX_MESSAGE_MEDIA_SIZE_BYTES", 10)
    response = send(client, fan, file=("big.pdf", b"x" * 11, "application/pdf"))
    assert response.status_code == 400
    assert storage.uploads == []
    db.expire_all()
    assert db.query(Message).count() == 0


def test_storage_failure_creates_no_message(client, db, fan, storage):
    storage.fail_upload = True
    response = send(client, fan, file=JPG)
    assert response.status_code == 502
    db.expire_all()
    assert db.query(Message).count() == 0


def test_send_requires_login(client, storage):
    response = client.post("/messages", data={"content": "hi"})
    assert response.status_code in (401, 403)


def test_account_without_profile_cannot_send(client, storage):
    response = client.post("/messages", data={"content": "hi"}, headers=auth("ghost-uid"))
    assert response.status_code == 404


def test_sent_message_shows_up_in_the_thread(client, db, fan, storage):
    send(client, fan, content="first")
    thread = client.get("/messages", headers=auth(fan.auth_uid)).json()
    assert thread["total"] == 1
    assert thread["items"][0]["content"] == "first"


def test_admin_sends_to_a_fan(client, db, admin, fan, storage):
    response = send(client, admin, content="Welcome", user_id=fan.id)
    assert response.status_code == 201
    body = response.json()
    assert body["sender"] == "admin"
    assert body["admin_id"] == str(admin.id)
    assert body["user_id"] == str(fan.id)


def test_admin_message_needs_a_user_id(client, db, admin, storage):
    response = send(client, admin, content="Welcome")
    assert response.status_code == 400
    db.expire_all()
    assert db.query(Message).count() == 0


def test_admin_message_to_unknown_user(client, db, admin, storage):
    response = send(client, admin, content="Welcome", user_id="00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404
    db.expire_all()
    assert db.query(Message).count() == 0


@pytest.mark.xfail(
    strict=True,
    reason="send_message uploads the file before checking the admin's user_id, leaving an orphaned file",
)
def test_rejected_admin_message_without_user_id_leaves_no_upload(client, db, admin, storage):
    response = send(client, admin, file=JPG)
    assert response.status_code == 400
    assert storage.uploads == []


@pytest.mark.xfail(
    strict=True,
    reason="send_message uploads the file before checking the target user exists, leaving an orphaned file",
)
def test_rejected_admin_message_to_unknown_user_leaves_no_upload(client, db, admin, storage):
    response = send(client, admin, file=JPG, user_id="00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404
    assert storage.uploads == []


def test_admin_message_pushes_to_the_fan(client, db, admin, fan, storage, monkeypatch):
    calls = record_pushes(monkeypatch)
    send(client, admin, content="hello", user_id=fan.id)
    assert len(calls) == 1
    assert calls[0][1] == fan.id
    assert calls[0][2] == "New message from Dinoko Pirates"
    assert calls[0][3] == "hello"


def test_admin_attachment_only_push_preview(client, db, admin, fan, storage, monkeypatch):
    calls = record_pushes(monkeypatch)
    send(client, admin, file=JPG, user_id=fan.id)
    assert calls[0][3] == "Sent an attachment"


def test_long_push_preview_is_trimmed_to_100_characters(client, db, admin, fan, storage, monkeypatch):
    calls = record_pushes(monkeypatch)
    send(client, admin, content="a" * 150, user_id=fan.id)
    assert calls[0][3] == "a" * 97 + "..."
    assert len(calls[0][3]) == 100


def test_fan_message_sends_no_push(client, db, fan, storage, monkeypatch):
    calls = record_pushes(monkeypatch)
    send(client, fan, content="hi")
    assert calls == []


def test_fan_adds_photos_up_to_ten(client, db, fan, storage):
    message = send(client, fan, file=JPG).json()
    for count in range(2, 11):
        response = add_image(client, fan, message["id"])
        assert response.status_code == 200
        assert len(response.json()["media_urls"]) == count
    assert add_image(client, fan, message["id"]).status_code == 400
    db.expire_all()
    assert db.query(MessageImage).count() == 9


def test_thread_lists_all_photos_of_a_message(client, db, fan, storage):
    message = send(client, fan, file=JPG).json()
    add_image(client, fan, message["id"])
    item = client.get("/messages", headers=auth(fan.auth_uid)).json()["items"][0]
    assert len(item["media_urls"]) == 2


def test_extra_photos_only_on_photo_messages(client, db, fan, storage):
    text = send(client, fan, content="no photo here").json()
    assert add_image(client, fan, text["id"]).status_code == 400
    pdf = send(client, fan, file=PDF).json()
    assert add_image(client, fan, pdf["id"]).status_code == 400


def test_extra_photo_must_be_an_image(client, db, fan, storage):
    message = send(client, fan, file=JPG).json()
    assert add_image(client, fan, message["id"], file=PDF).status_code == 400
    assert add_image(client, fan, message["id"], file=MP4).status_code == 400


def test_fan_cannot_add_photos_to_other_peoples_messages(client, db, admin, fan, other_fan, storage):
    theirs = send(client, other_fan, file=JPG).json()
    assert add_image(client, fan, theirs["id"]).status_code == 403
    from_admin = send(client, admin, file=JPG, user_id=fan.id).json()
    assert add_image(client, fan, from_admin["id"]).status_code == 403


def test_admin_adds_photos_to_own_messages_only(client, db, admin, fan, storage):
    own = send(client, admin, file=JPG, user_id=fan.id).json()
    response = add_image(client, admin, own["id"])
    assert response.status_code == 200
    assert len(response.json()["media_urls"]) == 2
    fans = send(client, fan, file=JPG).json()
    assert add_image(client, admin, fans["id"]).status_code == 403


def test_add_photo_to_missing_message(client, fan, storage):
    assert add_image(client, fan, "00000000-0000-0000-0000-000000000000").status_code == 404


def test_fan_sets_and_replaces_video_thumbnail(client, db, fan, storage):
    video = send(client, fan, file=MP4).json()
    first = set_thumbnail(client, fan, video["id"])
    assert first.status_code == 200
    assert path_of(first.json()["thumbnail_url"]) == storage.uploads[1]
    second = set_thumbnail(client, fan, video["id"])
    assert path_of(second.json()["thumbnail_url"]) == storage.uploads[2]
    assert storage.removed == [storage.uploads[1]]


def test_thumbnail_only_for_video_messages(client, db, fan, storage):
    photo = send(client, fan, file=JPG).json()
    assert set_thumbnail(client, fan, photo["id"]).status_code == 400


def test_thumbnail_must_be_an_image(client, db, fan, storage):
    video = send(client, fan, file=MP4).json()
    assert set_thumbnail(client, fan, video["id"], file=MP4).status_code == 400


def test_thumbnail_belongs_to_the_sender(client, db, admin, fan, other_fan, storage):
    fans_video = send(client, fan, file=MP4).json()
    assert set_thumbnail(client, other_fan, fans_video["id"]).status_code == 403
    assert set_thumbnail(client, admin, fans_video["id"]).status_code == 403

    admins_video = send(client, admin, file=MP4, user_id=fan.id).json()
    assert set_thumbnail(client, fan, admins_video["id"]).status_code == 403
    second_admin = make_admin(db, "boss2")
    assert set_thumbnail(client, second_admin, admins_video["id"]).status_code == 403
    assert set_thumbnail(client, admin, admins_video["id"]).status_code == 200


def test_thumbnail_on_missing_message(client, fan, storage):
    assert set_thumbnail(client, fan, "00000000-0000-0000-0000-000000000000").status_code == 404


def test_deleting_a_photo_message_removes_every_file(client, db, fan, storage):
    message = send(client, fan, file=JPG).json()
    add_image(client, fan, message["id"])
    assert len(storage.uploads) == 2
    assert client.delete(f"/messages/{message['id']}", headers=auth(fan.auth_uid)).status_code == 204
    assert sorted(storage.removed) == sorted(storage.uploads)
    db.expire_all()
    assert db.query(Message).count() == 0
    assert db.query(MessageImage).count() == 0


def test_deleting_a_video_message_removes_video_and_thumbnail(client, db, fan, storage):
    video = send(client, fan, file=MP4).json()
    set_thumbnail(client, fan, video["id"])
    client.delete(f"/messages/{video['id']}", headers=auth(fan.auth_uid))
    assert sorted(storage.removed) == sorted(storage.uploads)
