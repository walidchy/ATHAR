"""Where the picture changes, and one still image for every gesture."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

import av
import numpy as np
from PIL import Image

SAMPLE_FPS = 2.0
STILL_TRIES = 6
THUMB = (64, 36)


def _frames(path: Path, every: float):
    """Yield (seconds, frame) about every ``every`` seconds, decoding key frames only when the file is long."""
    with av.open(str(path)) as container:
        stream = container.streams.video[0]
        stream.codec_context.thread_type = "AUTO"
        next_at = 0.0
        for frame in container.decode(stream):
            if frame.pts is None:
                continue
            t = float(frame.pts * stream.time_base)
            if t + 1e-6 >= next_at:
                next_at = t + every
                yield t, frame


def find_cuts(
    path: Path,
    duration: float,
    progress: Callable[[float], None] | None = None,
    cancelled: Callable[[], bool] | None = None,
    min_gap: float = 3.0,
) -> list[float]:
    """Seconds at which a new shot starts. A cut is a change far above the film's own usual change."""
    times: list[float] = []
    diffs: list[float] = []
    previous: np.ndarray | None = None
    for n, (t, frame) in enumerate(_frames(path, 1 / SAMPLE_FPS)):
        if cancelled and n % 20 == 0 and cancelled():
            return []
        small = frame.to_ndarray(width=THUMB[0], height=THUMB[1], format="rgb24").astype(np.int16)
        if previous is not None:
            # per-channel 16-bin histograms resist camera shake better than raw pixels
            a = np.concatenate([np.histogram(previous[..., c], bins=16, range=(0, 255))[0] for c in range(3)])
            b = np.concatenate([np.histogram(small[..., c], bins=16, range=(0, 255))[0] for c in range(3)])
            hist = float(np.abs(a - b).sum()) / (2 * small.shape[0] * small.shape[1] * 3)
            pixel = float(np.abs(small - previous).mean()) / 255
            times.append(t)
            diffs.append(0.6 * hist + 0.4 * pixel)
        previous = small
        if progress and duration > 0 and n % 10 == 0:
            progress(min(1.0, t / duration))
    if len(diffs) < 4:
        return []
    values = np.asarray(diffs)
    median = float(np.median(values))
    spread = float(np.median(np.abs(values - median))) or 1e-4
    threshold = max(0.12, median + 8 * spread)
    cuts: list[float] = []
    for t, d in zip(times, diffs, strict=True):
        if d >= threshold and (not cuts or t - cuts[-1] >= min_gap) and t >= min_gap:
            cuts.append(round(t, 2))
    return cuts


def _sharpness(gray: np.ndarray) -> float:
    return float(np.abs(np.diff(gray, axis=0)).mean() + np.abs(np.diff(gray, axis=1)).mean())


def grab_stills(
    path: Path, moments: list[tuple[float, float]], folder: Path, width: int = 960
) -> list[tuple[float, Path, int, int]]:
    """For each (start, end) pick the sharpest of a few frames of its first seconds. Returns (seconds, file, w, h)."""
    folder.mkdir(parents=True, exist_ok=True)
    out: list[tuple[float, Path, int, int]] = []
    with av.open(str(path)) as container:
        stream = container.streams.video[0]
        stream.codec_context.thread_type = "AUTO"
        for index, (start, end) in enumerate(moments):
            lo = start + min(1.0, max(0.0, (end - start) * 0.15))
            hi = min(end, lo + 3.0)
            container.seek(int(max(0.0, lo - 0.5) / stream.time_base), stream=stream, backward=True, any_frame=False)
            best: tuple[float, float, Image.Image] | None = None
            taken = 0
            for frame in container.decode(stream):
                if frame.pts is None:
                    continue
                t = float(frame.pts * stream.time_base)
                if t < lo + taken * (hi - lo) / STILL_TRIES:
                    continue
                if t > hi or taken >= STILL_TRIES:
                    break
                taken += 1
                image = frame.to_image()
                score = _sharpness(np.asarray(image.convert("L").resize((160, 90)), dtype=np.int16))
                if best is None or score > best[0]:
                    best = (score, t, image)
            if best is None:
                continue
            _, t, image = best
            if image.width > width:
                image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
            target = folder / f"still-{index:03d}.jpg"
            image.convert("RGB").save(target, "JPEG", quality=82, optimize=True)
            out.append((round(t, 2), target, image.width, image.height))
    return out
