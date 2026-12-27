"""From an artisan's recording to a lesson a learner finishes. Nothing here is mocked."""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path

import av
import numpy as np
import pytest
from sqlalchemy import select

from app.core.clock import utcnow
from app.models.entities import IngestionJob, MediaAsset, RightsDeclaration, Source
from app.services import contributions
from app.services.ingestion import pipeline
from app.services.ingestion.extract import Seg, build_steps
from app.services.media import scenes, speech
from tests.conftest import API, ROOT, contribution, make_video, new_account, run_jobs, upload


def send(client, video: Path, **changes) -> dict:
    upload_id = upload(client, video.read_bytes())
    made = client.post(f"{API}/contributions", json=contribution(upload_id=upload_id, **changes))
    assert made.status_code == 201, made.text
    return made.json()


def approve(reviewer, source_id: str) -> dict:
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == source_id)
    done = reviewer.post(
        f"{API}/review/courses/{waiting['id']}/decision",
        json={
            "decision": "approved",
            "notes": "Checked against the recording.",
            "checklist": {"accuracy": True, "safety": True, "sources": True, "respect": True},
        },
    )
    assert done.status_code == 200, done.text
    return waiting | done.json()


def verify_and_submit(client, studio: dict) -> dict:
    lines = [{"start": s["start"], "end": s["end"], "text": s["text"]} for s in studio["transcript"]["segments"]]
    assert (
        client.put(
            f"{API}/contributions/{studio['id']}/transcript", json={"segments": lines, "verified": True}
        ).status_code
        == 200
    )
    sent = client.post(f"{API}/contributions/{studio['id']}/submit")
    assert sent.status_code == 200, sent.text
    return sent.json()


def test_an_upload_can_be_interrupted_and_continued(video_file):
    client, _ = new_account(artisan=True)
    data = video_file.read_bytes()
    opened = client.post(f"{API}/uploads", json={"filename": "gesture.mp4", "size_bytes": len(data)}).json()
    half = len(data) // 2
    assert client.put(f"{API}/uploads/{opened['id']}?offset=0", content=data[:half]).json()["received_bytes"] == half
    # the browser lost track: the server says where to continue
    lost = client.put(f"{API}/uploads/{opened['id']}?offset=0", content=data[:half])
    assert lost.status_code == 409 and lost.json()["detail"]["received_bytes"] == half
    assert client.get(f"{API}/uploads/{opened['id']}").json()["received_bytes"] == half
    too_much = client.put(f"{API}/uploads/{opened['id']}?offset={half}", content=data[half:] + b"extra")
    assert too_much.status_code == 413
    done = client.put(f"{API}/uploads/{opened['id']}?offset={half}", content=data[half:]).json()
    assert done["status"] == "complete" and done["received_bytes"] == len(data)
    stranger, _ = new_account()
    assert stranger.get(f"{API}/uploads/{opened['id']}").status_code == 404
    assert client.delete(f"{API}/uploads/{opened['id']}").status_code == 204


def test_the_quiet_work_after_the_words_belongs_to_the_step():
    # said in three seconds, done in nine: the usual pace of someone who shows a gesture
    shown = [
        Seg(0.4, 3.2, "First, draw a square with the ruler."),
        Seg(9.0, 12.5, "Then lay a second square on the same centre."),
        Seg(18.0, 21.5, "Finally, go over the sixteen sides."),
    ]
    assert [s.start for s in build_steps(shown, [], "en")] == [0.4, 9.0, 18.0]
    # the same words read out one after another are a list, not three gestures
    read_out = [Seg(3.4 * i, 3.4 * i + 1.5, one.text) for i, one in enumerate(shown)]
    assert len(build_steps(read_out, [], "en")) < 3


def test_the_still_of_a_step_is_a_sharp_moment_of_its_first_seconds():
    # one second in, the first shot is still a plain wall: the picture is worth taking two seconds later
    film = ROOT / "late.mp4"
    with av.open(str(film), "w") as out:
        track = out.add_stream("libx264", rate=10)
        frame = track.codec_context
        frame.width, frame.height, frame.pix_fmt = 320, 180, "yuv420p"
        for n in range(60):
            wall = np.full((180, 320, 3), 200, dtype=np.uint8)
            if n >= 25:
                wall[::8] = 20
            out.mux(track.encode(av.VideoFrame.from_ndarray(wall, format="rgb24")))
        out.mux(track.encode())
    [(at, picture, *_)] = scenes.grab_stills(film, [(0.0, 6.0)], ROOT / "late-stills")
    assert 2.5 <= at <= 4.0 and picture.exists()


