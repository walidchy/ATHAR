"""Exercises done with the hand: what the engine measures in a trace, and what the coach says of it."""

import copy
import json

import pytest

from app.core.config import content_root
from app.services.simulations import coach, gesture

CASES = json.loads((content_root() / "simulations/golden/gesture.json").read_text(encoding="utf-8"))["cases"]
EXERCISES = {c["id"]: c for c in gesture.load_definition()["challenges"]}


def case(exercise: str, name: str) -> dict:
    return next(c for c in CASES if (c["challenge"], c["name"]) == (exercise, name))


def finds(exercise: str, name: str, lang: str = "en") -> list[dict]:
    state = case(exercise, name)["state"]
    return coach.read("any", EXERCISES[exercise], gesture.validate(exercise, state), lang, state)["findings"]


@pytest.mark.parametrize("c", CASES, ids=lambda c: f"{c['challenge']}-{c['name']}")
def test_a_trace_is_read_as_it_was_written_down(c):
    got = gesture.validate(c["challenge"], c["state"])
    assert {k: got[k] for k in ("score", "passed", "criteria", "report")} == {
        k: c[k] for k in ("score", "passed", "criteria", "report")
    }


@pytest.mark.parametrize("exercise", EXERCISES.values(), ids=lambda e: e["id"])
def test_an_exercise_can_be_done_and_read_in_three_languages(exercise):
    assert sum(exercise["rubric"].values()) == 100
    assert set(exercise["mustPass"]) <= set(exercise["rubric"])
    assert set(exercise["rubric"]) <= set(coach.labels("gesture", "en"))
    for words in (exercise["title"], exercise["story"], exercise["learn"], *exercise["hints"]):
        assert set(words) == {"en", "fr", "ar"} and all(words.values())
    assert case(exercise["id"], "good")["score"] == 100


@pytest.mark.parametrize(
    ("exercise", "name", "said"),
    [
        ("even-blow", "slows-down", ["gesture.beat.slower"]),
        ("even-blow", "limps", ["gesture.beat.uneven"]),
        ("even-blow", "gets-smaller", ["gesture.count.short", "gesture.reach.smaller"]),
        ("even-blow", "hand-lost", ["gesture.count.short", "gesture.sight"]),
        ("even-blow", "still", ["gesture.count.none"]),
        ("even-blow", "nothing", ["gesture.empty"]),
        ("keep-the-beat", "too-fast", ["gesture.tempo.fast"]),
        ("edge-to-edge", "slow-way-back", ["gesture.ways.left"]),
        ("edge-to-edge", "climbs", ["gesture.level.lean"]),
        ("even-turns", "flat", ["gesture.round.flat"]),
        ("one-line", "wanders", ["gesture.place.off"]),
        ("long-stroke", "an-arc", ["gesture.straight.arc"]),
        ("long-stroke", "too-short", ["gesture.long.short"]),
    ],
)
def test_the_coach_names_what_went_wrong_and_nothing_else(exercise, name, said):
    assert [f["key"] for f in finds(exercise, name)] == said


def test_the_side_of_the_slower_pass_is_the_learners_own():
    # going right took 480 ms and going left 980: twice as long, whatever the hand does at the ends
    (found,) = finds("edge-to-edge", "slow-way-back")
    assert "Towards the left you take 88% longer" in found["text"]
    mirrored = copy.deepcopy(case("edge-to-edge", "slow-way-back")["state"])
    for point in mirrored["trace"]:
        point[1] = 1.6 - point[1]
    verdict = gesture.validate("edge-to-edge", mirrored)
    (found,) = coach.read("any", EXERCISES["edge-to-edge"], verdict, "en", mirrored)["findings"]
    assert "Towards the right you take 88% longer" in found["text"]


def test_a_hand_nearer_to_the_camera_is_measured_alike():
    """Everything is counted in palms, so the distance to the camera and the size of the hand change nothing."""
    far = case("one-line", "wanders")
    near = {"trace": [[t, x * 1.7, y * 1.7, palm * 1.7] for t, x, y, palm in far["state"]["trace"]]}
    assert gesture.validate("one-line", near)["score"] == pytest.approx(far["score"], abs=0.2)


@pytest.mark.parametrize(("lang", "score"), [("en", "85.5"), ("fr", "85,5"), ("ar", "85,5")])
def test_a_decimal_is_written_as_its_language_writes_it(lang, score):
    verdict = {**gesture.validate("even-blow", {}), "score": 85.5}
    assert score in coach.read("any", EXERCISES["even-blow"], verdict, lang)["summary"]
