"""Films of a craft that are published on YouTube: which are shown, and keeping what is said of them true.

A content file or an administrator registers a film. What it shows is told in our own words. Its title,
its length and its licence are YouTube's: they are asked for again every week, and forgotten when a month
has passed without an answer, which is as long as their terms let anyone keep them.
"""

from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.clock import utcnow
from app.core.config import get_settings
from app.core.i18n import LANGUAGES, pick
from app.models.entities import Source
from app.services import youtube
from app.services.publishing import usable

log = logging.getLogger("athar.films")

ASK_AGAIN = timedelta(days=7)
FORGET = timedelta(days=30)
# after a still could not be fetched, how long before YouTube is asked for it again
PATIENCE_SECONDS = 600
_refused: dict[str, float] = {}


def shown(film: Source) -> bool:
    return film.available and usable(film)


def card(film: Source, lang: str) -> dict[str, Any]:
    return {
        "id": film.id,
        "video_id": film.external_id,
        "about": pick(film.about, lang),
        # our words may exist in one language only: a page marks the ones that are not the reader's
        "about_language": next((code for code in (lang, *LANGUAGES) if film.about.get(code)), None),
        "title": film.title,
        "by": film.creator,
        "spoken": film.language,
        "subtitles": film.subtitles,
        "seconds": round(film.duration_seconds),
        "url": film.original_url,
    }


def by_craft(db: Session, craft_id: str | None = None) -> dict[str, list[Source]]:
    """Every film that may be shown, craft by craft, in the order they were chosen."""
    query = select(Source).where(Source.kind == "youtube", Source.craft_id.is_not(None))
    if craft_id:
        query = query.where(Source.craft_id == craft_id)
    shelf: dict[str, list[Source]] = defaultdict(list)
    for film in db.scalars(query.order_by(Source.display_order, Source.created_at)):
        if shown(film):
            shelf[film.craft_id].append(film)
    return shelf


# --------------------------------------------------------- what YouTube says


def write(film: Source, video: youtube.Video | None, now: datetime) -> None:
    """Keep YouTube's answer about a film. `None`: they no longer have it, so nothing of theirs is kept."""
    film.checked_at = now
    film.available = video is not None and video.embeddable
    film.title = video.title[:255] if video else ""
    film.duration_seconds = float(video.seconds) if video else 0.0
    film.license_info = video.licence if video else ""


def forget(db: Session, now: datetime) -> int:
    """Drop what YouTube said more than a month ago. Our own words and the credit stay."""
    old = db.scalars(select(Source).where(Source.kind == "youtube", Source.checked_at < now - FORGET)).all()
    for film in old:
        film.title, film.duration_seconds, film.license_info, film.checked_at = "", 0.0, "", None
    return len(old)


def refresh(db: Session, now: datetime | None = None) -> int:
    """Ask about the films whose last answer is a week old. Says how many were asked about."""
    now = now or utcnow()
    forget(db, now)
    db.commit()
    due = db.scalars(
        select(Source).where(
            Source.kind == "youtube", or_(Source.checked_at.is_(None), Source.checked_at < now - ASK_AGAIN)
        )
    ).all()
    if not due or not youtube.configured():
        return 0
    try:
        said = youtube.videos(sorted({film.external_id for film in due}))
    except youtube.YouTubeError as error:
        log.warning("films: YouTube gave no answer (%s), %d wait for the next try", error.reason, len(due))
        return 0
    if len(due) > 3 and not said:
        # one odd empty answer must not take every film off the wall
        log.warning("films: YouTube knew none of %d films, nothing was changed", len(due))
        return 0
    for film in due:
        was = film.available
        write(film, said.get(film.external_id), now)
        if was and not film.available:
            log.warning("films: %s can no longer be shown", film.external_id)
    db.commit()
    return len(due)


# ------------------------------------------------------------------- pictures


def picture(video_id: str, size: str) -> Path | None:
    """The still of a film, kept here for a week.

    It is served from our own address, so a visitor's browser asks YouTube for nothing until the
    visitor presses play.
    """
    path = get_settings().storage_path / "posters" / f"{video_id}-{size}.jpg"
    age = time.time() - path.stat().st_mtime if path.is_file() else None
    if age is not None and age < ASK_AGAIN.total_seconds():
        return path
    if time.monotonic() - _refused.get(path.name, -PATIENCE_SECONDS) >= PATIENCE_SECONDS and _fetch(
        video_id, size, path
    ):
        return path
    if age is not None and age < FORGET.total_seconds():
        return path
    path.unlink(missing_ok=True)
    return None


def hang_pictures(db: Session, stopped: Callable[[], bool] = lambda: False) -> int:
    """Have the pictures here before a page asks for them, so that no visitor waits for YouTube."""
    hung = 0
    for shelf in by_craft(db).values():
        for film in shelf:
            for size in youtube.SIZES:
                if stopped():
                    return hung
                hung += picture(film.external_id, size) is not None
    return hung


def _fetch(video_id: str, size: str, path: Path) -> bool:
    try:
        data = youtube.still(video_id, size)
    except youtube.YouTubeError:
        data = None
    if data is None:
        _refused[path.name] = time.monotonic()
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(f"{path.stem}.{uuid.uuid4().hex}.part")
    part.write_bytes(data)
    try:
        part.replace(path)
    except PermissionError:
        # Windows will not replace a file that is being read: another request has just put it there
        part.unlink(missing_ok=True)
    _refused.pop(path.name, None)
    return path.is_file()
