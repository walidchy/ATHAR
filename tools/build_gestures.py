"""Builds gesture.json with its golden vectors.

    .venv/Scripts/python tools/build_gestures.py

The hand that does an exercise well has to be given every point, or the build stops.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
OUT = ROOT / "content" / "simulations"

from patterns.gestures import EXERCISES, LIMITATION, cases  # noqa: E402


def write(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    data = {"version": "1.0.0", "limitation": LIMITATION, "challenges": EXERCISES}
    write(OUT / "gesture.json", json.dumps(data, ensure_ascii=False, indent=1) + "\n")

    from app.services.simulations import gesture

    lines = []
    for exercise, name, trace in cases():
        state = {"trace": trace}
        res = gesture.validate(exercise, state)
        if name == "good" and res["score"] != 100.0:
            raise SystemExit(f"{exercise}: the good hand scores {res['score']}: {res['criteria']}")
        kept = {key: res[key] for key in ("score", "passed", "criteria", "report")}
        # one case on a line: a trace is a few hundred points
        lines.append(json.dumps({"challenge": exercise, "name": name, "state": state} | kept, separators=(",", ":")))
        lost = ", ".join(f"{c['id']} {c['earned']}/{c['weight']}" for c in res["criteria"] if not c["ok"])
        print(f"{exercise:15} {name:16} score={res['score']:5} passed={res['passed']!s:5} {lost}")
    write(OUT / "golden" / "gesture.json", '{"cases": [\n' + ",\n".join(lines) + "\n]}\n")
