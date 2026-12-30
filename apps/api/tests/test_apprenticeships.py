"""Learning beside a practitioner: a place is opened, and read by a reviewer before anybody else. Nobody's address
is shown."""

import json

import pytest
from sqlalchemy import delete

from app.models.entities import NotebookEntry, Opening, PlaceRequest, Report
from tests.conftest import API, new_account

PLACES = f"{API}/apprenticeships"


def offer(**more) -> dict:
    return {
        "craft": "zellige-fes",
        "maker": "Maâlem d'essai",
        "city": "Fès",
        "languages": ["ary", "fr"],
        "teaches": "La taille des pièces au menqach, puis la pose à l'envers sur le sol de l'atelier.",
        "asks": "Venir chaque jour, et de la patience.",
        "rhythm": "Trois jours par semaine pendant trois mois",
        "places": 2,
        "pay": "stipend",
        "pay_note": "Une petite somme chaque semaine, dès le deuxième mois.",
        "contact": "0600 000 000, le matin",
        "language": "fr",
        "own": True,
        "agreed": True,
    } | more


def opened(client, **more) -> dict:
    answer = client.post(PLACES, json=offer(**more))
    assert answer.status_code == 201, answer.text
    return answer.json()


def let_in(reviewer, place_id: str) -> dict:
    answer = reviewer.post(f"{API}/review/openings/{place_id}/decision", json={"decision": "approved"})
    assert answer.status_code == 200, answer.text
    return answer.json()


@pytest.fixture(autouse=True)
def _nothing_left(db):
    """Other tests count what a reviewer has waiting: no place outlives its test."""
    yield
    for model in (Report, NotebookEntry, PlaceRequest, Opening):
        db.execute(delete(model))
    db.commit()


@pytest.fixture()
def place(reviewer):
    """A place a practitioner opened and a reviewer let in, with the practitioner."""
    maker, _ = new_account("Test Maker", artisan=True, language="fr")
    return maker, let_in(reviewer, opened(maker)["id"])


# -------------------------------------------------------------------- places


def test_nobody_is_listed_until_somebody_opens_a_place(visitor):
    assert visitor.get(PLACES).json() == {"openings": [], "crafts": []}
    told = visitor.get(f"{PLACES}/form").json()
    assert {"zellige-fes", "zellige-tetouan"} <= {craft["slug"] for craft in told["crafts"]}
    assert all(craft["name"] for craft in told["crafts"])
    assert told["languages"][:2] == ["ary", "zgh"] and told["pays"] == ["stipend", "none", "fee", "agree"]
    assert told["most_places"] == 12


def test_a_place_needs_an_account_and_the_word_of_the_person_who_teaches(visitor):
    assert visitor.post(PLACES, json=offer()).status_code == 401
    maker, _ = new_account("Test Maker")
    for missing in ({"own": False}, {"agreed": False}):
        assert maker.post(PLACES, json=offer(**missing)).status_code == 422
    for wrong in (
        {"places": 0},
        {"places": 13},
        {"languages": []},
        {"languages": ["fr", "fr"]},
        {"languages": ["tlh"]},
        {"pay": "gold"},
        {"teaches": "Too short."},
        {"contact": ""},
        {"maker": ""},
    ):
        assert maker.post(PLACES, json=offer(**wrong)).status_code == 422, wrong
    assert maker.post(PLACES, json=offer(craft="no-such-craft")).status_code == 404
    assert maker.get(f"{PLACES}/mine").json()["openings"] == []


def test_how_to_reach_a_practitioner_is_kept_out_of_what_everybody_reads():
    maker, _ = new_account("Test Maker")
    for field, text in (
        ("city", "Fès, 0600 000 000"),
        ("teaches", "La taille au menqach et la pose. Écrivez-moi à atelier@tests.example pour venir."),
        ("rhythm", "Voir https://tests.example/atelier"),
        ("pay_note", "Appelez le 06.00.00.00.00"),
        ("maker", "Maâlem 0600000000"),
        ("asks", "www.tests.example"),
    ):
        answer = maker.post(PLACES, json=offer(**{field: text}))
        assert answer.status_code == 422, field
        assert answer.json()["detail"] | {"message": ""} == {"message": "", "problem": "contact", "field": field}
    # a year, a number of weeks, a price and a day are not a telephone number
    said = "Depuis 1987 dans la médina. La taille au menqach, puis 12 semaines de pose, 300 pièces par jour."
    days = "Du 01/03/2027 au 30/06/2027, trois jours par semaine"
    row = opened(maker, teaches=said, rhythm=days)
    assert (row["teaches"], row["rhythm"]) == (said, days)
    # and a number is not hidden behind a day
    hidden = maker.post(PLACES, json=offer(rhythm="Dès le 01/03/2027, 0600 000 000"))
    assert hidden.status_code == 422 and hidden.json()["detail"]["field"] == "rhythm"


