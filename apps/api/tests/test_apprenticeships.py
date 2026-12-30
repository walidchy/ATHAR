"""Learning beside a practitioner: a place is opened and read by a reviewer, asked for, given, and followed in a
notebook that only its two people read. No money goes through ATHAR, and nobody's address is shown."""

import json
from datetime import timedelta

import pytest
from sqlalchemy import delete, select

from app.core.clock import utcnow
from app.core.config import content_root
from app.models.entities import NotebookEntry, Opening, OutboxMessage, PlaceRequest, Report
from tests.conftest import API, new_account

ZELLIGE = json.loads((content_root() / "simulations/golden/zellige.json").read_text(encoding="utf-8"))["cases"]
PLACES = f"{API}/apprenticeships"
#: A payment is written down for a day not long past: days counted from today, so that the tests do not age.
TODAY = utcnow().date()
LAST_WEEK = (TODAY - timedelta(days=7)).isoformat()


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


def wish(**more) -> dict:
    return {
        "message": "I have laid three panels at the bench here and I want to learn to cut the pieces by hand.",
        "reach": "learner@tests.example",
        "adult": True,
    } | more


def opened(client, **more) -> dict:
    answer = client.post(PLACES, json=offer(**more))
    assert answer.status_code == 201, answer.text
    return answer.json()


def let_in(reviewer, place_id: str) -> dict:
    answer = reviewer.post(f"{API}/review/openings/{place_id}/decision", json={"decision": "approved"})
    assert answer.status_code == 200, answer.text
    return answer.json()


def write(client, request_id: str, **entry):
    return client.post(f"{PLACES}/requests/{request_id}/entries", json=entry)


def read(client, request_id: str) -> dict:
    answer = client.get(f"{PLACES}/requests/{request_id}")
    assert answer.status_code == 200, answer.text
    return answer.json()


def kept_piece(client) -> dict:
    good = next(c for c in ZELLIGE if c["challenge"] == "almond-ring" and c["passed"])
    made = client.post(
        f"{API}/projects",
        json={"workshop": "zellige", "challenge_id": "almond-ring", "title": "Ring", "state": {"tiles": good["tiles"]}},
    )
    assert made.status_code == 201, made.text
    return made.json()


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


@pytest.fixture()
def together(place):
    """A practitioner and the learner they said yes to, with the request between them."""
    maker, row = place
    learner, _ = new_account("Test Learner")
    asked = learner.post(f"{PLACES}/{row['id']}/requests", json=wish())
    assert asked.status_code == 201, asked.text
    yes = maker.post(
        f"{PLACES}/requests/{asked.json()['id']}/answer", json={"decision": "accepted", "answer": "Venez lundi."}
    )
    assert yes.status_code == 200, yes.text
    return maker, learner, yes.json()


# -------------------------------------------------------------------- places


def test_nobody_is_listed_until_somebody_opens_a_place(visitor):
    assert visitor.get(PLACES).json() == {"openings": [], "crafts": []}
    told = visitor.get(f"{PLACES}/form").json()
    assert {"zellige-fes", "zellige-tetouan"} <= {craft["slug"] for craft in told["crafts"]}
    assert all(craft["name"] for craft in told["crafts"])
    assert told["languages"][:2] == ["ary", "zgh"] and told["pays"] == ["stipend", "none", "fee", "agree"]
    assert told["currencies"][0] == "MAD" and told["most_places"] == 12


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
    assert learner.post(f"{address}/requests", json=wish()).status_code == 404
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


def test_a_reviewer_who_opens_a_place_waits_for_another_one(admin):
    # Opening a place makes its maker a contributor for good. The demonstration reviewer is shared with every
    # other test, so this one is made for the occasion.
    second, account = new_account("Test Reviewer")
    assert admin.patch(f"{API}/admin/users/{account['id']}", json={"roles": ["reviewer"]}).status_code == 200
    row = second.post(PLACES, json=offer()).json()
    assert [w["own"] for w in second.get(f"{API}/review/queue").json()["openings"]] == [True]
    assert second.post(f"{API}/review/openings/{row['id']}/decision", json={"decision": "approved"}).status_code == 403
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


