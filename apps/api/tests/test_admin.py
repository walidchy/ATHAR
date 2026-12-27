from __future__ import annotations

from alembic.script import ScriptDirectory
from sqlalchemy import func, select

from app.core.config import API_ROOT
from app.models.entities import Course, Enrollment, KnowledgeChunk, User
from tests.conftest import API, DATABASE, new_account, run_jobs
from tests.test_pipeline import approve, send, verify_and_submit


def test_overview_numbers_are_counted_from_the_database(admin, db):
    before = admin.get(f"{API}/admin/overview").json()
    assert before["people"]["accounts"] == db.scalar(select(func.count()).select_from(User))
    assert before["content"]["courses_published"] == db.scalar(
        select(func.count()).select_from(Course).where(Course.status == "published")
    )
    assert before["learning"]["enrollments"] == db.scalar(select(func.count()).select_from(Enrollment))
    assert sum(before["atlas"]["by_level"].values()) == before["atlas"]["crafts"]
    client, _ = new_account()
    client.post(f"{API}/courses/reading-a-cloth/enroll")
    client.post(f"{API}/tutor/ask", json={"question": "What is the capital of France?"})
    after = admin.get(f"{API}/admin/overview").json()
    assert after["people"]["accounts"] == before["people"]["accounts"] + 1
    assert after["people"]["new_this_week"] == before["people"]["new_this_week"] + 1
    assert after["learning"]["enrollments"] == before["learning"]["enrollments"] + 1
    assert after["tutor"]["questions"] == before["tutor"]["questions"] + 1
    assert after["tutor"]["not_in_sources"] == before["tutor"]["not_in_sources"] + 1


def test_an_admin_gives_and_takes_roles_and_it_is_written_down(admin):
    client, user = new_account("Future Reviewer")
    assert client.get(f"{API}/review/queue").status_code == 403
    found = admin.get(f"{API}/admin/users", params={"q": user["email"]}).json()
    assert [u["email"] for u in found] == [user["email"]]
    changed = admin.patch(f"{API}/admin/users/{user['id']}", json={"roles": ["reviewer"]}).json()
    assert changed["roles"] == ["learner", "reviewer"]
    assert client.get(f"{API}/review/queue").status_code == 200
    entry = admin.get(f"{API}/admin/audit", params={"action": "user.updated"}).json()[0]
    assert (
        entry["entity_id"] == user["id"]
        and entry["subject"] == user["email"]
        and entry["actor"] == "admin@athar.example"
        and entry["details"]["roles"] == ["reviewer"]
    )
    # switching an account off ends its sessions at once
    admin.patch(f"{API}/admin/users/{user['id']}", json={"is_active": False})
    assert client.get(f"{API}/auth/me").json() == {"user": None}
    me = next(u for u in admin.get(f"{API}/admin/users", params={"q": "admin@athar.example"}).json())
    assert admin.patch(f"{API}/admin/users/{me['id']}", json={"roles": ["learner"]}).status_code == 409
    assert admin.patch(f"{API}/admin/users/{me['id']}", json={"is_active": False}).status_code == 409


