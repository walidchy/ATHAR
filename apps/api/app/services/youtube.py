"""YouTube's official Data API: what it says about a video, and the search an administrator runs.

Only the public facts of a video are read. Its stream and its captions are never asked for: a
film plays in YouTube's own player, on YouTube's side.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

import httpx

from app.core.config import get_settings

API = "https://www.googleapis.com/youtube/v3"
STILLS = "https://i.ytimg.com/vi"
VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
ADDRESS = re.compile(
    r"(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/))([A-Za-z0-9_-]{11})"
)
BATCH = 50  # the most ids one call may carry
FOUND = 24
STILL_LIMIT = 2 * 1024 * 1024
# The first that exists is served. A wide still is missing for some older films.
SIZES = {"wide": ("maxresdefault", "sddefault", "hqdefault"), "small": ("mqdefault",)}
_ARABIC = re.compile(r"[\u0600-\u06ff]")
_LENGTH = re.compile(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?")


class YouTubeError(Exception):
    """Why YouTube gave no answer: `no_key`, `refused` (the key), `quota` or `unreachable`."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


@dataclass(frozen=True)
class Video:
    """The facts of a video that hold. The language an uploader declares is not one of them: many never set it."""

    id: str
    title: str
    channel: str
    seconds: int
    published: str
    open_licence: bool
    embeddable: bool

    @property
    def licence(self) -> str:
        return "Creative Commons BY" if self.open_licence else "YouTube"


def address(video_id: str) -> str:
    return f"https://www.youtube.com/watch?v={video_id}"


def id_in(url: str) -> str | None:
    match = ADDRESS.search(url)
    return match.group(1) if match else None


def configured() -> bool:
    return bool(get_settings().youtube_api_key)


def seconds(length: str) -> int:
    """`PT1H2M3S` as seconds. A live broadcast has no length and counts as 0."""
    match = _LENGTH.fullmatch(length or "")
    if not match:
        return 0
    days, hours, minutes, rest = (int(part or 0) for part in match.groups())
    return ((days * 24 + hours) * 60 + minutes) * 60 + rest


def _send(url: str, **options: Any) -> httpx.Response:
    return httpx.get(url, timeout=10, follow_redirects=False, **options)


def _reason(response: httpx.Response) -> str:
    try:
        said = {e.get("reason", "") for e in response.json()["error"].get("errors", [])}
    except (ValueError, KeyError, TypeError, AttributeError):
        said = set()
    if response.status_code == 429 or said & {"quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"}:
        return "quota"
    return "refused" if response.status_code in (400, 401, 403) else "unreachable"


def _ask(path: str, **params: Any) -> dict[str, Any]:
    key = get_settings().youtube_api_key
    if not key:
        raise YouTubeError("no_key")
    try:
        # the key travels in a header: an address ends up in logs, a header does not
        response = _send(f"{API}/{path}", params=params, headers={"X-goog-api-key": key})
        if response.status_code != 200:
            raise YouTubeError(_reason(response))
        return response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise YouTubeError("unreachable") from error


def _video(item: dict[str, Any]) -> Video:
    snippet, status = item.get("snippet", {}), item.get("status", {})
    return Video(
        id=item["id"],
        title=snippet.get("title", ""),
        channel=snippet.get("channelTitle", ""),
        seconds=seconds(item.get("contentDetails", {}).get("duration", "")),
        published=snippet.get("publishedAt", "")[:10],
        open_licence=status.get("license") == "creativeCommon",
        embeddable=bool(status.get("embeddable")) and status.get("privacyStatus") == "public",
    )


def videos(ids: list[str]) -> dict[str, Video]:
    """What YouTube says about these videos. One it no longer has is simply not in the answer."""
    found: dict[str, Video] = {}
    for start in range(0, len(ids), BATCH):
        answer = _ask("videos", part="snippet,contentDetails,status", id=",".join(ids[start : start + BATCH]))
        found |= {item["id"]: _video(item) for item in answer.get("items", [])}
    return found


def search(words: str, reader: str) -> list[Video]:
    """Films that may be embedded, in YouTube's own order. A project has a hundred searches a day.

    YouTube leans towards one language: that of the words when their letters say it, or else the reader's.
    """
    answer = _ask(
        "search",
        part="id",
        q=words,
        type="video",
        videoEmbeddable="true",
        safeSearch="strict",
        relevanceLanguage="ar" if _ARABIC.search(words) else reader,
        regionCode="MA",
        maxResults=FOUND,
    )
    ids = [item["id"]["videoId"] for item in answer.get("items", []) if item.get("id", {}).get("videoId")]
    known = videos(ids) if ids else {}
    return [known[i] for i in ids if i in known and known[i].embeddable]


def still(video_id: str, size: str) -> bytes | None:
    """The picture YouTube shows before a film plays, untouched. None when it has none to give."""
    if not VIDEO_ID.fullmatch(video_id):
        return None
    for name in SIZES[size]:
        try:
            response = _send(f"{STILLS}/{video_id}/{name}.jpg")
        except httpx.HTTPError as error:
            raise YouTubeError("unreachable") from error
        jpeg = response.headers.get("content-type", "").startswith("image/jpeg")
        if response.status_code == 200 and jpeg and len(response.content) <= STILL_LIMIT:
            return response.content
    return None