# ------------------------------------------------------------------ requests


def test_a_place_is_asked_for_by_an_adult_with_an_account_and_once(place, visitor):
    maker, row = place
    address = f"{PLACES}/{row['id']}/requests"
    assert visitor.post(address, json=wish()).status_code == 401
    learner, _ = new_account("Test Learner")
    minor = learner.post(address, json=wish(adult=False))
    assert minor.status_code == 422 and minor.json()["detail"]["problem"] == "adult"
    assert learner.post(address, json=wish(message="Please.")).status_code == 422
    assert learner.post(address, json=wish(reach="")).status_code == 422
    own = maker.post(address, json=wish())
    assert own.status_code == 409 and own.json()["detail"]["problem"] == "own"

    asked = learner.post(address, json=wish())
    assert asked.status_code == 201
    request = asked.json()
    assert (request["status"], request["role"], request["learner"]) == ("sent", "learner", "Test Learner")
    assert request["contact"] is None and request["reach"] == "learner@tests.example"
    again = learner.post(address, json=wish())
    assert again.status_code == 409 and again.json()["detail"]["problem"] == "asked"
    # the place says so to the person who asked, and to nobody else
    assert learner.get(f"{PLACES}/{row['id']}").json()["request"]["id"] == request["id"]
    assert visitor.get(f"{PLACES}/{row['id']}").json()["request"] is None
    assert [r["id"] for r in learner.get(f"{PLACES}/mine").json()["sent"]] == [request["id"]]


def test_a_request_taken_back_can_be_written_again(place):
    maker, row = place
    learner, _ = new_account("Test Learner")
    first = learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    assert maker.post(f"{PLACES}/requests/{first['id']}/withdraw").status_code == 403
    assert learner.post(f"{PLACES}/requests/{first['id']}/withdraw").json()["status"] == "withdrawn"
    # nothing is left to answer
    late = maker.post(f"{PLACES}/requests/{first['id']}/answer", json={"decision": "accepted"})
    assert late.status_code == 409 and late.json()["detail"]["problem"] == "settled"
    words = "This time I say more about what I have already made with my hands, and why zellige."
    second = learner.post(f"{PLACES}/{row['id']}/requests", json=wish(message=words))
    assert second.status_code == 201
    assert (second.json()["id"], second.json()["status"], second.json()["message"]) == (first["id"], "sent", words)


def test_each_learns_how_to_reach_the_other_with_the_yes_and_not_before(place, reviewer):
    maker, row = place
    learner, _ = new_account("Test Learner")
    request = learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()

    desk = maker.get(f"{PLACES}/mine").json()
    assert [o["waiting"] for o in desk["openings"]] == [1]
    received = desk["received"][0]
    assert (received["id"], received["role"], received["learner"]) == (request["id"], "practitioner", "Test Learner")
    assert received["message"] == wish()["message"] and received["reach"] is None and received["contact"] is None
    for client in (maker, learner):
        seen = read(client, request["id"])
        assert seen["contact"] is None and seen["entries"] == [] and seen["pieces"] == []
    assert read(maker, request["id"])["reach"] is None
    # nobody else can tell that it exists: not another learner, not a reviewer
    other, _ = new_account("Somebody Else")
    for client in (other, reviewer):
        assert client.get(f"{PLACES}/requests/{request['id']}").status_code == 404
        assert (
            client.post(f"{PLACES}/requests/{request['id']}/answer", json={"decision": "accepted"}).status_code == 404
        )
    assert learner.post(f"{PLACES}/requests/{request['id']}/answer", json={"decision": "accepted"}).status_code == 403

    yes = maker.post(
        f"{PLACES}/requests/{request['id']}/answer", json={"decision": "accepted", "answer": "Venez lundi."}
    )
    assert yes.status_code == 200 and yes.json()["status"] == "accepted"
    for client in (maker, learner):
        seen = read(client, request["id"])
        assert (seen["contact"], seen["reach"], seen["answer"]) == (
            "0600 000 000, le matin",
            "learner@tests.example",
            "Venez lundi.",
        )
    assert learner.get(f"{PLACES}/{row['id']}").json()["left"] == 1
    # and still for nobody else
    assert "0600" not in json.dumps(other.get(f"{PLACES}/{row['id']}").json())


