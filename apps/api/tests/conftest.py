"""Every test talks to the real application: real database, real files, real ffmpeg.

The only things switched off are the ones that need a network or a large model:
the built-in embedder is used and the speech model is optional.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(tempfile.mkdtemp(prefix="athar-tests-"))
# SQLite by default. To run the same suite on PostgreSQL, point ATHAR_TEST_DATABASE_URL at an
# EMPTY database whose name ends in "_test": its tables are dropped before the run.
DATABASE = os.environ.get("ATHAR_TEST_DATABASE_URL") or f"sqlite:///{(ROOT / 'test.db').as_posix()}"
if not DATABASE.startswith("sqlite") and not DATABASE.rsplit("/", 1)[-1].split("?")[0].endswith("_test"):
    raise SystemExit("ATHAR_TEST_DATABASE_URL must name a database ending in _test: the tests erase it.")
os.environ.update(
    APP_ENV="test",
    DATABASE_URL=DATABASE,
    STORAGE_ROOT=str(ROOT / "storage"),
    AI_EMBEDDING_PROVIDER="local",
    AI_LLM_PROVIDER="local",
    WORKER_ENABLED="false",  # tests run queued jobs themselves, in order
    SEED_DEMO_ACCOUNTS="true",
    LOG_LEVEL="WARNING",
    FRONTEND_URL="http://localhost:3000",
    SMTP_HOST="",
    YOUTUBE_API_KEY="",
)

# the speech model is large: reuse the one of the development install when it is there
_models = Path(__file__).resolve().parents[1] / "storage" / "models"
if _models.is_dir():
    os.environ["STT_MODEL_DIR"] = str(_models)

import imageio_ffmpeg  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.core.security import rate_limiter  # noqa: E402
from app.main import app  # noqa: E402
from app.services.content import DEMO_ACCOUNTS  # noqa: E402
from app.services.ingestion import pipeline  # noqa: E402
from app.services.ingestion.worker import worker  # noqa: E402

API = "/api/v1"
PASSWORDS = {email: password for email, password, _name, _roles in DEMO_ACCOUNTS}


@pytest.fixture(scope="session", autouse=True)
def _application():
    if not DATABASE.startswith("sqlite"):
        from sqlalchemy import text

        from app.core.database import engine

        with engine.begin() as connection:
            connection.execute(text("DROP SCHEMA public CASCADE"))
            connection.execute(text("CREATE SCHEMA public"))
    with TestClient(app):  # runs migrations and loads the content folder once
        yield
    shutil.rmtree(ROOT, ignore_errors=True)


@pytest.fixture(autouse=True)
def _fresh_limits():
    rate_limiter.reset()


def sign_in(email: str, password: str | None = None) -> TestClient:
    client = TestClient(app)
    response = client.post(f"{API}/auth/login", json={"email": email, "password": password or PASSWORDS[email]})
    assert response.status_code == 200, response.text
    return client


@pytest.fixture()
def visitor() -> TestClient:
    return TestClient(app)


@pytest.fixture(scope="session")
def learner(_application) -> TestClient:
    return sign_in("learner@athar.example")


@pytest.fixture(scope="session")
def artisan(_application) -> TestClient:
    return sign_in("artisan@athar.example")


@pytest.fixture(scope="session")
def reviewer(_application) -> TestClient:
    return sign_in("reviewer@athar.example")


@pytest.fixture(scope="session")
def admin(_application) -> TestClient:
    return sign_in("admin@athar.example")


_counter = iter(range(1, 10_000))


def new_account(name: str = "Test Person", artisan: bool = False, language: str = "en") -> tuple[TestClient, dict]:
    """A brand-new account with its own session."""
    client = TestClient(app)
    email = f"person{next(_counter)}@tests.example"
    response = client.post(
        f"{API}/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": "a-long-passphrase-42",
            "language": language,
            "is_artisan": artisan,
        },
    )
    assert response.status_code == 201, response.text
    return client, response.json() | {"password": "a-long-passphrase-42"}


@pytest.fixture()
def db():
    with SessionLocal() as session:
        yield session


def run_jobs() -> int:
    """What the background worker does, done here so a test can look at each result."""
    ran = 0
    while job_id := worker.claim():
        with SessionLocal() as session:
            pipeline.run_job(session, job_id)
        ran += 1
    return ran


# ----------------------------------------------------------------- recordings

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SHOTS = ("0xA65C39", "0x27594D", "0xE8CBA1")


def make_video(
    path: Path, seconds_per_shot: int = 7, shots: tuple[str, ...] = SHOTS, audio: Path | None = None
) -> Path:
    """Three flat-coloured shots with hard cuts. Silent unless a sound file is given."""
    args = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y"]
    for colour in shots:
        args += ["-f", "lavfi", "-i", f"color=c={colour}:s=320x240:d={seconds_per_shot}:r=10"]
    args += (
        ["-i", str(audio)]
        if audio
        else ["-f", "lavfi", "-i", f"anullsrc=r=16000:cl=mono:d={seconds_per_shot * len(shots)}"]
    )
    joined = "".join(f"[{i}:v]" for i in range(len(shots))) + f"concat=n={len(shots)}:v=1:a=0[v]"
    args += [
        "-filter_complex",
        joined,
        "-map",
        "[v]",
        "-map",
        f"{len(shots)}:a",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        str(path),
    ]
    subprocess.run(args, check=True, capture_output=True)
    return path


@pytest.fixture(scope="session")
def video_file(_application) -> Path:
    (ROOT / "media").mkdir(exist_ok=True)
    return make_video(ROOT / "media" / "gesture.mp4")


@pytest.fixture()
def scratch() -> Path:
    """An empty folder for one test (pytest's own tmp_path needs a folder some machines lock)."""
    return Path(tempfile.mkdtemp(prefix="scratch-", dir=ROOT))


def upload(client: TestClient, data: bytes, filename: str = "gesture.mp4", piece: int = 150_000) -> str:
    """Send a file in pieces, the way the browser does."""
    opened = client.post(f"{API}/uploads", json={"filename": filename, "size_bytes": len(data)})
    assert opened.status_code == 201, opened.text
    upload_id, offset = opened.json()["id"], 0
    while offset < len(data):
        sent = client.put(f"{API}/uploads/{upload_id}?offset={offset}", content=data[offset : offset + piece])
        assert sent.status_code == 200, sent.text
        offset = sent.json()["received_bytes"]
    assert sent.json()["status"] == "complete"
    return upload_id


TRANSCRIPT_FR = """[0:00] D'abord, on trace deux carrés égaux avec la règle et le compas.
[0:07] Ensuite, on tourne le deuxième carré de 45 degrés pour obtenir l'étoile à huit pointes.
[0:14] Enfin, on taille la pièce au marteau. Attention aux éclats, portez toujours des lunettes."""


def contribution(**changes) -> dict:
    body = {
        "craft_slug": "zellige-tetouan",
        "title": "Tracer une étoile à huit pointes",
        "creator": "Atelier de test",
        "description": "Trois gestes filmés pour les tests.",
        "language": "fr",
        "holder_name": "Atelier de test",
        "holder_is_declarant": True,
        "people_consented": True,
        "allow_processing": True,
        "allow_publication": True,
        "allow_training": False,
        "transcript_text": TRANSCRIPT_FR,
    }
    return body | changes