def test_the_whole_road_from_a_recording_to_a_finished_lesson(video_file, reviewer, visitor, db):
    artisan, _ = new_account("Hands Of Test", artisan=True, language="fr")
    learner, _ = new_account("Eager Learner")
    stranger, _ = new_account("Curious Stranger")
    before = {c["slug"]: c["level"] for c in visitor.get(f"{API}/atlas").json()["crafts"]}
    assert before["zellige-tetouan"] == "sourced"

    # 1 — the artisan sends a recording with a statement of rights
    studio = send(artisan, video_file)
    source_id = studio["id"]
    assert studio["job"]["status"] == "queued" and studio["rights"]["people_consented"] is True
    assert studio["rights_status"] == "AUTHORIZED_PROCESSING" and studio["kind"] == "video"

    # 2 — the pipeline turns it into a draft
    assert run_jobs() == 1
    studio = artisan.get(f"{API}/contributions/{source_id}").json()
    job = studio["job"]
    assert job["status"] == "completed" and job["progress"] == 100, job
    assert [s["stage"] for s in job["stages"]] == pipeline.STAGE_NAMES
    assert all(s["status"] == "completed" for s in job["stages"]), job["stages"]
    assert 20 <= studio["duration_seconds"] <= 22
    assert studio["transcript"]["origin"] == "manual" and studio["transcript"]["is_verified"] is False
    steps = studio["steps"]
    assert [s["start_seconds"] for s in steps] == [0.0, 7.0, 14.0]
    assert steps[0]["tools"] == ["ruler", "compass"] and steps[2]["tools"] == ["hammer"]
    assert steps[2]["cautions"] == ["Attention aux éclats, portez toujours des lunettes."]
    assert all(s["keyframe"] and s["origin"] == "draft" for s in steps)
    assert studio["course"]["status"] == "draft" and studio["poster"] and studio["playback"]["mime"] == "video/mp4"
    kinds = sorted(q["type"] for q in studio["questions"])
    assert kinds == ["number", "order", "single"], kinds
    checks = {c["id"]: c["ok"] for c in studio["readiness"]}
    assert checks["transcript_verified"] is False and checks["rights_granted"] and checks["has_assessment"]

    # 3 — nobody else sees an unpublished recording; the file that was sent is never served
    playback = studio["playback"]["src"]
    part = artisan.get(playback, headers={"Range": "bytes=0-99"})
    assert (
        part.status_code == 206 and part.headers["content-range"].startswith("bytes 0-99/") and len(part.content) == 100
    )
    assert part.headers["cache-control"] == "private, no-store"
    assert visitor.get(playback).status_code == 404 and stranger.get(playback).status_code == 404
    assert reviewer.get(playback, headers={"Range": "bytes=0-9"}).status_code == 206
    assert stranger.get(f"{API}/contributions/{source_id}").status_code == 404
    original = db.scalar(select(MediaAsset).where(MediaAsset.source_id == source_id, MediaAsset.kind == "original"))
    assert original is not None and artisan.get(f"{API}/media/{original.id}").status_code == 404
    assert visitor.get(f"{API}/courses/{studio['course']['slug']}").status_code == 404
    # nor is it announced: the craft's page and its graph say nothing of a draft, not even the skill it would teach
    follow = f"follow-{source_id[:8]}"
    world = visitor.get(f"{API}/crafts/zellige-tetouan/world").json()
    assert world["recordings"] == world["courses"] == world["workshops"] == world["skills"] == []
    assert artisan.get(f"{API}/crafts/zellige-tetouan").json()["skills"] == []

    # 4 — a machine draft cannot be sent as it is; the artisan checks the words and corrects a step
    refused = artisan.post(f"{API}/contributions/{source_id}/submit")
    assert refused.status_code == 409 and refused.json()["detail"]["problems"] == ["transcript_not_checked"]
    edited = [dict(s, title="Tracer deux carrés égaux") if i == 0 else s for i, s in enumerate(steps)]
    saved = artisan.put(
        f"{API}/contributions/{source_id}/steps",
        json={
            "steps": [
                {k: s[k] for k in ("title", "detail", "start_seconds", "end_seconds", "tools", "materials", "cautions")}
                for s in edited
            ]
        },
    )
    assert saved.status_code == 200 and saved.json()["steps"][0]["origin"] == "human"
    studio = verify_and_submit(artisan, saved.json())
    assert studio["course"]["status"] == "review_required" and studio["editable"] is False
    assert (
        artisan.put(
            f"{API}/contributions/{source_id}/steps",
            json={"steps": [{"title": "Late change", "start_seconds": 0, "end_seconds": 5}]},
        ).status_code
        == 409
    )

    # 5 — a reviewer has to tick every point by hand
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == source_id)
    assert (
        learner.post(f"{API}/review/courses/{waiting['id']}/decision", json={"decision": "approved"}).status_code == 403
    )
    half = reviewer.post(
        f"{API}/review/courses/{waiting['id']}/decision",
        json={"decision": "approved", "checklist": {"accuracy": True, "safety": True}},
    )
    assert half.status_code == 409 and half.json()["detail"]["unchecked"] == ["sources", "respect"]
    detail = reviewer.get(f"{API}/review/courses/{waiting['id']}").json()
    assert detail["recording"]["transcript"]["is_verified"] and len(detail["questions"]) == 3
    published = approve(reviewer, source_id)
    assert published["status"] == "published" and published["version"] == 1
    slug = studio["course"]["slug"]

    # 6 — the learner finds it, watches, reads
    assert slug in [c["slug"] for c in visitor.get(f"{API}/courses").json()]
    after = {c["slug"]: c["level"] for c in visitor.get(f"{API}/atlas").json()["crafts"]}
    assert after["zellige-tetouan"] == "taught" and {k: v for k, v in after.items() if k != "zellige-tetouan"} == {
        k: v for k, v in before.items() if k != "zellige-tetouan"
    }
    assert learner.post(f"{API}/courses/{slug}/enroll").json()["percent"] == 0
    lesson = learner.get(f"{API}/courses/{slug}/lessons/recording?lang=en").json()
    assert lesson["served_language"] == "fr", "a recording is served in the language it was made in"
    assert lesson["video"]["src"] == playback and len(lesson["video"]["transcript"]) == 3
    assert [c["start_seconds"] for c in lesson["chapters"]] == [0.0, 7.0, 14.0] and lesson["chapters"][0][
        "title"
    ] == "Tracer deux carrés égaux"
    clips = [b for b in lesson["blocks"] if b["type"] == "clip"]
    said = [b for b in lesson["blocks"] if b["type"] == "warning" and b.get("origin") == "said"]
    assert (
        len(clips) == 3
        and said[0]["body"] == "Attention aux éclats, portez toujours des lunettes."
        and said[0]["at_seconds"] == 14.0
    )
    assert lesson["citations"][0]["id"] == source_id and lesson["workshop"]["challenge"] == "order"
    # the craft's page shows the recording once, with its picture, and what was made of it
    world = learner.get(f"{API}/crafts/zellige-tetouan/world?lang=en").json()
    assert [r["id"] for r in world["recordings"]] == [source_id]
    assert visitor.get(world["recordings"][0]["poster"]).status_code == 200
    assert [(c["slug"], c["source_id"]) for c in world["courses"]] == [(slug, source_id)]
    assert [(w["slug"], w["source_id"]) for w in world["workshops"]] == [(lesson["workshop"]["slug"], source_id)]
    assert [(each["slug"], each["has_video"], each["done"]) for each in world["courses"][0]["outline"]] == [
        ("recording", True, False)
    ]
    assert [(s["slug"], s["language"]) for s in world["skills"]] == [(follow, "fr")]
    graph = visitor.get(f"{API}/crafts/zellige-tetouan/graph").json()
    assert follow in {n["slug"] for n in graph["nodes"] if n["type"] == "skill"}
    stream = visitor.get(playback, headers={"Range": "bytes=100-299"})
    assert stream.status_code == 206 and len(stream.content) == 200 and "public" in stream.headers["cache-control"]
    captions = visitor.get(lesson["video"]["captions"])
    assert captions.status_code == 200 and captions.text.startswith("WEBVTT") and "00:00:07.000 -->" in captions.text
    assert (
        visitor.get(
            clips[0]["keyframe"] if clips[0]["keyframe"].startswith("/") else f"{API}/media/{clips[0]['keyframe']}"
        ).status_code
        == 200
    )
    assert (
        learner.post(f"{API}/lessons/{lesson['id']}/progress", json={"playback_seconds": 9.5}).json()["completed"]
        is False
    )

    # 7 — the tutor answers from what the artisan said, and points at the second
    answer = learner.post(
        f"{API}/tutor/ask?lang=fr",
        json={"question": "De combien de degrés tourne-t-on le deuxième carré ?", "course_slug": slug},
    ).json()["message"]
    assert answer["grounding"] == "grounded", answer
    assert "45 degrés" in answer["content"]
    assert (
        answer["citations"][0]["href"] == f"/learn/{slug}/recording?t=7"
        and answer["citations"][0]["kind"] == "transcript"
    ), answer["citations"]
    spoken = learner.post(
        f"{API}/tutor/ask?lang=fr",
        json={
            "question": "tourne le deuxième carré de 45 degrés étoile à huit pointes",
            "mode": "source",
            "course_slug": slug,
        },
    ).json()["message"]
    heard = [c for c in spoken["citations"] if c["kind"] == "transcript"]
    assert (
        heard
        and heard[0]["href"].endswith("?t=7")
        and heard[0]["start_seconds"] == 7.0
        and heard[0]["context"] == "Atelier de test"
    )

    # 8 — the assessment is marked on the server
    quiz = learner.get(f"{API}/quizzes/{lesson['quiz_id']}").json()
    key = {q["id"]: q["answer"] for q in studio["questions"]}
    assert {q["id"] for q in quiz["questions"]} == set(key) and "answer" not in str(quiz)
    # drafted from a recording in French, a question stays in French whole: its choices too, for whoever reads ATHAR in English
    english = learner.get(f"{API}/quizzes/{lesson['quiz_id']}?lang=en").json()
    assert english["questions"] == learner.get(f"{API}/quizzes/{lesson['quiz_id']}?lang=fr").json()["questions"]
    tool = next(q for q in english["questions"] if q["type"] == "single")
    assert next(o["label"] for o in tool["options"] if o["key"] == key[tool["id"]]) == "marteau"
    wrong = learner.post(f"{API}/quizzes/{lesson['quiz_id']}/submit", json={"answers": dict.fromkeys(key)}).json()
    assert wrong["passed"] is False and wrong["course_percent"] == 0
    # asked for a question, the mentor does not hand an English reader one that exists only in French; beside this course it asks this course's own
    anywhere = learner.post(f"{API}/tutor/ask?lang=en", json={"mode": "quiz"}).json()["message"]["payload"]["question"]
    assert anywhere["id"] not in key
    beside = learner.post(f"{API}/tutor/ask?lang=en", json={"mode": "quiz", "course_slug": slug}).json()["message"][
        "payload"
    ]["question"]
    assert beside["id"] in key
    right = learner.post(f"{API}/quizzes/{lesson['quiz_id']}/submit", json={"answers": key}).json()
    assert right["score"] == 100 and right["course_percent"] == 100 and "course_finished" in right["earned"]

    # 9 — and the bench built from the same recording
    bench = learner.get(f"{API}/workshops/{lesson['workshop']['slug']}").json()
    shown = bench["definition"]["steps"]
    order = [s["id"] for s in studio["steps"]]
    assert sorted(s["id"] for s in shown) == sorted(order) and [s["id"] for s in shown] != order
    assert all(set(s) <= {"id", "title", "keyframe"} for s in shown), "times would give the order away"
    backwards = learner.post(
        f"{API}/workshops/{bench['slug']}/validate", json={"challenge_id": "order", "state": {"order": order[::-1]}}
    ).json()
    assert backwards["passed"] is False and backwards["score"] < 50
    good = learner.post(
        f"{API}/workshops/{bench['slug']}/validate", json={"challenge_id": "order", "state": {"order": order}}
    ).json()
    assert good["passed"] is True and good["score"] == 100 and good["saved"] is True
    tools = learner.post(
        f"{API}/workshops/{bench['slug']}/validate",
        json={
            "challenge_id": "tools",
            "state": {"tools": {s["id"]: s["tools"][0] for s in studio["steps"] if s["tools"]}},
        },
    ).json()
    assert tools["passed"] is True

    # 10 — progress is what was really done
    board = learner.get(f"{API}/dashboard").json()
    assert {t["ref"] for t in board["tiles"]} == {"recording", f"{bench['slug']}/order", f"{bench['slug']}/tools"}
    # the two exercises cut from the recording are listed by name, and they are three pieces of this learner's wall
    assert {t["label"] for t in board["tiles"] if t["kind"] == "challenge"} == {
        "Put the gestures back in order",
        "Give each gesture its tool",
    }
    glazed = [p for p in board["wall"] if p["done"]]
    assert {p["href"] for p in glazed} == {
        f"/learn/{slug}/recording",
        f"/workshops/{bench['slug']}?challenge=order",
        f"/workshops/{bench['slug']}?challenge=tools",
    }
    assert all(p["at"] and p["score"] == 100 for p in glazed)
    # the lesson and the bench keep the recording's French; the names of the two exercises are ATHAR's own words, in the reader's English
    assert {(p["kind"], p["language"], p["within_language"]) for p in glazed} == {
        ("lesson", "fr", "fr"),
        ("challenge", "en", "fr"),
    }
    mine = next(c for c in board["courses"] if c["slug"] == slug)
    assert mine["percent"] == 100 and mine["completed"] is True
    skill = next(s for s in learner.get(f"{API}/skills").json() if s["slug"] == follow)
    assert skill["mastery"] > 0.8 and skill["state"] == "solid" and skill["language"] == "fr"
    assert "keeper" in [a["code"] for a in artisan.get(f"{API}/dashboard").json()["achievements"]]

    # 11 — the artisan changes their mind: everything goes, at once
    gone = artisan.post(f"{API}/contributions/{source_id}/withdraw")
    assert (
        gone.status_code == 200
        and gone.json()["review_status"] == "withdrawn"
        and gone.json()["rights_status"] == "RESTRICTED"
    )
    assert visitor.get(f"{API}/courses/{slug}").status_code == 404
    assert visitor.get(playback).status_code == 404 and artisan.get(playback).status_code == 404
    assert visitor.get(f"{API}/workshops/{bench['slug']}").status_code == 404
    world = visitor.get(f"{API}/crafts/zellige-tetouan/world").json()
    assert world["recordings"] == world["courses"] == world["workshops"] == world["skills"] == []
    assert visitor.get(f"{API}/atlas").json()["counts"]["by_level"] == {
        k: sum(1 for v in before.values() if v == k) for k in ("named", "sourced", "recorded", "taught")
    }
    silent = learner.post(
        f"{API}/tutor/ask?lang=fr",
        json={"question": "tourne le deuxième carré de 45 degrés étoile à huit pointes", "mode": "source"},
    ).json()["message"]
    assert all(c["kind"] != "transcript" and "/recording" not in (c.get("href") or "") for c in silent["citations"])
    source = db.get(Source, source_id)
    db.refresh(source)
    assert not (pipeline.get_settings().storage_path / "sources" / source_id).exists()
    assert db.scalar(select(MediaAsset.id).where(MediaAsset.source_id == source_id)) is None


