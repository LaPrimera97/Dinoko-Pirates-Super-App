def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_admin_dashboard_requires_login(client):
    response = client.get("/admin/dashboard")
    assert response.status_code == 401


def test_admin_dashboard_rejects_non_admin(client):
    response = client.get("/admin/dashboard", headers={"Authorization": "Bearer someone"})
    assert response.status_code == 403
