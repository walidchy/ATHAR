"""What two open tabs of the same person send at the same moment."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.database import SessionLocal, find_or_add
from app.main import app
from app.models.entities import Bookmark, Enrollment, LessonProgress, SimulationSession, User
from tests.conftest import API, new_account

TABS = 6


def together(client: TestClient, method: str, path: str, body: dict | None = None) -> list[int]:
    """The status each tab gets when they all send the same request at once."""
    start = Barrier(TABS)

    def tab(_: int) -> int:
        with_same_session = TestClient(app, cookies=dict(client.cookies))
        start.wait(timeout=20)
        return with_same_session.request(method, f"{API}{path}", json=body).status_code

    with ThreadPoolExecutor(TABS) as tabs:
        return list(tabs.map(tab, range(TABS)))


def rows(db, model, user_id: str) -> int:
    return db.scalar(select(func.count()).select_from(model).where(model.user_id == user_id))


def test_work_on_the_same_exercise_is_kept_once(db):
    client, me = new_account()
    draft = {"challenge_id": "almond-ring", "state": {"tiles": []}}
    assert together(client, "PUT", "/workshops/zellige/draft", draft) == [200] * TABS
    assert rows(db, SimulationSession, me["id"]) == 1


def test_a_course_is_started_once(db):
    client, me = new_account()
    lesson = client.get(f"{API}/courses/geometry-of-a-wall/lessons/two-squares").json()["id"]
    assert together(client, "POST", "/courses/geometry-of-a-wall/enroll") == [200] * TABS
    assert rows(db, Enrollment, me["id"]) == 1
    assert together(client, "POST", f"/lessons/{lesson}/progress", {"playback_seconds": 3}) == [200] * TABS
    assert rows(db, LessonProgress, me["id"]) == 1


def test_an_account_is_opened_once(db):
    account = {"full_name": "Two Tabs", "email": "two-tabs@tests.example", "password": "a-long-passphrase-42"}
    assert sorted(together(TestClient(app), "POST", "/auth/register", account)) == [201] + [409] * (TABS - 1)
    assert db.scalar(select(func.count()).select_from(User).where(User.email == account["email"])) == 1


def test_a_row_another_tab_wrote_in_between_is_read_instead_of_refused(db, monkeypatch):
    _, me = new_account()
    key = {"user_id": me["id"], "item_type": "craft", "item_id": "zellige-fes"}
    look = db.scalar

    def look_then_wait(statement, *args, **kwargs):
        found = look(statement, *args, **kwargs)
        with SessionLocal() as other:
            other.add(Bookmark(**key))
            other.commit()
        return found

    monkeypatch.setattr(db, "scalar", look_then_wait)
    mine = find_or_add(db, Bookmark, key)
    db.commit()
    monkeypatch.undo()
    assert [row.id for row in db.scalars(select(Bookmark).filter_by(**key))] == [mine.id]
