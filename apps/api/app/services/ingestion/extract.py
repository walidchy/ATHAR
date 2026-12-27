"""From what was said to a list of gestures.

Nothing here writes new knowledge. It cuts the artisan's own words into steps,
finds the tools and materials they name, and keeps their warnings word for word.
A person then corrects the result before anyone else sees it.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, field
from functools import lru_cache
from itertools import pairwise
from typing import Any

from app.core.i18n import ui_language
from app.services.library import lexicon
from app.services.retrieval.text import fold, sentences, stem, words

MIN_STEP, MAX_STEP, PAUSE = 6.0, 75.0, 2.5
_NUMBER = r"(\d+(?:[.,]\d+)?)"


@dataclass
class Seg:
    start: float
    end: float
    text: str


@dataclass
class StepDraft:
    start: float
    end: float
    text: str
    title: str
    tools: list[str] = field(default_factory=list)
    materials: list[str] = field(default_factory=list)
    cautions: list[str] = field(default_factory=list)
    measures: list[dict[str, Any]] = field(default_factory=list)


@lru_cache(maxsize=1)
def _forms() -> dict[str, list[tuple[tuple[str, ...], str, str]]]:
    """first word -> [(all words, term id, kind)], longest form first."""
    index: dict[str, list[tuple[tuple[str, ...], str, str]]] = {}
    for term in lexicon()["terms"]:
        for form in term["forms"]:
            key = tuple(stem(w) for w in words(form))
            if key:
                index.setdefault(key[0], []).append((key, term["id"], term["kind"]))
    for entries in index.values():
        entries.sort(key=lambda e: -len(e[0]))
    return index


def find_terms(text: str) -> tuple[list[str], list[str]]:
    """Lexicon ids named in the text, in order of appearance: (tools, materials)."""
    seq = [stem(w) for w in words(text)]
    index = _forms()
    found: dict[str, str] = {}
    i = 0
    while i < len(seq):
        for key, term_id, kind in index.get(seq[i], ()):
            if tuple(seq[i : i + len(key)]) == key:
                found.setdefault(term_id, kind)
                i += len(key) - 1
                break
        i += 1
    return [t for t, k in found.items() if k == "tool"], [t for t, k in found.items() if k == "material"]


def _starts_with(text: str, phrases: Sequence[str]) -> str | None:
    head = " ".join(words(text)[:5])
    for phrase in sorted(phrases, key=len, reverse=True):
        probe = " ".join(words(phrase))
        if probe and (head == probe or head.startswith(probe + " ")):
            return phrase
    return None


def _contains(text: str, phrases: Sequence[str]) -> bool:
    padded = f" {' '.join(words(text))} "
    return any(f" {' '.join(words(p))} " in padded for p in phrases if words(p))


def _title(text: str, lang: str) -> str:
    lex = lexicon()
    parts = sentences(text)
    chosen = next((s for s in parts if _contains(s, lex["actions"].get(lang, []))), parts[0] if parts else text)
    marker = _starts_with(chosen, lex["sequence"].get(lang, []))
    if marker:
        # drop "Ensuite, " but keep the sentence as it was said
        cut = re.match(
            r"^\W*" + r"\W+".join(re.escape(w) for w in marker.split()) + r"[\s,،:;-]*", chosen, flags=re.IGNORECASE
        )
        if cut and len(chosen) - cut.end() >= 12:
            chosen = chosen[cut.end() :]
    chosen = chosen.strip().rstrip(".!؟?…")
    if len(chosen) > 84:
        chosen = chosen[:84].rsplit(" ", 1)[0] + "…"
    return chosen[:1].upper() + chosen[1:] if chosen else ""


def find_measures(text: str, at: float) -> list[dict[str, Any]]:
    out = []
    for sentence in sentences(text):
        folded = fold(sentence)
        for unit in lexicon()["units"]:
            for form in sorted(unit["forms"], key=len, reverse=True):
                pattern = _NUMBER + r"\s*" + re.escape(fold(form)) + (r"(?![^\W\d_])" if form[-1].isalpha() else "")
                match = re.search(pattern, folded)
                if match:
                    out.append(
                        {
                            "value": float(match.group(1).replace(",", ".")),
                            "unit": unit["id"],
                            "sentence": sentence.strip(),
                            "number": match.group(1),
                            "at": at,
                        }
                    )
                    break
            else:
                continue
            break
    return out


def build_steps(segments: Sequence[Seg], cuts: Sequence[float], language: str) -> list[StepDraft]:
    lang = ui_language(language)
    lex = lexicon()
    markers, safety = lex["sequence"].get(lang, []), lex["safety"].get(lang, [])
    groups: list[list[Seg]] = []
    current: list[Seg] = []
    for i, seg in enumerate(segments):
        if current:
            previous = segments[i - 1]
            # hands go on after the words: a step lasts until the next thing that is said
            length = seg.start - current[0].start
            new_shot = any(previous.end - 0.75 <= c <= seg.start + 0.75 for c in cuts)
            if (
                (length >= MIN_STEP and (_starts_with(seg.text, markers) or seg.start - previous.end >= PAUSE))
                or (new_shot and length >= 8.0)
                or seg.end - current[0].start > MAX_STEP
            ):
                groups.append(current)
                current = []
        current.append(seg)
    if current:
        groups.append(current)
    if len(groups) > 1 and groups[-1][-1].end - groups[-1][0].start < 3.0:
        groups[-2].extend(groups.pop())  # a last word alone is not a step
    steps = []
    for group in groups:
        text = " ".join(s.text.strip() for s in group).strip()
        tools, materials = find_terms(text)
        steps.append(
            StepDraft(
                start=group[0].start,
                end=group[-1].end,
                text=text,
                title=_title(text, lang),
                tools=tools,
                materials=materials,
                cautions=[s.strip() for s in sentences(text) if _contains(s, safety)],
                measures=[m for seg in group for m in find_measures(seg.text, seg.start)],
            )
        )
    return steps


TIMESTAMP = re.compile(r"^\s*\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?\]?\s*[-–:]?\s*(.+)$")


def parse_transcript(text: str, duration: float) -> tuple[list[Seg], bool]:
    """Typed transcript -> segments. Lines may start with [mm:ss]. Returns (segments, times_are_estimated)."""
    lines = [line.strip() for line in text.replace("\r", "").split("\n") if line.strip()]
    timed: list[tuple[float, str]] = []
    for line in lines:
        m = TIMESTAMP.match(line)
        if not m:
            timed = []
            break
        h, mnt, sec, frac, body = m.groups()
        timed.append(
            (
                int(h or 0) * 3600 + int(mnt) * 60 + int(sec) + (int(frac) / 10 ** len(frac) if frac else 0.0),
                body.strip(),
            )
        )
    if timed and all(b[0] >= a[0] for a, b in pairwise(timed)):
        out = []
        for i, (start, body) in enumerate(timed):
            following = (
                timed[i + 1][0]
                if i + 1 < len(timed)
                else (duration if duration > start else start + max(2.0, len(body) / 14))
            )
            out.append(Seg(round(start, 2), round(max(start + 0.5, following - 0.05), 2), body))
        return out, False
    # no usable times: spread sentences over the recording by their length
    parts = [s for line in lines for s in sentences(line)]
    total = sum(len(p) for p in parts) or 1
    span = duration if duration > 0 else total / 14
    out, cursor = [], 0.0
    for p in parts:
        share = span * len(p) / total
        out.append(Seg(round(cursor, 2), round(cursor + share, 2), p))
        cursor += share
    return out, True
