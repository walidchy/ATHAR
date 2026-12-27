from __future__ import annotations

import json

from app.core.config import content_root
from tests.conftest import API, new_account

ATLAS = json.loads((content_root() / "atlas" / "crafts.json").read_text(encoding="utf-8"))


def test_the_atlas_lists_every_craft_of_the_content_folder(visitor):
    body = visitor.get(f"{API}/atlas").json()
    assert body["counts"]["total"] == len(ATLAS["crafts"]) == len(body["crafts"])
    assert sum(body["counts"]["by_level"].values()) == body["counts"]["total"]
    assert sum(body["counts"]["by_family"].values()) == body["counts"]["total"]
    assert {c["slug"] for c in body["crafts"]} == {c["slug"] for c in ATLAS["crafts"]}


def test_the_level_of_a_craft_is_counted_not_typed(visitor):
    crafts = {c["slug"]: c for c in visitor.get(f"{API}/atlas").json()["crafts"]}
    # lessons and a studio exist for these three
    assert {crafts[s]["level"] for s in ("zellige-fes", "cedar-woodwork", "hand-weaving")} == {"taught"}
    # a craft with facts and sources but nothing recorded yet
    assert crafts["damascening"]["level"] == "sourced"
    assert all(c["level"] in ("named", "sourced", "recorded", "taught") for c in crafts.values())
    for slug, card in crafts.items():
        source = next(c for c in ATLAS["crafts"] if c["slug"] == slug)
        if not source["facts"] and card["level"] != "taught":
            assert card["level"] == "named", slug


def test_the_atlas_speaks_three_languages(visitor):
    names = {lang: visitor.get(f"{API}/atlas?lang={lang}").json()["crafts"][0]["name"] for lang in ("en", "fr", "ar")}
    assert len(set(names.values())) == 3
    assert any("\u0600" <= ch <= "\u06ff" for ch in names["ar"])
    header = visitor.get(f"{API}/atlas", headers={"Accept-Language": "ar-MA,ar;q=0.9"}).json()["crafts"][0]["name"]
    assert header == names["ar"]


def test_a_craft_page_shows_facts_with_their_sources(visitor):
    craft = visitor.get(f"{API}/crafts/damascening?lang=en").json()
    assert craft["facts"] and craft["sources"]
    for fact in craft["facts"]:
        assert 0 <= fact["source"] < len(craft["sources"]) and fact["text"]
    assert all(s["url"].startswith("https://") for s in craft["sources"])
    # what is not known yet is said openly, on the crafts where something is missing
    assert visitor.get(f"{API}/crafts/rammed-earth?lang=en").json()["open_questions"] or any(
        c["open_questions"] for c in ATLAS["crafts"]
    )
    assert craft["programme_year"] == 2026 and craft["risk"] in ("safeguarded", "in_training")


def test_a_flagship_craft_links_its_lessons_studio_and_graph(visitor):
    craft = visitor.get(f"{API}/crafts/zellige-fes").json()
    assert [c["slug"] for c in craft["courses"]] == ["geometry-of-a-wall"]
    assert [w["slug"] for w in craft["workshops"]] == ["zellige"]
    assert craft["skills"] and craft["tools"] and craft["materials"]
    # none of it was made from a recording
    assert craft["courses"][0]["source_id"] is None and craft["workshops"][0]["source_id"] is None
    graph = visitor.get(f"{API}/crafts/zellige-fes/graph").json()
    ids = {n["id"] for n in graph["nodes"]}
    assert {n["type"] for n in graph["nodes"]} >= {"craft", "tool", "material", "skill", "lesson", "workshop"}
    assert graph["edges"] and all(e["from"] in ids and e["to"] in ids for e in graph["edges"])


def test_an_unknown_craft_is_not_found(visitor):
    assert visitor.get(f"{API}/crafts/nothing-here").status_code == 404
    assert visitor.get(f"{API}/crafts/nothing-here/graph").status_code == 404


def test_a_visitor_can_name_a_missing_craft_and_a_reviewer_adds_it(visitor, reviewer):
    sent = visitor.post(
        f"{API}/nominations",
        json={
            "name": "Tadelakt de Marrakech",
            "place": "Marrakech",
            "relation": "witness",
            "language": "fr",
            "description": "Enduit de chaux poli au galet et au savon noir, utilisé dans les hammams et les bassins.",
        },
    )
    assert sent.status_code == 201 and sent.json()["status"] == "pending"
    before = visitor.get(f"{API}/atlas").json()["counts"]["total"]
    waiting = next(
        n for n in reviewer.get(f"{API}/review/queue").json()["nominations"] if n["name"] == "Tadelakt de Marrakech"
    )
    # a family has to be chosen by a person
    assert (
        reviewer.post(f"{API}/review/nominations/{waiting['id']}/decision", json={"decision": "accepted"}).status_code
        == 422
    )
    done = reviewer.post(
        f"{API}/review/nominations/{waiting['id']}/decision", json={"decision": "accepted", "family": "building"}
    )
    assert done.status_code == 200
    slug = done.json()["craft_slug"]
    atlas = visitor.get(f"{API}/atlas?lang=fr").json()
    assert atlas["counts"]["total"] == before + 1
    card = next(c for c in atlas["crafts"] if c["slug"] == slug)
    # one person's word is not a sourced fact: the craft starts as a name on the wall
    assert card["level"] == "named" and card["origin"] == "community" and card["family"] == "building"
    page = visitor.get(f"{API}/crafts/{slug}?lang=fr").json()
    assert page["facts"] == [] and page["open_questions"]
    assert all(n["name"] != "Tadelakt de Marrakech" for n in reviewer.get(f"{API}/review/queue").json()["nominations"])


def test_a_nomination_with_a_private_link_is_refused(visitor):
    bad = visitor.post(
        f"{API}/nominations",
        json={
            "name": "Something",
            "description": "A long enough description of a craft.",
            "evidence_url": "http://127.0.0.1:8000/secret",
        },
    )
    assert bad.status_code == 422


def test_a_learner_cannot_decide_a_nomination(visitor):
    client, _ = new_account()
    sent = visitor.post(
        f"{API}/nominations", json={"name": "Another craft", "description": "A long enough description of a craft."}
    )
    assert (
        client.post(f"{API}/review/nominations/{sent.json()['id']}/decision", json={"decision": "declined"}).status_code
        == 403
    )
