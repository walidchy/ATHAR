"""Real speech recognition on a real voice. Needs the model and a Windows voice, so it is skipped elsewhere."""

from __future__ import annotations

import subprocess
import sys

import pytest

from app.services.media import speech
from tests.conftest import API, ROOT, contribution, make_video, new_account, run_jobs, upload

SPOKEN = (
    "D'abord, on trace deux carrés égaux. Ensuite, on tourne le deuxième carré de quarante-cinq degrés. "
    "Enfin, on obtient une étoile à huit pointes."
)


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