def test_a_video_link_is_embedded_never_copied(admin, visitor):
    before = visitor.get(f"{API}/crafts/zellige-fes").json()
    made = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "Morocco In Motion - L'art du zellige",
            "creator": "NOW Maroc",
            "url": "https://www.youtube.com/watch?v=rWCMDGdGcFI",
            "language": "fr",
        },
    )
    assert made.status_code == 201
    source = made.json()
    assert (
        source["kind"] == "youtube"
        and source["external_id"] == "rWCMDGdGcFI"
        and source["rights_status"] == "EMBED_ONLY"
    )
    assert source["embeddable_verified"] is None, "no API key here, so nothing was checked and nothing is claimed"
    page = visitor.get(f"{API}/crafts/zellige-fes").json()
    assert [film["video_id"] for film in page["films"]] == [f["video_id"] for f in before["films"]] + ["rWCMDGdGcFI"]
    assert page["recordings"] == [], "it is published elsewhere: nothing of it is held here"
    # a second time beside the same craft would only show it twice
    twice = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "Again",
            "creator": "NOW Maroc",
            "url": "https://youtu.be/rWCMDGdGcFI",
        },
    )
    assert twice.status_code == 409 and twice.json()["detail"]["code"] == "already_there"
    # it cannot be given processing rights, by any road
    assert (
        admin.patch(f"{API}/admin/sources/{source['id']}", json={"rights_status": "AUTHORIZED_PROCESSING"}).status_code
        == 422
    )
    # each refusal carries a code, so that a screen can say why in the reader's language
    copied = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "Same",
            "creator": "Someone",
            "url": "https://youtu.be/rWCMDGdGcFI",
            "rights_status": "AUTHORIZED_TRANSCRIPT",
        },
    )
    assert copied.status_code == 422 and copied.json()["detail"]["code"] == "shown_only"
    inside = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "Inside",
            "creator": "Someone",
            "url": "http://192.168.1.10/film.mp4",
        },
    )
    assert inside.status_code == 422 and inside.json()["detail"]["code"] == "address"
    assert admin.delete(f"{API}/admin/sources/{source['id']}").status_code == 204
    after = visitor.get(f"{API}/crafts/zellige-fes").json()
    assert after["films"] == before["films"] and after["links"] == []


def test_a_link_follows_its_status_onto_the_craft_page_and_off_it(admin, visitor):
    """Nobody else reviews a link: the status an administrator gives it decides whether it is shown."""

    film = "https://www.youtube.com/watch?v=rWCMDGdGcFI"

    def shown() -> list[str]:
        page = visitor.get(f"{API}/crafts/zellige-fes").json()
        return [f["url"] for f in page["films"] if f["url"] == film] + [link["url"] for link in page["links"]]

    article = "https://example.org/zellige-of-fez"
    video = admin.post(
        f"{API}/admin/sources",
        json={"craft_slug": "zellige-fes", "title": "L'art du zellige", "creator": "NOW Maroc", "url": film},
    ).json()
    page = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "Zellige of Fez",
            "creator": "A museum",
            "url": article,
            "rights_status": "REVIEW_REQUIRED",
        },
    ).json()
    assert page["kind"] == "document"
    assert shown() == [film], "a page that waits for review is not shown yet"

    cleared = admin.patch(f"{API}/admin/sources/{page['id']}", json={"rights_status": "PUBLIC_DOMAIN"})
    assert cleared.status_code == 200 and cleared.json()["review_status"] == "approved"
    assert shown() == [film, article]

    # kept out: each leaves the page at once
    for source in (video, page):
        kept_out = admin.patch(f"{API}/admin/sources/{source['id']}", json={"rights_status": "RESTRICTED"})
        assert kept_out.status_code == 200 and kept_out.json()["review_status"] == "rejected"
    assert shown() == []

    # and comes back when its status allows it again
    for source in (video, page):
        assert (
            admin.patch(f"{API}/admin/sources/{source['id']}", json={"rights_status": "EMBED_ONLY"}).status_code == 200
        )
    assert shown() == [film, article]

    for source in (video, page):
        assert admin.delete(f"{API}/admin/sources/{source['id']}").status_code == 204
    assert shown() == []


def test_a_page_registered_as_public_domain_is_shown_at_once(admin, visitor):
    made = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "zellige-fes",
            "title": "An old treatise",
            "creator": "A library",
            "url": "https://example.org/treatise",
            "rights_status": "PUBLIC_DOMAIN",
        },
    )
    assert made.status_code == 201
    links = visitor.get(f"{API}/crafts/zellige-fes").json()["links"]
    assert [(link["title"], link["creator"], link["url"]) for link in links] == [
        ("An old treatise", "A library", "https://example.org/treatise")
    ]
    assert admin.delete(f"{API}/admin/sources/{made.json()['id']}").status_code == 204