def test_the_form_says_what_this_server_can_do(visitor, monkeypatch):
    form = visitor.get(f"{API}/contributions/form").json()
    assert form["license"] == "ATHAR-LEARN-1" and form["statement_version"]
    assert form["max_mb"] > 0 and form["max_minutes"] > 0 and "clay" in form["families"]
    assert {"id", "kind", "names"} <= set(form["terms"][0])
    # a server that cannot listen says so before anyone sends a film and waits for words that will not come
    assert form["speech"] is speech.is_ready()
    monkeypatch.setattr(speech, "is_ready", lambda: False)
    assert visitor.get(f"{API}/contributions/form").json()["speech"] is False


def test_what_a_demonstration_account_sends_is_labelled_a_sample(artisan):
    """A demo account can publish on a development install. Its recording never passes for a practitioner's."""
    made = artisan.post(f"{API}/contributions", json=contribution())
    assert made.status_code == 201, made.text
    assert made.json()["is_sample"] is True
    run_jobs()
    assert artisan.delete(f"{API}/contributions/{made.json()['id']}").status_code == 204
    real, _ = new_account(artisan=True)
    words = real.post(f"{API}/contributions", json=contribution())
    assert words.status_code == 201 and words.json()["is_sample"] is False
    run_jobs()
    assert real.delete(f"{API}/contributions/{words.json()['id']}").status_code == 204


