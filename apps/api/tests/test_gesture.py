"""Exercises done with the hand: what the engine measures in a trace, and what becomes of the trace."""

import copy
import json

import pytest

from app.core.config import content_root
from app.models.entities import SimulationSession
from app.services.simulations import coach, gesture
from tests.conftest import API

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


def test_every_studio_has_exercises_for_the_hand(visitor):
    for slug in ("zellige", "loom", "woodworking"):
        shop = visitor.get(f"{API}/workshops/{slug}").json()
        by_hand = [c for c in shop["definition"]["challenges"] if "gesture" in c]
        assert [c["id"] for c in by_hand] == [c["id"] for c in gesture.of_studio(slug)]
        assert len(by_hand) == 2
        assert "no practitioner has set them" in shop["definition"]["gesture_limitation"]
        for c in by_hand:
            assert shop["challenge_skills"][c["id"]], "each one belongs to a skill of its craft"
            assert set(c["rubric"]) <= set(shop["labels"])
    benches = {b["slug"]: b["challenges"] for b in visitor.get(f"{API}/workshops").json()}
    assert [c["id"] for c in benches["loom"] if c["gesture"]] == ["edge-to-edge", "even-turns"]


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


@pytest.mark.parametrize(
    "trace",
    [
        "a string",
        [[0, 0.5, 0.5]],
        [[0, 0.5, 0.5, True]],
        [[0, 0.5, "0.5", 0.1]],
        [[10, 0.5, 0.5, 0.1], [10, 0.5, 0.5, 0.1]],
        [[0, 0.5, 0.5, 0]],
        [[0, 50, 0.5, 0.1]],
        [[200_000, 0.5, 0.5, 0.1]],
        [[k, 0.5, 0.5, 0.1] for k in range(gesture.MAX_SAMPLES + 1)],
    ],
    ids=[
        "text",
        "three-numbers",
        "a-boolean",
        "a-word",
        "time-stands-still",
        "no-palm",
        "far-away",
        "too-late",
        "long",
    ],
)
def test_a_trace_that_no_camera_gave_is_refused(visitor, trace):
    answer = visitor.post(
        f"{API}/workshops/zellige/validate", json={"challenge_id": "even-blow", "state": {"trace": trace}}
    )
    assert answer.status_code == 422


def test_an_exercise_belongs_to_its_studio(visitor):
    state = case("edge-to-edge", "good")["state"]
    body = {"challenge_id": "edge-to-edge", "state": state}
    assert visitor.post(f"{API}/workshops/loom/validate", json=body).json()["passed"]
    assert visitor.post(f"{API}/workshops/zellige/validate", json=body).status_code == 404


def test_the_account_keeps_the_result_and_not_the_movement(learner, db):
    state = case("even-blow", "slows-down")["state"]
    body = {"challenge_id": "even-blow", "state": state}
    checked = learner.post(f"{API}/workshops/zellige/validate", json=body).json()
    assert checked["saved"] and len(checked["report"]["strokes"]) == 12
    learner.put(f"{API}/workshops/zellige/draft", json=body)

    row = db.query(SimulationSession).filter_by(challenge_id="even-blow").one()
    assert row.state == {} and row.best_score == checked["score"]
    assert "strokes" not in row.last_verdict["report"]
    session = learner.get(f"{API}/workshops/zellige").json()["sessions"]["even-blow"]
    assert session["state"] == {} and session["attempts"] == 1

    # nor does it come back as a piece of a portfolio
    piece = {"workshop": "zellige", "challenge_id": "even-blow", "title": "My hand", "state": state}
    assert learner.post(f"{API}/projects", json=piece).status_code == 422

    # what is left is enough for the mentor to say why it did not pass
    answer = learner.post(f"{API}/tutor/ask?lang=en", json={"mode": "mistake"}).json()
    assert "You slow down" in json.dumps(answer)


@pytest.mark.parametrize(("lang", "score"), [("en", "85.5"), ("fr", "85,5"), ("ar", "85,5")])
def test_a_decimal_is_written_as_its_language_writes_it(lang, score):
    verdict = {**gesture.validate("even-blow", {}), "score": 85.5}
    assert score in coach.read("any", EXERCISES["even-blow"], verdict, lang)["summary"]
