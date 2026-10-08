import argparse
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

from app.database import SessionLocal
from app.models import Admin, Post, Status, Comment, Message, CommentReaction

OWNED = (("posts", Post), ("statuses", Status), ("comments", Comment), ("messages", Message))


def main():
    parser = argparse.ArgumentParser(description="Delete an admin account (admins row plus Supabase Auth login).")
    parser.add_argument("username")
    parser.add_argument("--reassign-to", dest="reassign_to", default=None)
    parser.add_argument("--yes", action="store_true")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        admin = db.query(Admin).filter(Admin.username == args.username).first()
        if not admin:
            names = ", ".join(a.username for a in db.query(Admin).all())
            sys.exit(f"No admin named '{args.username}'. Existing admins: {names}")

        others = db.query(Admin).filter(Admin.id != admin.id).all()
        if not others:
            sys.exit("Refusing: this is the last admin account.")

        owned = {label: db.query(model).filter(model.admin_id == admin.id).count() for label, model in OWNED}
        reactions = db.query(CommentReaction).filter(CommentReaction.admin_id == admin.id).count()
        total_owned = sum(owned.values())

        print(f"Admin: {admin.username} (id {admin.id})")
        print(f"Verified badge: {admin.is_verified}")
        print(f"Supabase Auth user: {admin.auth_uid or 'none linked'}")
        for label, count in owned.items():
            print(f"  {label}: {count}")
        print(f"  comment reactions (removed automatically): {reactions}")
        print(f"Other admins: {', '.join(a.username for a in others)}")
        if admin.avatar_url:
            print("Note: this admin has an avatar file in storage that this script does not remove.")

        target = None
        if args.reassign_to:
            target = db.query(Admin).filter(Admin.username == args.reassign_to).first()
            if not target:
                sys.exit(f"No admin named '{args.reassign_to}' to reassign to.")
            if target.id == admin.id:
                sys.exit("Cannot reassign content to the admin being deleted.")

        if total_owned > 0 and not target:
            sys.exit(
                f"Refusing: '{admin.username}' owns {total_owned} item(s). "
                "Delete that content in the app first, or re-run with --reassign-to <username>."
            )

        if target and total_owned > 0:
            print(f"Plan: move {total_owned} item(s) to '{target.username}'.")
        print(f"Plan: delete admin '{admin.username}' and its Supabase Auth login.")

        if not args.yes:
            print("Dry run only. Add --yes to apply.")
            return

        if target:
            for _, model in OWNED:
                db.query(model).filter(model.admin_id == admin.id).update(
                    {model.admin_id: target.id}, synchronize_session=False
                )
        auth_uid = admin.auth_uid
        username = admin.username
        db.delete(admin)
        db.commit()
        print(f"Deleted admin row '{username}'.")

        if auth_uid:
            try:
                client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
                client.auth.admin.delete_user(auth_uid)
                print("Deleted Supabase Auth user.")
            except Exception as e:
                print(f"Admin row removed, but the Auth user was not: {e}")
                print("Remove it by hand in Supabase under Authentication, Users.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
