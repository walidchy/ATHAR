"""Read what a file really is. The name and the declared type are never trusted."""

from __future__ import annotations

import hashlib
from dataclasses import asdict, dataclass
from pathlib import Path

import av

# container families PyAV reports -> extension we store the original under
CONTAINERS = {
    "mov": ".mp4",
    "mp4": ".mp4",
    "m4a": ".m4a",
    "3gp": ".3gp",
    "matroska": ".mkv",
    "webm": ".webm",
    "avi": ".avi",
    "mp3": ".mp3",
    "wav": ".wav",
    "ogg": ".ogg",
    "flac": ".flac",
    "mpegts": ".ts",
    "asf": ".wmv",
}


class NotMedia(ValueError):
    pass


@dataclass
class MediaInfo:
    container: str
    extension: str
    duration: float
    has_video: bool
    has_audio: bool
    width: int = 0
    height: int = 0
    fps: float = 0.0
    video_codec: str = ""
    audio_codec: str = ""
    rotation: int = 0

    def as_dict(self) -> dict:
        return asdict(self)


def probe(path: Path) -> MediaInfo:
    try:
        with av.open(str(path)) as container:
            names = container.format.name.split(",")
            family = next((n for n in names if n in CONTAINERS), None)
            video = next((s for s in container.streams.video if s.codec_context is not None), None)
            audio = next(iter(container.streams.audio), None)
            if family is None or (video is None and audio is None):
                raise NotMedia("This file is not a video or audio recording we can read.")
            duration = float(container.duration / av.time_base) if container.duration else 0.0
            if duration <= 0:
                stream = video or audio
                duration = float(stream.duration * stream.time_base) if stream and stream.duration else 0.0
            info = MediaInfo(
                container=family,
                extension=CONTAINERS[family],
                duration=round(duration, 3),
                has_video=video is not None,
                has_audio=audio is not None,
            )
            if video is not None:
                ctx = video.codec_context
                info.width, info.height, info.video_codec = ctx.width, ctx.height, ctx.name
                info.fps = float(video.average_rate) if video.average_rate else 0.0
                # a single still picture inside an audio file is a cover, not a film
                if video.frames == 1 or (
                    info.fps == 0 and video.frames in (0, 1) and audio is not None and duration > 2
                ):
                    info.has_video = video.frames != 1 and info.fps > 0
            if audio is not None:
                info.audio_codec = audio.codec_context.name
            return info
    except NotMedia:
        raise
    except (av.error.FFmpegError, OSError, ValueError, IndexError, AttributeError) as exc:
        raise NotMedia("This file is not a video or audio recording we can read.") from exc


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()