def test_nothing_is_processed_without_permission(video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, allow_processing=False, allow_publication=False)
    assert studio["job"] is None and studio["rights_status"] == "REVIEW_REQUIRED"
    assert run_jobs() == 0
    assert artisan.post(f"{API}/contributions/{studio['id']}/process", json={}).status_code == 409
    after = artisan.get(f"{API}/contributions/{studio['id']}").json()
    assert after["steps"] == [] and after["course"] is None and after["playback"] is None
    assert artisan.delete(f"{API}/contributions/{studio['id']}").status_code == 204
    assert artisan.get(f"{API}/contributions").json() == []


def test_a_holder_can_allow_publication_once_the_draft_is_seen(video_file, admin, db):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, allow_publication=False)
    run_jobs()
    path = f"{API}/contributions/{studio['id']}"
    draft = artisan.get(path).json()
    assert draft["rights"]["allow_publication"] is False and draft["rights"]["is_yours"] is True
    lines = [{"start": s["start"], "end": s["end"], "text": s["text"]} for s in draft["transcript"]["segments"]]
    assert artisan.put(f"{path}/transcript", json={"segments": lines, "verified": True}).status_code == 200
    assert artisan.post(f"{path}/submit").json()["detail"]["problems"] == ["publication_not_allowed"]
    # an administrator can open the recording, and cannot consent in its holder's place
    assert admin.get(path).json()["rights"]["is_yours"] is False
    assert admin.post(f"{path}/allow", json={"what": "publication"}).status_code == 403
    assert artisan.post(f"{path}/allow", json={"what": "training"}).status_code == 422
    allowed = artisan.post(f"{path}/allow", json={"what": "publication"})
    assert allowed.status_code == 200 and allowed.json()["rights"]["allow_publication"] is True
    # asking twice writes nothing more
    assert artisan.post(f"{path}/allow", json={"what": "publication"}).status_code == 200
    # the first statement is kept beside the new one, closed at the moment the new one begins
    statements = db.scalars(
        select(RightsDeclaration)
        .where(RightsDeclaration.source_id == studio["id"])
        .order_by(RightsDeclaration.declared_at)
    ).all()
    assert [(s.allow_publication, s.withdrawn_at is None) for s in statements] == [(False, False), (True, True)]
    assert statements[0].withdrawn_at == statements[1].declared_at
    assert artisan.post(f"{path}/submit").status_code == 200


