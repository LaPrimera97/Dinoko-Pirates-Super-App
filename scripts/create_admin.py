import argparse
import getpass
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

from app.database import SessionLocal
from app.models import Admin


def main():
    parser = argparse.ArgumentParser(description="Create an admin account (Supabase Auth login plus admins row).")
    parser.add_argument("--email", required=True)
    parser.add_argument("--username", required=True)
    args = parser.parse_args()

    password = getpass.getpass("Password (min 8 chars): ")
    if len(password) < 8:
        sys.exit("Password must be at least 8 characters.")
    if getpass.getpass("Confirm password: ") != password:
        sys.exit("Passwords did not match.")

    db = SessionLocal()
    try:
        if db.query(Admin).filter(Admin.username == args.username).first():
            sys.exit(f"An admin with username '{args.username}' already exists.")

        client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
        created = client.auth.admin.create_user(
            {"email": args.email, "password": password, "email_confirm": True}
        )
        auth_uid = str(created.user.id)

        try:
            db.add(Admin(username=args.username, auth_uid=auth_uid))
            db.commit()
        except Exception:
            db.rollback()
            client.auth.admin.delete_user(auth_uid)
            raise

        print(f"Created admin '{args.username}' ({args.email}).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
