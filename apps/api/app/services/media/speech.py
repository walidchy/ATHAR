"""Speech to text with faster-whisper, on the processor of this machine.

The model is fetched once, on purpose (``python -m app.cli fetch-speech-model``).
A request never downloads anything; when the model is absent the job says so.
"""

from __future__ import annotations

import logging
import math
import subprocess
from collections.abc import Callable
from itertools import pairwise
from pathlib import Path
from threading import Lock
from typing import Any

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


# what closes a sentence in the scripts the atlas is written in
SENTENCE_END = (".", "!", "?", "…", "؟", "۔")

# seconds without a word that count as a pause, and how long a sentence may be before its pauses cut it
PAUSE = 0.6
LONG = 8.0

# more words in a second than a mouth can say
TOO_FAST = 8.0


def made_up(segment) -> bool:
    """Words the model put into a silence, which it does at the end of a recording more than anywhere.

    It gives itself away twice: it rates its own text as unlikely, and either it also hears that
    nobody is speaking, or the words come faster than anyone can say them.
    """
    if segment.avg_logprob >= -1.0:
        return False
    words = [w for w in (segment.words or []) if w.word.strip()]
    span = segment.end - segment.start
    return segment.no_speech_prob > 0.5 or (bool(words) and span > 0 and len(words) / span > TOO_FAST)


def lines_of(segment) -> list[dict]:
    """A segment of the model cut into its sentences, each timed by its own words.

    The model may hand back half a minute of speech as one segment: one caption nobody can read
    and one line nobody can correct. It is cut wherever a sentence ends. Arabic often comes back without
    one full stop, and then a long stretch is cut where the speaker paused.
    """
    if made_up(segment):
        return []
    words = [w for w in (segment.words or []) if w.word.strip()]
    if not words:
        text = segment.text.strip()
        return [_line(segment.start, segment.end, text, math.exp(segment.avg_logprob))] if text else []
    lines: list[list] = []
    for sentence in _cut(words, lambda word, _: word.word.strip().endswith(SENTENCE_END)):
        too_long = sentence[-1].end - sentence[0].start > LONG
        for part in _cut(sentence, lambda word, after: after.start - word.end >= PAUSE) if too_long else [sentence]:
            if lines and len(part) < 2:
                lines[-1].extend(part)  # a word alone is no sentence: it stays with what was said before it
            else:
                lines.append(part)
    return [
        _line(
            line[0].start,
            line[-1].end,
            "".join(w.word for w in line).strip(),
            sum(w.probability for w in line) / len(line),
        )
        for line in lines
    ]


def _cut(words: list, ends: Callable[[Any, Any], bool]) -> list[list]:
    """The same words in pieces. `ends` is given a word and the one after it, and says whether a piece ends between."""
    pieces = [[words[0]]]
    for word, after in pairwise(words):
        if ends(word, after):
            pieces.append([])
        pieces[-1].append(after)
    return pieces


def _line(start: float, end: float, text: str, confidence: float) -> dict:
    # the model counts in numpy numbers: plain ones go into the database and into JSON as they are
    return {
        "start": round(float(start), 2),
        "end": round(float(end), 2),
        "text": text,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 3),
    }


def transcribe(
    path: Path,
    language: str | None,
    progress: Callable[[float], None] | None = None,
    cancelled: Callable[[], bool] | None = None,
) -> tuple[str, str, list[dict]]:
    """Returns (language, engine, segments).

    The model is given no list of craft words to help its spelling. With one it lost its sense of time: it wrote the
    first fourteen seconds of a recording of twenty-five as one line and said nothing of the rest, and it spelled no
    word better.
    """
    model = _load()
    segments, info = model.transcribe(
        _samples(path),
        language=language or None,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": int(PAUSE * 1000)},
        beam_size=5,
        condition_on_previous_text=False,
        word_timestamps=True,
    )
    out: list[dict] = []
    for seg in segments:  # a generator: the work happens here
        if cancelled and cancelled():
            return info.language, engine_name(), []
        out.extend(lines_of(seg))
        if progress and info.duration:
            progress(min(1.0, seg.end / info.duration))
    return info.language, engine_name(), out


def engine_name() -> str:
    return f"faster-whisper:{get_settings().stt_model}"