def test_content_file_sources_are_changed_in_the_files_not_here(admin):
    reference = next(s for s in admin.get(f"{API}/admin/sources").json() if s["external_id"].startswith("ref:"))
    assert admin.delete(f"{API}/admin/sources/{reference['id']}").status_code == 409
    # the files write its status again at every start: one set here would silently come back
    kept_out = admin.patch(f"{API}/admin/sources/{reference['id']}", json={"rights_status": "RESTRICTED"})
    assert kept_out.status_code == 409
    after = next(s for s in admin.get(f"{API}/admin/sources").json() if s["id"] == reference["id"])
    assert after["rights_status"] == reference["rights_status"] == "EMBED_ONLY"


def test_taking_rights_away_takes_the_lesson_down(admin, reviewer, visitor, video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, craft_slug="rabat-carpet")
    run_jobs()
    studio = verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    approve(reviewer, studio["id"])
    slug = studio["course"]["slug"]
    assert visitor.get(f"{API}/courses/{slug}").status_code == 200
    benches = {w["slug"] for w in visitor.get(f"{API}/workshops").json()}
    changed = admin.patch(f"{API}/admin/sources/{studio['id']}", json={"rights_status": "RESTRICTED"})
    assert changed.status_code == 200
    assert visitor.get(f"{API}/courses/{slug}").status_code == 404
    # the bench cut from the same recording goes down with it, and cannot be switched back on
    (bench,) = benches - {w["slug"] for w in visitor.get(f"{API}/workshops").json()}
    assert visitor.get(f"{API}/workshops/{bench}").status_code == 404
    assert (
        visitor.post(
            f"{API}/workshops/{bench}/validate", json={"challenge_id": "order", "state": {"order": []}}
        ).status_code
        == 404
    )
    assert admin.patch(f"{API}/admin/workshops/{bench}", json={"is_published": True}).status_code == 409
    assert not [s for s in new_account()[0].get(f"{API}/skills").json() if s["slug"] == f"follow-{studio['id'][:8]}"]
    assert visitor.get(studio["playback"]["src"]).status_code == 404
    found = visitor.get(f"{API}/search", params={"q": "tourne le deuxième carré de 45 degrés", "lang": "fr"}).json()
    assert all("/recording" not in h["href"] or slug not in h["href"] for h in found["hits"])
    log = admin.get(f"{API}/admin/audit", params={"action": "source.rights_changed"}).json()[0]
    assert log["details"] == {"before": "AUTHORIZED_PROCESSING", "after": "RESTRICTED"}


def test_a_recording_held_for_review_is_not_shown_and_its_lesson_stays_without_it(admin, reviewer, visitor, video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, craft_slug="rabat-carpet")
    run_jobs()
    studio = verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    approve(reviewer, studio["id"])
    slug = studio["course"]["slug"]
    lesson = visitor.get(f"{API}/courses/{slug}").json()["modules"][0]["lessons"][0]["slug"]
    bench = f"bench-{studio['id'][:8]}"
    learner, _ = new_account()
    assert learner.post(f"{API}/courses/{slug}/enroll").status_code in (200, 201)

    def shown() -> dict:
        page = learner.get(f"{API}/courses/{slug}/lessons/{lesson}")
        assert page.status_code == 200, "the lesson itself stays online"
        return {
            "film": page.json()["video"] is not None,
            "cited": len(page.json()["citations"]),
            "played": visitor.get(studio["playback"]["src"]).status_code,
            "bench": visitor.get(f"{API}/workshops/{bench}").status_code,
            "on its craft": [r["id"] for r in visitor.get(f"{API}/crafts/rabat-carpet").json()["recordings"]],
        }

    everything = {"film": True, "cited": 1, "played": 200, "bench": 200, "on its craft": [studio["id"]]}
    assert shown() == everything

    held = admin.patch(f"{API}/admin/sources/{studio['id']}", json={"rights_status": "REVIEW_REQUIRED"})
    assert held.status_code == 200
    assert shown() == {"film": False, "cited": 0, "played": 404, "bench": 404, "on its craft": []}

    # shown only: nothing more is prepared from it, and what its holder published is shown again
    assert admin.patch(f"{API}/admin/sources/{studio['id']}", json={"rights_status": "EMBED_ONLY"}).status_code == 200
    assert shown() == everything
    assert admin.patch(f"{API}/admin/sources/{studio['id']}", json={"rights_status": "RESTRICTED"}).status_code == 200


