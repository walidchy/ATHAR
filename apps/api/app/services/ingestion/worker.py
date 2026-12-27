"""Background worker inside the API process.

Small on purpose: a few threads that claim queued jobs one at a time. A job is
claimed with a conditional UPDATE, so two workers never run the same one.
"""

from __future__ import annotations

import logging
import threading
import time

from sqlalchemy import select, update

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.entities import IngestionJob
from app.services import films
from app.services.ingestion.pipeline import run_job
from app.services.retrieval.index import refresh_embeddings

log = logging.getLogger("athar.worker")
MAX_ATTEMPTS = 3
FILMS_EVERY_SECONDS = 3600  # a look at which films are due, not a question to YouTube each time


class Worker:
    def __init__(self) -> None:
        self._stop = threading.Event()
        self._wake = threading.Event()
        self._threads: list[threading.Thread] = []
        self._films_at = 0.0

    def start(self) -> None:
        if self._threads:
            return
        self.recover()
        for n in range(max(1, min(4, get_settings().worker_concurrency))):
            thread = threading.Thread(target=self._loop, args=(n == 0,), name=f"athar-worker-{n}", daemon=True)
            thread.start()
            self._threads.append(thread)

    def stop(self) -> None:
        self._stop.set()
        self._wake.set()
        for thread in self._threads:
            thread.join(timeout=5)
        self._threads.clear()

    def alive(self) -> bool:
        return any(t.is_alive() for t in self._threads)

    def poke(self) -> None:
        self._wake.set()

    def recover(self) -> None:
        """Jobs that were running when the process died go back to the queue."""
        with SessionLocal() as db:
            for job in db.scalars(select(IngestionJob).where(IngestionJob.status == "running")):
                if (job.attempts or 0) >= MAX_ATTEMPTS:
                    job.status, job.error_code = "failed", "interrupted"
                    job.error_message = "The server stopped three times while working on this recording."
                else:
                    job.status = "queued"
                for step in job.steps:
                    if step.status == "running":
                        step.status = "pending"
            db.commit()

    def claim(self) -> str | None:
        with SessionLocal() as db:
            for job_id in db.scalars(
                select(IngestionJob.id)
                .where(IngestionJob.status == "queued")
                .order_by(IngestionJob.created_at)
                .limit(5)
            ):
                won = db.execute(
                    update(IngestionJob)
                    .where(IngestionJob.id == job_id, IngestionJob.status == "queued")
                    .values(status="running")
                )
                db.commit()
                if won.rowcount == 1:
                    return job_id
        return None

    def _loop(self, housekeeping: bool) -> None:
        while not self._stop.is_set():
            try:
                job_id = self.claim()
                if job_id:
                    with SessionLocal() as db:
                        run_job(db, job_id)
                    continue
                if housekeeping:
                    with SessionLocal() as db:
                        if refresh_embeddings(db):
                            db.commit()
                            continue
                        if time.monotonic() >= self._films_at:
                            self._films_at = time.monotonic() + FILMS_EVERY_SECONDS
                            films.refresh(db)
                            films.hang_pictures(db, self._stop.is_set)
            except Exception:
                log.exception("worker loop error")
            self._wake.wait(timeout=2.0)
            self._wake.clear()


worker = Worker()
