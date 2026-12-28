from __future__ import annotations

import json

import pytest
from sqlalchemy import select

from app.core.config import content_root
from app.models.entities import SimulationDefinition
from tests.conftest import API, new_account

FIGURES = {
    "khatam",
    "family",
    "vertex",
    "symmetry",
    "layers",
    "cell",
    "moisture",
    "tenon",
    "diagonals",
    "closing",
    "crossing",
    "walking",
    "stumble",
    "point",
}


def content(course: str) -> dict:
    return json.loads((content_root() / "courses" / f"{course}.json").read_text(encoding="utf-8"))


def right_answers(course: str, lesson: str) -> list:
    return [q["answer"] for each in content(course)["lessons"] if each["slug"] == lesson for q in each["quiz"]]


def pass_quiz(client, course: str, lesson: str) -> dict:
    page = client.get(f"{API}/courses/{course}/lessons/{lesson}").json()
    quiz = client.get(f"{API}/quizzes/{page['quiz_id']}").json()
    answers = dict(zip([q["id"] for q in quiz["questions"]], right_answers(course, lesson), strict=True))
    done = client.post(f"{API}/quizzes/{page['quiz_id']}/submit", json={"answers": answers})
    assert done.status_code == 200, done.text
    return done.json()


def keys(value) -> set[str]:
    """Every key used anywhere inside a JSON value."""
    if isinstance(value, dict):
        return set(value) | {k for v in value.values() for k in keys(v)}
    if isinstance(value, list):
        return {k for v in value for k in keys(v)}
    return set()


def test_a_text_is_served_in_the_language_the_fallback_would_pick():
    from app.core.i18n import pick, served

    title = {"fr": "Tracer", "ar": "رسم"}
    for lang in ("en", "fr", "ar"):
        assert pick(title, lang) == title[served(list(title), lang)], lang
    assert served(["ar", "fr"], "en") == "fr", "English is missing, so French comes before Arabic, as in pick"
    assert served(["ary"], "fr") == "ar", "Darija is read with the Arabic interface"
    assert served([], "fr") == "fr"


def test_a_french_line_never_breaks_before_its_punctuation():
    from app.core.i18n import pick

    said = {"fr": "Qui le sait ? « Personne » : 50 % !", "en": "Who knows? Nobody : 50 %"}
    assert pick(said, "fr") == "Qui le sait\u00a0? «\u00a0Personne\u00a0»\u00a0: 50\u00a0%\u00a0!"
    assert pick(said, "en") == said["en"], "only French is spaced this way"


def test_the_catalogue_is_what_the_content_folder_published(visitor):
    courses = visitor.get(f"{API}/courses").json()
    assert [c["slug"] for c in courses] == ["geometry-of-a-wall", "a-joint-that-holds", "reading-a-cloth"]
    assert [c["lesson_count"] for c in courses] == [6, 4, 4]
    assert [c["outline"][0]["slug"] for c in courses] == ["two-squares", "wood-keeps-moving", "over-under"]
    # written by the team from public sources: not a recording, so not a sample of one
    assert all(c["origin"] == "editorial" and c["is_sample"] is False for c in courses)
    # each card says which language its words are in, so a page can mark words that are not in the reader's
    assert {c["served_language"] for c in courses} == {"en"}
    assert {c["served_language"] for c in visitor.get(f"{API}/courses?lang=ar").json()} == {"ar"}
    # the lessons are named in the list, so that any of them can be opened from there
    assert all(len(c["outline"]) == c["lesson_count"] for c in courses)
    assert all(sum(each["minutes"] for each in c["outline"]) == c["minutes"] for c in courses)
    assert courses[0]["outline"][0]["title"] == "One square, turned once"
    assert all(c["languages"] == ["en", "fr", "ar"] and c["version"] == 1 and c["progress"] is None for c in courses)


