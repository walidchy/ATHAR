"""Real speech recognition on a real voice. Needs the model and a Windows voice, so it is skipped elsewhere."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.services.media import speech
from tests.conftest import API, ROOT, contribution, make_video, new_account, run_jobs, upload

SPOKEN = (
    "D'abord, on trace deux carrés égaux. Ensuite, on tourne le deuxième carré de quarante-cinq degrés. "
    "Enfin, on obtient une étoile à huit pointes."
)


def _heard(*words: tuple[str, float, float, float]) -> SimpleNamespace:
    """A segment as the model returns it: words with their own times and how sure it was of each."""
    said = [SimpleNamespace(word=w, start=a, end=b, probability=p) for w, a, b, p in words]
    return SimpleNamespace(
        start=said[0].start if said else 0.0,
        end=said[-1].end if said else 4.0,
        text="".join(w.word for w in said) or " Un seul bloc. ",
        avg_logprob=-0.5,
        no_speech_prob=0.01,
        words=said or None,
    )


def test_half_a_minute_of_speech_is_cut_into_its_sentences():
    segment = _heard(
        (" First,", 0.0, 0.5, 0.9),
        (" we", 0.5, 0.7, 0.9),
        (" trace", 0.7, 1.2, 0.6),
        (" two", 1.2, 1.4, 0.9),
        (" squares.", 1.4, 2.1, 0.9),
        (" Then,", 2.6, 3.0, 0.4),
        (" we", 3.0, 3.2, 0.2),
        (" turn", 3.2, 3.6, 0.3),
        (" one?", 3.6, 4.2, 0.3),
        (" Careful!", 4.5, 5.2, 0.8),
    )
    lines = speech.lines_of(segment)
    assert [line["text"] for line in lines] == ["First, we trace two squares.", "Then, we turn one? Careful!"]
    # each line starts and ends with its own words, and a word alone stays with what was said before it
    assert [(line["start"], line["end"]) for line in lines] == [(0.0, 2.1), (2.6, 5.2)]
    # the doubt is that of the words of the line, not of the whole half minute
    assert lines[0]["confidence"] == 0.84 and lines[1]["confidence"] == 0.4


def test_a_segment_the_model_gave_no_words_for_stays_one_line():
    lines = speech.lines_of(_heard())
    assert lines == [{"start": 0.0, "end": 4.0, "text": "Un seul bloc.", "confidence": 0.607}]


def test_words_the_model_put_into_a_silence_are_left_out():
    # measured on a real recording: after the last sentence the model added "This is" in 0.18 s
    tail = _heard((" This", 25.54, 25.64, 0.02), (" is", 25.64, 25.72, 0.53))
    tail.avg_logprob, tail.no_speech_prob = -1.384, 0.3
    assert speech.made_up(tail) and speech.lines_of(tail) == []
    # unlikely text over what the model itself hears as silence
    quiet = _heard((" Thank", 30.0, 30.6, 0.2), (" you.", 30.6, 31.4, 0.3))
    quiet.avg_logprob, quiet.no_speech_prob = -1.2, 0.7
    assert speech.made_up(quiet)
    # someone who speaks fast, and whom the model follows, is not made up
    fast = _heard((" Oui,", 1.0, 1.05, 0.9), (" oui.", 1.05, 1.1, 0.9))
    assert not speech.made_up(fast) and [line["text"] for line in speech.lines_of(fast)] == ["Oui, oui."]
    # a mumbled sentence said at a human pace is kept, with its doubt
    mumbled = _heard((" On", 2.0, 2.4, 0.2), (" taille.", 2.4, 3.2, 0.2))
    mumbled.avg_logprob = -1.3
    assert not speech.made_up(mumbled) and speech.lines_of(mumbled)[0]["confidence"] == 0.2


def test_the_model_listens_with_nothing_whispered_to_it(monkeypatch):
    # with the words of the craft as a prompt it skipped the last nine seconds of a real recording
    asked = {}

    class Ear:
        def transcribe(self, _samples, **options):
            asked.update(options)
            return iter([_heard((" On", 16.0, 16.3, 0.9), (" taille.", 16.3, 17.0, 0.9))]), SimpleNamespace(
                language="fr", duration=25.0
            )

    monkeypatch.setattr(speech, "_load", Ear)
    monkeypatch.setattr(speech, "_samples", lambda _path: [])
    language, _, lines = speech.transcribe(Path("any.mp4"), "fr")
    assert language == "fr" and [line["text"] for line in lines] == ["On taille."]
    assert asked["language"] == "fr" and not {"initial_prompt", "hotwords", "prefix"} & asked.keys()


def test_a_long_stretch_without_a_full_stop_is_cut_where_the_speaker_paused():
    # measured on a recording in Arabic: three gestures, told with a pause between them, came back as one sentence
    told = "أولا أرسم المربع الأول ثم ضع المربع الثاني على المركز نفسه وأدره أخيرا مر على الأضلاع الستة عشر"
    starts = [0.1, 1.4, 1.7, 3.9, 7.1, 7.7, 8.0, 8.6, 10.7, 10.9, 11.4, 12.6, 20.4, 21.4, 21.8, 22.0, 22.6, 23.2]
    ends = [1.4, 1.7, 3.9, 5.6, 7.7, 8.0, 8.6, 10.7, 10.9, 11.4, 12.6, 19.6, 21.4, 21.8, 22.0, 22.6, 23.2, 24.1]
    words = [(f" {word}", start, end, 0.9) for word, start, end in zip(told.split(), starts, ends, strict=True)]
    lines = speech.lines_of(_heard(*words))
    assert [(line["start"], line["end"]) for line in lines] == [(0.1, 5.6), (7.1, 19.6), (20.4, 24.1)]
    assert " ".join(line["text"] for line in lines) == told
    # someone who hesitates in the middle of an ordinary sentence has not finished it
    paused = _heard(
        (" On", 0.0, 0.3, 0.9), (" prend", 0.3, 0.8, 0.9), (" le", 0.8, 1.0, 0.9), (" ciseau", 2.4, 3.0, 0.9)
    )
    assert [line["text"] for line in speech.lines_of(paused)] == ["On prend le ciseau"]


def test_arabic_sentences_end_where_arabic_ends_them():
    segment = _heard(
        (" هل", 0.0, 0.3, 0.9), (" نبدأ؟", 0.3, 0.9, 0.9), (" نعم", 1.2, 1.5, 0.9), (" نبدأ.", 1.5, 2.0, 0.9)
    )
    assert [line["text"] for line in speech.lines_of(segment)] == ["هل نبدأ؟", "نعم نبدأ."]


def _say(text: str, target) -> bool:
    script = (
        "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'fr-*' } | Select-Object -First 1; "
        "if (-not $v) { exit 3 }; $s.SelectVoice($v.VoiceInfo.Name); $s.Rate = -1; "
        f"$s.SetOutputToWaveFile('{target}'); $s.Speak('{text.replace(chr(39), chr(39) * 2)}'); $s.Dispose()"
    )
    done = subprocess.run(
        ["powershell", "-NoProfile", "-NonInteractive", "-Command", script], capture_output=True, timeout=60
    )
    return done.returncode == 0 and target.exists() and target.stat().st_size > 10_000


@pytest.mark.skipif(
    sys.platform != "win32" or not speech.is_ready(), reason="needs the speech model and a Windows voice"
)
def test_a_spoken_recording_becomes_a_timed_transcript():
    wav = ROOT / "voice.wav"
    if not _say(SPOKEN, wav):
        pytest.skip("no French voice installed")
    film = make_video(ROOT / "spoken.mp4", seconds_per_shot=5, audio=wav)
    artisan, _ = new_account(artisan=True)
    upload_id = upload(artisan, film.read_bytes())
    made = artisan.post(f"{API}/contributions", json=contribution(upload_id=upload_id, transcript_text=""))
    assert made.status_code == 201
    run_jobs()
    studio = artisan.get(f"{API}/contributions/{made.json()['id']}").json()
    assert studio["job"]["status"] == "completed", studio["job"]
    transcript = studio["transcript"]
    assert transcript["origin"] == "speech" and transcript["is_verified"] is False and transcript["language"] == "fr"
    assert "faster-whisper" in transcript["engine"]
    heard = " ".join(s["text"] for s in transcript["segments"]).lower()
    assert sum(word in heard for word in ("carré", "étoile", "degrés", "ensuite", "huit")) >= 3, heard
    times = [(s["start"], s["end"]) for s in transcript["segments"]]
    assert "étoile" in transcript["segments"][-1]["text"], "the last sentence is heard too"
    assert times == sorted(times) and all(0 <= a < b <= studio["duration_seconds"] + 1 for a, b in times)
    assert all(s["heard"] == s["text"] and 0 <= s["confidence"] <= 1 for s in transcript["segments"])
    # what a machine heard cannot be sent to review until a person has checked it
    assert artisan.post(f"{API}/contributions/{studio['id']}/submit").json()["detail"]["problems"] == [
        "transcript_not_checked"
    ]
    fixed = [
        {"start": s["start"], "end": s["end"], "text": s["text"].replace("carrés", "carrés égaux")}
        for s in transcript["segments"]
    ]
    after = artisan.put(
        f"{API}/contributions/{studio['id']}/transcript", json={"segments": fixed, "verified": True}
    ).json()
    assert after["transcript"]["is_verified"] is True
    assert [s["heard"] for s in after["transcript"]["segments"]] == [s["text"] for s in transcript["segments"]], (
        "the first hearing is kept"
    )