def test_a_recording_that_was_only_kept_is_prepared_once_its_holder_allows_it(video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, allow_processing=False, allow_publication=False)
    path = f"{API}/contributions/{studio['id']}"
    assert studio["job"] is None and run_jobs() == 0
    allowed = artisan.post(f"{path}/allow", json={"what": "processing"}).json()
    assert allowed["rights"]["allow_processing"] is True and allowed["rights_status"] == "AUTHORIZED_PROCESSING"
    assert allowed["job"]["status"] == "queued"
    run_jobs()
    after = artisan.get(path).json()
    assert after["job"]["status"] == "completed" and after["course"]["status"] == "draft" and after["steps"]
    # what was taken back stays taken back: nothing is allowed again on it
    assert artisan.post(f"{path}/withdraw").status_code == 200
    assert artisan.post(f"{path}/allow", json={"what": "publication"}).status_code == 409


def test_a_statement_of_rights_is_required(video_file):
    artisan, _ = new_account(artisan=True)
    upload_id = upload(artisan, video_file.read_bytes())
    for change in (
        {"people_consented": False},
        {"allow_training": True, "allow_processing": False},
        {"craft_slug": None},
        {"holder_name": ""},
        {"craft_slug": "zellige-fes", "new_craft": {"name": "Both", "family": "clay"}},
    ):
        assert (
            artisan.post(f"{API}/contributions", json=contribution(upload_id=upload_id, **change)).status_code == 422
        ), change
    assert (
        artisan.post(
            f"{API}/contributions", json=contribution(upload_id=upload_id, craft_slug="no-such-craft")
        ).status_code
        == 404
    )
    words_only = artisan.post(f"{API}/contributions", json=contribution(transcript_text="trop court"))
    assert words_only.status_code == 422


def test_a_file_that_is_not_a_recording_is_refused():
    artisan, _ = new_account(artisan=True)
    upload_id = upload(artisan, b"MZ\x90\x00 this is not a film " * 4000, filename="holiday.mp4")
    refused = artisan.post(f"{API}/contributions", json=contribution(upload_id=upload_id))
    assert refused.status_code == 422
    assert artisan.get(f"{API}/contributions").json() == []
    # nothing is kept of it: neither the upload nor its bytes
    assert artisan.get(f"{API}/uploads/{upload_id}").status_code == 404
    assert not contributions.upload_file(upload_id).exists()


def _half_sent(client, name: str) -> str:
    opened = client.post(f"{API}/uploads", json={"filename": name, "size_bytes": 10}).json()
    assert client.put(f"{API}/uploads/{opened['id']}?offset=0", content=b"12345").status_code == 200
    return opened["id"]


