import argparse
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from app.database import SessionLocal
from app.models import Admin


def main():
    parser = argparse.ArgumentParser(description="Toggle an admin's verified badge.")
    parser.add_argument("--username", required=True)
    parser.add_argument("--verified", choices=["true", "false"], required=True)
    args = parser.parse_args()

    db = SessionLocal()
    try:
        admin = db.query(Admin).filter(Admin.username == args.username).first()
        if not admin:
            sys.exit(f"No admin found with username '{args.username}'.")
        admin.is_verified = args.verified == "true"
        db.commit()
        print(f"'{args.username}' is_verified set to {admin.is_verified}.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