def test_a_course_page_lists_objectives_safety_and_lessons(visitor):
    course = visitor.get(f"{API}/courses/a-joint-that-holds?lang=fr").json()
    assert course["objectives"] and course["safety_notice"]
    assert course["craft"]["slug"] == "cedar-woodwork"
    assert [each["slug"] for m in course["modules"] for each in m["lessons"]] == [
        "wood-keeps-moving",
        "one-third",
        "two-diagonals",
        "order-of-hands",
    ]
    assert visitor.get(f"{API}/courses/not-a-course").status_code == 404


def test_every_lesson_is_complete_in_three_languages(visitor):
    seen = set()
    for course in visitor.get(f"{API}/courses").json():
        detail = visitor.get(f"{API}/courses/{course['slug']}").json()
        for lesson in (each for m in detail["modules"] for each in m["lessons"]):
            pages = {
                lang: visitor.get(f"{API}/courses/{course['slug']}/lessons/{lesson['slug']}?lang={lang}").json()
                for lang in ("en", "fr", "ar")
            }
            assert len({p["title"] for p in pages.values()}) == 3, lesson["slug"]
            for lang, page in pages.items():
                assert page["served_language"] == lang and page["citations"], (lesson["slug"], lang)
                for block in page["blocks"]:
                    text = block.get("body") or block.get("caption") or block.get("prompt")
                    assert block["type"] == "terms" or (isinstance(text, str) and text), (
                        lesson["slug"],
                        lang,
                        block["type"],
                    )
                seen |= {b["figure"] for b in page["blocks"] if b["type"] == "figure"}
            assert pages["en"]["quiz_id"]
    # the web app has to draw exactly these
    assert seen == FIGURES


def test_a_lesson_page_knows_its_neighbours_and_its_studio(visitor):
    page = visitor.get(f"{API}/courses/geometry-of-a-wall/lessons/one-measure").json()
    assert (page["position"], page["total"]) == (2, 6)
    assert page["previous"]["slug"] == "two-squares" and page["next"]["slug"] == "three-hundred-and-sixty"
    assert page["progress"] is None and page["video"] is None
    shop = next(b for b in page["blocks"] if b["type"] == "workshop")
    assert shop["slug"] == "zellige" and shop["challenge"]
    assert visitor.get(f"{API}/courses/geometry-of-a-wall/lessons/nope").status_code == 404


def test_a_course_page_says_what_each_lesson_holds(visitor):
    course = visitor.get(f"{API}/courses/geometry-of-a-wall").json()
    lessons = [each for m in course["modules"] for each in m["lessons"]]
    assert all(
        each["has_quiz"] and each["figure"] and each["workshop"]["slug"] == "zellige" and each["workshop"]["challenge"]
        for each in lessons
    )
    # a visitor has saved and finished nothing
    assert course["bookmarked"] is False
    page = visitor.get(f"{API}/courses/geometry-of-a-wall/lessons/two-squares").json()
    # the course and its lessons carry the workshop of their craft
    assert course["craft"]["environment"]["key"] == "zellige-fes" and course["craft"]["environment"][
        "accent"
    ].startswith("#")
    assert page["course"]["craft"]["environment"] == course["craft"]["environment"]
    # a lesson knows the others as the course page shows them: it can draw the one that follows
    assert page["course"]["lessons"] == [{**each, "done": False} for each in lessons]
    assert page["bookmarked"] is False


def test_a_lesson_page_marks_what_the_learner_finished_and_saved():
    client, _ = new_account()
    page = client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()
    assert page["bookmarked"] is False and not any(each["done"] for each in page["course"]["lessons"])
    pass_quiz(client, "reading-a-cloth", "over-under")
    assert client.post(f"{API}/bookmarks", json={"item_type": "lesson", "item_id": page["id"]}).json() == {
        "saved": True
    }
    assert client.post(f"{API}/bookmarks", json={"item_type": "course", "item_id": "reading-a-cloth"}).json() == {
        "saved": True
    }
    after = client.get(f"{API}/courses/reading-a-cloth/lessons/the-walking-line").json()
    assert [each["done"] for each in after["course"]["lessons"]] == [True, False, False, False] and after[
        "bookmarked"
    ] is False
    assert client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()["bookmarked"] is True
    assert client.get(f"{API}/courses/reading-a-cloth").json()["bookmarked"] is True
    # the same call takes the mark away again
    assert client.post(f"{API}/bookmarks", json={"item_type": "lesson", "item_id": page["id"]}).json() == {
        "saved": False
    }
    assert client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()["bookmarked"] is False