def test_an_upload_nobody_finished_is_dropped_after_a_day(monkeypatch):
    artisan, _ = new_account(artisan=True)
    left = [_half_sent(artisan, f"lost-{i}.mp4") for i in range(3)]
    full = artisan.post(f"{API}/uploads", json={"filename": "fourth.mp4", "size_bytes": 10})
    assert full.status_code == 409
    assert all(contributions.upload_file(upload_id).exists() for upload_id in left)

    tomorrow = utcnow() + timedelta(hours=25)
    monkeypatch.setattr(contributions, "utcnow", lambda: tomorrow)
    assert artisan.post(f"{API}/uploads", json={"filename": "fourth.mp4", "size_bytes": 10}).status_code == 201
    for upload_id in left:
        assert artisan.get(f"{API}/uploads/{upload_id}").status_code == 404
        assert not contributions.upload_file(upload_id).exists()


def test_unfinished_uploads_can_be_dropped_at_once():
    artisan, _ = new_account(artisan=True)
    stranger, _ = new_account(artisan=True)
    left = [_half_sent(artisan, f"lost-{i}.mp4") for i in range(3)]
    theirs = _half_sent(stranger, "theirs.mp4")
    assert artisan.post(f"{API}/uploads", json={"filename": "fourth.mp4", "size_bytes": 10}).status_code == 409

    assert artisan.delete(f"{API}/uploads").status_code == 204
    for upload_id in left:
        assert artisan.get(f"{API}/uploads/{upload_id}").status_code == 404
        assert not contributions.upload_file(upload_id).exists()
    # only one's own: another person's upload is still there, with its bytes
    assert stranger.get(f"{API}/uploads/{theirs}").json()["received_bytes"] == 5
    assert contributions.upload_file(theirs).exists()
    assert artisan.post(f"{API}/uploads", json={"filename": "fourth.mp4", "size_bytes": 10}).status_code == 201


def test_a_learner_who_sends_a_recording_becomes_a_contributor():
    learner, user = new_account()
    assert user["roles"] == ["learner"]
    made = learner.post(f"{API}/contributions", json=contribution(craft_slug="rif-pottery"))
    assert made.status_code == 201
    # the role is what puts "My recordings" in their menu: without it the recording could not be found again
    assert learner.get(f"{API}/auth/me").json()["user"]["roles"] == ["artisan", "learner"]
    assert [r["id"] for r in learner.get(f"{API}/contributions").json()] == [made.json()["id"]]


def test_words_alone_make_a_lesson_too(reviewer, visitor):
    """No camera: someone types what their mother does. Still a lesson, without a video."""
    artisan, _ = new_account(artisan=True)
    made = artisan.post(
        f"{API}/contributions", json=contribution(craft_slug="rif-pottery", title="Monter un pot aux colombins")
    )
    assert made.status_code == 201 and made.json()["kind"] == "transcript"
    run_jobs()
    studio = artisan.get(f"{API}/contributions/{made.json()['id']}").json()
    stages = {s["stage"]: s["status"] for s in studio["job"]["stages"]}
    assert (
        studio["job"]["status"] == "completed"
        and stages["make_playback"] == "skipped"
        and stages["find_scenes"] == "skipped"
    )
    assert (
        studio["playback"] is None and len(studio["steps"]) == 3 and all(s["keyframe"] is None for s in studio["steps"])
    )
    verify_and_submit(artisan, studio)
    approve(reviewer, studio["id"])
    lesson = visitor.get(f"{API}/courses/{studio['course']['slug']}/lessons/recording").json()
    assert lesson["video"] is None and len(lesson["chapters"]) == 3
    assert (
        next(c for c in visitor.get(f"{API}/atlas").json()["crafts"] if c["slug"] == "rif-pottery")["level"] == "taught"
    )


def test_a_film_with_no_sound_asks_for_the_words_instead_of_listening(monkeypatch):
    # a timelapse or a screen capture has no sound track at all, which is not a failure of the speech model
    def listen(*_args, **_kwargs):
        raise AssertionError("there is nothing to listen to")

    monkeypatch.setattr(speech, "is_ready", lambda: False)
    monkeypatch.setattr(speech, "transcribe", listen)
    film = make_video(ROOT / "mute.mp4", seconds_per_shot=2, sound_track=False)
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, film, transcript_text="")
    run_jobs()
    after = artisan.get(f"{API}/contributions/{studio['id']}").json()
    assert after["kind"] == "video" and after["playback"] is not None
    job = after["job"]
    assert job["status"] == "failed" and job["error_code"] == "no_speech" and "no sound" in job["error"]


