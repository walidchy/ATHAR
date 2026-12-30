"""A practitioner's own gesture: given as points, let in by a reviewer, followed by learners, taken back by its maker."""

import json

import pytest
from sqlalchemy import delete

from app.core.config import content_root
from app.models.entities import GivenGesture, SimulationSession
from app.services.simulations import coach, example
from tests.conftest import API, new_account

CASES = json.loads((content_root() / "simulations/golden/gesture.json").read_text(encoding="utf-8"))["cases"]


def trace(exercise: str, name: str) -> list:
    return next(c for c in CASES if (c["challenge"], c["name"]) == (exercise, name))["state"]["trace"]


def gift(counts: str = "blow", points: list | None = None, **more) -> dict:
    return {
        "workshop": "zellige",
        "title": "La frappe du menqach",
        "note": "Le poignet reste souple.",
        "language": "fr",
        "maker": "Maâlem d'essai",
        "counts": counts,
        "trace": points or trace("keep-the-beat", "good"),
        "own": True,
        "agreed": True,
    } | more


def exercises(client, slug: str = "zellige") -> dict[str, dict]:
    return {c["id"]: c for c in client.get(f"{API}/workshops/{slug}").json()["definition"]["challenges"]}


@pytest.fixture(autouse=True)
def _benches_as_they_were(db):
    """Every other test counts the exercises of a bench: none of these gestures outlives its test."""
    yield
    db.execute(delete(GivenGesture))
    db.execute(delete(SimulationSession).where(SimulationSession.challenge_id.startswith(example.PREFIX)))
    db.commit()


@pytest.fixture()
def given(reviewer):
    """A gesture a practitioner gave and a reviewer let in, with the practitioner who gave it."""
    maker, _ = new_account("Test Maker", artisan=True)
    row = maker.post(f"{API}/gestures", json=gift()).json()
    answer = reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
    assert answer.status_code == 200, answer.text
    return maker, answer.json()


def test_a_gesture_can_be_given_at_every_bench_that_has_an_engine(visitor):
    told = visitor.get(f"{API}/gestures/form").json()
    assert [w["slug"] for w in told["workshops"]] == ["zellige", "loom", "woodworking"]
    assert all(w["title"] and w["environment"]["accent"] for w in told["workshops"])
    assert (told["fewest"], told["most"]) == (8, 20)


def test_a_practitioner_is_told_what_was_read_before_giving_anything(db):
    maker, _ = new_account("Test Maker")
    found = maker.post(f"{API}/gestures/read", json={"counts": "blow", "trace": trace("keep-the-beat", "good")})
    assert found.status_code == 200
    assert found.json() | {"strokes": None} == {
        "count": 16,
        "beat": 641.113,
        "length": 1.507,
        "seen": 1.0,
        "strokes": None,
        "problem": None,
    }
    assert db.query(GivenGesture).count() == 0


@pytest.mark.parametrize(
    ("points", "problem"),
    [
        (trace("even-blow", "seven-blows"), "few"),
        (trace("even-blow", "hand-lost"), "sight"),
        # what a mouse draws at the bench: the same palm from the first point to the last
        ([[t, x, y, 0.16] for t, x, y, _ in trace("keep-the-beat", "good")], "drawn"),
    ],
    ids=["few", "sight", "drawn"],
)
def test_a_gesture_nobody_could_follow_is_not_taken(points, problem):
    maker, _ = new_account("Test Maker")
    assert maker.post(f"{API}/gestures/read", json={"counts": "blow", "trace": points}).json()["problem"] == problem
    refused = maker.post(f"{API}/gestures", json=gift(points=points))
    assert refused.status_code == 422 and refused.json()["detail"]["problem"] == problem


@pytest.mark.parametrize(
    ("changed", "status"),
    [
        ({"own": False}, 422),
        ({"agreed": False}, 422),
        ({"title": " "}, 422),
        ({"trace": [[0, 0.5, 0.5]]}, 422),
        ({"workshop": "nowhere"}, 404),
    ],
)
def test_it_is_given_whole_and_with_its_makers_word_or_not_at_all(changed, status, visitor, db):
    maker, _ = new_account("Test Maker")
    assert maker.post(f"{API}/gestures", json=gift(**changed)).status_code == status
    assert visitor.post(f"{API}/gestures", json=gift()).status_code == 401
    assert db.query(GivenGesture).count() == 0


