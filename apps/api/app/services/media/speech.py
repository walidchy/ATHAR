"""Speech to text with faster-whisper, on the processor of this machine.

The model is fetched once, on purpose (``python -m app.cli fetch-speech-model``).
A request never downloads anything; when the model is absent the job says so.
"""

from __future__ import annotations

import logging
import math
import subprocess
from collections.abc import Callable
from pathlib import Path
from threading import Lock

from app.core.config import get_settings

log = logging.getLogger("athar.speech")


class SpeechUnavailable(RuntimeError):
    pass


_lock = Lock()
_model = None
_model_name = ""


def model_dir() -> Path:
    s = get_settings()
    root = Path(s.stt_model_dir).resolve() if s.stt_model_dir else s.storage_path / "models"
    return root / f"whisper-{s.stt_model}"


def is_ready() -> bool:
    s = get_settings()
    return s.ai_stt_provider == "faster_whisper" and (model_dir() / "model.bin").is_file()


def _load():
    global _model, _model_name
    s = get_settings()
    if not is_ready():
        raise SpeechUnavailable("The speech model is not installed on this server.")
    with _lock:
        if _model is None or _model_name != s.stt_model:
            from faster_whisper import WhisperModel

            _model = WhisperModel(
                str(model_dir()), device="cpu", compute_type="int8", cpu_threads=s.stt_threads, local_files_only=True
            )
            _model_name = s.stt_model
        return _model


def _samples(path: Path):
    """The sound as 16 kHz mono floats, decoded by the bundled ffmpeg (no shell, fixed arguments)."""
    import imageio_ffmpeg
    import numpy as np

    done = subprocess.run(
        [
            imageio_ffmpeg.get_ffmpeg_exe(),
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-f",
            "f32le",
            "-",
        ],
        capture_output=True,
        check=False,
    )
    if done.returncode != 0:
        raise SpeechUnavailable("The sound of this recording could not be read.")
    return np.frombuffer(done.stdout, dtype=np.float32)


def transcribe(
    path: Path,
    language: str | None,
    hint: str = "",
    progress: Callable[[float], None] | None = None,
    cancelled: Callable[[], bool] | None = None,
) -> tuple[str, str, list[dict]]:
    """Returns (language, engine, segments). ``hint`` is a list of craft words that helps spelling."""
    model = _load()
    segments, info = model.transcribe(
        _samples(path),
        language=language or None,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 600},
        beam_size=5,
        initial_prompt=hint or None,
        condition_on_previous_text=False,
    )
    out: list[dict] = []
    for seg in segments:  # a generator: the work happens here
        if cancelled and cancelled():
            return info.language, engine_name(), []
        text = seg.text.strip()
        if text:
            out.append(
                {
                    "start": round(seg.start, 2),
                    "end": round(seg.end, 2),
                    "text": text,
                    "confidence": round(max(0.0, min(1.0, math.exp(seg.avg_logprob))), 3),
                }
            )
        if progress and info.duration:
            progress(min(1.0, seg.end / info.duration))
    return info.language, engine_name(), out


def engine_name() -> str:
    return f"faster-whisper:{get_settings().stt_model}"
