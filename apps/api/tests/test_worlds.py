"""A craft as a place to learn, the coach that reads verdicts aloud, and project briefs."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from app.core.config import content_root
from app.services.simulations import joinery
from tests.conftest import API, new_account
from tests.test_workshops import CASES, GOLDEN, state_of

BRIEFS = json.loads((content_root() / "projects.json").read_text(encoding="utf-8"))["projects"]
COACHING = json.loads((content_root() / "simulations" / "coaching.json").read_text(encoding="utf-8"))
ENVIRONMENTS = json.loads((content_root() / "atlas" / "environments.json").read_text(encoding="utf-8"))
PATTERNS = {
    "rings",
    "grain",
    "weave",
    "stitch",
    "hammer",
    "courses",
    "plait",
    "arc",
    "pages",
    "strings",
    "khatam",
    "spiral",
}
HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")


# ---------------------------------------------------------------- environments


def test_every_craft_has_a_workshop_of_its_own_to_be_shown_in(visitor):
    crafts = visitor.get(f"{API}/atlas?lang=fr").json()["crafts"]
    for craft in crafts:
        env = craft["environment"]
        assert env["pattern"] in PATTERNS, craft["slug"]
        assert all(HEX.match(env[k]) for k in ("accent", "accent2", "surface", "deep", "ink")), craft["slug"]
        assert env["label"] and env["bench"] and isinstance(env["bench"], str)
        assert env["key"] in (craft["slug"], craft["family"])
    by_slug = {c["slug"]: c["environment"] for c in crafts}
    # a craft with touches of its own is not dressed like the rest of its family
    assert by_slug["zellige-fes"]["key"] == "zellige-fes" and by_slug["zellige-fes"]["pattern"] == "khatam"
    assert by_slug["zellige-fes"] != by_slug["zellige-tetouan"]
    families = {c["family"] for c in crafts}
    assert families <= set(ENVIRONMENTS["families"]), "a family without an environment would fall back silently"
    assert set(ENVIRONMENTS["crafts"]) <= set(by_slug), "an environment is written for a craft that does not exist"


# ---------------------------------------------------------------------- worlds


def test_a_world_says_what_is_open_and_what_is_still_missing(visitor):
    full = visitor.get(f"{API}/crafts/zellige-fes/world").json()
    steps = {c["step"]: c for c in full["cycle"]}
    assert list(steps) == [
        "discover",
        "understand",
        "watch",
        "explore",
        "ask",
        "practise",
        "feedback",
        "challenge",
        "project",
        "track",
    ]
    for step in ("discover", "understand", "explore", "ask", "practise", "feedback", "challenge", "project", "track"):
        assert steps[step]["open"] and steps[step]["count"] > 0 and steps[step]["href"], step
    assert full["open_steps"] == sum(1 for c in full["cycle"] if c["open"])
    assert steps["explore"]["count"] == 6, "one moving figure per lesson of the course"
    assert [len(w["challenges"]) for w in full["workshops"]] == [7 + 2], "the bench, and the hand"
    assert [p["slug"] for p in full["paths"]] == ["discover-zellige", "compose-a-panel"]
    assert full["signed_in"] is False and full["mentor"]["open"]
    assert full["next"] == {
        "reason": "start_path",
        "path": full["paths"][0]["title"],
        "title": full["paths"][0]["items"][0]["title"],
        "type": "lesson",
        "href": "/learn/geometry-of-a-wall/two-squares",
        "position": 1,
        "of": 4,
    }

    bare = visitor.get(f"{API}/crafts/damascening/world").json()
    closed = {c["step"] for c in bare["cycle"] if not c["open"]}
    # it has public sources to discover it by and films to watch it in, and nothing else yet
    assert closed == {"understand", "explore", "ask", "practise", "feedback", "challenge", "project", "track"}
    unknown = visitor.get(f"{API}/crafts/taouka/world").json()
    assert unknown["open_steps"] == 0 and unknown["films"] == [] and not any(c["open"] for c in unknown["cycle"])
    assert all(c["href"] is None for c in bare["cycle"] if not c["open"]), "a closed step leads nowhere"
    assert bare["paths"] == [] and bare["projects"] == [] and bare["workshops"] == [] and bare["next"] is None
    assert bare["mentor"] == {"passages": 0, "open": False}
    assert visitor.get(f"{API}/crafts/nope/world").status_code == 404


def test_a_world_follows_the_learner_who_works_in_it():
    client, _ = new_account()
    before = client.get(f"{API}/crafts/hand-weaving/world").json()
    assert before["signed_in"] and before["next"]["reason"] == "start_path" and before["paths"][0]["done"] == 0
    assert all(s["state"] == "untouched" and s["mastery"] == 0 for s in before["skills"])
    good = next(c for c in GOLDEN["loom"] if c["challenge"] == "plain-weave" and c["passed"])
    assert client.post(
        f"{API}/workshops/loom/validate", json={"challenge_id": "plain-weave", "state": good["state"]}
    ).json()["passed"]
    after = client.get(f"{API}/crafts/hand-weaving/world").json()
    path = after["paths"][0]
    assert [i["done"] for i in path["items"]][:2] == [False, True] and path["done"] == 1
    # an exercise is not its lesson: the lessons of the course are all still to do, and each names its drawing
    outline = after["courses"][0]["outline"]
    assert [each["slug"] for each in outline] == ["over-under", "the-walking-line", "the-cloth-tells", "there-and-back"]
    assert not any(each["done"] for each in outline) and all(each["figure"] for each in outline)
    # the lesson before it is still to do, so that is what comes next
    assert after["next"] | {"href": None} == {
        "reason": "continue_path",
        "path": path["title"],
        "title": path["items"][0]["title"],
        "type": "lesson",
        "href": None,
        "position": 2,
        "of": len(path["items"]),
    }
    shop = after["workshops"][0]
    first = next(c for c in shop["challenges"] if c["id"] == "plain-weave")
    assert first["passed"] and first["best_score"] == 100 and first["attempts"] == 1
    assert first["lesson"]["href"] == "/learn/reading-a-cloth/over-under"
    skill = next(s for s in after["skills"] if s["slug"] == "interlacing")
    assert skill["state"] == "growing" and 0 < skill["mastery"] <= 1 and skill["proven"] == 1
    # somebody else's world is untouched
    other, _ = new_account()
    assert other.get(f"{API}/crafts/hand-weaving/world").json()["paths"][0]["done"] == 0


# -------------------------------------------------------------------- projects


@pytest.mark.parametrize("brief", BRIEFS, ids=[b["slug"] for b in BRIEFS])
def test_every_step_of_a_project_is_proved_by_a_line_of_the_verdict(visitor, brief):
    shop = visitor.get(f"{API}/workshops/{brief['workshop']}").json()
    challenge = next(c for c in shop["definition"]["challenges"] if c["id"] == brief["challenge"])
    shown = next(p for p in shop["projects"] if p["slug"] == brief["slug"])
    assert {s["criterion"] for s in shown["steps"]} == set(challenge["rubric"]), (
        "a step nobody checks, or a check nobody explains"
    )
    assert all(isinstance(s["title"], str) and s["title"] and s["body"] for s in shown["steps"])
    for lang in ("en", "fr", "ar"):
        for field in ("title", "brief", "result"):
            assert brief[field][lang].strip(), (field, lang)
    world = visitor.get(f"{API}/crafts/{brief['craft']}/world").json()
    listed = next(p for p in world["projects"] if p["slug"] == brief["slug"])
    assert len(listed["prerequisites"]) == len(brief["prerequisites"]), (
        "a prerequisite points at a lesson or challenge that does not exist"
    )
    assert listed["href"] == f"/workshops/{brief['workshop']}?challenge={brief['challenge']}&project={brief['slug']}"
    assert listed["kept"] == 0 and listed["passed"] is False


def test_a_project_counts_once_the_piece_is_kept():
    client, _ = new_account()
    good = next(c for c in GOLDEN["woodworking"] if c["challenge"] == "stool" and c["passed"])
    bad = next(c for c in GOLDEN["woodworking"] if c["challenge"] == "stool" and not c["passed"])
    made = client.post(
        f"{API}/projects",
        json={"workshop": "woodworking", "challenge_id": "stool", "title": "Too fast", "state": bad["state"]},
    )
    assert made.status_code == 201 and made.json()["passed"] is False
    project = next(
        p
        for p in client.get(f"{API}/crafts/cedar-woodwork/world").json()["projects"]
        if p["slug"] == "a-stool-assembled-dry"
    )
    assert project["kept"] == 1 and project["passed"] is False, (
        "a kept piece that does not pass is not a finished project"
    )
    client.post(
        f"{API}/projects",
        json={"workshop": "woodworking", "challenge_id": "stool", "title": "My stool", "state": good["state"]},
    )
    project = next(
        p
        for p in client.get(f"{API}/crafts/cedar-woodwork/world").json()["projects"]
        if p["slug"] == "a-stool-assembled-dry"
    )
    assert project["kept"] == 2 and project["passed"] is True


# ----------------------------------------------------------------------- coach


def test_every_line_a_studio_can_score_has_a_name_in_three_languages(visitor):
    by_hand = set(COACHING["labels"]["gesture"])
    for shop in ("zellige", "loom", "woodworking"):
        # a studio sends the names of its bench and those of the hand together: none may hide another
        assert not by_hand & set(COACHING["labels"][shop])
        body = visitor.get(f"{API}/workshops/{shop}").json()
        scored = {cid for c in body["definition"]["challenges"] for cid in c["rubric"]}
        assert scored <= set(body["labels"]), f"{shop}: {scored - set(body['labels'])}"
        assert scored <= set(COACHING["labels"][shop]) | by_hand
    for entry in COACHING["messages"].values():
        for part in ("text", "fix"):
            if part in entry:
                assert all(entry[part][lang].strip() for lang in ("en", "fr", "ar"))
                # the same numbers are filled in every language
                assert (
                    len({tuple(sorted(re.findall(r"\{(\w+)\}", entry[part][lang]))) for lang in ("en", "fr", "ar")})
                    == 1
                )


@pytest.mark.parametrize("shop,case", CASES, ids=[f"{s}:{c['challenge']}:{c['name']}" for s, c in CASES])
def test_the_coach_says_only_what_the_engine_saw(visitor, shop, case):
    body = {"challenge_id": case["challenge"], "state": state_of(shop, case)}
    said = visitor.post(f"{API}/workshops/{shop}/coach", json=body)
    assert said.status_code == 200, said.text
    said = said.json()
    verdict = visitor.post(f"{API}/workshops/{shop}/validate", json=body).json()
    assert said["verdict"]["score"] == verdict["score"] == case["score"] and said["verdict"]["passed"] is case["passed"]
    short = {c["id"] for c in verdict["criteria"] if not c["ok"]}
    spoken = {f["criterion"] for f in said["findings"]}
    assert spoken <= short | {None}, "the coach blamed a line the engine did not mark down"
    for finding in said["findings"]:
        assert finding["text"] and "{" not in finding["text"] and "?" not in finding["text"], finding
        assert "{" not in finding.get("fix", "") and "?" not in finding.get("fix", "")
    required = [f["required"] for f in said["findings"]]
    assert required == sorted(required, reverse=True), "what blocks the piece is said first"
    if case["passed"]:
        assert said["summary"].startswith("This piece passes") and said["learn"]
        assert not any(f["required"] for f in said["findings"])
    else:
        assert said["learn"] == "", "the lesson of a piece is given when it is earned"
        assert said["findings"], "a piece that fails always gets a reason"


def test_the_coach_explains_the_last_refused_move_however_many_came_before(visitor):
    wrong_way = {"op": "place", "part": "leg", "slot": "leg-fr", "turn": 2, "bench": "A"}
    said = visitor.post(
        f"{API}/workshops/woodworking/coach", json={"challenge_id": "stool", "state": {"ops": [wrong_way] * 9}}
    ).json()
    refused = [f["move"] for f in said["verdict"]["report"]["faults"]]
    explained = [f["move"] for f in said["findings"] if f["criterion"] == "clean"]
    assert len(refused) > 6 and explained == refused[-6:]


def test_every_way_a_move_can_be_refused_has_words():
    source = Path(joinery.__file__).read_text(encoding="utf-8")
    codes = set(re.findall(r'Refused\("(\w+)"', source))
    assert {"crossed_tenons", "in_the_way"} <= codes
    assert not {f"woodworking.fault.{code}" for code in codes} - set(COACHING["messages"])


def test_the_coach_explains_a_refused_move_and_points_to_the_lesson(visitor):
    too_early = {
        "ops": [
            {"op": "place", "part": "seat", "slot": "seat", "bench": "A"},
            {"op": "place", "part": "leg", "slot": "leg-fl", "turn": 2, "bench": "A"},
        ]
    }
    said = visitor.post(
        f"{API}/workshops/woodworking/coach?lang=fr", json={"challenge_id": "stool", "state": too_early}
    ).json()
    faults = {f["key"]: f for f in said["findings"] if f["criterion"] == "clean"}
    assert set(faults) == {"woodworking.fault.seat_too_early", "woodworking.fault.mortise_outside"}
    assert (
        faults["woodworking.fault.seat_too_early"]["text"].startswith("Geste 1")
        and faults["woodworking.fault.seat_too_early"]["move"] == 0
    )
    assert (
        faults["woodworking.fault.mortise_outside"]["text"].startswith("Geste 2")
        and faults["woodworking.fault.mortise_outside"]["fix"]
    )
    assert said["lesson"]["href"] == "/learn/a-joint-that-holds/order-of-hands"
    assert said["labels"]["clean"] == "Aucun geste refusé"
    arabic = visitor.post(
        f"{API}/workshops/woodworking/coach?lang=ar",
        json={"challenge_id": "mark-tenon", "state": {"near": 4, "far": 20}},
    ).json()
    assert [f["key"] for f in arabic["findings"]] == ["woodworking.thickness.thick"] and "16" in arabic["findings"][0][
        "text"
    ]


def test_a_checked_piece_comes_back_with_the_coach():
    client, _ = new_account()
    body = {"challenge_id": "mark-tenon", "state": {"near": 4, "far": 20}}
    checked = client.post(f"{API}/workshops/woodworking/validate?lang=fr", json=body).json()
    assert checked["saved"] is True and checked["attempts"] == 1 and checked["passed"] is False
    assert [f["key"] for f in checked["coach"]["findings"]] == ["woodworking.thickness.thick"]
    assert checked["coach"]["summary"].startswith("Pas encore") and checked["coach"]["learn"] == ""
    asked = client.post(f"{API}/workshops/woodworking/coach?lang=fr", json=body).json()
    assert asked["findings"] == checked["coach"]["findings"], "checking and asking read the same verdict"
    right = client.post(
        f"{API}/workshops/woodworking/validate", json={"challenge_id": "mark-tenon", "state": {"near": 8, "far": 16}}
    ).json()
    assert right["passed"] is True and right["coach"]["learn"] and right["attempts"] == 2


def test_an_empty_bench_is_called_empty_and_asking_leaves_no_trace():
    client, _ = new_account()
    said = client.post(
        f"{API}/workshops/zellige/coach", json={"challenge_id": "almond-ring", "state": {"tiles": []}}
    ).json()
    assert [f["key"] for f in said["findings"]] == ["zellige.empty"] and said["verdict"]["passed"] is False
    assert client.get(f"{API}/workshops/zellige").json()["sessions"] == {}, "asking the coach is not an attempt"
    assert client.post(f"{API}/workshops/zellige/coach", json={"challenge_id": "nope", "state": {}}).status_code == 404


def test_the_tutor_goes_over_a_failed_piece_in_the_engine_s_words():
    client, _ = new_account()
    bad = next(c for c in GOLDEN["loom"] if c["challenge"] == "twill" and not c["passed"])
    client.post(f"{API}/workshops/loom/validate", json={"challenge_id": "twill", "state": bad["state"]})
    answer = client.post(f"{API}/tutor/ask", json={"mode": "mistake"}).json()["message"]
    assert answer["payload"]["href"] == "/workshops/loom?challenge=twill"
    assert answer["payload"]["findings"] and {f["criterion"] for f in answer["payload"]["findings"]} <= set(
        answer["payload"]["failed"]
    )
    assert answer["payload"]["findings"][0]["text"] in answer["content"]
