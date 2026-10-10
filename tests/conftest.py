import os
from types import SimpleNamespace

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SUPABASE_URL"] = "http://localhost:54321"
os.environ["SUPABASE_ANON_KEY"] = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.dummy"
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.dummy"

import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import database
from app import models
from app.database import Base, get_db
from app.main import app, limiter
from app.auth import require_auth, optional_auth

assert database.DATABASE_URL.startswith("sqlite"), "Tests must never run against a real database"

test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def enable_foreign_keys(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def identity_from_request(request: Request):
    header = request.headers.get("authorization", "")
    token = header.removeprefix("Bearer ").strip()
    if not token:
        return None
    return {
        "user": SimpleNamespace(id=token, email=f"{token}@test.local"),
        "token": token,
    }


def fake_require_auth(request: Request):
    identity = identity_from_request(request)
    if identity is None:
        raise HTTPException(status_code=401, detail="Access token required")
    return identity


def fake_optional_auth(request: Request):
    return identity_from_request(request)


def override_get_db():
    session = TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def db():
    Base.metadata.create_all(test_engine)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(test_engine)


@pytest.fixture()
def client(db):
    limiter.enabled = False
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[require_auth] = fake_require_auth
    app.dependency_overrides[optional_auth] = fake_optional_auth
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def fan(db):
    from helpers import make_user
    return make_user(db, "fan1")


@pytest.fixture()
def other_fan(db):
    from helpers import make_user
    return make_user(db, "fan2")


@pytest.fixture()
def admin(db):
    from helpers import make_admin
    return make_admin(db, "boss")


@pytest.fixture()
def post(db, admin):
    from helpers import make_post
    return make_post(db, admin)


class FakeBucket:
    def __init__(self, store):
        self.store = store

    def upload(self, path, contents, options=None):
        if self.store.fail_upload:
            raise Exception("storage down")
        self.store.uploads.append(path)

    def get_public_url(self, path):
        return f"http://storage.test/public/post-media/{path}"

    def remove(self, paths):
        self.store.removed.extend(paths)


class FakeStorage:
    def __init__(self, store):
        self.store = store

    def from_(self, bucket):
        return FakeBucket(self.store)


class FakeAuthAdmin:
    def __init__(self, store):
        self.store = store

    def delete_user(self, uid):
        if self.store.fail_auth_delete:
            raise Exception("auth down")
        self.store.deleted_auth_users.append(uid)


class FakeStore:
    def __init__(self):
        self.uploads = []
        self.removed = []
        self.deleted_auth_users = []
        self.fail_upload = False
        self.fail_auth_delete = False
        self.client = SimpleNamespace(
            storage=FakeStorage(self),
            auth=SimpleNamespace(admin=FakeAuthAdmin(self)),
        )


@pytest.fixture()
def storage(monkeypatch):
    store = FakeStore()
    monkeypatch.setattr("app.main.supabase_admin", store.client)
    return store
