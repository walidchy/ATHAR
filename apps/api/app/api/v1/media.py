from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response
from sqlalchemy import select

from app.core.config import get_settings
from app.core.deps import Db, MaybeUser
from app.models.entities import MediaAsset, Source, SourceTranscript, User
from app.services.publishing import usable

router = APIRouter(prefix="/media", tags=["Media"])


def _may_see(source: Source | None, user: User | None) -> bool:
    if source is None or source.review_status == "withdrawn":
        return False
    if usable(source):
        return True
    return user is not None and (source.created_by_id == user.id or user.has_role("reviewer", "admin"))


def _clock(seconds: float) -> str:
    return f"{int(seconds // 3600):02d}:{int(seconds % 3600 // 60):02d}:{seconds % 60:06.3f}"


@router.get("/captions/{source_id}.vtt")
def captions(source_id: str, db: Db, user: MaybeUser):
    source = db.get(Source, source_id)
    transcript = db.scalar(select(SourceTranscript).where(SourceTranscript.source_id == source_id))
    if not _may_see(source, user) or transcript is None:
        raise HTTPException(404, "Not found.")
    lines = ["WEBVTT", ""]
    for s in transcript.segments:
        lines += [
            f"{_clock(s.start_seconds)} --> {_clock(max(s.end_seconds, s.start_seconds + 0.3))}",
            s.text.replace("-->", "→"),
            "",
        ]
    return Response(
        "\n".join(lines), media_type="text/vtt; charset=utf-8", headers={"Cache-Control": "private, max-age=60"}
    )


@router.get("/{asset_id}")
def media(asset_id: str, db: Db, user: MaybeUser):
    """Playback copies and stills. The file a contributor sent is never served."""
    asset = db.get(MediaAsset, asset_id)
    if asset is None or asset.kind == "original" or not _may_see(db.get(Source, asset.source_id), user):
        raise HTTPException(404, "Not found.")
    root = get_settings().storage_path
    path = (root / asset.path).resolve()
    if root not in path.parents or not path.is_file():
        raise HTTPException(404, "Not found.")
    public = usable(db.get(Source, asset.source_id))
    return FileResponse(
        path,
        media_type=asset.mime,
        headers={
            "Cache-Control": "public, max-age=86400" if public else "private, no-store",
            "Content-Disposition": "inline",
        },
    )
