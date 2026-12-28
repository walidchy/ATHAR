"""Exercises done with the hand: what the engine measures in a trace."""

import json

import pytest

from app.core.config import content_root
from app.services.simulations import gesture

CASES = json.loads((content_root() / "simulations/golden/gesture.json").read_text(encoding="utf-8"))["cases"]
EXERCISES = {c["id"]: c for c in gesture.load_definition()["challenges"]}


def case(exercise: str, name: str) -> dict:
    return next(c for c in CASES if (c["challenge"], c["name"]) == (exercise, name))


@pytest.mark.parametrize("c", CASES, ids=lambda c: f"{c['challenge']}-{c['name']}")
def test_a_trace_is_read_as_it_was_written_down(c):
    got = gesture.validate(c["challenge"], c["state"])
    assert {k: got[k] for k in ("score", "passed", "criteria", "report")} == {
        k: c[k] for k in ("score", "passed", "criteria", "report")
    }


@pytest.mark.parametrize("exercise", EXERCISES.values(), ids=lambda e: e["id"])
def test_an_exercise_can_be_done_and_is_written_in_three_languages(exercise):
    assert sum(exercise["rubric"].values()) == 100
    assert set(exercise["mustPass"]) <= set(exercise["rubric"])
    for words in (exercise["title"], exercise["story"], exercise["learn"], *exercise["hints"]):
        assert set(words) == {"en", "fr", "ar"} and all(words.values())
    assert case(exercise["id"], "good")["score"] == 100


def test_a_hand_nearer_to_the_camera_is_measured_alike():
    """Everything is counted in palms, so the distance to the camera and the size of the hand change nothing."""
    far = case("one-line", "wanders")
    near = {"trace": [[t, x * 1.7, y * 1.7, palm * 1.7] for t, x, y, palm in far["state"]["trace"]]}
    assert gesture.validate("one-line", near)["score"] == pytest.approx(far["score"], abs=0.2)
