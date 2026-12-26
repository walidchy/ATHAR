"""Playback copies. ffmpeg is started with an argument list, never through a shell,
and only ever on files this server stored under names it chose itself."""

from __future__ import annotations

import subprocess
import threading
from collections.abc import Callable
from pathlib import Path

import imageio_ffmpeg

from app.services.media.probe import MediaInfo


class TranscodeError(RuntimeError):
    pass


class Cancelled(RuntimeError):
    pass


def _run(
    args: list[str], duration: float, progress: Callable[[float], None] | None, cancelled: Callable[[], bool] | None
) -> None:
    command = [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-hide_banner",
        "-nostdin",
        "-y",
        "-loglevel",
        "error",
        "-progress",
        "pipe:1",
        *args,
    ]
    process = subprocess.Popen(
        command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace"
    )
    errors: list[str] = []
    reader = threading.Thread(target=lambda: errors.extend(process.stderr.readlines()[-12:]), daemon=True)
    reader.start()
    try:
        for line in process.stdout:
            if cancelled and cancelled():
                process.kill()
                raise Cancelled()
            if progress and duration > 0 and line.startswith("out_time_us="):
                value = line.split("=", 1)[1].strip()
                if value.lstrip("-").isdigit():
                    progress(max(0.0, min(1.0, int(value) / 1e6 / duration)))
        code = process.wait()
    finally:
        if process.poll() is None:
            process.kill()
        reader.join(timeout=2)
    if code != 0:
        raise TranscodeError(("".join(errors).strip() or f"ffmpeg stopped with code {code}")[-600:])


def make_playback(source: Path, target: Path, info: MediaInfo, progress=None, cancelled=None) -> None:
    """H.264 + AAC in MP4, at most 720p, with the index first so it starts playing at once."""
    args = [
        "-i",
        str(source),
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-sn",
        "-dn",
        "-map_metadata",
        "-1",
        "-vf",
        "scale='min(1280,iw)':'min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=fps=30",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "24",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "60",
        "-c:a",
        "aac",
        "-b:a",
        "112k",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-movflags",
        "+faststart",
        "-threads",
        "2",
        str(target),
    ]
    _run(args, info.duration, progress, cancelled)


def make_audio_playback(source: Path, target: Path, info: MediaInfo, progress=None, cancelled=None) -> None:
    _run(
        [
            "-i",
            str(source),
            "-vn",
            "-sn",
            "-dn",
            "-map_metadata",
            "-1",
            "-c:a",
            "aac",
            "-b:a",
            "112k",
            "-ac",
            "2",
            "-movflags",
            "+faststart",
            str(target),
        ],
        info.duration,
        progress,
        cancelled,
    )
