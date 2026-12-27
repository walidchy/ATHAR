"""Films published on YouTube. The network is never used: YouTube's answers are written here."""

from __future__ import annotations

import json
import os
import time
from datetime import timedelta

import httpx
import pytest
from sqlalchemy import select

from app.core.clock import utcnow
from app.core.config import content_root, get_settings
from app.models.entities import Source
from app.services import films, youtube
from app.services.content import Loader
from tests.conftest import API

SHELF = json.loads((content_root() / "atlas" / "films.json").read_text(encoding="utf-8"))["films"]
KEY = "a-key-that-must-not-travel-in-an-address"
JPEG = b"\xff\xd8\xff" + b"0" * 64


def item(video_id: str, **over) -> dict:
    """A video as `videos.list` describes it."""
    return {
        "id": video_id,
        "snippet": {
            "title": over.get("title", f"Title of {video_id}"),
            "channelTitle": over.get("channel", "A channel"),
            "publishedAt": "2024-02-16T10:00:00Z",
        },
        "contentDetails": {"duration": over.get("duration", "PT2M29S")},
        "status": {
            "embeddable": over.get("embeddable", True),
            "privacyStatus": over.get("privacy", "public"),
            "license": over.get("license", "youtube"),
        },
    }


class FakeYouTube:
    """Answers like YouTube and remembers what it was asked."""

    def __init__(self) -> None:
        self.asked: list[tuple[str, dict]] = []
        self.known: dict[str, dict] = {}
        self.found: list[str] = []
        self.failure: httpx.Response | Exception | None = None
        self.stills: dict[str, bytes] = {}

    def __call__(self, url: str, **options) -> httpx.Response:
        self.asked.append((url, options))
        if isinstance(self.failure, Exception):
            raise self.failure
        if self.failure is not None:
            return self.failure
        if url.startswith(youtube.STILLS):
            name = url.removeprefix(f"{youtube.STILLS}/")
            if name in self.stills:
                return httpx.Response(200, content=self.stills[name], headers={"content-type": "image/jpeg"})
            return httpx.Response(404, content=b"grey", headers={"content-type": "image/jpeg"})
        if url.endswith("/search"):
            return httpx.Response(200, json={"items": [{"id": {"videoId": v}} for v in self.found]})
        ids = options["params"]["id"].split(",")
        return httpx.Response(200, json={"items": [self.known[v] for v in ids if v in self.known]})


@pytest.fixture()
def tube(monkeypatch) -> FakeYouTube:
    fake = FakeYouTube()
    monkeypatch.setattr(youtube, "_send", fake)
    monkeypatch.setattr(get_settings(), "youtube_api_key", KEY)
    monkeypatch.setattr(films, "_refused", {})
    return fake


@pytest.fixture()
def shelf_as_it_was(db):
    """Puts back what a test makes YouTube say about the films of the content files."""
    kept = ("title", "duration_seconds", "license_info", "available", "checked_at")
    before = {
        s.id: {k: getattr(s, k) for k in kept} for s in db.scalars(select(Source).where(Source.kind == "youtube"))
    }
    yield
    db.expire_all()
    for source in db.scalars(select(Source).where(Source.kind == "youtube")):
        for k, value in before.get(source.id, {}).items():
            setattr(source, k, value)
    db.commit()


# ------------------------------------------------------------------ the shelf


def test_the_chosen_films_are_beside_their_crafts_in_every_language(visitor):
    for lang in ("en", "fr", "ar"):
        page = visitor.get(f"{API}/crafts/brocade-fes", params={"lang": lang}).json()
        chosen = [f for f in SHELF if f["craft"] == "brocade-fes"]
        assert [f["video_id"] for f in page["films"]] == [f["id"] for f in chosen]
        assert [f["about"] for f in page["films"]] == [f["about"][lang] for f in chosen]
        assert page["film_count"] == len(chosen)
        assert {f["about_language"] for f in page["films"]} == {lang}
    # nothing is claimed that nobody has checked: without an answer from YouTube there is no title and no length
    assert [(f["title"], f["seconds"]) for f in page["films"]] == [("", 0)] * len(chosen)