def test_a_reviewer_lets_it_in_before_any_learner_sees_it(reviewer, visitor):
    maker, account = new_account("Test Maker")
    row = maker.post(f"{API}/gestures", json=gift())
    assert row.status_code == 201, row.text
    row = row.json()
    assert (row["status"], row["exercise"], row["count"]) == ("submitted", None, 16)
    assert "artisan" in maker.get(f"{API}/auth/me").json()["user"]["roles"]
    assert example.PREFIX + row["id"] not in exercises(visitor)

    waiting = reviewer.get(f"{API}/review/queue").json()["gestures"]
    assert [(g["id"], g["contributor"], g["workshop"]) for g in waiting] == [(row["id"], "Test Maker", "zellige")]
    # the line the hand followed can be drawn; the gesture itself stays with its maker
    assert 100 < len(waiting[0]["path"]) <= 240 and not waiting[0]["own"] and "trace" not in waiting[0]
    # a learner cannot decide, and neither can its maker
    for client in (maker, new_account()[0]):
        refused = client.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
        assert refused.status_code == 403

    decided = reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"}).json()
    assert decided["status"] == "approved" and decided["exercise"] == example.PREFIX + row["id"]
    assert reviewer.get(f"{API}/review/queue").json()["gestures"] == []
    # a decision is taken once
    again = reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "declined"})
    assert again.status_code == 404
    assert account["email"] not in json.dumps(exercises(visitor))


def test_the_exercise_asks_for_the_practitioners_own_count_pace_and_reach(given, visitor):
    _, row = given
    asked = exercises(visitor)[row["exercise"]]
    assert asked["gesture"] == {"way": "down", "counts": "blow", "count": 16, "tempo": 641, "least": 1.21}
    assert asked["title"] == "La frappe du menqach"
    assert asked["given"] | {"strokes": None} == {
        "maker": "Maâlem d'essai",
        "note": "Le poignet reste souple.",
        "language": "fr",
        "sample": False,
        "strokes": None,
        "beat": 641.113,
        "length": 1.507,
    }
    assert len(asked["given"]["strokes"]) == 16
    assert "a practitioner's own" in asked["limitation"]
    # read by the same coach as every gesture, in the three languages
    assert sum(asked["rubric"].values()) == 100 and set(asked["mustPass"]) <= set(asked["rubric"])
    assert set(asked["rubric"]) <= set(coach.labels("gesture", "en"))
    for lang in ("fr", "ar"):
        told = visitor.get(f"{API}/workshops/zellige?lang={lang}").json()["definition"]["challenges"]
        other = next(c for c in told if c["id"] == row["exercise"])
        assert other["story"] != asked["story"] and other["given"]["note"] == asked["given"]["note"]
    listed = {b["slug"]: b["challenges"] for b in visitor.get(f"{API}/workshops").json()}["zellige"]
    assert listed[-1]["id"] == row["exercise"] and listed[-1]["gesture"]["tempo"] == 641
    assert listed[-1]["given"] == {"maker": "Maâlem d'essai", "sample": False, "language": "fr"}
    assert [c["given"] for c in listed[:-1]] == [None] * (len(listed) - 1)


@pytest.mark.parametrize(
    ("name", "passed", "said"),
    [
        ("good", True, []),
        ("too-fast", False, ["gesture.tempo.fast"]),
    ],
)
def test_a_learner_is_measured_against_the_practitioner(given, name, passed, said):
    _, row = given
    learner, _ = new_account()
    body = {"challenge_id": row["exercise"], "state": {"trace": trace("keep-the-beat", name)}}
    checked = learner.post(f"{API}/workshops/zellige/validate", json=body).json()
    assert checked["passed"] is passed and checked["saved"]
    assert [f["key"] for f in checked["coach"]["findings"]] == said
    # a gesture leaves no piece to keep, whoever it is measured against
    piece = {"workshop": "zellige", "challenge_id": row["exercise"], "title": "My hand", "state": body["state"]}
    assert learner.post(f"{API}/projects", json=piece).status_code == 422


def test_a_reach_shorter_than_the_practitioners_is_said(given, visitor):
    _, row = given
    body = {"challenge_id": row["exercise"], "state": {"trace": trace("even-blow", "gets-smaller")}}
    checked = visitor.post(f"{API}/workshops/zellige/validate", json=body).json()
    assert not checked["passed"]
    assert "gesture.long.short" in [f["key"] for f in checked["coach"]["findings"]]


