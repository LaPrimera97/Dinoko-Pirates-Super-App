import os
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from supabase import create_client, Client
from dotenv import load_dotenv

from app.database import get_db
from app.models import Admin

load_dotenv()

supabase: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_ANON_KEY"),
)

bearer_scheme = HTTPBearer()
optional_bearer_scheme = HTTPBearer(auto_error=False)


def require_auth(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    token = credentials.credentials
    if not token:
        raise HTTPException(status_code=401, detail="Access token required")
    try:
        result = supabase.auth.get_user(token)
        user = result.user
        if not user:
            raise Exception("no user")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return {"user": user, "token": token}


def require_admin(auth=Depends(require_auth), db: Session = Depends(get_db)):
    auth_uid = auth["user"].id
    admin = db.query(Admin).filter(Admin.auth_uid == auth_uid).first()
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return {"user": auth["user"], "admin": admin}


# Like require_auth, but for endpoints that work for both logged-in and
# logged-out callers (e.g. the public feed still wants to know "did *this*
# caller like this post" when a token is present, without requiring one).
# Returns None instead of raising 401 when no token is given or the token
# is invalid/expired -- a bad token here is treated the same as no token,
# never as an error, since the endpoint itself is public either way.
def optional_auth(credentials: HTTPAuthorizationCredentials = Depends(optional_bearer_scheme)):
    if not credentials or not credentials.credentials:
        return None
    try:
        result = supabase.auth.get_user(credentials.credentials)
        user = result.user
        if not user:
            return None
    except Exception:
        return None
    return {"user": user, "token": credentials.credentials}