def test_a_no_says_why_and_opens_no_notebook(place):
    maker, row = place
    learner, _ = new_account("Test Learner")
    request = learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    no = maker.post(
        f"{PLACES}/requests/{request['id']}/answer", json={"decision": "declined", "answer": "Pas cette année."}
    )
    assert no.json()["status"] == "declined"
    seen = read(learner, request["id"])
    assert (seen["status"], seen["answer"], seen["contact"]) == ("declined", "Pas cette année.", None)
    closed = write(learner, request["id"], kind="note", text="Hello?")
    assert closed.status_code == 409 and closed.json()["detail"]["problem"] == "closed"
    again = learner.post(f"{PLACES}/{row['id']}/requests", json=wish())
    assert again.status_code == 409 and again.json()["detail"]["problem"] == "asked"


def test_a_place_that_is_full_takes_no_more_requests(reviewer):
    maker, _ = new_account("Test Maker")
    row = let_in(reviewer, opened(maker, places=1)["id"])
    first, _ = new_account("First Learner")
    second, _ = new_account("Second Learner")
    third, _ = new_account("Third Learner")
    one = first.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    two = second.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    assert maker.post(f"{PLACES}/requests/{one['id']}/answer", json={"decision": "accepted"}).status_code == 200
    late = maker.post(f"{PLACES}/requests/{two['id']}/answer", json={"decision": "accepted"})
    assert late.status_code == 409 and late.json()["detail"]["problem"] == "full"
    full = third.post(f"{PLACES}/{row['id']}/requests", json=wish())
    assert full.status_code == 409 and full.json()["detail"]["problem"] == "full"
    assert third.get(f"{PLACES}/{row['id']}").json()["left"] == 0
    # the place is free again when one of the two ends it
    assert first.post(f"{PLACES}/requests/{one['id']}/end").json()["status"] == "ended"
    assert maker.post(f"{PLACES}/requests/{two['id']}/answer", json={"decision": "accepted"}).status_code == 200


def test_a_learner_waits_for_a_few_answers_at_a_time(reviewer):
    maker, _ = new_account("Test Maker")
    other, _ = new_account("Other Maker")
    rows = [let_in(reviewer, opened(maker, city=f"Ville {n}")["id"]) for n in "abc"]
    rows += [let_in(reviewer, opened(other, city=f"Ville {n}")["id"]) for n in "def"]
    learner, _ = new_account("Test Learner")
    for row in rows[:5]:
        assert learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).status_code == 201
    many = learner.post(f"{PLACES}/{rows[5]['id']}/requests", json=wish())
    assert many.status_code == 409 and many.json()["detail"]["problem"] == "many"


# ------------------------------------------------------------------ notebook


