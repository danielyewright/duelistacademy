#!/usr/bin/env python3
"""Explicit migrations and sample seeding on the configured development server."""
import argparse
import json
from pathlib import Path
import sys

API_ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["migrate", "seed", "check"])
    args = parser.parse_args()
    if args.command in {"migrate", "check"}:
        from alembic import command
        from alembic.config import Config
        config = Config(str(API_ROOT / "alembic.ini"))
        command.upgrade(config, "head") if args.command == "migrate" else command.check(config)
    else:
        from sqlalchemy.orm import Session
        from database import get_engine
        from seed import seed_content
        with Session(get_engine()) as db, db.begin():
            result = seed_content(db)
        print(json.dumps(result))


if __name__ == "__main__":
    from sqlalchemy.exc import SQLAlchemyError
    try:
        main()
    except (RuntimeError, ValueError, OSError, SQLAlchemyError):
        print("Database command failed. Check DATABASE_URL and the configured server; credentials are not printed.", file=sys.stderr)
        raise SystemExit(1)
