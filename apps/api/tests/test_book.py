"""The pattern books: pieces to make once the exercises are done, each with its finished picture."""

from __future__ import annotations

import re

import pytest
from patterns import zellige as panels

from app.services.simulations import book, registry
from tests.conftest import API, new_account
from tests.test_courses import keys

RECIPES = {"zellige": panels}
MODELS = [(kind, model) for kind in RECIPES for model in book.load(kind)["models"]]


def made(kind: str, model: dict) -> dict:
    """The work of a learner who makes a model exactly as its plate shows it, as a browser sends it."""
    work = RECIPES[kind].work(model)
    return {"tiles": work} if kind == "zellige" else work


@pytest.mark.parametrize("kind", RECIPES)
def test_a_book_is_what_its_recipes_say(kind):
    """The file is built by tools/build_models.py: nobody edits a plate by hand."""
    assert book.load(kind) == RECIPES[kind].book()


@pytest.mark.parametrize("kind,model", MODELS, ids=[model["id"] for _, model in MODELS])
def test_every_model_can_be_made(kind, model):
    engine = registry.ENGINES[kind]
    verdict = engine.judge(model, RECIPES[kind].work(model))
    assert verdict["score"] == 100 and verdict["passed"], verdict["criteria"]
    assert engine.judge(model, [] if kind == "zellige" else {})["passed"] is False, "an empty bench makes nothing"


@pytest.mark.parametrize("kind", RECIPES)
def test_every_model_is_named_and_told_in_three_languages(kind):
    data = book.load(kind)
    ids = [model["id"] for model in data["models"]]
    assert len(set(ids)) == len(ids) and all(re.fullmatch(r"[a-z0-9-]{3,60}", name) for name in ids)
    # an exercise and a model are kept side by side in an account, by their name alone
    assert not set(ids) & {ch["id"] for ch in registry.ENGINES[kind].load_definition()["challenges"]}
    assert {model["family"] for model in data["models"]} == {family["id"] for family in data["families"]}
    for item in [*data["families"], *data["models"]]:
        words = [value for value in item.values() if isinstance(value, dict) and "en" in value]
        words += [*item.get("hints", []), *item.get("steps", [])]
        assert words and all(set(text) == {"en", "fr", "ar"} and all(text.values()) for text in words), item["id"]


def test_a_visitor_reads_the_book(visitor):
    body = visitor.get(f"{API}/workshops/zellige/models?lang=fr").json()
    assert [(f["title"], len(f["models"])) for f in body["families"]] == [
        ("Carrés", 12),
        ("Octogones", 12),
        ("Étoiles", 12),
        ("Roues", 12),
    ]
    card = body["families"][2]["models"][6]
    assert (card["id"], card["title"], card["pieces"], card["passed"]) == ("star-7", "Étoile 7", 49, False)
    rings = card["picture"]["rings"]
    assert sum(len(ring["pieces"]) for ring in rings) == 49 and rings[0]["pieces"] == [["khatam", 0, 0, 0]]
    assert visitor.get(f"{API}/workshops/nowhere/models").status_code == 404


def test_the_list_of_studios_says_how_many_models_each_book_holds(visitor):
    shops = {shop["slug"]: shop["book"] for shop in visitor.get(f"{API}/workshops").json()}
    zellige = shops["zellige"]
    assert (zellige["models"], zellige["made"]) == (48, 0)
    assert [plate["id"].split("-")[0] for plate in zellige["samples"]] == ["square", "octagon", "star", "wheel"]


def test_a_model_comes_with_its_picture_and_the_plates_beside_it(visitor):
    body = visitor.get(f"{API}/workshops/zellige?challenge=star-7").json()
    model = body["model"]
    assert (
        model["id"] == "star-7" and model["title"] == "Star 7" and len(model["steps"]) == len(model["picture"]["rings"])
    )
    assert sum(model["tray"].values()) + len(model["fixed"]) == model["pieces"]
    assert "drawing" not in keys(body)
    assert body["neighbours"] == {
        "previous": {"id": "star-6", "title": "Star 6"},
        "next": {"id": "star-8", "title": "Star 8"},
    }
    ends = [visitor.get(f"{API}/workshops/zellige?challenge={name}").json() for name in ("square-1", "wheel-12")]
    assert ends[0]["neighbours"]["previous"] is None and ends[1]["neighbours"]["next"] is None
    # an exercise of the path is already in the definition, and a name nobody knows asks for nothing
    for name in ("almond-ring", "nothing", ""):
        other = visitor.get(f"{API}/workshops/zellige?challenge={name}").json()
        assert other["model"] is None and other["neighbours"] is None


def test_a_model_is_judged_kept_and_named_like_any_other_work():
    client, _ = new_account()
    model = book.models("zellige")["square-2"]
    state = made("zellige", model)
    half = {"tiles": state["tiles"][:5]}
    assert (
        client.put(f"{API}/workshops/zellige/draft", json={"challenge_id": "square-2", "state": half}).status_code
        == 200
    )
    read = client.post(f"{API}/workshops/zellige/coach", json={"challenge_id": "square-2", "state": half}).json()
    assert read["verdict"]["passed"] is False and read["findings"] and read["lesson"] is None
    done = client.post(f"{API}/workshops/zellige/validate", json={"challenge_id": "square-2", "state": state}).json()
    assert done["passed"] and done["best_score"] == 100 and done["coach"]["learn"] and done["earned"] == []

    bench = client.get(f"{API}/workshops/zellige?challenge=square-2").json()
    assert bench["sessions"]["square-2"]["passed"] is True and bench["book"] == {"models": 48, "made": 1}
    cards = client.get(f"{API}/workshops/zellige/models").json()["families"][0]["models"]
    assert [card["id"] for card in cards if card["passed"]] == ["square-2"]
    board = client.get(f"{API}/dashboard").json()
    assert [(tile["ref"], tile["label"]) for tile in board["tiles"]] == [("zellige/square-2", "Square 2")]

    piece = {"workshop": "zellige", "challenge_id": "square-2", "title": "Four safts", "state": state}
    assert client.post(f"{API}/projects", json=piece).status_code == 201
    kept = client.get(f"{API}/projects").json()[0]
    assert (kept["title"], kept["exercise"]) == ("Four safts", "Square 2")
    # the cross in the middle was laid by the bench: the piece is drawn with it, the work stays the learner's own
    assert kept["state"] == state and [tile["shape"] for tile in kept["given"]["tiles"]] == ["cross"]


def test_the_book_is_practice_and_proves_nothing():
    """Plates leave the skills, the wall and the count of exercises as they were; ten of them are a milestone."""
    client, _ = new_account()

    def standing() -> tuple:
        board = client.get(f"{API}/dashboard").json()
        skills = client.get(f"{API}/skills").json()
        return [(p["title"], p["done"]) for p in board["wall"]], [(s["slug"], s["proven"]) for s in skills]

    before = standing()
    earned = []
    for model in book.load("zellige")["models"][:10]:
        body = {"challenge_id": model["id"], "state": made("zellige", model)}
        earned.append(client.post(f"{API}/workshops/zellige/validate", json=body).json()["earned"])
    assert earned == [[]] * 9 + [["ten_plates"]]
    assert standing() == before
