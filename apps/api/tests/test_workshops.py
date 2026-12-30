from __future__ import annotations

import json

import pytest

from app.core.config import content_root
from tests.conftest import API, new_account
from tests.test_courses import keys

GOLDEN = {
    name: json.loads((content_root() / "simulations" / "golden" / f"{name}.json").read_text(encoding="utf-8"))["cases"]
    for name in ("zellige", "loom", "woodworking")
}
CASES = [(shop, case) for shop, cases in GOLDEN.items() for case in cases]


def state_of(shop: str, case: dict) -> dict:
    return {"tiles": case["tiles"]} if shop == "zellige" else case["state"]


def test_three_studios_are_open(visitor):
    shops = visitor.get(f"{API}/workshops").json()
    # benches built from recordings by other tests are listed too; these three always are
    built_in = [s for s in shops if s["kind"] != "process"]
    exercises = {s["slug"]: [bool(c["gesture"]) for c in s["challenges"]] for s in built_in}
    assert exercises == {  # those of the bench first, then those done with the hand
        "zellige": [False] * 7 + [True] * 2,
        "loom": [False] * 6 + [True] * 2,
        "woodworking": [False] * 4 + [True] * 2,
    }
    assert all(s["limitation"] for s in shops), "each studio says what it cannot check"
    assert [s["language"] for s in built_in] == ["en"] * 3
    first = built_in[0]["challenges"][0]
    assert first == {
        "id": "almond-ring",
        "title": "Set the eight almonds",
        "level": "beginner",
        "minutes": 3,
        "gesture": None,
        "given": None,
        "passed": False,
        "attempts": 0,
        "best_score": None,
    }


def test_the_list_of_studios_tells_what_a_learner_tried_and_passed(visitor):
    client, _ = new_account()
    good = next(c for c in GOLDEN["loom"] if c["challenge"] == "plain-weave" and c["passed"])
    bad = next(c for c in GOLDEN["loom"] if c["challenge"] == "twill" and not c["passed"])
    for case in (good, bad):
        client.post(f"{API}/workshops/loom/validate", json={"challenge_id": case["challenge"], "state": case["state"]})
    draft = {"picks": [{"t": 0, "y": "indigo"}]}
    client.put(f"{API}/workshops/loom/draft", json={"challenge_id": "free", "state": draft})

    def known(who) -> dict[str, tuple]:
        """The exercises that carry anything of the learner."""
        rows = [c for s in who.get(f"{API}/workshops").json() for c in s["challenges"]]
        told = {c["id"]: (c["passed"], c["attempts"], c["best_score"]) for c in rows}
        return {name: values for name, values in told.items() if values != (False, 0, None)}

    # tried is not passed, and a draft that was never checked has no score, not a score of nothing
    assert known(client) == {"plain-weave": (True, 1, 100), "twill": (False, 1, round(bad["score"]))}
    assert known(visitor) == {} and known(new_account()[0]) == {}, "nobody sees somebody else's work"
    world = client.get(f"{API}/crafts/hand-weaving/world").json()
    here = next(s for s in client.get(f"{API}/workshops").json() if s["slug"] == "loom")
    kept = ("id", "title", "level", "minutes", "gesture", "given", "passed", "attempts", "best_score")
    assert [{k: c[k] for k in kept} for c in world["workshops"][0]["challenges"]] == here["challenges"]


