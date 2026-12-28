"""Hears the narration back and writes down when each word is said (public/sound/words.<language>.json).

The captions follow the voice word by word from this file. It is also the check that the lines say what they should:
the script stops if what was heard is not what was written.

    python sound/listen.py en <folder of a faster-whisper model>
    python sound/listen.py ar <folder of a faster-whisper model> out/ATHAR-Official-Trailer.ar.mp4

With a finished film it writes nothing: it listens to the voice over the music, and says how far each word is from
its place in the captions. Over music the model takes a word for another now and then: each one is shown, and the
script stops when it is more than one word in twenty.
"""

import json
import re
import subprocess
import sys
import wave
from difflib import SequenceMatcher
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


#: Arabic is written without its vowels, and two people do not write every letter of it the same way. In Morocco some
#: letters are also said alike.
VOWELS = re.compile("[\u064b-\u0655\u0670\u0640]")
LOOSE = str.maketrans("أإآىةؤئظذث", "ااايهويضدت")
#: Darija has no one spelling, and a model that learned from standard Arabic writes it as it sounds: a word is the one
#: that was written when they share three letters in four.
ALIKE = 0.75


def bare(word: str) -> str:
    return re.sub(r"[^a-z0-9\u0621-\u064a]", "", VOWELS.sub("", word.lower()).translate(LOOSE))


def same(heard: str, written: str) -> bool:
    if heard == written or heard in SPELLINGS.get(written, set()):
        return True
    arabic = "\u0621" <= written[:1] <= "\u064a"
    return arabic and SequenceMatcher(None, heard, written, autojunk=False).ratio() >= ALIKE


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


def said(model: WhisperModel, sound: np.ndarray, language: str) -> list[list]:
    """The words that are heard: when each starts, when it ends, and how the model writes it."""
    segments, _ = model.transcribe(sound, language=language, word_timestamps=True)
    heard: list[list] = []
    for word in (word for segment in segments for word in segment.words):
        # "real" and "-world" are heard apart and written as one word
        if heard and not word.word.startswith(" "):
            heard[-1][1:] = [float(word.end), heard[-1][2] + word.word]
        else:
            heard.append([float(word.start), float(word.end), word.word.strip()])
    return heard


def placed(heard: list[list], written: list[str]) -> list[list]:
    """The same for the words that are written: when each starts, when it ends, and what was heard in its place.

    One word may be heard as two, or two as one. So the letters are laid side by side, not the words.
    """
    letters = []
    for number, (start, end, word) in enumerate(heard):
        text = bare(word)
        each = (end - start) / max(1, len(text))
        letters += [(letter, start + each * n, start + each * (n + 1), number) for n, letter in enumerate(text)]
    sound, wanted = "".join(letter for letter, *_ in letters), "".join(map(bare, written))
    at = [len(letters)] * (len(wanted) + 1)
    for _, first, last, to, end in SequenceMatcher(None, sound, wanted, autojunk=False).get_opcodes():
        for n in range(to, end):
            at[n] = first + (n - to) * (last - first) // (end - to)
    out, place = [], 0
    for word in map(bare, written):
        first, place = place, place + len(word)
        # a letter too many between two words is part of the one it was heard with
        while at[place - 1] + 1 < at[place] < len(letters) and letters[at[place] - 1][3] == letters[at[place]][3]:
            at[place] -= 1
        mine = letters[at[first] : at[place]] or letters[at[first] - 1 :][:1]
        out.append([mine[0][1], mine[-1][2], "".join(letter for letter, *_ in mine)])
    return out


def narration(model: WhisperModel, script: dict, language: str) -> int:
    out, wrong = {}, []
    for line in script["lines"]:
        sound = read(WORK / "voice" / language / f"{line['id']}.wav")
        heard = said(model, sound, language)
        written = " ".join(line["text"]).split()
        words = placed(heard, written)
        if not all(same(word[2], bare(one)) for word, one in zip(words, written, strict=True)):
            wrong.append((line["id"], " ".join(written), " ".join(h[2] for h in heard)))
        for word in words:
            for first, last in pauses(sound):
                # the model gives the silence before a word to the word: it starts when the voice does. Not the first
                # one, which starts with its line: a silence in it is one of its letters
                if word[0] < last < word[1]:
                    word[0] = word[0] if word is words[0] else last
                elif word[0] < first < word[1]:
                    word[1] = first
        out[line["id"]] = [[round(start, 2), round(end, 2)] for start, end, _ in words]
    places = SOUND / f"words.{language}.json"
    places.write_text(json.dumps(out, indent=1) + "\n", encoding="utf8", newline="\n")
    for name, written, heard in wrong:
        print(f"line {name}\n  written: {written}\n  heard:   {heard}")
    return len(wrong)


def film(model: WhisperModel, script: dict, language: str, path: str) -> int:
    raw = WORK / "film.wav"
    quiet = [ffmpeg(), "-y", "-loglevel", "error", "-i", path, "-vn"]
    subprocess.run([*quiet, "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", str(raw)], check=True)
    heard = said(model, read(raw), language)
    places = json.loads((SOUND / f"words.{language}.json").read_text(encoding="utf8"))
    written = [
        (word, line["at"] + start)
        for line in script["lines"]
        for word, (start, _) in zip(" ".join(line["text"]).split(), places[line["id"]], strict=True)
    ]
    apart, others = [], []
    for (word, at), (start, end, letters) in zip(written, placed(heard, [w for w, _ in written]), strict=True):
        # the model gives the music before a line to its first word, so a word may start long before its place
        if same(letters, bare(word)) and (abs(start - at) < 1 or start < at < end):
            apart.append(abs(start - at))
        else:
            others.append(f"  at {at:.1f} s: {word} was heard as {letters or 'nothing'}")
    print(f"{len(apart)} of {len(written)} words heard as written over the music", *others, sep="\n")
    print(f"half of them within {np.median(apart):.2f} s of their place in the captions")
    return len(others) > len(written) / 20


def main() -> None:
    language, folder, *films = sys.argv[1:]
    model = WhisperModel(folder, device="cpu", compute_type="int8")
    script = json.loads((HERE / f"script.{language}.json").read_text(encoding="utf8"))
    bad = film(model, script, language, films[0]) if films else narration(model, script, language)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
