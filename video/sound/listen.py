"""Hears the narration back and writes down when each word is said (public/sound/words.json).

The captions follow the voice word by word from this file. It is also the check that the lines say what they should:
the script stops if what was heard is not what was written.

    python sound/listen.py <folder of a faster-whisper model>
    python sound/listen.py <folder of a faster-whisper model> out/ATHAR-Official-Trailer.mp4

With a finished film it writes nothing: it listens to the voice over the music, and says how far each word is from
its place in the captions. Over music the model takes a word for another now and then: each one is shown, and the
script stops when it is more than one word in twenty.
"""

import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from encode import SOUND, WORK, ffmpeg
from faster_whisper import WhisperModel

HERE = Path(__file__).resolve().parent
#: The samples in a second that the model listens at.
RATE = 16_000
#: A name the model has never read is written down as it sounds.
SPELLINGS = {
    "athar": {"athar", "aather", "ather", "arthur", "othar", "otha", "author", "athor", "atha", "athah", "ahthar"}
}


def bare(word: str) -> str:
    return re.sub(r"[^a-z0-9]", "", word.lower())


def same(heard: str, written: str) -> bool:
    return heard == written or heard in SPELLINGS.get(written, set())


def read(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as file:
        rate = file.getframerate()
        sound = np.frombuffer(file.readframes(file.getnframes()), dtype="<i2").astype(np.float32) / 32768
    at = np.arange(0, len(sound), rate / RATE)
    return np.interp(at, np.arange(len(sound)), sound).astype(np.float32)


def pauses(sound: np.ndarray) -> list[tuple[float, float]]:
    """Where nobody speaks for a tenth of a second or more."""
    step = RATE // 50
    level = np.sqrt(np.mean(sound[: len(sound) // step * step].reshape(-1, step) ** 2, axis=1))
    edges = np.flatnonzero(np.diff(np.concatenate([[False], level < 0.02, [False]]).astype(int)))
    return [(first / 50, last / 50) for first, last in zip(edges[::2], edges[1::2], strict=True) if last - first >= 5]


def said(model: WhisperModel, sound: np.ndarray) -> list[list]:
    """The words that are heard: when each starts, when it ends, and how the model writes it."""
    segments, _ = model.transcribe(sound, language="en", word_timestamps=True)
    heard: list[list] = []
    for word in (word for segment in segments for word in segment.words):
        # "real" and "-world" are heard apart and written as one word
        if heard and not word.word.startswith(" "):
            heard[-1][1:] = [float(word.end), heard[-1][2] + word.word]
        else:
            heard.append([float(word.start), float(word.end), word.word.strip()])
    return heard


def narration(model: WhisperModel, script: dict) -> int:
    out, wrong = {}, []
    for line in script["lines"]:
        sound = read(WORK / "voice" / f"{line['id']}.wav")
        heard = said(model, sound)
        text = " ".join(line["text"])
        written = text.split()
        if len(heard) != len(written) or not all(map(same, (bare(h[2]) for h in heard), map(bare, written))):
            wrong.append((line["id"], text, " ".join(h[2] for h in heard)))
        for word in heard:
            for first, last in pauses(sound):
                # the model gives the silence before a word to the word: it starts when the voice does
                if word[0] < last < word[1]:
                    word[0] = last
                elif word[0] < first < word[1]:
                    word[1] = first
        out[line["id"]] = [[round(start, 2), round(end, 2)] for start, end, _ in heard]
    (SOUND / "words.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf8", newline="\n")
    for name, written, heard in wrong:
        print(f"line {name}\n  written: {written}\n  heard:   {heard}")
    return len(wrong)


def film(model: WhisperModel, script: dict, path: str) -> int:
    raw = WORK / "film.wav"
    quiet = [ffmpeg(), "-y", "-loglevel", "error", "-i", path, "-vn"]
    subprocess.run([*quiet, "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", str(raw)], check=True)
    heard = said(model, read(raw))
    places = json.loads((SOUND / "words.json").read_text(encoding="utf8"))
    words, apart, others = 0, [], []
    for line in script["lines"]:
        for word, (start, _) in zip(" ".join(line["text"]).split(), places[line["id"]], strict=True):
            words, at = words + 1, line["at"] + start
            # the model gives the music before a line to its first word, so a word may start long before its place
            near = [h for h in heard if abs(h[0] - at) < 1 or h[0] < at < h[1]]
            found = [abs(h[0] - at) for h in near if same(bare(h[2]), bare(word))]
            if found:
                apart.append((min(found), word))
            else:
                closest = min(near, key=lambda h: abs(h[0] - at))[2] if near else "nothing"
                others.append(f"  at {at:.1f} s: {word} was heard as {closest}")
    print(f"{len(apart)} of {words} words heard as written over the music", *others, sep="\n")
    print(f"half of them within {np.median([a for a, _ in apart]):.2f} s of their place in the captions")
    return len(others) > words / 20


def main() -> None:
    model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8")
    script = json.loads((HERE / "script.json").read_text(encoding="utf8"))
    sys.exit(1 if (film(model, script, sys.argv[2]) if len(sys.argv) > 2 else narration(model, script)) else 0)


if __name__ == "__main__":
    main()