def test_a_place_is_read_by_a_reviewer_before_anybody_else(visitor, reviewer, learner):
    maker, _ = new_account("Test Maker")
    row = opened(maker)
    assert row["status"] == "submitted" and row["shown"] is False and row["contact"] == "0600 000 000, le matin"
    assert (row["craft"]["slug"], row["left"], row["is_sample"], row["shared"]) == ("zellige-fes", 2, False, False)
    # opening one makes a contributor of its maker
    assert "artisan" in maker.get(f"{API}/auth/me").json()["user"]["roles"]

    address = f"{PLACES}/{row['id']}"
    assert visitor.get(address).status_code == 404 and learner.get(address).status_code == 404
    assert visitor.get(PLACES).json()["openings"] == []
    assert maker.get(address).json()["own"] is True

    waiting = reviewer.get(f"{API}/review/queue").json()["openings"]
    assert [(w["id"], w["contributor"], w["own"], w["contact"]) for w in waiting] == [
        (row["id"], "Test Maker", False, "0600 000 000, le matin")
    ]
    # nobody lets their own place in, and a learner decides nothing
    assert maker.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 403
    assert learner.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 403

    let_in(reviewer, row["id"])
    assert reviewer.get(f"{API}/review/queue").json()["openings"] == []
    assert (
        reviewer.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 404
    )
    listed = visitor.get(PLACES).json()
    assert [o["id"] for o in listed["openings"]] == [row["id"]] and listed["openings"][0]["shown"] is True
    assert listed["crafts"] == [{"slug": "zellige-fes", "name": listed["openings"][0]["craft"]["name"], "count": 1}]
    assert visitor.get(f"{PLACES}?craft=zellige-tetouan").json()["openings"] == []
    # how to reach the practitioner is in none of it
    for seen in (listed["openings"][0], visitor.get(address).json(), learner.get(address).json()):
        assert "contact" not in seen and "review_note" not in seen and "shared" not in seen
        assert "0600" not in json.dumps(seen)
    assert visitor.get(address).json()["environment"]["accent"]


def test_a_reviewer_who_opens_a_place_waits_for_another_one(reviewer, admin):
    row = reviewer.post(PLACES, json=offer()).json()
    assert [w["own"] for w in reviewer.get(f"{API}/review/queue").json()["openings"]] == [True]
    assert (
        reviewer.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 403
    )
    assert admin.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 200


def test_a_place_that_is_declined_says_why_to_its_maker_alone(visitor, reviewer):
    maker, _ = new_account("Test Maker")
    row = opened(maker)
    note = "Say what a learner does in the first weeks."
    answer = reviewer.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "declined", "note": note})
    assert answer.json()["status"] == "declined"
    assert visitor.get(f"{PLACES}/{row['id']}").status_code == 404 and visitor.get(PLACES).json()["openings"] == []
    mine = maker.get(f"{PLACES}/mine").json()["openings"]
    assert [(o["status"], o["review_note"]) for o in mine] == [("declined", note)]


def test_a_place_opened_from_a_demonstration_account_is_called_a_sample(artisan, reviewer, visitor):
    row = let_in(reviewer, opened(artisan)["id"])
    assert row["is_sample"] is True
    assert visitor.get(PLACES).json()["openings"][0]["is_sample"] is True


def test_an_account_keeps_a_few_places_open_and_no_more():
    maker, _ = new_account("Test Maker")
    rows = [opened(maker, city=f"Ville {n}") for n in "abc"]
    full = maker.post(PLACES, json=offer())
    assert full.status_code == 409 and full.json()["detail"]["problem"] == "many"
    assert maker.post(f"{PLACES}/{rows[0]['id']}/close").json()["status"] == "closed"
    opened(maker)


def test_what_a_practitioner_handed_down_is_shown_with_their_place(place, reviewer, visitor):
    from tests.test_given import gift

    maker, row = place
    assert visitor.get(f"{PLACES}/{row['id']}").json()["works"] == {"lessons": [], "gestures": []}
    given = maker.post(f"{API}/gestures", json=gift()).json()
    reviewer.post(f"{API}/review/gestures/{given['id']}/decision", json={"decision": "approved"})
    assert visitor.get(f"{PLACES}/{row['id']}").json()["works"]["gestures"] == [
        {"title": given["title"], "language": "fr", "workshop": "zellige", "exercise": f"given-{given['id']}"}
    ]
    maker.delete(f"{API}/gestures/{given['id']}")