def test_the_loom_shows_the_cloth_to_weave_not_the_treadles(visitor):
    challenges = {c["id"]: c for c in visitor.get(f"{API}/workshops/loom").json()["definition"]["challenges"]}
    cloth = challenges["twill"]["goal"]["cloth"]
    assert len(cloth["rows"]) == len(cloth["yarns"]) == 12
    assert all(len(row) == len(challenges["twill"]["threading"]) and set(row) <= {0, 1} for row in cloth["rows"])
    # a twill lifts two shafts of four on every pick: half of the warp is up
    assert all(sum(row) == len(row) // 2 for row in cloth["rows"])
    assert "cloth" not in challenges["free"]["goal"]


@pytest.mark.parametrize("shop", ["zellige", "loom", "woodworking"])
def test_a_studio_never_sends_its_solutions(visitor, shop):
    body = visitor.get(f"{API}/workshops/{shop}?lang=fr").json()
    assert not {"solution", "bestCut", "target"} & keys(body["definition"])
    assert body["sessions"] == {} and body["definition"]["challenges"]
    for challenge in body["definition"]["challenges"]:
        assert isinstance(challenge["title"], str) and challenge["rubric"] and challenge["passScore"]


@pytest.mark.parametrize("shop,case", CASES, ids=[f"{s}:{c['challenge']}:{c['name']}" for s, c in CASES])
def test_the_server_gives_the_recorded_verdict(visitor, shop, case):
    """The same vectors are checked by the browser engine: both must agree with these numbers."""
    verdict = visitor.post(
        f"{API}/workshops/{shop}/validate", json={"challenge_id": case["challenge"], "state": state_of(shop, case)}
    )
    assert verdict.status_code == 200, verdict.text
    body = verdict.json()
    assert body["score"] == case["score"] and body["passed"] is case["passed"]
    assert body["saved"] is False and body["earned"] == []
    if "criteria" in case:
        assert {c["id"]: c["earned"] for c in body["criteria"]} == {c["id"]: c["earned"] for c in case["criteria"]}


def test_work_is_kept_only_for_a_signed_in_learner():
    client, _ = new_account()
    good = next(c for c in GOLDEN["loom"] if c["challenge"] == "plain-weave" and c["passed"])
    bad = next(c for c in GOLDEN["loom"] if c["challenge"] == "plain-weave" and not c["passed"])
    first = client.post(
        f"{API}/workshops/loom/validate", json={"challenge_id": "plain-weave", "state": bad["state"]}
    ).json()
    assert first["saved"] is True and first["passed"] is False and first["earned"] == []
    second = client.post(
        f"{API}/workshops/loom/validate", json={"challenge_id": "plain-weave", "state": good["state"]}
    ).json()
    assert second["passed"] is True and second["best_score"] == 100 and second["earned"] == ["first_cloth"]
    # a later, worse attempt does not take the pass away
    third = client.post(
        f"{API}/workshops/loom/validate", json={"challenge_id": "plain-weave", "state": bad["state"]}
    ).json()
    assert third["passed"] is False and third["best_score"] == 100
    session = client.get(f"{API}/workshops/loom").json()["sessions"]["plain-weave"]
    assert session["passed"] is True and session["attempts"] == 3 and session["state"] == bad["state"]
    board = client.get(f"{API}/dashboard").json()
    assert [t["ref"] for t in board["tiles"]] == ["loom/plain-weave"]
    assert any(s["proven"] for s in client.get(f"{API}/skills").json() if s["craft_slug"] == "hand-weaving")


def test_hints_cost_points_and_are_remembered_by_the_server():
    client, _ = new_account()
    good = next(c for c in GOLDEN["woodworking"] if c["challenge"] == "mark-tenon" and c["score"] == 100)
    with_hints = client.post(
        f"{API}/workshops/woodworking/validate",
        json={"challenge_id": "mark-tenon", "state": good["state"], "hints_used": 2},
    ).json()
    assert with_hints["score"] == 90 and with_hints["hintPenalty"] == 10
    # claiming zero hints afterwards changes nothing
    again = client.post(
        f"{API}/workshops/woodworking/validate",
        json={"challenge_id": "mark-tenon", "state": good["state"], "hints_used": 0},
    ).json()
    assert again["score"] == 90


def test_every_exercise_means_every_exercise():
    """The open bench is no exercise: a panel that passes there does not stand in for one that was left out."""
    client, _ = new_account()
    solutions = {case["challenge"]: state_of("zellige", case) for case in GOLDEN["zellige"] if case["passed"]}
    shop = client.get(f"{API}/workshops/zellige").json()["definition"]["challenges"]
    fixed = {c["id"]: c["fixed"] for c in shop if "gesture" not in c}
    panel = {"tiles": [*fixed["star-field"], *solutions["star-field"]["tiles"]]}
    left_out, *others = solutions.items()

    def earned(challenge: str, state: dict) -> list[str]:
        body = {"challenge_id": challenge, "state": state}
        answer = client.post(f"{API}/workshops/zellige/validate", json=body).json()
        assert answer["passed"], challenge
        return answer["earned"]

    for challenge, state in [*others, ("free", panel)]:
        assert "every_challenge" not in earned(challenge, state)
    assert "every_challenge" in earned(*left_out)


def test_a_draft_is_saved_and_found_again():
    client, _ = new_account()
    state = {"picks": [{"t": 0, "y": "indigo"}, {"t": 1, "y": "ivory"}]}
    kept = client.put(f"{API}/workshops/loom/draft", json={"challenge_id": "twill", "state": state}).json()
    session = client.get(f"{API}/workshops/loom").json()["sessions"]["twill"]
    assert session["state"] == state and session["attempts"] == 0 and session["passed"] is False
    # a browser that keeps a copy of its own compares the times to know which is the later one
    assert kept == {"saved": True, "kept_at": session["kept_at"]}
    state["picks"].pop()
    later = client.put(f"{API}/workshops/loom/draft", json={"challenge_id": "twill", "state": state}).json()
    assert later["kept_at"] > kept["kept_at"]
    assert client.put(f"{API}/workshops/loom/draft", json={"challenge_id": "nope", "state": state}).status_code == 404


def test_strange_input_is_refused_not_scored(visitor):
    assert (
        visitor.post(
            f"{API}/workshops/zellige/validate", json={"challenge_id": "nope", "state": {"tiles": []}}
        ).status_code
        == 404
    )
    assert visitor.post(f"{API}/workshops/nope/validate", json={"challenge_id": "x", "state": {}}).status_code == 404
    for state in (
        {"tiles": "many"},
        {"tiles": [{"shape": "dragon", "x": 0, "y": 0}]},
        {"tiles": [{"shape": "khatam"}]},
        {"tiles": [[1, 2, 3]]},
    ):
        answer = visitor.post(f"{API}/workshops/zellige/validate", json={"challenge_id": "almond-ring", "state": state})
        assert answer.status_code in (200, 422), state
        if answer.status_code == 200:
            assert answer.json()["passed"] is False and answer.json()["score"] < 50
    for state in (
        {"picks": "x"},
        {"picks": [{"t": 99, "y": "ivory"}]},
        {"picks": [{"t": 0, "y": "neon"}]},
        {"picks": [1, 2]},
    ):
        answer = visitor.post(f"{API}/workshops/loom/validate", json={"challenge_id": "plain-weave", "state": state})
        assert answer.status_code in (200, 422), state
        if answer.status_code == 200:
            assert answer.json()["passed"] is False
    for state in ({"ops": [{"op": "explode"}]}, {"ops": "x"}, {"ops": [{"op": "place", "part": "leg", "slot": "zz"}]}):
        answer = visitor.post(f"{API}/workshops/woodworking/validate", json={"challenge_id": "stool", "state": state})
        assert answer.status_code in (200, 422), state
        if answer.status_code == 200:
            assert answer.json()["passed"] is False
    huge = {"tiles": [{"shape": "khatam", "x": 0, "y": 0, "rot": 0, "glaze": "x" * 300}] * 800}
    assert (
        visitor.post(f"{API}/workshops/zellige/validate", json={"challenge_id": "free", "state": huge}).status_code
        == 413
    )


def test_projects_are_scored_by_the_server_and_private_by_default(visitor):
    owner, _ = new_account("Maker One")
    other, _ = new_account("Maker Two")
    good = next(c for c in GOLDEN["zellige"] if c["challenge"] == "almond-ring" and c["passed"])
    made = owner.post(
        f"{API}/projects",
        json={
            "workshop": "zellige",
            "challenge_id": "almond-ring",
            "title": "My first star",
            "state": {"tiles": good["tiles"]},
        },
    )
    assert made.status_code == 201
    project = made.json()
    assert project["score"] == good["score"] and project["passed"] is True and project["is_public"] is False
    # a kept piece says where it was made, in the reader's language
    assert (project["bench"], project["exercise"], project["kind"], project["craft_slug"]) == (
        "Zellige Studio",
        "Set the eight almonds",
        "zellige",
        "zellige-fes",
    )
    assert owner.get(f"{API}/projects?lang=fr").json()[0]["exercise"] != "Set the eight almonds"
    assert other.get(f"{API}/projects/{project['id']}").status_code == 404
    assert other.patch(f"{API}/projects/{project['id']}", json={"title": "stolen"}).status_code == 404
    assert other.delete(f"{API}/projects/{project['id']}").status_code == 404
    # a score cannot be sent in, only earned
    edited = owner.patch(f"{API}/projects/{project['id']}", json={"state": {"tiles": []}, "title": "Emptied"}).json()
    assert edited["score"] == 0 and edited["passed"] is False and edited["title"] == "Emptied"
    owner.patch(f"{API}/projects/{project['id']}", json={"state": {"tiles": good["tiles"]}, "is_public": True})
    owner.patch(f"{API}/users/me/profile", json={"portfolio_public": True})
    slug = owner.get(f"{API}/users/me/profile").json()["portfolio_slug"]
    shown = visitor.get(f"{API}/portfolios/{slug}").json()
    assert [p["title"] for p in shown["projects"]] == ["Emptied"] and shown["name"] == "Maker One"
    assert shown["projects"][0]["bench"] == "Zellige Studio" and shown["projects"][0]["state"] == {
        "tiles": good["tiles"]
    }
    assert owner.delete(f"{API}/projects/{project['id']}").status_code == 204
    assert owner.get(f"{API}/projects").json() == []