def test_the_atlas_and_the_gallery_count_the_same_films(visitor):
    atlas = visitor.get(f"{API}/atlas").json()
    gallery = visitor.get(f"{API}/films").json()
    assert atlas["counts"]["on_film"] == len(gallery) == len({f["craft"] for f in SHELF})
    assert sum(len(c["films"]) for c in gallery) == len(SHELF)
    order = [c["slug"] for c in atlas["crafts"] if c["film_count"]]
    assert [c["slug"] for c in gallery] == order


def test_a_film_opens_the_step_of_watching_but_is_not_a_recording(visitor):
    world = visitor.get(f"{API}/crafts/bellows/world").json()
    watch = next(s for s in world["cycle"] if s["step"] == "watch")
    assert watch["open"] and watch["count"] == 1 and watch["href"] == "#watch"
    assert world["level"] == "named", "a film held by someone else does not make a craft recorded here"


def test_every_film_of_the_content_file_can_be_shown():
    for film in SHELF:
        assert youtube.VIDEO_ID.fullmatch(film["id"]), film["id"]
        assert set(film["about"]) == {"en", "fr", "ar"} and all(film["about"].values())
        assert film["by"] and film.get("spoken", "") in ("", "ar", "fr", "en")
        assert max(len(words) for words in film["about"].values()) <= 160


def test_a_film_taken_out_of_the_file_leaves_and_one_an_administrator_hid_stays_hidden(db, visitor):
    slug, first = SHELF[0]["craft"], SHELF[0]["id"]

    def on_page() -> list[str]:
        return [f["video_id"] for f in visitor.get(f"{API}/crafts/{slug}").json()["films"]]

    before = on_page()
    hidden = db.scalar(select(Source).where(Source.external_id == before[1]))
    hidden.rights_status, hidden.review_status = "RESTRICTED", "rejected"
    loader = Loader(db)
    loader.films(SHELF[1:])
    loader.save()
    db.commit()
    assert on_page() == []

    # the file is read again as it was: the film it names comes back, the hidden one does not
    loader = Loader(db)
    loader.films(SHELF)
    loader.save()
    db.commit()
    assert on_page() == [first]
    hidden.rights_status, hidden.review_status = "EMBED_ONLY", "approved"
    db.commit()
    assert on_page() == before


# ------------------------------------------------------------ what YouTube says


def test_lengths_are_read_as_seconds():
    assert [youtube.seconds(x) for x in ("PT2M29S", "PT32M9S", "PT1H0M3S", "P1DT2H", "PT45S", "P0D", "")] == [
        149,
        1929,
        3603,
        93600,
        45,
        0,
        0,
    ]


def test_the_key_travels_in_a_header_and_never_in_an_address(tube):
    tube.known = {"rWCMDGdGcFI": item("rWCMDGdGcFI")}
    video = youtube.videos(["rWCMDGdGcFI"])["rWCMDGdGcFI"]
    assert (video.seconds, video.licence) == (149, "YouTube")
    url, options = tube.asked[0]
    assert options["headers"] == {"X-goog-api-key": KEY}
    assert KEY not in url and KEY not in json.dumps(options["params"])