def test_the_two_of_them_write_in_a_notebook_nobody_else_reads(together, reviewer):
    maker, learner, request = together
    assert write(learner, request["id"], kind="note", text="   ").status_code == 422
    first = write(learner, request["id"], kind="note", text="First day: I swept, and I watched the cutting.")
    assert first.status_code == 201
    assert (first.json()["by"], first.json()["mine"], first.json()["kind"]) == ("learner", True, "note")
    second = write(maker, request["id"], kind="note", text="Demain, la taille des carrés.")
    assert (second.json()["by"], second.json()["mine"]) == ("practitioner", True)
    for client, mine in ((maker, [False, True]), (learner, [True, False])):
        seen = read(client, request["id"])["entries"]
        assert [e["text"] for e in seen] == [first.json()["text"], second.json()["text"]]
        assert [e["mine"] for e in seen] == mine
    other, _ = new_account("Somebody Else")
    for client in (other, reviewer):
        assert client.get(f"{PLACES}/requests/{request['id']}").status_code == 404
        assert write(client, request["id"], kind="note", text="Hello").status_code == 404
        assert client.delete(f"{PLACES}/entries/{first.json()['id']}").status_code == 404
    # a line is taken out by the person who wrote it
    assert maker.delete(f"{PLACES}/entries/{first.json()['id']}").status_code == 403
    assert learner.delete(f"{PLACES}/entries/{first.json()['id']}").status_code == 204
    assert [e["by"] for e in read(maker, request["id"])["entries"]] == ["practitioner"]


def test_a_learner_shows_a_piece_they_kept_and_the_practitioner_writes_under_it(together):
    maker, learner, request = together
    piece = kept_piece(learner)
    assert read(learner, request["id"])["pieces"] == [{"id": piece["id"], "title": "Ring"}]
    assert read(maker, request["id"])["pieces"] == []
    # a piece is shown by its maker: not by the practitioner, and never somebody else's
    theirs = kept_piece(maker)
    assert write(maker, request["id"], kind="piece", piece_id=theirs["id"]).status_code == 404
    assert write(learner, request["id"], kind="piece", piece_id=theirs["id"]).status_code == 404
    assert write(learner, request["id"], kind="piece").status_code == 404

    shown = write(learner, request["id"], kind="piece", piece_id=piece["id"], text="The centre is too tight, I think.")
    assert shown.status_code == 201
    card = shown.json()["piece"]
    # the work itself goes with it, private as it is
    assert (card["title"], card["workshop"], card["is_public"]) == ("Ring", "zellige", False)
    assert card["state"]["tiles"] and card["bench"] == "Zellige Studio"

    assert write(maker, request["id"], kind="remark", text="Bien.").status_code == 404
    assert write(maker, request["id"], kind="remark", parent_id=shown.json()["id"]).status_code == 422
    remark = write(maker, request["id"], kind="remark", parent_id=shown.json()["id"], text="Les amandes d'abord.")
    assert remark.status_code == 201 and remark.json()["parent"] == shown.json()["id"]
    seen = read(maker, request["id"])["entries"]
    assert [(e["kind"], e["by"]) for e in seen] == [("piece", "learner"), ("remark", "practitioner")]
    assert seen[0]["piece"]["state"]["tiles"]
    # what the other wrote under it stays: the piece is not taken out from above it
    stuck = learner.delete(f"{PLACES}/entries/{shown.json()['id']}")
    assert stuck.status_code == 409 and stuck.json()["detail"]["problem"] == "answered"
    # the piece is its maker's: deleted, the line stays without it
    assert learner.delete(f"{API}/projects/{piece['id']}").status_code == 204
    left = read(maker, request["id"])["entries"]
    assert [(e["kind"], e["piece"]) for e in left] == [("piece", None), ("remark", None)]