def test_a_failed_job_says_why_and_starts_again_where_it_stopped(video_file):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, transcript_text="")
    run_jobs()
    failed = artisan.get(f"{API}/contributions/{studio['id']}").json()["job"]
    # the film is silent: with the speech model there is nothing to hear, without it there is no way to listen
    assert failed["status"] == "failed" and failed["error_code"] == (
        "no_speech" if speech.is_ready() else "speech_model_missing"
    )
    stages = {s["stage"]: s["status"] for s in failed["stages"]}
    assert (
        stages["make_playback"] == "completed"
        and stages["transcribe"] == "failed"
        and stages["find_steps"] == "pending"
    )
    typed = artisan.put(
        f"{API}/contributions/{studio['id']}/transcript", json={"text": contribution()["transcript_text"]}
    )
    assert typed.status_code == 200
    again = artisan.post(f"{API}/contributions/{studio['id']}/process", json={})
    assert again.status_code == 200 and again.json()["job"]["status"] == "queued"
    assert artisan.post(f"{API}/contributions/{studio['id']}/process", json={}).status_code == 409
    run_jobs()
    done = artisan.get(f"{API}/contributions/{studio['id']}").json()
    assert done["job"]["status"] == "completed" and done["job"]["attempts"] == 2 and len(done["steps"]) == 3
    # the film was not transcoded a second time
    assert done["playback"]["src"] == artisan.get(f"{API}/contributions/{studio['id']}").json()["playback"]["src"]


def test_the_doubt_of_the_machine_stays_on_a_line_until_someone_changes_it(video_file, monkeypatch):
    heard = [
        {"start": 0.0, "end": 2.0, "text": "On trace deux carrés.", "confidence": 0.31},
        {"start": 2.0, "end": 4.0, "text": "On tourne le deuxième carré.", "confidence": 0.92},
        {"start": 4.0, "end": 6.0, "text": "On obtient une étoile.", "confidence": 0.4},
    ]
    monkeypatch.setattr(speech, "is_ready", lambda: True)
    monkeypatch.setattr(speech, "transcribe", lambda *args, **kwargs: ("fr", "an ear for this test", heard))
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, transcript_text="")
    run_jobs()
    lines = artisan.get(f"{API}/contributions/{studio['id']}").json()["transcript"]["segments"]
    assert [s["confidence"] for s in lines] == [0.31, 0.92, 0.4]
    fixed = [{"start": s["start"], "end": s["end"], "text": s["text"]} for s in lines]
    fixed[0]["text"] = "On trace deux carrés égaux."
    saved = artisan.put(f"{API}/contributions/{studio['id']}/transcript", json={"segments": fixed})
    assert saved.status_code == 200, saved.text
    after = saved.json()["transcript"]["segments"]
    # the corrected line is a person's now; the two left as heard are still the machine's guess
    assert [s["confidence"] for s in after] == [1.0, 0.92, 0.4]
    assert after[0]["heard"] == "On trace deux carrés." and after[0]["text"] == "On trace deux carrés égaux."


def test_a_queued_job_can_be_cancelled_and_one_recording_has_one_job(video_file, db):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file)
    stopped = artisan.post(f"{API}/contributions/{studio['id']}/cancel").json()
    assert stopped["job"]["status"] == "cancelled" and run_jobs() == 0
    source = db.get(Source, studio["id"])
    first = pipeline.enqueue(db, source, None)
    second = pipeline.enqueue(db, source, None)
    db.commit()
    assert first.id == second.id == studio["job"]["id"] and first.status == "queued"
    assert len(db.scalars(select(IngestionJob).where(IngestionJob.source_id == source.id)).all()) == 1
    assert run_jobs() == 1
    assert artisan.get(f"{API}/contributions/{studio['id']}").json()["job"]["status"] == "completed"


def test_a_reviewer_can_send_a_lesson_back_and_a_new_version_is_numbered(video_file, reviewer, visitor):
    artisan, _ = new_account(artisan=True)
    studio = send(artisan, video_file, craft_slug="meknes-ceramics")
    run_jobs()
    studio = verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    assert studio["review"] is None, "nobody has read it yet"
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == studio["id"])
    back = reviewer.post(
        f"{API}/review/courses/{waiting['id']}/decision",
        json={"decision": "changes_requested", "notes": "Name the clay."},
    )
    assert back.status_code == 200 and back.json()["status"] == "changes_requested"
    studio = artisan.get(f"{API}/contributions/{studio['id']}").json()
    assert studio["editable"] is True and visitor.get(f"{API}/courses/{studio['course']['slug']}").status_code == 404
    # the person who sent it reads what to change, in the reviewer's own words
    assert (studio["review"]["decision"], studio["review"]["notes"]) == ("changes_requested", "Name the clay.")
    studio = artisan.post(f"{API}/contributions/{studio['id']}/submit").json()
    assert approve(reviewer, studio["id"])["version"] == 1
    slug = studio["course"]["slug"]
    title = visitor.get(f"{API}/courses/{slug}/lessons/recording").json()["chapters"][0]["title"]
    # after publication nothing changes under the learner's eyes: it has to be reopened and reviewed again
    assert (
        artisan.put(
            f"{API}/contributions/{studio['id']}/steps",
            json={"steps": [{"title": "Sneaky", "start_seconds": 0, "end_seconds": 5}]},
        ).status_code
        == 409
    )
    # once decided it has left the queue, and the reviewer still finds it to send it back
    listed = reviewer.get(f"{API}/review/queue").json()
    assert all(c["id"] != waiting["id"] for c in listed["courses"])
    decided = next(c for c in listed["decided"] if c["id"] == waiting["id"])
    assert (decided["status"], decided["decision"], decided["version"]) == ("published", "approved", 1)
    reopened = reviewer.post(f"{API}/review/courses/{waiting['id']}/reopen", json={"notes": "The clay is not named."})
    assert reopened.json() == {"status": "changes_requested"}
    assert visitor.get(f"{API}/courses/{slug}").status_code == 404
    # its author reads why, in the reviewer's own words
    assert artisan.get(f"{API}/contributions/{studio['id']}").json()["review"]["notes"] == "The clay is not named."
    steps = [
        {k: s[k] for k in ("title", "detail", "start_seconds", "end_seconds")}
        for s in artisan.get(f"{API}/contributions/{studio['id']}").json()["steps"]
    ]
    steps[0]["title"] = "Préparer la terre"
    assert artisan.put(f"{API}/contributions/{studio['id']}/steps", json={"steps": steps}).status_code == 200
    verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    # sent again, it waits in the queue and is no longer among the decided ones
    listed = reviewer.get(f"{API}/review/queue").json()
    assert any(c["id"] == waiting["id"] for c in listed["courses"])
    assert all(c["id"] != waiting["id"] for c in listed["decided"])
    assert approve(reviewer, studio["id"])["version"] == 2
    again = visitor.get(f"{API}/courses/{slug}/lessons/recording").json()
    assert again["chapters"][0]["title"] == "Préparer la terre" != title
    history = reviewer.get(f"{API}/review/courses/{waiting['id']}").json()["history"]
    assert [h["decision"] for h in history][::-1] == ["changes_requested", "approved", "changes_requested", "approved"]