def test_a_quiz_never_sends_its_answers(visitor):
    for course, lesson in (
        ("geometry-of-a-wall", "one-measure"),
        ("geometry-of-a-wall", "face-down"),
        ("a-joint-that-holds", "one-third"),
    ):
        page = visitor.get(f"{API}/courses/{course}/lessons/{lesson}").json()
        quiz = visitor.get(f"{API}/quizzes/{page['quiz_id']}")
        assert not {"answer", "explanation", "solution", "match", "tolerance"} & keys(quiz.json())
        for question in quiz.json()["questions"]:
            assert set(question) <= {"id", "type", "prompt", "options", "unit", "figure", "targets"}
    # the order question is not handed over already sorted
    page = visitor.get(f"{API}/courses/geometry-of-a-wall/lessons/face-down").json()
    order = next(q for q in visitor.get(f"{API}/quizzes/{page['quiz_id']}").json()["questions"] if q["type"] == "order")
    assert [o["key"] for o in order["options"]] != right_answers("geometry-of-a-wall", "face-down")[0]


def test_marking_happens_on_the_server_for_every_kind_of_question():
    client, _ = new_account()
    assert client.post(f"{API}/courses/geometry-of-a-wall/enroll").status_code == 200
    # number, single, true/false
    first = pass_quiz(client, "geometry-of-a-wall", "two-squares")
    assert (
        first["score"] == 100 and first["passed"] and all(r["correct"] and r["explanation"] for r in first["results"])
    )
    # match + single; multiple; order
    for lesson in ("one-measure", "three-hundred-and-sixty", "face-down"):
        assert pass_quiz(client, "geometry-of-a-wall", lesson)["score"] == 100
    assert client.get(f"{API}/enrollments/geometry-of-a-wall").json()["percent"] == pytest.approx(66.7, abs=0.1)


@pytest.mark.parametrize(
    "given,correct",
    [
        (45, True),
        ("45", True),
        ("45,4", True),
        (45.5, True),
        (46, False),
        ("forty-five", False),
        (None, False),
        (True, False),
        ([45], False),
        (float("1e400"), False),
    ],
)
def test_a_number_is_marked_within_its_tolerance(learner, given, correct):
    page = learner.get(f"{API}/courses/geometry-of-a-wall/lessons/two-squares").json()
    question = learner.get(f"{API}/quizzes/{page['quiz_id']}").json()["questions"][0]
    body = json.dumps({"answer": given}) if given == given and given not in (float("inf"),) else '{"answer": 1e400}'
    answer = learner.post(
        f"{API}/quizzes/questions/{question['id']}/check", content=body, headers={"content-type": "application/json"}
    )
    assert answer.status_code in (200, 422)
    if answer.status_code == 200:
        assert answer.json()["correct"] is correct and answer.json()["solution"] == ["45°"]