def test_answers_are_kept_a_week_and_forgotten_after_a_month(db, tube, shelf_as_it_was):
    ids = {f["id"] for f in SHELF}
    tube.known = {v: item(v) for v in ids}
    now = utcnow()
    assert films.refresh(db, now) == len(SHELF)
    assert len(tube.asked) == -(-len(ids) // youtube.BATCH), "asked in as few calls as possible"
    film = db.scalar(select(Source).where(Source.external_id == SHELF[0]["id"]))
    assert (film.title, film.duration_seconds) == (f"Title of {SHELF[0]['id']}", 149)
    assert film.creator == SHELF[0]["by"], "the credit is ours and stays as it was written"

    assert films.refresh(db, now + timedelta(days=6)) == 0
    assert films.refresh(db, now + timedelta(days=8)) == len(SHELF)

    # a month without an answer: nothing of YouTube's is kept, and the film can still be watched
    tube.failure = httpx.ConnectError("no network")
    assert films.refresh(db, now + timedelta(days=39)) == 0
    db.refresh(film)
    assert (film.title, film.duration_seconds, film.license_info, film.checked_at) == ("", 0, "", None)
    assert films.shown(film) and film.about["en"] == SHELF[0]["about"]["en"]


def test_a_film_that_left_youtube_leaves_the_page_and_comes_back_with_it(db, tube, visitor, admin, shelf_as_it_was):
    slug, gone, closed = SHELF[2]["craft"], SHELF[2]["id"], SHELF[3]["id"]
    assert SHELF[3]["craft"] == slug
    tube.known = {f["id"]: item(f["id"]) for f in SHELF if f["id"] != gone}
    tube.known[closed] = item(closed, embeddable=False)
    now = utcnow()
    films.refresh(db, now)
    left = [f["video_id"] for f in visitor.get(f"{API}/crafts/{slug}").json()["films"]]
    assert gone not in left and closed not in left
    row = next(
        s for s in admin.get(f"{API}/admin/sources", params={"kind": "youtube"}).json() if s["external_id"] == gone
    )
    assert row["available"] is False and row["title"] == "" and row["about"]
    assert admin.get(f"{API}/admin/system").json()["films"]["unavailable"] == 2

    tube.known = {f["id"]: item(f["id"]) for f in SHELF}
    films.refresh(db, now + timedelta(days=8))
    back = [f["video_id"] for f in visitor.get(f"{API}/crafts/{slug}").json()["films"]]
    assert gone in back and closed in back


def test_one_odd_empty_answer_does_not_empty_the_wall(db, tube, visitor, shelf_as_it_was):
    before = visitor.get(f"{API}/atlas").json()["counts"]["on_film"]
    assert films.refresh(db) == 0
    assert visitor.get(f"{API}/atlas").json()["counts"]["on_film"] == before


# ------------------------------------------------------------------- pictures


def test_a_poster_is_served_from_here_and_only_for_a_film_that_is_shown(db, tube, visitor):
    film = db.scalar(select(Source).where(Source.external_id == SHELF[0]["id"]))
    tube.stills = {f"{film.external_id}/sddefault.jpg": JPEG}
    path = get_settings().storage_path / "posters" / f"{film.external_id}-wide.jpg"
    address = f"{API}/films/{film.id}/poster"
    try:
        answer = visitor.get(address)
        assert answer.status_code == 200 and answer.content == JPEG
        assert answer.headers["content-type"] == "image/jpeg" and "max-age=86400" in answer.headers["cache-control"]
        assert [u.rsplit("/", 1)[1] for u, _ in tube.asked] == ["maxresdefault.jpg", "sddefault.jpg"]
        visitor.get(address)
        assert len(tube.asked) == 2, "kept for a week: YouTube is not asked again"

        # an old copy is shown while YouTube does not answer, but not for longer than a month
        tube.failure = httpx.ConnectError("no network")
        os.utime(path, (time.time() - 10 * 86400,) * 2)
        assert visitor.get(address).status_code == 200
        asked = len(tube.asked)
        assert visitor.get(address).status_code == 200 and len(tube.asked) == asked, "no hammering after a failure"
        os.utime(path, (time.time() - 31 * 86400,) * 2)
        assert visitor.get(address).status_code == 404 and not path.exists()
    finally:
        path.unlink(missing_ok=True)

    assert visitor.get(f"{address}?size=huge").status_code == 422
    assert visitor.get(f"{API}/films/nothing-here/poster").status_code == 404
    other = db.scalar(select(Source).where(Source.kind == "document"))
    assert visitor.get(f"{API}/films/{other.id}/poster").status_code == 404
    film.rights_status = "RESTRICTED"
    db.commit()
    assert visitor.get(address).status_code == 404
    film.rights_status = "EMBED_ONLY"
    db.commit()


def test_the_pictures_are_here_before_a_page_asks_for_them(db, tube):
    first = SHELF[0]["id"]
    tube.stills = {f"{first}/mqdefault.jpg": JPEG, f"{first}/hqdefault.jpg": JPEG}
    folder = get_settings().storage_path / "posters"
    try:
        assert films.hang_pictures(db) == 2, "one film has both its pictures, the others have none to give"
        assert (folder / f"{first}-small.jpg").is_file() and (folder / f"{first}-wide.jpg").is_file()
        asked = len(tube.asked)
        assert films.hang_pictures(db) == 2 and len(tube.asked) == asked, "nothing is fetched twice"
        assert films.hang_pictures(db, stopped=lambda: True) == 0, "a server that stops does not wait for it"
    finally:
        for size in youtube.SIZES:
            (folder / f"{first}-{size}.jpg").unlink(missing_ok=True)


# ------------------------------------------------------------- administration


def test_an_administrator_finds_a_film_and_puts_it_beside_a_craft(tube, admin, visitor):
    already = SHELF[0]["id"]
    tube.found = ["horseBits01", already, "notForEmbed"]
    tube.known = {
        "horseBits01": item("horseBits01", title="صناعة اللجام", channel="A museum", license="creativeCommon"),
        already: item(already),
        "notForEmbed": item("notForEmbed", embeddable=False),
    }
    found = admin.get(f"{API}/admin/films/search", params={"q": "اللجام"}).json()
    assert [v["id"] for v in found] == ["horseBits01", already], "one that may not be embedded is not offered"
    assert found[0]["open_licence"] and found[0]["beside"] == []
    assert found[1]["beside"] == ["Zellige of Fez"]
    assert tube.asked[0][1]["params"]["relevanceLanguage"] == "ar", "the words were Arabic, whatever the page is in"

    made = admin.post(
        f"{API}/admin/sources",
        json={
            "craft_slug": "horse-bits",
            "title": "typed by hand",
            "creator": "typed by hand",
            "url": found[0]["url"],
            "language": "ar",
            "about": "A bit maker at his forge.",
        },
    )
    assert made.status_code == 201 and made.json()["embeddable_verified"] is True
    film = visitor.get(f"{API}/crafts/horse-bits").json()["films"][0]
    assert (film["title"], film["by"], film["seconds"]) == ("صناعة اللجام", "A museum", 149), "YouTube's own words"
    assert film["about"] == "A bit maker at his forge." and film["about_language"] == "en"
    # the sentence exists in English only: a page in French shows it and says which language it is in
    french = visitor.get(f"{API}/crafts/horse-bits", params={"lang": "fr"}).json()["films"][0]
    assert french["about"] == film["about"] and french["about_language"] == "en"
    assert admin.delete(f"{API}/admin/sources/{made.json()['id']}").status_code == 204


def test_a_film_that_cannot_be_shown_is_refused_with_its_reason(tube, admin):
    tube.known = {
        "notForEmbed": item("notForEmbed", embeddable=False),
        "privateFilm": item("privateFilm", privacy="unlisted"),
    }

    def add(video_id: str) -> httpx.Response:
        return admin.post(
            f"{API}/admin/sources",
            json={"craft_slug": "horse-bits", "title": "Film", "creator": "Someone", "url": youtube.address(video_id)},
        )

    assert add("notForEmbed").json()["detail"]["code"] == "not_embeddable"
    assert add("privateFilm").json()["detail"]["code"] == "not_embeddable"
    assert add("nobodyKnows").json()["detail"]["code"] == "not_found"


@pytest.mark.parametrize(
    ("failure", "code"),
    [
        (httpx.Response(403, json={"error": {"errors": [{"reason": "quotaExceeded"}]}}), "youtube_quota"),
        (httpx.Response(429, json={}), "youtube_quota"),
        (httpx.Response(400, json={"error": {"errors": [{"reason": "badRequest"}]}}), "youtube_refused"),
        (httpx.Response(503, text="down"), "youtube_unreachable"),
        (httpx.ReadTimeout("slow"), "youtube_unreachable"),
    ],
)
def test_a_search_that_fails_says_why(tube, admin, failure, code):
    tube.failure = failure
    answer = admin.get(f"{API}/admin/films/search", params={"q": "zellige"})
    assert answer.status_code == 503 and answer.json()["detail"]["code"] == code


def test_searching_needs_a_key_and_an_administrator(admin, reviewer, visitor):
    assert admin.get(f"{API}/admin/films/search", params={"q": "zellige"}).json()["detail"]["code"] == "youtube_no_key"
    assert reviewer.get(f"{API}/admin/films/search", params={"q": "zellige"}).status_code == 403
    assert visitor.get(f"{API}/admin/films/still/rWCMDGdGcFI").status_code == 401
    assert admin.get(f"{API}/admin/films/still/..%2F..%2Fathar.db").status_code == 404