def test_a_payment_is_what_one_says_and_the_other_confirms(together):
    maker, learner, request = together
    paid = {"kind": "payment", "amount": 500, "currency": "MAD", "paid_on": LAST_WEEK, "payer": "practitioner"}
    for wrong in (
        {"amount": None},
        {"amount": 0},
        {"amount": -5},
        {"amount": 10.005},
        {"currency": "BTC"},
        {"currency": None},
        {"paid_on": None},
        {"paid_on": (TODAY + timedelta(days=3)).isoformat()},
        {"paid_on": (TODAY - timedelta(days=366 * 3 + 1)).isoformat()},
        {"paid_on": "last week"},
        {"payer": "athar"},
        {"payer": None},
    ):
        assert write(maker, request["id"], **(paid | wrong)).status_code == 422, wrong
    said = write(maker, request["id"], **paid, text="Première semaine")
    assert said.status_code == 201
    entry = said.json()
    assert (entry["amount"], entry["currency"], entry["paid_on"], entry["payer"], entry["confirmed_at"]) == (
        500,
        "MAD",
        LAST_WEEK,
        "practitioner",
        None,
    )
    assert read(learner, request["id"])["paid"] == [
        {"currency": "MAD", "payer": "practitioner", "agreed": 0, "said": 500}
    ]
    # the person who wrote it does not confirm it
    assert maker.post(f"{PLACES}/entries/{entry['id']}/confirm").status_code == 403
    other, _ = new_account("Somebody Else")
    assert other.post(f"{PLACES}/entries/{entry['id']}/confirm").status_code == 404
    done = learner.post(f"{PLACES}/entries/{entry['id']}/confirm")
    assert done.status_code == 200 and done.json()["confirmed_at"]
    assert write(learner, request["id"], **(paid | {"amount": 120.5, "payer": "learner"})).status_code == 201
    assert read(maker, request["id"])["paid"] == [
        {"currency": "MAD", "payer": "learner", "agreed": 0, "said": 120.5},
        {"currency": "MAD", "payer": "practitioner", "agreed": 500, "said": 0},
    ]
    # what both agreed on is not taken out by one of them; a note is not a payment
    stuck = maker.delete(f"{PLACES}/entries/{entry['id']}")
    assert stuck.status_code == 409 and stuck.json()["detail"]["problem"] == "agreed"
    note = write(maker, request["id"], kind="note", text="Bonne semaine.").json()
    assert learner.post(f"{PLACES}/entries/{note['id']}/confirm").status_code == 404


def test_either_of_them_ends_it_and_the_notebook_stays_to_be_read(together):
    maker, learner, request = together
    write(learner, request["id"], kind="note", text="Last day.")
    paid = write(
        maker, request["id"], kind="payment", amount=300, currency="MAD", paid_on=LAST_WEEK, payer="practitioner"
    ).json()
    ended = learner.post(f"{PLACES}/requests/{request['id']}/end")
    assert ended.status_code == 200 and ended.json()["status"] == "ended" and ended.json()["ended_at"]
    for client in (maker, learner):
        seen = read(client, request["id"])
        assert seen["status"] == "ended" and len(seen["entries"]) == 2 and seen["contact"]
        closed = write(client, request["id"], kind="note", text="One more thing.")
        assert closed.status_code == 409 and closed.json()["detail"]["problem"] == "closed"
    # a last payment can still be confirmed
    assert learner.post(f"{PLACES}/entries/{paid['id']}/confirm").json()["confirmed_at"]
    assert maker.get(f"{PLACES}/{request['opening']['id']}").json()["left"] == 2


# -------------------------------------------------- closing, deleting, leaving


def test_closing_a_place_answers_those_who_wait_and_keeps_those_who_learn(together, visitor):
    maker, learner, request = together
    place_id = request["opening"]["id"]
    waiting, _ = new_account("Waiting Learner")
    asked = waiting.post(f"{PLACES}/{place_id}/requests", json=wish()).json()
    other, _ = new_account("Somebody Else")
    assert other.post(f"{PLACES}/{place_id}/close").status_code == 404
    assert maker.post(f"{PLACES}/{place_id}/close").json()["status"] == "closed"
    assert visitor.get(PLACES).json()["openings"] == [] and visitor.get(f"{PLACES}/{place_id}").status_code == 404
    assert read(waiting, asked["id"])["status"] == "declined"
    # the two who work together go on
    assert read(learner, request["id"])["status"] == "accepted"
    assert write(learner, request["id"], kind="note", text="Still here.").status_code == 201
    # a notebook belongs to two people: the place is not deleted from under it, and its practitioner is told so
    assert maker.get(f"{PLACES}/{place_id}").json()["shared"] is True
    stuck = maker.delete(f"{PLACES}/{place_id}")
    assert stuck.status_code == 409 and stuck.json()["detail"]["problem"] == "shared"


