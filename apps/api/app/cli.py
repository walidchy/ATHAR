"""Small operator commands:  python -m app.cli <command>"""

from __future__ import annotations

import argparse
import getpass
import json
import sys

from sqlalchemy import select

#: Seconds a quiet connection stays open. The web app keeps its connections to the API for the next request, and never
#: closes one itself. With the five seconds uvicorn gives, a request that left just as one was being closed was lost,
#: and the visitor got an error.
KEEP_ALIVE = 3600


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="ATHAR operator commands")
    sub = parser.add_subparsers(dest="command", required=True)
    serve = sub.add_parser("serve", help="start the API")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8010)
    serve.add_argument("--log-level", default=None, help="critical | error | warning | info | debug")
    sub.add_parser("migrate", help="bring the database schema up to date")
    sub.add_parser("load-content", help="load the content/ folder (crafts, lessons, workshops)")
    sub.add_parser("reindex", help="rebuild the search index and the knowledge graphs")
    sub.add_parser("evaluate", help="measure search quality on the hand-written question set")
    sub.add_parser("doctor", help="say what is installed and what is missing")
    fetch = sub.add_parser("fetch-speech-model", help="download the speech model once (about 150 MB for 'base')")
    fetch.add_argument("--size", default=None, help="tiny | base | small | medium (default: STT_MODEL)")
    admin = sub.add_parser("create-admin", help="create an administrator account")
    admin.add_argument("email")
    admin.add_argument("--name", default="Administrator")
    args = parser.parse_args()

    if args.command == "serve":
        import uvicorn

        listen = {"host": args.host, "port": args.port, "log_level": args.log_level}
        uvicorn.run("app.main:app", **listen, timeout_keep_alive=KEEP_ALIVE)
        return 0

    from app.core.config import get_settings
    from app.core.database import SessionLocal, migrate

    settings = get_settings()
    if args.command == "fetch-speech-model":
        from pathlib import Path

        from faster_whisper.utils import download_model

        size = args.size or settings.stt_model
        root = Path(settings.stt_model_dir).resolve() if settings.stt_model_dir else settings.storage_path / "models"
        target = root / f"whisper-{size}"
        print(f"Downloading Systran/faster-whisper-{size} to {target} …")
        download_model(size, output_dir=str(target))
        print("Done." + ("" if size == settings.stt_model else f" Set STT_MODEL={size} to use it."))
        return 0

    migrate()
    with SessionLocal() as db:
        if args.command == "migrate":
            print("Schema is up to date.")
        elif args.command == "load-content":
            from app.services.content import load_content

            print(f"{len(load_content(db))} entries updated.")
        elif args.command == "reindex":
            from app.models.entities import Craft
            from app.services.graph import rebuild_graph
            from app.services.retrieval.index import index_status, refresh_embeddings, reindex_all

            reindex_all(db)
            for craft in db.scalars(select(Craft)):
                rebuild_graph(db, craft)
            db.commit()
            while refresh_embeddings(db, limit=48):
                db.commit()
                print(".", end="", flush=True)
            db.commit()
            print("\n" + json.dumps(index_status(db), indent=1))
        elif args.command == "evaluate":
            from app.services.evaluation.runner import run_evaluation

            report = run_evaluation(db)
            print(json.dumps({k: report[k] for k in ("embedder", "overall", "by_language")}, indent=1))
            for miss in report["misses"]:
                print("  miss:", json.dumps(miss, ensure_ascii=False))
        elif args.command == "doctor":
            from app.services.media import speech
            from app.services.retrieval.index import index_status
            from app.services.tutor import engine_info

            print(
                json.dumps(
                    {
                        "database": db.get_bind().dialect.name,
                        "storage": str(settings.storage_path),
                        "speech_model": speech.is_ready(),
                        "engines": engine_info(),
                        "index": index_status(db),
                        "mail": bool(settings.smtp_host),
                    },
                    indent=1,
                )
            )
        elif args.command == "create-admin":
            from app.core.security import hash_password
            from app.models.entities import Role, User, UserProfile
            from app.services.content import seed_roles

            seed_roles(db)
            email = args.email.lower()
            if db.scalar(select(User.id).where(User.email == email)):
                print("An account already uses this address.", file=sys.stderr)
                return 1
            password = getpass.getpass("Password (10 characters or more): ")
            if len(password) < 10 or password != getpass.getpass("Again: "):
                print("Passwords are too short or do not match.", file=sys.stderr)
                return 1
            user = User(email=email, full_name=args.name, password_hash=hash_password(password), email_verified=True)
            user.roles = list(db.scalars(select(Role).where(Role.name.in_(("admin", "reviewer", "learner")))))
            user.profile = UserProfile()
            db.add(user)
            db.commit()
            print(f"Administrator {email} created.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    raise SystemExit(main())
