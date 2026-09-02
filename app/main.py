import os
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from supabase import create_client, Client
from dotenv import load_dotenv

from app.database import get_db
from app.models import User
from app.auth import require_auth, require_admin

load_dotenv()

supabase: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_ANON_KEY"),
)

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