def test_a_place_nobody_learned_at_is_deleted_with_its_requests(place, db):
    maker, row = place
    learner, _ = new_account("Test Learner")
    asked = learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    other, _ = new_account("Somebody Else")
    assert other.delete(f"{PLACES}/{row['id']}").status_code == 404
    assert maker.delete(f"{PLACES}/{row['id']}").status_code == 204
    assert learner.get(f"{PLACES}/requests/{asked['id']}").status_code == 404
    assert db.scalars(select(PlaceRequest)).all() == [] and db.scalars(select(Opening)).all() == []


def test_everything_is_in_the_export_and_leaves_with_the_account(together, db):
    maker, learner, request = together
    account = learner.get(f"{API}/auth/me").json()["user"]
    piece = kept_piece(learner)
    write(learner, request["id"], kind="piece", piece_id=piece["id"], text="My ring.")
    write(maker, request["id"], kind="note", text="Bien reçu.")
    learner.post(f"{PLACES}/{request['opening']['id']}/reports", json={"reason": "A test of the report, nothing more."})

    mine = learner.get(f"{API}/users/me/export").json()
    assert [(r["status"], r["message"], r["reach"]) for r in mine["place_requests"]] == [
        ("accepted", wish()["message"], "learner@tests.example")
    ]
    assert [(e["kind"], e["mine"], e["text"]) for e in mine["notebook"]] == [
        ("piece", True, "My ring."),
        ("note", False, "Bien reçu."),
    ]
    assert [r["reason"] for r in mine["reports"]] == ["A test of the report, nothing more."]
    theirs = maker.get(f"{API}/users/me/export").json()
    assert [(o["city"], o["contact"], o["status"]) for o in theirs["openings"]] == [
        ("Fès", "0600 000 000, le matin", "approved")
    ]
    assert [e["mine"] for e in theirs["notebook"]] == [False, True] and theirs["place_requests"] == []

    gone = learner.request("DELETE", f"{API}/users/me", json={"password": "a-long-passphrase-42"})
    assert gone.status_code == 204
    assert db.scalars(select(PlaceRequest)).all() == [] and db.scalars(select(NotebookEntry)).all() == []
    # the report stays for the reviewers, without the name of an account that no longer exists
    assert [r.user_id for r in db.scalars(select(Report))] == [None]
    assert account["id"] and maker.get(f"{PLACES}/mine").json()["received"] == []


def test_a_practitioner_who_leaves_takes_their_places_with_them(together, db, visitor):
    maker, learner, request = together
    write(learner, request["id"], kind="note", text="First day.")
    gone = maker.request("DELETE", f"{API}/users/me", json={"password": "a-long-passphrase-42"})
    assert gone.status_code == 204
    assert visitor.get(PLACES).json()["openings"] == []
    assert learner.get(f"{PLACES}/requests/{request['id']}").status_code == 404
    assert learner.get(f"{PLACES}/mine").json() == {"openings": [], "received": [], "sent": []}
    for model in (Opening, PlaceRequest, NotebookEntry):
        assert db.scalars(select(model)).all() == []


# ------------------------------------------------------------------- reports