def test_nobody_reviews_their_own_recording(video_file, reviewer, admin):
    studio = send(reviewer, video_file, craft_slug="meknes-ceramics")
    run_jobs()
    verify_and_submit(reviewer, reviewer.get(f"{API}/contributions/{studio['id']}").json())
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == studio["id"])
    ticked = {"decision": "approved", "checklist": {"accuracy": True, "safety": True, "sources": True, "respect": True}}
    # the page knows before it offers a decision
    assert reviewer.get(f"{API}/review/courses/{waiting['id']}").json()["is_yours"] is True
    refused = reviewer.post(f"{API}/review/courses/{waiting['id']}/decision", json=ticked)
    assert refused.status_code == 403 and "own recording" in refused.json()["detail"]
    assert reviewer.get(f"{API}/review/courses/{waiting['id']}").json()["status"] == "review_required"
    # someone else can
    assert admin.get(f"{API}/review/courses/{waiting['id']}").json()["is_yours"] is False
    assert admin.post(f"{API}/review/courses/{waiting['id']}/decision", json=ticked).json()["status"] == "published"


def test_a_recording_of_a_craft_the_atlas_does_not_know(video_file, reviewer, visitor):
    artisan, _ = new_account(artisan=True)
    studio = send(
        artisan, video_file, craft_slug=None, new_craft={"name": "Tadelakt", "place": "Marrakech", "family": "building"}
    )
    assert studio["craft"]["is_published"] is False
    total = visitor.get(f"{API}/atlas").json()["counts"]["total"]
    run_jobs()
    studio = verify_and_submit(artisan, artisan.get(f"{API}/contributions/{studio['id']}").json())
    waiting = next(c for c in reviewer.get(f"{API}/review/queue").json()["courses"] if c["source_id"] == studio["id"])
    early = reviewer.post(
        f"{API}/review/courses/{waiting['id']}/decision",
        json={
            "decision": "approved",
            "checklist": {"accuracy": True, "safety": True, "sources": True, "respect": True},
        },
    )
    assert early.status_code == 409 and early.json()["detail"]["failed"] == ["craft_not_in_atlas"]
    nomination = next(
        n
        for n in reviewer.get(f"{API}/review/queue").json()["nominations"]
        if n["name"] == "Tadelakt" and n["has_recording"]
    )
    accepted = reviewer.post(
        f"{API}/review/nominations/{nomination['id']}/decision", json={"decision": "accepted", "family": "building"}
    ).json()
    assert accepted["craft_slug"] == studio["craft"]["slug"]
    approve(reviewer, studio["id"])
    atlas = visitor.get(f"{API}/atlas?lang=fr").json()
    card = next(c for c in atlas["crafts"] if c["slug"] == accepted["craft_slug"])
    assert atlas["counts"]["total"] == total + 1 and card["level"] == "taught" and card["name"] == "Tadelakt"
    page = visitor.get(f"{API}/crafts/{card['slug']}").json()
    assert (
        [r["id"] for r in page["recordings"]] == [studio["id"]]
        and len(page["courses"]) == 1
        and len(page["workshops"]) == 1
    )


def test_scene_cuts_are_found_in_a_real_file(scratch):
    from app.services.media.probe import NotMedia, probe
    from app.services.media.scenes import find_cuts

    film = make_video(scratch / "cuts.mp4", seconds_per_shot=4)
    info = probe(film)
    assert info.has_video and (info.width, info.height) == (320, 240) and 11.5 <= info.duration <= 12.5
    cuts = find_cuts(film, info.duration)
    assert len(cuts) == 2 and abs(cuts[0] - 4.0) <= 0.75 and abs(cuts[1] - 8.0) <= 0.75
    one_shot = make_video(scratch / "still.mp4", seconds_per_shot=6, shots=("0x27594D",))
    assert find_cuts(one_shot, 6.0) == []
    junk = scratch / "junk.mp4"
    junk.write_bytes(b"not a film at all" * 100)
    with pytest.raises(NotMedia):
        probe(junk)