@pytest.mark.parametrize(
    ("counts", "source", "way", "count"),
    [("pass", "edge-to-edge", "own", 16), ("turn", "even-turns", "round", 10)],
)
def test_a_pass_and_a_turn_are_given_as_a_blow_is(counts, source, way, count, reviewer, visitor):
    maker, _ = new_account("Test Maker")
    points = trace(source, "good")
    row = maker.post(f"{API}/gestures", json=gift(counts, points, workshop="loom")).json()
    reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
    asked = exercises(visitor, "loom")[example.PREFIX + row["id"]]
    assert (asked["gesture"]["way"], asked["gesture"]["count"]) == (way, count)
    body = {"challenge_id": asked["id"], "state": {"trace": points}}
    assert visitor.post(f"{API}/workshops/loom/validate", json=body).json()["score"] == 100
    # it belongs to the bench it was given to, and to no other
    assert asked["id"] not in exercises(visitor)
    assert visitor.post(f"{API}/workshops/zellige/validate", json=body).status_code == 404


def test_what_a_demonstration_account_gives_is_called_a_sample(artisan, reviewer, visitor):
    row = artisan.post(f"{API}/gestures", json=gift()).json()
    assert row["is_sample"]
    assert reviewer.get(f"{API}/review/queue").json()["gestures"][0]["is_sample"]
    reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
    asked = exercises(visitor)[example.PREFIX + row["id"]]
    assert asked["given"]["sample"]
    assert "No practitioner made it" in asked["limitation"] and "practitioner's own" not in asked["limitation"]


def test_a_gesture_that_is_declined_is_told_why_and_never_shown(reviewer, visitor):
    maker, _ = new_account("Test Maker")
    row = maker.post(f"{API}/gestures", json=gift()).json()
    body = {"decision": "declined", "note": "This is a wave, not a blow."}
    assert reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json=body).json()["status"] == "declined"
    mine = maker.get(f"{API}/gestures").json()
    assert [(g["status"], g["review_note"], g["exercise"]) for g in mine] == [("declined", body["note"], None)]
    assert example.PREFIX + row["id"] not in exercises(visitor)


def test_nobody_lets_their_own_gesture_in_but_an_administrator(reviewer, admin):
    row = reviewer.post(f"{API}/gestures", json=gift()).json()
    assert [g["own"] for g in reviewer.get(f"{API}/review/queue").json()["gestures"]] == [True]
    assert [g["own"] for g in admin.get(f"{API}/review/queue").json()["gestures"]] == [False]
    own = reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
    assert own.status_code == 403
    theirs = admin.post(f"{API}/gestures", json=gift()).json()
    assert (
        admin.post(f"{API}/review/gestures/{theirs['id']}/decision", json={"decision": "approved"}).status_code == 200
    )


def test_its_maker_takes_it_back_and_it_leaves_the_bench_at_once(given, visitor):
    maker, row = given
    learner, _ = new_account()
    body = {"challenge_id": row["exercise"], "state": {"trace": trace("keep-the-beat", "good")}}
    assert learner.post(f"{API}/workshops/zellige/validate", json=body).json()["passed"]

    stranger, _ = new_account()
    assert stranger.post(f"{API}/gestures/{row['id']}/withdraw").status_code == 404
    assert stranger.get(f"{API}/gestures/{row['id']}").status_code == 404
    assert stranger.delete(f"{API}/gestures/{row['id']}").status_code == 404

    taken = maker.post(f"{API}/gestures/{row['id']}/withdraw").json()
    assert (taken["status"], taken["exercise"]) == ("withdrawn", None)
    assert row["exercise"] not in exercises(visitor)
    assert learner.post(f"{API}/workshops/zellige/validate", json=body).status_code == 404
    # what the learner did there does not break their own pages
    assert learner.get(f"{API}/workshops/zellige").status_code == 200
    assert learner.get(f"{API}/dashboard").status_code == 200

    # its maker still holds it, points and all, until they delete it
    assert maker.get(f"{API}/gestures/{row['id']}").json()["trace"] == trace("keep-the-beat", "good")
    assert maker.delete(f"{API}/gestures/{row['id']}").status_code == 204
    assert maker.get(f"{API}/gestures").json() == []


def test_it_is_in_the_export_and_leaves_with_the_account(reviewer, visitor, db):
    maker, account = new_account("Test Maker")
    row = maker.post(f"{API}/gestures", json=gift()).json()
    reviewer.post(f"{API}/review/gestures/{row['id']}/decision", json={"decision": "approved"})
    kept = maker.get(f"{API}/users/me/export").json()["gestures"]
    assert [(g["title"], g["status"], len(g["trace"])) for g in kept] == [("La frappe du menqach", "approved", 171)]

    assert maker.request("DELETE", f"{API}/users/me", json={"password": account["password"]}).status_code == 204
    assert db.query(GivenGesture).count() == 0
    assert example.PREFIX + row["id"] not in exercises(visitor)
