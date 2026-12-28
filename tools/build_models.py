"""Builds the pattern books: content/simulations/models/<bench>.json.

    .venv/Scripts/python tools/build_models.py

A book is written as recipes in tools/patterns. Here they become models: the finished piece as it is drawn on its
plate, what the learner is given to make it, and what the engine will ask of it. Each one is then made by the engine
itself, exactly as drawn: anything below 100 stops the build, so the book cannot hold a piece that cannot be made.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
OUT = ROOT / "content" / "simulations" / "models"


def write(path: Path, data: dict[str, Any]) -> None:
    """One model a line: a book is read by programs, and a change to one plate should show as one line."""
    line = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    head = [f"{json.dumps(key)}: {line(value)}" for key, value in data.items() if key != "models"]
    models = ",\n".join(line(model) for model in data["models"])
    path.write_text("{\n" + ",\n".join([*head, f'"models": [\n{models}\n]']) + "\n}\n", encoding="utf-8", newline="\n")


def main() -> None:
    from patterns import loom as cloths
    from patterns import wood as pieces
    from patterns import zellige as panels

    from app.services.simulations import loom, woodworking, zellige

    OUT.mkdir(parents=True, exist_ok=True)
    for name, recipes, engine in (
        ("zellige", panels, zellige),
        ("loom", cloths, loom),
        ("woodworking", pieces, woodworking),
    ):
        book = recipes.book()
        write(OUT / f"{name}.json", book)
        for model in book["models"]:
            verdict = engine.judge(model, recipes.work(model))
            assert verdict["score"] == 100.0, (model["id"], verdict["criteria"])
        print(f"{name:12} {len(book['models'])} models, each one made by the engine")


if __name__ == "__main__":
    main()