def test_a_lesson_taken_offline_can_be_put_back_and_a_refused_one_cannot(admin, reviewer, visitor, video_file, db):
    course = db.scalar(select(Course).where(Course.slug == "reading-a-cloth"))
    version = course.published_version
    assert reviewer.post(f"{API}/review/courses/{course.id}/archive").status_code == 403, "an administrator's call"
    assert admin.post(f"{API}/review/courses/{course.id}/restore").status_code == 409, "it is not offline"
    assert admin.post(f"{API}/review/courses/{course.id}/archive").json() == {"status": "archived"}
    assert visitor.get(f"{API}/courses/reading-a-cloth").status_code == 404
    assert admin.get(f"{API}/review/courses/{course.id}").json()["can_restore"] is True
    assert reviewer.post(f"{API}/review/courses/{course.id}/restore").status_code == 403
    back = admin.post(f"{API}/review/courses/{course.id}/restore").json()
    assert back == {"status": "published", "version": version}
    assert visitor.get(f"{API}/courses/reading-a-cloth").status_code == 200
    # the log names what each entry is about, in the reader's language
    log = admin.get(f"{API}/admin/audit", params={"action": "course.", "lang": "fr"}).json()[:2]
    assert [(e["action"], e["subject"]) for e in log] == [
        ("course.restored", course.title["fr"]),
        ("course.archived", course.title["fr"]),
    ]

    # what a reviewer refused was never published: there is nothing to put back
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, craft_slug="rabat-carpet")
    run_jobs()
    studio = verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == studio["id"])
    refused = reviewer.post(
        f"{API}/review/courses/{waiting['id']}/decision", json={"decision": "rejected", "notes": "Not a craft."}
    )
    assert refused.json()["status"] == "archived"
    assert admin.get(f"{API}/review/courses/{waiting['id']}").json()["can_restore"] is False
    assert admin.post(f"{API}/review/courses/{waiting['id']}/restore").status_code == 409


def test_a_reviewer_reads_both_halves_of_a_matching_question(reviewer, db):
    course = db.scalar(select(Course).where(Course.slug == "reading-a-cloth"))
    read = reviewer.get(f"{API}/review/courses/{course.id}", headers={"Accept-Language": "fr"}).json()
    pairing = next(q for q in read["questions"] if q["type"] == "match")
    assert set(pairing["answer"]) == {o["key"] for o in pairing["options"]}
    assert all(o["label"] and o["match"] for o in pairing["options"]), "an identifier is not an answer to check"
    english = reviewer.get(f"{API}/review/courses/{course.id}", headers={"Accept-Language": "en"}).json()
    there = next(q for q in english["questions"] if q["id"] == pairing["id"])
    assert [o["match"] for o in there["options"]] != [o["match"] for o in pairing["options"]], (
        "in the reader's language"
    )
    choice = next(q for q in read["questions"] if q["type"] == "single")
    assert all("match" not in o for o in choice["options"])


def test_jobs_are_listed_and_can_be_retried(admin, video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file)
    jobs = admin.get(f"{API}/admin/jobs").json()
    job = next(j for j in jobs if j["source_id"] == studio["id"])
    assert job["status"] == "queued" and job["source_title"] == studio["title"]
    assert admin.post(f"{API}/admin/jobs/{job['id']}/retry").status_code == 409
    assert admin.post(f"{API}/admin/jobs/{job['id']}/cancel").json()["status"] == "cancelled"
    assert admin.post(f"{API}/admin/jobs/{job['id']}/retry").json()["status"] == "queued"
    run_jobs()
    assert next(j for j in admin.get(f"{API}/admin/jobs").json() if j["id"] == job["id"])["status"] == "completed"
    assert admin.get(f"{API}/admin/overview").json()["jobs"]["completed"] >= 1


