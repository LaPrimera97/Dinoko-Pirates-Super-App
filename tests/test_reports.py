from helpers import auth, make_comment
from app.models import Report


def report_post(client, token, post, reason="Spam"):
    return client.post(f"/posts/{post.id}/report", json={"reason": reason}, headers=auth(token))


def report_comment(client, token, comment, reason="Rude"):
    return client.post(f"/comments/{comment.id}/report", json={"reason": reason}, headers=auth(token))


def test_fan_reports_post(client, db, fan, post):
    response = report_post(client, fan.auth_uid, post)
    assert response.status_code == 201
    assert response.json()["status"] == "pending"
    db.expire_all()
    row = db.query(Report).one()
    assert row.post_id == post.id
    assert row.comment_id is None
    assert row.reporter_user_id == fan.id
    assert row.reason == "Spam"


def test_report_reason_is_optional(client, db, fan, post):
    response = client.post(f"/posts/{post.id}/report", json={}, headers=auth(fan.auth_uid))
    assert response.status_code == 201


def test_report_reason_over_500_characters_rejected(client, db, fan, post):
    response = report_post(client, fan.auth_uid, post, reason="x" * 501)
    assert response.status_code == 422
    db.expire_all()
    assert db.query(Report).count() == 0


def test_report_missing_post(client, fan):
    response = client.post(
        "/posts/00000000-0000-0000-0000-000000000000/report",
        json={"reason": "Spam"},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code == 404


def test_admin_cannot_report(client, db, admin, post):
    response = report_post(client, admin.auth_uid, post)
    assert response.status_code in (403, 404)
    db.expire_all()
    assert db.query(Report).count() == 0


def test_report_requires_login(client, post):
    response = client.post(f"/posts/{post.id}/report", json={"reason": "Spam"})
    assert response.status_code in (401, 403)


def test_fan_reports_comment(client, db, fan, other_fan, post):
    comment = make_comment(db, post, other_fan, content="something rude")
    response = report_comment(client, fan.auth_uid, comment)
    assert response.status_code == 201
    db.expire_all()
    row = db.query(Report).one()
    assert row.comment_id == comment.id
    assert row.post_id is None


def test_report_missing_comment(client, fan):
    response = client.post(
        "/comments/00000000-0000-0000-0000-000000000000/report",
        json={"reason": "Rude"},
        headers=auth(fan.auth_uid),
    )
    assert response.status_code == 404


def test_admin_queue_lists_pending_reports_with_previews(client, db, admin, fan, other_fan, post):
    comment = make_comment(db, post, other_fan, content="something rude")
    report_post(client, fan.auth_uid, post)
    report_comment(client, fan.auth_uid, comment)

    response = client.get("/admin/reports", headers=auth(admin.auth_uid))
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 2
    by_type = {item["target_type"]: item for item in data["items"]}
    assert by_type["post"]["target_id"] == str(post.id)
    assert by_type["post"]["preview"] == "Test post"
    assert by_type["post"]["reporter_username"] == "fan1"
    assert by_type["comment"]["target_id"] == str(comment.id)
    assert by_type["comment"]["preview"] == "something rude"


def test_fan_cannot_open_admin_queue(client, fan):
    response = client.get("/admin/reports", headers=auth(fan.auth_uid))
    assert response.status_code == 403


def test_admin_queue_requires_login(client):
    response = client.get("/admin/reports")
    assert response.status_code in (401, 403)


def test_admin_queue_rejects_unknown_status_filter(client, admin):
    response = client.get("/admin/reports", params={"status": "nonsense"}, headers=auth(admin.auth_uid))
    assert response.status_code == 422


def test_admin_queue_paginates(client, db, admin, fan, post):
    report_post(client, fan.auth_uid, post, reason="one")
    report_post(client, fan.auth_uid, post, reason="two")
    report_post(client, fan.auth_uid, post, reason="three")
    page = client.get("/admin/reports", params={"limit": 2, "skip": 0}, headers=auth(admin.auth_uid)).json()
    assert page["total"] == 3
    assert len(page["items"]) == 2


def test_dismiss_moves_report_out_of_pending(client, db, admin, fan, post):
    report_id = report_post(client, fan.auth_uid, post).json()["id"]
    response = client.patch(f"/admin/reports/{report_id}", json={"status": "dismissed"}, headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["status"] == "dismissed"

    pending = client.get("/admin/reports", headers=auth(admin.auth_uid)).json()
    assert pending["total"] == 0
    dismissed = client.get("/admin/reports", params={"status": "dismissed"}, headers=auth(admin.auth_uid)).json()
    assert dismissed["total"] == 1


def test_resolve_report(client, db, admin, fan, post):
    report_id = report_post(client, fan.auth_uid, post).json()["id"]
    response = client.patch(f"/admin/reports/{report_id}", json={"status": "resolved"}, headers=auth(admin.auth_uid))
    assert response.status_code == 200
    assert response.json()["status"] == "resolved"


def test_report_status_cannot_go_back_to_pending(client, db, admin, fan, post):
    report_id = report_post(client, fan.auth_uid, post).json()["id"]
    response = client.patch(f"/admin/reports/{report_id}", json={"status": "pending"}, headers=auth(admin.auth_uid))
    assert response.status_code == 422


def test_update_missing_report(client, admin):
    response = client.patch(
        "/admin/reports/00000000-0000-0000-0000-000000000000",
        json={"status": "resolved"},
        headers=auth(admin.auth_uid),
    )
    assert response.status_code == 404


def test_fan_cannot_update_report(client, db, fan, post):
    report_id = report_post(client, fan.auth_uid, post).json()["id"]
    response = client.patch(f"/admin/reports/{report_id}", json={"status": "resolved"}, headers=auth(fan.auth_uid))
    assert response.status_code == 403
    db.expire_all()
    assert db.query(Report).one().status == "pending"


def test_deleting_a_post_removes_its_reports(client, db, admin, fan, post):
    report_post(client, fan.auth_uid, post)
    comment = make_comment(db, post, fan)
    report_comment(client, fan.auth_uid, comment)
    assert client.delete(f"/posts/{post.id}", headers=auth(admin.auth_uid)).status_code == 204
    db.expire_all()
    assert db.query(Report).count() == 0