def test_wrong_answers_fail_and_show_the_explanation():
    client, _ = new_account()
    page = client.get(f"{API}/courses/geometry-of-a-wall/lessons/one-measure").json()
    quiz = client.get(f"{API}/quizzes/{page['quiz_id']}").json()
    match = next(q for q in quiz["questions"] if q["type"] == "match")
    swapped = {"louza": "90", "saft": "45", "octagon": "135"}
    done = client.post(f"{API}/quizzes/{page['quiz_id']}/submit", json={"answers": {match["id"]: swapped}}).json()
    assert done["passed"] is False and done["score"] == 0
    assert all(r["explanation"] and r["solution"] for r in done["results"])
    assert client.get(f"{API}/courses/geometry-of-a-wall/lessons/one-measure").json()["progress"] == {
        "completed": False,
        "playback_seconds": 0,
        "quiz_passed": False,
    }
    # a pair is shown the way its language is read: the arrow turns round in Arabic
    shown = next(r for r in done["results"] if r["question_id"] == match["id"])["solution"]
    assert len(shown) == 3 and all(" → " in line for line in shown)
    arabic = client.post(
        f"{API}/quizzes/questions/{match['id']}/check", json={"answer": swapped}, headers={"x-athar-lang": "ar"}
    ).json()
    assert arabic["correct"] is False and all(" ← " in line and "→" not in line for line in arabic["solution"])


def test_a_lesson_with_a_quiz_is_finished_by_passing_it_not_by_a_click():
    client, _ = new_account()
    page = client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()
    assert client.post(f"{API}/lessons/{page['id']}/progress", json={"completed": True}).status_code == 409
    saved = client.post(f"{API}/lessons/{page['id']}/progress", json={"playback_seconds": 12.5})
    assert saved.status_code == 200 and saved.json()["completed"] is False
    result = pass_quiz(client, "reading-a-cloth", "over-under")
    assert result["course_percent"] == 25.0
    after = client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()["progress"]
    assert after == {"completed": True, "playback_seconds": 12.5, "quiz_passed": True}
    assert client.post(f"{API}/lessons/not-a-lesson/progress", json={"completed": True}).status_code == 404


def test_finishing_a_course_shows_on_the_dashboard_and_in_the_skills():
    client, _ = new_account()
    empty = client.get(f"{API}/dashboard").json()
    assert (
        empty["courses"] == [] and empty["tiles"] == [] and all(a["earned_at"] is None for a in empty["achievements"])
    )
    assert empty["recommendations"], "a newcomer is offered somewhere to start"
    assert {r["reason"] for r in empty["recommendations"]} == {"new_course"} and all(
        r["language"] == "en" for r in empty["recommendations"]
    )
    earned = []
    for lesson in ("over-under", "the-walking-line", "the-cloth-tells", "there-and-back"):
        earned += pass_quiz(client, "reading-a-cloth", lesson)["earned"]
    assert "course_finished" in earned
    board = client.get(f"{API}/dashboard").json()
    course = next(c for c in board["courses"] if c["slug"] == "reading-a-cloth")
    assert course["percent"] == 100 and course["completed"] is True
    # the card is the catalogue's: where the learner stands lesson by lesson, and whether the course is a sample
    assert (
        course["progress"]["completed"] is True
        and len(course["progress"]["completed_lessons"]) == 4
        and course["is_sample"] is False
    )
    assert set(course["progress"]["completed_lessons"]) == {each["id"] for each in course["outline"]}
    assert sorted(t["ref"] for t in board["tiles"]) == sorted(
        ["over-under", "the-walking-line", "the-cloth-tells", "there-and-back"]
    )
    skills = [s for s in client.get(f"{API}/skills").json() if s["craft_slug"] == "hand-weaving"]
    assert skills and all(0 <= s["mastery"] <= 1 and s["proven"] <= s["tried"] <= s["exercises"] for s in skills)
    assert any(s["proven"] > 0 for s in skills) and all(
        s["state"] in ("solid", "growing", "untouched") and s["language"] == "en" for s in skills
    )
    # the public list shows the same course as done for this learner only
    mine = next(c for c in client.get(f"{API}/courses").json() if c["slug"] == "reading-a-cloth")
    assert mine["progress"]["percent"] == 100 and len(mine["progress"]["completed_lessons"]) == 4


