"""The API for the browser tests of ``apps/web``, on an empty database.

    python -m tests.serve 8010 http://127.0.0.1:3010

It always works in the same folder of the system's temporary files and empties it first: a run starts from
the content of the repository and the demo accounts, with nothing left of the run before. Nothing here
reaches the network, whatever the ``.env`` of this machine says: the films have the picture of ATHAR's own
shared links for a still.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

import uvicorn

from app.cli import KEEP_ALIVE

STILL = Path(__file__).resolve().parents[2] / "web" / "src" / "app" / "opengraph-image.jpg"


def main(port: int, site: str) -> None:
    folder = Path(tempfile.gettempdir()) / "athar-browser-tests"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    os.environ.update(
        APP_ENV="test",
        DATABASE_URL=f"sqlite:///{(folder / 'athar.db').as_posix()}",
        STORAGE_ROOT=str(folder / "storage"),
        FRONTEND_URL=site,
        CORS_ORIGINS=site,
        AI_EMBEDDING_PROVIDER="local",
        AI_LLM_PROVIDER="local",
        AI_STT_PROVIDER="none",
        SEED_DEMO_ACCOUNTS="true",
        SMTP_HOST="",
        YOUTUBE_API_KEY="",
    )
    from app.services import youtube  # only now: its settings are read from what was just set

    youtube.still = lambda video_id, size: STILL.read_bytes()
    uvicorn.run("app.main:app", host="127.0.0.1", port=port, log_level="warning", timeout_keep_alive=KEEP_ALIVE)


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2])
