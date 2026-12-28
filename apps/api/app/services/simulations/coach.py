"""Reads a verdict aloud.

The engines observe and score. Nothing here looks at the learner's work: it only
takes the lines of a verdict and finds the reviewed sentence for each, so the
coach can never report something the engine did not see.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.core.config import content_root
from app.core.i18n import Lang, pick


@lru_cache(maxsize=1)
def _texts() -> dict[str, Any]:
    return json.loads((content_root() / "simulations" / "coaching.json").read_text(encoding="utf-8"))


def _number(value: Any) -> Any:
    if isinstance(value, bool) or not isinstance(value, float):
        return value
    return int(value) if value == int(value) else round(value, 1)


class _Blank(dict):
    def __missing__(self, key: str) -> str:
        return "?"


def _say(key: str, lang: Lang, **values: Any) -> dict[str, str]:
    entry = _texts()["messages"][key]
    filled = _Blank({k: _number(v) for k, v in values.items()})
    out = {"key": key, "text": pick(entry["text"], lang).format_map(filled)}
    if "fix" in entry:
        out["fix"] = pick(entry["fix"], lang).format_map(filled)
    return out


def labels(kind: str, lang: Lang) -> dict[str, str]:
    return {k: pick(v, lang) for k, v in _texts()["labels"].get(kind, {}).items()}


# One function per kind: which sentence fits what the engine measured. `c` is a line of the verdict and `d` what was
# measured for it, `asked` the exercise itself.

Said = list[dict[str, Any]]
Data = dict[str, Any]


def _zellige(c: Data, d: Data, asked: Data, verdict: Data, lang: Lang) -> Said:
    cid = c["id"]
    if cid == "coverage":
        return [_say("zellige.coverage.gap", lang, percent=round(d.get("covered", 0) * 100))]
    if cid == "inside":
        return [_say("zellige.inside.spill", lang, **d)] if d.get("outside") else []
    if cid == "fit":
        return [_say("zellige.fit.overlap", lang, **d)] if d.get("overlaps") else []
    if cid == "symmetry":
        return [
            _say(
                "zellige.symmetry.colour" if d.get("shape", 0) >= d.get("want", 0) else "zellige.symmetry.shape",
                lang,
                **d,
            )
        ]
    if cid == "palette":
        return [
            _say("zellige.palette.few" if d.get("used", 0) < d.get("min", 0) else "zellige.palette.many", lang, **d)
        ]
    if cid == "contrast":
        return [_say("zellige.contrast.clash", lang, clashes=len(d.get("clashes", [])))]
    if cid == "ambition":
        return [_say("zellige.ambition.small", lang, **d)]
    if cid == "joined":
        out = []
        if d.get("components", 1) > 1:
            out.append(_say("zellige.joined.apart", lang, **d))
        if d.get("holes"):
            out.append(_say("zellige.joined.holes", lang, **d))
        return out
    return []


def _loom(c: Data, d: Data, asked: Data, verdict: Data, lang: Lang) -> Said:
    cid, woven = c["id"], int(verdict.get("report", {}).get("picks", 0))
    if cid == "pattern":
        out = []
        for part in ("threading", "tieup"):
            if blocked := d.get(f"{part}Rows"):
                return [_say(f"loom.pattern.{part}", lang, rows=", ".join(str(r + 1) for r in blocked))]
        missing = [r for r in d.get("wrongRows", []) if r >= woven]
        wrong = [r + 1 for r in d.get("wrongRows", []) if r < woven]
        if wrong:
            out.append(_say("loom.pattern.rows", lang, rows=", ".join(map(str, wrong))))
        if missing:
            out.append(_say("loom.pattern.short", lang, have=woven, rows=d.get("rows", 0)))
        if d.get("extra"):
            out.append(_say("loom.pattern.extra", lang, **d))
        return out
    if cid == "yarn":
        return [_say("loom.yarn.wrong", lang, wrong=d.get("rows", 0) - d.get("right", 0))]
    if cid == "floats":
        return [_say("loom.floats.long", lang, **d)]
    if cid == "sheds":
        return [_say("loom.sheds.dead", lang, **d)]
    if cid == "length":
        return [_say("loom.length.short", lang, **d)]
    if cid == "mirror":
        return [_say("loom.mirror.no", lang)]
    if cid == "yarns":
        return [_say("loom.yarns.few", lang, **d)]
    if cid == "bound":
        return [_say("loom.bound.loose", lang, **d)]
    return []


def _woodworking(c: Data, d: Data, asked: Data, verdict: Data, lang: Lang) -> Said:
    cid = c["id"]
    if cid == "thickness":
        if d.get("got") is None:
            return [_say("woodworking.thickness.missing", lang)]
        return [
            _say(
                "woodworking.thickness.thick" if d["got"] > d.get("want", 0) else "woodworking.thickness.thin",
                lang,
                **d,
            )
        ]
    if cid == "centred":
        return [] if d.get("off") is None else [_say("woodworking.centred.off", lang, off=abs(d["off"]))]
    if cid == "diagonals":
        return [_say("woodworking.diagonals.unequal", lang, **d)]
    if cid == "reading":
        return [_say("woodworking.reading.missing" if d.get("got") is None else "woodworking.reading.wrong", lang)]
    if cid == "cut":
        return [_say("woodworking.cut.missing" if d.get("cut") is None else "woodworking.cut.wrong", lang)]
    if cid == "gap":
        if d.get("got") is None:
            return [_say("woodworking.gap.missing", lang)]
        return [_say("woodworking.gap.tight" if d["got"] < d.get("need", 0) else "woodworking.gap.loose", lang)]
    if cid == "joints":
        return [_say("woodworking.joints.open", lang, **d)]
    if cid == "parts":
        return [_say("woodworking.parts.missing", lang, **d)]
    if cid == "clean":
        # the latest ones: the bench itself explains the move just refused, and the learner is past the first
        return [_refused(f, asked, lang) for f in verdict.get("report", {}).get("faults", [])[-6:]]
    return []


#: A push between two halves of a chest can be stopped by many parts: the first few are enough to look at.
MOST_NAMED = 4


def _refused(fault: Data, asked: Data, lang: Lang) -> Data:
    """Why a move could not be made, with the places it speaks of called by their names."""
    names = {slot["id"]: pick(slot["names"], lang) for slot in asked.get("work", {}).get("slots", [])}
    blocking = [names.get(name, name) for name in fault.get("by", [])[:MOST_NAMED]]
    place = names.get(fault.get("slot", ""))
    return _say(
        f"woodworking.fault.{fault['code']}",
        lang,
        move=fault["move"] + 1,
        place=f" ({place})" if place else "",
        by=("، " if lang == "ar" else ", ").join(blocking),
    ) | {"move": fault["move"]}


def _process(c: Data, d: Data, asked: Data, verdict: Data, lang: Lang) -> Said:
    cid = c["id"]
    if cid == "order":
        return [
            _say(
                "process.order.incomplete" if d.get("placed", 0) < d.get("total", 0) else "process.order.wrong",
                lang,
                **d,
            )
        ]
    if cid == "ends":
        return [_say("process.ends.last" if d.get("first") else "process.ends.first", lang)]
    if cid == "tools":
        return [_say("process.tools.wrong", lang, **d)]
    return []


READERS = {"zellige": _zellige, "loom": _loom, "woodworking": _woodworking, "process": _process}
EMPTY = {"zellige": "zellige.empty", "loom": "loom.empty"}


def _empty(kind: str, state: Any) -> bool:
    if not isinstance(state, dict):
        return True
    if kind == "zellige":
        return not [t for t in state.get("tiles") or [] if not (isinstance(t, dict) and t.get("fixed"))]
    if kind == "loom":
        return not state.get("picks")
    return False


def read(
    kind: str, challenge: dict[str, Any], verdict: dict[str, Any], lang: Lang, state: Any = None
) -> dict[str, Any]:
    """What to tell the learner: a summary, then one finding per line that fell short, most important first."""
    names = labels(kind, lang)
    required = set(challenge.get("mustPass", []))
    reader = READERS[kind]
    findings: list[dict[str, Any]] = []
    if state is not None and kind in EMPTY and _empty(kind, state):
        findings.append({"criterion": None, "label": "", "required": False, "lost": 0.0, **_say(EMPTY[kind], lang)})
    else:
        for c in verdict["criteria"]:
            if c["ok"]:
                continue
            for said in reader(c, c.get("data", {}), challenge, verdict, lang):
                findings.append(
                    {
                        "criterion": c["id"],
                        "label": names.get(c["id"], c["id"]),
                        "required": c["id"] in required,
                        "lost": round(c["weight"] - c["earned"], 2),
                        **said,
                    }
                )
        findings.sort(key=lambda f: (not f["required"], -f["lost"]))
    blocked = not verdict["passed"] and verdict["score"] >= verdict["passScore"]
    summary = pick(
        _texts()["summary"]["passed" if verdict["passed"] else "blocked" if blocked else "failed"], lang
    ).format_map(_Blank({k: _number(v) for k, v in verdict.items() if isinstance(v, (int, float))}))
    if verdict.get("hintPenalty"):
        summary += " " + pick(_texts()["summary"]["hints"], lang).format_map(
            _Blank(hintPenalty=_number(verdict["hintPenalty"]))
        )
    return {"summary": summary, "findings": findings, "labels": names}