def test_each_next_step_says_why_and_what_it_is_drawn_from():
    client, _ = new_account()
    first = client.get(f"{API}/dashboard").json()["recommendations"][0]
    assert first["reason"] == "new_course" and first["href"] == "/courses/geometry-of-a-wall"
    assert first["figure"] == "khatam", "a course is shown by its first lesson"

    page = client.get(f"{API}/courses/reading-a-cloth/lessons/over-under").json()
    client.post(f"{API}/lessons/{page['id']}/progress", json={"playback_seconds": 1})
    going = client.get(f"{API}/dashboard?lang=fr").json()["recommendations"][0]
    assert (going["reason"], going["href"], going["figure"]) == (
        "continue",
        "/learn/reading-a-cloth/over-under",
        "crossing",
    )
    crafts = {c["id"]: c["slug"] for c in client.get(f"{API}/atlas").json()["crafts"]}
    assert crafts[going["craft_id"]] == "hand-weaving"
    assert going["course"] and going["title"] != going["course"] and going["language"] == "fr"


def test_the_course_opened_last_comes_first_and_an_exercise_is_not_lost_behind_the_others():
    client, _ = new_account()

    def begin(course: str, lesson: str) -> None:
        page = client.get(f"{API}/courses/{course}/lessons/{lesson}").json()
        client.post(f"{API}/lessons/{page['id']}/progress", json={"playback_seconds": 1})

    begin("geometry-of-a-wall", "two-squares")
    begin("a-joint-that-holds", "wood-keeps-moving")
    begin("reading-a-cloth", "over-under")
    client.post(f"{API}/workshops/loom/validate", json={"challenge_id": "twill", "state": {"picks": []}})

    def steps() -> list[str]:
        return [each["href"] for each in client.get(f"{API}/dashboard").json()["recommendations"]]

    explains = "/learn/reading-a-cloth/the-walking-line"  # the lesson on the skill the exercise just showed to be weak
    assert steps() == [explains, "/learn/reading-a-cloth/over-under", "/workshops/loom?challenge=twill"]
    begin("geometry-of-a-wall", "two-squares")
    assert steps() == [explains, "/learn/geometry-of-a-wall/two-squares", "/workshops/loom?challenge=twill"]


def test_an_exercise_left_unfinished_is_offered_again_only_while_its_bench_is_open(db):
    client, _ = new_account()
    empty = {"challenge_id": "twill", "state": {"picks": [{"t": 0, "y": "indigo"}]}}
    assert client.post(f"{API}/workshops/loom/validate", json=empty).json()["passed"] is False

    def offered() -> list[dict]:
        rows = client.get(f"{API}/dashboard").json()["recommendations"]
        return [r for r in rows if r["reason"] == "unfinished_challenge"]

    [again] = offered()
    assert (again["href"], again["kind"], again["title"]) == (
        "/workshops/loom?challenge=twill",
        "loom",
        "Make the cloth walk",
    )
    bench = db.scalar(select(SimulationDefinition).where(SimulationDefinition.slug == "loom"))
    bench.is_published = False
    db.commit()
    try:
        assert offered() == [], "a learner is not sent to a door that is closed"
    finally:
        bench.is_published = True
        db.commit()


def test_notes_and_bookmarks_belong_to_their_owner():
    a, _ = new_account()
    b, _ = new_account()
    lesson = a.get(f"{API}/courses/geometry-of-a-wall/lessons/two-squares").json()
    note = a.post(
        f"{API}/notes", json={"lesson_id": lesson["id"], "content": "Turn by 45°, not 90°.", "at_seconds": None}
    ).json()
    assert a.get(f"{API}/notes?lesson_id={lesson['id']}").json()[0]["content"] == "Turn by 45°, not 90°."
    assert a.get(f"{API}/notes").json()[0]["href"] == "/learn/geometry-of-a-wall/two-squares"
    assert b.get(f"{API}/notes").json() == []
    assert b.patch(f"{API}/notes/{note['id']}", json={"content": "mine now"}).status_code == 404
    assert b.delete(f"{API}/notes/{note['id']}").status_code == 404
    assert a.patch(f"{API}/notes/{note['id']}", json={"content": "Turn by 45°."}).json()["content"] == "Turn by 45°."
    assert a.post(f"{API}/bookmarks", json={"item_type": "craft", "item_id": "zellige-fes"}).json() == {"saved": True}
    assert a.post(f"{API}/bookmarks", json={"item_type": "lesson", "item_id": lesson["id"]}).json() == {"saved": True}
    assert {x["href"] for x in a.get(f"{API}/bookmarks").json()} == {
        "/crafts/zellige-fes",
        "/learn/geometry-of-a-wall/two-squares",
    }
    assert a.post(f"{API}/bookmarks", json={"item_type": "craft", "item_id": "zellige-fes"}).json() == {"saved": False}
    assert a.delete(f"{API}/notes/{note['id']}").status_code == 204 and a.get(f"{API}/notes").json() == []


