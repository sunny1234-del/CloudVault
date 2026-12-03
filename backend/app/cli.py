"""Small command line tools. Run them from the ``backend`` folder.

Create (or promote) an administrator:
    python -m app.cli create-admin --email you@example.com --name "Your Name"

Delete items that have been in Trash longer than the retention period:
    python -m app.cli purge-trash
"""

import argparse
import getpass
import sys

from sqlalchemy import select

import app.models  # noqa: F401  (registers every table)
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.services import settings_service, trash_service


def create_admin(email: str, name: str, password: str | None) -> int:
    email = email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None:
            user.role = "admin"
            user.is_active = True
            db.commit()
            print(f"Existing user {email} is now an active admin.")
            return 0

        if password is None:
            password = getpass.getpass("Password for the new admin (min 8 characters): ")
            if password != getpass.getpass("Repeat password: "):
                print("Passwords do not match.", file=sys.stderr)
                return 1
        if len(password) < 8:
            print("Password must be at least 8 characters long.", file=sys.stderr)
            return 1

        config = settings_service.get_effective(db)
        db.add(
            User(
                email=email,
                full_name=name,
                password_hash=hash_password(password),
                role="admin",
                is_active=True,
                storage_quota_bytes=config.default_quota_bytes,
                storage_used_bytes=0,
            )
        )
        db.commit()
        print(f"Admin {email} created.")
        return 0


def purge_trash() -> int:
    with SessionLocal() as db:
        removed = trash_service.purge_expired(db)
    print(f"Removed {removed} expired file(s) from Trash.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="CloudVault tools")
    commands = parser.add_subparsers(dest="command", required=True)

    admin = commands.add_parser("create-admin", help="Create an admin or promote an existing user")
    admin.add_argument("--email", required=True)
    admin.add_argument("--name", default="Administrator")
    admin.add_argument(
        "--password",
        default=None,
        help="Optional. If omitted you are asked for it (safer: not saved in shell history).",
    )

    commands.add_parser("purge-trash", help="Delete expired items from Trash")

    args = parser.parse_args()
    if args.command == "create-admin":
        return create_admin(args.email, args.name, args.password)
    return purge_trash()


if __name__ == "__main__":
    raise SystemExit(main())