def test_search_quality_is_measured_and_stored(admin, db):
    report = admin.post(f"{API}/admin/knowledge/evaluate").json()
    assert (
        report["embedder"] == "local-hash-512"
        and report["overall"]["answerable"] == 33
        and report["overall"]["unanswerable"] == 16
    )
    outcomes = report["overall"]["answerable_outcomes"]
    assert abs(sum(outcomes.values()) - 1) < 0.01
    # The bar the built-in embedder has to clear on the lessons that ship with ATHAR. Recordings
    # published by other tests change the corpus, so the bar is only checked without them.
    if db.scalar(select(KnowledgeChunk.id).where(KnowledgeChunk.kind == "transcript")) is None:
        assert report["overall"]["retrieval"]["hit_at_3"] >= 0.9
        assert report["overall"]["unanswerable_outcomes"]["wrongly_answered"] == 0
        assert outcomes["answered_wrong_passage"] == 0
    stored = admin.get(f"{API}/admin/knowledge").json()
    assert stored["evaluation"]["ran_at"] == report["ran_at"] and stored["index"]["chunks"] > 200
    # the log keeps the figures a reader compares from one measure to the next, not the whole report
    entry = admin.get(f"{API}/admin/audit", params={"action": "knowledge.evaluated"}).json()[0]
    assert entry["details"] == {"questions": 49, **report["overall"]["retrieval"]} and entry["subject"] is None


def test_reindexing_gives_the_same_index(admin):
    before = admin.get(f"{API}/admin/knowledge").json()["index"]
    after = admin.post(f"{API}/admin/knowledge/reindex").json()
    assert after["chunks"] == before["chunks"] and after["embedded"] == after["chunks"]


def test_system_page_tells_the_truth_about_what_is_installed(admin):
    system = admin.get(f"{API}/admin/system").json()
    assert system["database"] == DATABASE.split(":")[0].split("+")[0]
    assert system["schema_revision"] == ScriptDirectory(str(API_ROOT / "migrations")).get_current_head()
    assert system["engines"]["answers"] == "quotes" and system["engines"]["embeddings"] == "local-hash-512"
    assert system["worker"] == {"enabled": False, "alive": False, "concurrency": 1}
    assert system["mail"] == "outbox only"
    assert system["settings"]["youtube_api"] is False and system["films"]["last_checked"] is None
    assert system["films"]["shown"] == sum(c["film_count"] for c in admin.get(f"{API}/atlas").json()["crafts"])
    usage = admin.get(f"{API}/admin/ai-usage").json()
    assert usage["budget_usd_per_day"] == 2.0 and usage["spent_last_24h_usd"] == 0, "the built-in engines cost nothing"


def test_catalogue_switches(admin, visitor):
    crafts = {craft["slug"]: craft for craft in admin.get(f"{API}/admin/crafts").json()}
    assert len(crafts) >= 46
    assert crafts["stirrups"]["names"] == {"en": "Stirrups", "fr": "Étriers", "ar": "الركابات"}
    assert admin.patch(f"{API}/admin/crafts/bellows", json={"is_published": False}).json() == {
        "slug": "bellows",
        "is_published": False,
    }
    assert visitor.get(f"{API}/crafts/bellows").status_code == 404
    admin.patch(f"{API}/admin/crafts/bellows", json={"is_published": True})
    assert visitor.get(f"{API}/crafts/bellows").status_code == 200
    shops = admin.get(f"{API}/admin/workshops").json()
    assert {s["slug"] for s in shops} >= {"zellige", "loom", "woodworking"} and all("sessions" in s for s in shops)
    courses = admin.get(f"{API}/admin/courses").json()
    assert {c["slug"] for c in courses} >= {"geometry-of-a-wall", "a-joint-that-holds", "reading-a-cloth"}