def test_learning_paths_point_at_real_lessons_and_challenges(visitor):
    paths = visitor.get(f"{API}/paths").json()
    assert [p["slug"] for p in paths] == ["discover-zellige", "compose-a-panel", "first-stool", "first-cloth"]
    for path in paths:
        for item in path["items"]:
            if item["type"] == "lesson":
                _, _, course, lesson = item["href"].split("/")
                assert visitor.get(f"{API}/courses/{course}/lessons/{lesson}").status_code == 200, item
                assert item["minutes"] > 0
            else:
                shop = visitor.get(f"{API}/workshops/{item['workshop']}").json()
                named = {c["id"]: c["title"] for c in shop["definition"]["challenges"]}
                # an exercise is listed under the name its bench gives it, never under its identifier
                assert (
                    item["title"] == named[item["challenge"]]
                    and item["title"] != item["challenge"]
                    and item["minutes"] > 0
                ), item
            assert item["done"] is False, "a visitor has taken no step"


def test_a_path_shows_a_learner_the_steps_already_taken():
    client, _ = new_account()
    pass_quiz(client, "reading-a-cloth", "over-under")
    cloth = next(p for p in client.get(f"{API}/paths").json() if p["slug"] == "first-cloth")
    assert [i["done"] for i in cloth["items"]] == [True] + [False] * (len(cloth["items"]) - 1)
    assert cloth["items"][1]["title"] == "One over, one under"
    assert client.get(f"{API}/paths?lang=fr").json()[3]["items"][1]["title"] != "One over, one under", (
        "the name follows the reader's language"
    )


def test_the_wall_lists_everything_open_today_and_what_was_proved():
    client, _ = new_account()
    empty = client.get(f"{API}/dashboard").json()["wall"]
    lessons = [p for p in empty if p["kind"] == "lesson"]
    exercises = [p for p in empty if p["kind"] == "challenge"]
    assert len(lessons) == 14 and not any(p["done"] or p["at"] or p["score"] for p in empty)
    # the open bench and the open loom have nothing to pass, so they are not pieces of the wall
    assert len(exercises) == 6 + 4 + 5 + 3 * 2 and not any("free" in p["href"] for p in exercises)
    assert {p["craft_slug"] for p in empty} == {"zellige-fes", "cedar-woodwork", "hand-weaving"}
    assert all(
        p["title"]
        and p["within"]
        and p["language"] == p["within_language"] == "en"
        and p["href"].startswith(("/learn/", "/workshops/"))
        for p in empty
    )
    assert {p["within"] for p in exercises} == {"Zellige Studio", "Joinery Studio", "Loom Studio"}
    assert {p["within"] for p in lessons} == {"The geometry of a wall", "A joint that holds", "Reading a cloth"}
    pass_quiz(client, "reading-a-cloth", "over-under")
    after = client.get(f"{API}/dashboard").json()
    proved = [p for p in after["wall"] if p["done"]]
    assert [(p["kind"], p["href"], p["score"]) for p in proved] == [
        ("lesson", "/learn/reading-a-cloth/over-under", 100.0)
    ] and proved[0]["at"]
    assert [p["href"] for p in after["wall"]] == [p["href"] for p in empty], (
        "the wall keeps its order: a piece is glazed where it already stood"
    )
