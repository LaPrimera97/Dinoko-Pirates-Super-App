import os
import uuid
from datetime import datetime
from typing import Optional, List

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from supabase import create_client, Client
from dotenv import load_dotenv

from app.database import get_db
from app.models import User, Admin, Post, Like, Comment, Status
from app.auth import require_auth, require_admin

load_dotenv()

supabase: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_ANON_KEY"),
)

# Separate client using the service role key, used only for server-side
# storage writes (bypasses storage RLS). Never expose this key to clients.
supabase_admin: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_SERVICE_ROLE_KEY"),
)

POST_MEDIA_BUCKET = "post-media"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024  # 8MB

app = FastAPI(title="Dinoko Pirates Super App")


@app.get("/health")
def health():
    return {"status": "ok"}


class SignupBody(BaseModel):
    email: str
    password: str
    username: str


class LoginBody(BaseModel):
    email: str
    password: str


@app.post("/auth/signup", status_code=201)
def signup(body: SignupBody, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.username == body.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")

    try:
        result = supabase.auth.sign_up({"email": body.email, "password": body.password})
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not result.user:
        raise HTTPException(status_code=400, detail="Signup failed")

    new_user = User(
        username=body.username,
        email=body.email,
        auth_uid=result.user.id,
    )
    db.add(new_user)
    db.commit()

    return {"user_id": str(new_user.id), "username": new_user.username}


@app.post("/auth/login")
def login(body: LoginBody):
    try:
        result = supabase.auth.sign_in_with_password(
            {"email": body.email, "password": body.password}
        )
        return {
            "access_token": result.session.access_token,
            "refresh_token": result.session.refresh_token,
        }
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid login credentials")


@app.post("/auth/logout", status_code=204)
def logout(auth=Depends(require_auth)):
    try:
        supabase.auth.sign_out()
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    return


@app.get("/protected/profile")
def profile(auth=Depends(require_auth)):
    user = auth["user"]
    return {"id": user.id, "email": user.email, "created_at": user.created_at}


@app.get("/admin/dashboard")
def admin_dashboard(auth=Depends(require_admin)):
    return {"message": f"Welcome, admin {auth['admin'].username}"}


# Resolves the Supabase Auth user (from require_auth) down to our local
# `users` table row. Anywhere a fan action needs a local users.id (likes,
# comments, messages) should depend on this, not on auth["user"].id directly
# -- that's the Supabase Auth UID, a different value from our local User.id.
def get_current_local_user(
    auth=Depends(require_auth),
    db: Session = Depends(get_db),
) -> User:
    user = db.query(User).filter(User.auth_uid == auth["user"].id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User profile not found")
    return user


# Resolves the caller to either an admin or a local fan user, for actions
# either can perform (like commenting as "the brand" vs. as a fan).
def resolve_comment_author(
    auth=Depends(require_auth),
    db: Session = Depends(get_db),
) -> dict:
    auth_uid = auth["user"].id
    admin = db.query(Admin).filter(Admin.auth_uid == auth_uid).first()
    if admin:
        return {"kind": "admin", "id": admin.id, "username": admin.username}
    user = db.query(User).filter(User.auth_uid == auth_uid).first()
    if user:
        return {"kind": "user", "id": user.id, "username": user.username}
    raise HTTPException(status_code=404, detail="Profile not found for this account")


# ---------- Media upload helper (shared by Posts and Statuses) ----------

def _upload_post_image(file: UploadFile) -> str:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type '{file.content_type}'. Allowed: jpeg, png, webp.",
        )

    contents = file.file.read()
    if len(contents) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 8MB limit.")

    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg"
    path = f"{uuid.uuid4()}.{ext}"

    try:
        supabase_admin.storage.from_(POST_MEDIA_BUCKET).upload(
            path, contents, {"content-type": file.content_type}
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Image upload failed: {e}")

    public_url = supabase_admin.storage.from_(POST_MEDIA_BUCKET).get_public_url(path)
    return public_url, path


# ---------- Posts ----------

class PostOut(BaseModel):
    id: uuid.UUID
    admin_id: uuid.UUID
    caption: Optional[str]
    media_url: Optional[str]
    like_count: int
    comment_count: int

    class Config:
        from_attributes = True


@app.post("/posts", response_model=PostOut, status_code=201)
def create_post(
    caption: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    auth=Depends(require_admin),
):
    media_url, _ = _upload_post_image(file)

    post = Post(
        admin_id=auth["admin"].id,
        caption=caption,
        media_url=media_url,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@app.get("/posts", response_model=List[PostOut])
def list_posts(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return (
        db.query(Post)
        .order_by(Post.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@app.get("/posts/{post_id}", response_model=PostOut)
def get_post(post_id: uuid.UUID, db: Session = Depends(get_db)):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post


@app.delete("/posts/{post_id}", status_code=204)
def delete_post(
    post_id: uuid.UUID,
    db: Session = Depends(get_db),
    auth=Depends(require_admin),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    db.query(Like).filter(Like.post_id == post_id).delete()
    db.query(Comment).filter(Comment.post_id == post_id).delete()

    db.delete(post)
    db.commit()
    return


# ---------- Likes ----------

class LikeToggleOut(BaseModel):
    liked: bool
    like_count: int


@app.post("/posts/{post_id}/like", response_model=LikeToggleOut)
def toggle_like(
    post_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_local_user),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    existing = (
        db.query(Like)
        .filter(Like.post_id == post_id, Like.user_id == current_user.id)
        .first()
    )

    if existing:
        db.delete(existing)
        post.like_count = max((post.like_count or 0) - 1, 0)
        liked = False
    else:
        db.add(Like(post_id=post_id, user_id=current_user.id))
        post.like_count = (post.like_count or 0) + 1
        liked = True

    db.commit()
    db.refresh(post)
    return {"liked": liked, "like_count": post.like_count}


# ---------- Comments ----------

class CommentCreate(BaseModel):
    content: str
    parent_comment_id: Optional[uuid.UUID] = None


class CommentOut(BaseModel):
    id: uuid.UUID
    post_id: uuid.UUID
    parent_comment_id: Optional[uuid.UUID]
    author_type: str
    author_username: str
    content: str
    is_deleted: bool
    created_at: datetime
    replies: List["CommentOut"] = []

    class Config:
        from_attributes = True


CommentOut.model_rebuild()


@app.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=201)
def create_comment(
    post_id: uuid.UUID,
    body: CommentCreate,
    db: Session = Depends(get_db),
    actor: dict = Depends(resolve_comment_author),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    if body.parent_comment_id:
        parent = (
            db.query(Comment)
            .filter(Comment.id == body.parent_comment_id, Comment.post_id == post_id)
            .first()
        )
        if not parent:
            raise HTTPException(status_code=404, detail="Parent comment not found on this post")

    comment = Comment(
        post_id=post_id,
        parent_comment_id=body.parent_comment_id,
        user_id=actor["id"] if actor["kind"] == "user" else None,
        admin_id=actor["id"] if actor["kind"] == "admin" else None,
        content=body.content,
    )
    db.add(comment)
    post.comment_count = (post.comment_count or 0) + 1
    db.commit()
    db.refresh(comment)

    return CommentOut(
        id=comment.id,
        post_id=comment.post_id,
        parent_comment_id=comment.parent_comment_id,
        author_type=actor["kind"],
        author_username=actor["username"],
        content=comment.content,
        is_deleted=comment.is_deleted,
        created_at=comment.created_at,
        replies=[],
    )


def _build_comment_tree(comments: List[Comment], db: Session) -> List[CommentOut]:
    user_ids = {c.user_id for c in comments if c.user_id}
    admin_ids = {c.admin_id for c in comments if c.admin_id}

    usernames_by_user_id = (
        {u.id: u.username for u in db.query(User).filter(User.id.in_(user_ids)).all()}
        if user_ids else {}
    )
    usernames_by_admin_id = (
        {a.id: a.username for a in db.query(Admin).filter(Admin.id.in_(admin_ids)).all()}
        if admin_ids else {}
    )

    children_by_parent: dict = {}
    for c in comments:
        children_by_parent.setdefault(c.parent_comment_id, []).append(c)

    def build(c: Comment) -> CommentOut:
        if c.user_id:
            author_type = "user"
            author_username = usernames_by_user_id.get(c.user_id, "unknown")
        else:
            author_type = "admin"
            author_username = usernames_by_admin_id.get(c.admin_id, "unknown")

        child_nodes = sorted(
            children_by_parent.get(c.id, []), key=lambda x: x.created_at
        )
        return CommentOut(
            id=c.id,
            post_id=c.post_id,
            parent_comment_id=c.parent_comment_id,
            author_type=author_type,
            author_username=author_username,
            content="[deleted]" if c.is_deleted else c.content,
            is_deleted=c.is_deleted,
            created_at=c.created_at,
            replies=[build(child) for child in child_nodes],
        )

    top_level = sorted(children_by_parent.get(None, []), key=lambda x: x.created_at)
    return [build(c) for c in top_level]


@app.get("/posts/{post_id}/comments", response_model=List[CommentOut])
def list_comments(post_id: uuid.UUID, db: Session = Depends(get_db)):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    comments = db.query(Comment).filter(Comment.post_id == post_id).all()
    return _build_comment_tree(comments, db)


@app.delete("/comments/{comment_id}", status_code=204)
def delete_comment(
    comment_id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: dict = Depends(resolve_comment_author),
):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    is_owner = (
        (actor["kind"] == "user" and comment.user_id == actor["id"])
        or (actor["kind"] == "admin" and comment.admin_id == actor["id"])
    )
    if not (is_owner or actor["kind"] == "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to delete this comment")

    if not comment.is_deleted:
        comment.is_deleted = True
        comment.content = ""
        post = db.query(Post).filter(Post.id == comment.post_id).first()
        if post:
            post.comment_count = max((post.comment_count or 0) - 1, 0)

    db.commit()
    return


# ---------- Statuses ----------

class StatusOut(BaseModel):
    id: uuid.UUID
    admin_id: uuid.UUID
    media_url: str
    caption: Optional[str]
    created_at: datetime
    expires_at: datetime

    class Config:
        from_attributes = True


@app.post("/statuses", response_model=StatusOut, status_code=201)
def create_status(
    caption: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    auth=Depends(require_admin),
):
    media_url, _ = _upload_post_image(file)

    status = Status(
        admin_id=auth["admin"].id,
        media_url=media_url,
        caption=caption,
    )
    db.add(status)
    db.commit()
    db.refresh(status)
    return status


@app.get("/statuses", response_model=List[StatusOut])
def list_statuses(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    return (
        db.query(Status)
        .filter(Status.expires_at > now)
        .order_by(Status.created_at.desc())
        .all()
    )


@app.delete("/statuses/{status_id}", status_code=204)
def delete_status(
    status_id: uuid.UUID,
    db: Session = Depends(get_db),
    auth=Depends(require_admin),
):
    status = db.query(Status).filter(Status.id == status_id).first()
    if not status:
        raise HTTPException(status_code=404, detail="Status not found")

    db.delete(status)
    db.commit()
    return