def test_a_report_reaches_the_reviewers_who_can_take_the_place_off_the_list(place, reviewer, visitor):
    maker, row = place
    address = f"{PLACES}/{row['id']}"
    learner, _ = new_account("Test Learner")
    assert visitor.post(f"{address}/reports", json={"reason": "x" * 30}).status_code == 401
    assert learner.post(f"{address}/reports", json={"reason": "Bad."}).status_code == 422
    assert maker.post(f"{address}/reports", json={"reason": "x" * 30}).status_code == 404
    reason = "The practitioner asks for money before the first day."
    told = learner.post(f"{address}/reports", json={"reason": reason})
    assert told.status_code == 201
    assert learner.get(address).json()["reported"] is True and visitor.get(address).json()["reported"] is False
    twice = learner.post(f"{address}/reports", json={"reason": reason})
    assert twice.status_code == 409 and twice.json()["detail"]["problem"] == "reported"

    queue = reviewer.get(f"{API}/review/queue").json()["reports"]
    assert [(r["id"], r["reason"], r["reporter"], r["contributor"], r["opening"]["id"]) for r in queue] == [
        (told.json()["id"], reason, "Test Learner", "Test Maker", row["id"])
    ]
    assert (
        learner.post(f"{API}/review/reports/{told.json()['id']}/decision", json={"decision": "upheld"}).status_code
        == 403
    )
    # put aside: the place stays
    kept = reviewer.post(f"{API}/review/reports/{told.json()['id']}/decision", json={"decision": "dismissed"})
    assert kept.json()["status"] == "approved" and reviewer.get(f"{API}/review/queue").json()["reports"] == []
    assert (
        reviewer.post(f"{API}/review/reports/{told.json()['id']}/decision", json={"decision": "upheld"}).status_code
        == 404
    )

    # upheld: it leaves the list, its maker reads why, and nobody is said yes to meanwhile
    asked = learner.post(f"{address}/requests", json=wish()).json()
    second = learner.post(f"{address}/reports", json={"reason": reason}).json()
    note = "Money is not asked before the work begins."
    off = reviewer.post(f"{API}/review/reports/{second['id']}/decision", json={"decision": "upheld", "note": note})
    assert off.json()["status"] == "suspended"
    assert visitor.get(address).status_code == 404 and visitor.get(PLACES).json()["openings"] == []
    assert [(o["status"], o["review_note"]) for o in maker.get(f"{PLACES}/mine").json()["openings"]] == [
        ("suspended", note)
    ]
    held = maker.post(f"{PLACES}/requests/{asked['id']}/answer", json={"decision": "accepted"})
    assert held.status_code == 409 and held.json()["detail"]["problem"] == "closed"
    # a reviewer can let it in again
    assert let_in(reviewer, row["id"])["status"] == "approved"
    assert maker.post(f"{PLACES}/requests/{asked['id']}/answer", json={"decision": "accepted"}).status_code == 200


# ---------------------------------------------------------------------- mail


def test_a_mail_says_that_something_waits_and_nothing_of_what_was_written(place, db):
    maker, row = place
    learner, account = new_account("Test Learner", language="ar")
    before = len(db.scalars(select(OutboxMessage)).all())
    request = learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).json()
    maker.post(f"{PLACES}/requests/{request['id']}/answer", json={"decision": "accepted", "answer": "Venez lundi."})
    asked, answered = db.scalars(select(OutboxMessage).order_by(OutboxMessage.created_at)).all()[before:]
    # each in the language of the person it goes to
    assert asked.subject == "Quelqu'un demande une place dans votre atelier"
    assert asked.body.rstrip().endswith(f"/apprenticeships/{row['id']}")
    assert answered.to_address == account["email"] and answered.subject == "جواب على طلبك في أثر"
    assert answered.body.rstrip().endswith(f"/apprenticeships/notebook/{request['id']}")
    for mail in (asked, answered):
        for private in ("0600", "tests.example", "three panels", "Venez lundi", "Test Learner", "Maâlem"):
            assert private not in mail.body and private not in mail.subject


def test_a_demonstration_account_gets_no_mail(artisan, reviewer, db):
    row = let_in(reviewer, opened(artisan)["id"])
    learner, _ = new_account("Test Learner")
    before = len(db.scalars(select(OutboxMessage)).all())
    assert learner.post(f"{PLACES}/{row['id']}/requests", json=wish()).status_code == 201
    assert len(db.scalars(select(OutboxMessage)).all()) == before
