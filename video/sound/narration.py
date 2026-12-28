"""Speaks the narration of the film with open voice models that run on this computer.

One file for each line of the script, so that a line can be moved in the film without being spoken again. A script
says which model speaks each of its two parts, the narration and the demonstration recording, and a model speaks the
parts that are its own:

    python sound/narration.py ar hadra <folder>         HADRA, Apache 2.0: the narration in Moroccan Arabic
    python sound/narration.py ar supertonic <folder>    Supertonic 3, OpenRAIL-M: the recording in standard Arabic
    python sound/narration.py en kokoro <folder>        Kokoro, Apache 2.0: both parts in English

Names of lines after that speak only these: 2b, recording-1. README.md says what each folder holds.
"""

import json
import sys
from collections.abc import Callable
from pathlib import Path

import numpy as np
import soundfile
from encode import SOUND, WORK, encode, ffmpeg

HERE = Path(__file__).resolve().parent
#: Says a text with a voice, at a speed: the sound, and its samples in a second. Two of the models start from noise
#: and never read a text twice alike: the number of the take is the noise, and the same one gives the same reading.
Speaker = Callable[[str, str | dict[str, str], float, int], tuple[np.ndarray, int]]
#: The silence between two phrases of the demonstration recording, in seconds: enough for ATHAR to start a new line.
PAUSE = 2.2


def trimmed(sound: np.ndarray, rate: int, floor: float = 0.004) -> np.ndarray:
    """Cuts the silence the model leaves around a sentence, so that a line starts when the film says it does."""
    loud = np.flatnonzero(np.abs(sound) > floor)
    first, last = max(0, loud[0] - rate // 50), min(len(sound), loud[-1] + rate // 8)
    return sound[first:last]


def smooth(values: np.ndarray, width: int) -> np.ndarray:
    window = np.hanning(width + 2)[1:-1]
    padded = np.pad(values, width // 2, mode="edge")
    return np.convolve(padded, window / window.sum(), "same")[width // 2 :][: len(values)]


def close(sound: np.ndarray, rate: int, loud: float = 0.155, top: float = 0.64) -> np.ndarray:
    """As if spoken near the microphone: the soft ends of words are brought up, and every line is as loud as the next.

    `loud` is the level of the voice while it speaks, `top` the highest its peaks may reach.
    """
    level = np.sqrt(smooth(sound**2, rate // 25)) + 1e-6
    speaking = level > 0.12 * level.max()
    usual = np.sqrt(np.mean(sound[speaking] ** 2))
    # what is louder than usual comes down by half of the difference, what is softer comes up by a third of it
    gain = np.where(level > usual, (usual / level) ** 0.5, np.minimum(usual / level, 4) ** 0.33)
    sound = sound * smooth(np.where(speaking, gain, 1), rate // 12)
    sound *= loud / np.sqrt(np.mean(sound[speaking] ** 2))
    near = rate // 200
    peaks = np.lib.stride_tricks.sliding_window_view(np.pad(np.abs(sound), near), 2 * near + 1).max(axis=1)
    return sound * smooth(np.minimum(1, top / np.maximum(peaks, 1e-6)), near)


def kokoro(models: Path, script: dict) -> Speaker:
    from kokoro_onnx import Kokoro

    engine = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))

    def speak(text: str, voice: str, speed: float, _: int) -> tuple[np.ndarray, int]:
        sounds = engine.tokenizer.phonemize(text, "en-us" if voice[0] == "a" else "en-gb")
        # a name the model cannot know is given as sounds; the rest of the line is read as usual
        for name, wanted in script["say"].items():
            if name in text:
                sounds = sounds.replace(engine.tokenizer.phonemize(name, "en-us").strip(), wanted)
        return engine.create(sounds, voice=voice, speed=speed, is_phonemes=True)

    return speak


def supertonic(models: Path, _: dict) -> Speaker:
    from supertonic import TTS

    engine = TTS(model_dir=models, auto_download=False)

    def speak(text: str, voice: str, speed: float, take: int) -> tuple[np.ndarray, int]:
        np.random.seed(take)
        sound, _ = engine.synthesize(text, engine.get_voice_style(voice), total_steps=16, speed=speed, lang="ar")
        return sound[0], engine.sample_rate

    return speak


def hadra(models: Path, _: dict) -> Speaker:
    from darija import RATE, Voice

    engine = Voice(models)
    return lambda text, clips, speed, take: (engine.say(text, clips, speed, take), RATE)


MODELS = {"hadra": hadra, "supertonic": supertonic, "kokoro": kokoro}


def main() -> None:
    language, model, folder, *only = sys.argv[1:]
    script = json.loads((HERE / f"script.{language}.json").read_text(encoding="utf8"))
    speak, tool = MODELS[model](Path(folder), script), ffmpeg()

    def record(name: str, phrases: list[str], voice: str | dict[str, str], speed: float, take: int) -> str:
        parts = []
        for text in phrases:
            sound, rate = speak(text, voice, speed, take)
            parts += [close(trimmed(sound, rate), rate), np.zeros(int(PAUSE * rate))]
        sound = np.concatenate(parts[:-1])
        raw = WORK / "voice" / language / f"{name}.wav"
        raw.parent.mkdir(parents=True, exist_ok=True)
        soundfile.write(raw, sound, rate)
        encode(tool, raw, SOUND / "voice" / language / f"{name}.mp3", "96k")
        return f"{len(sound) / rate:5.2f} s  {' '.join(phrases)}"

    for line in script["lines"]:
        if script["model"] != model or (only and line["id"] not in only):
            continue
        # the phrases of a line are for the eye: it is spoken in one breath, and where the voice needs another comma
        # or another spelling to say it well, that stands beside it
        text = line.get("said") or " ".join(line["text"])
        told = record(line["id"], [text], script["voice"], script["speed"], line.get("take", 1))
        print(f"{line['id']:>3}  at {line['at']:4.1f}  {told}")
    demo = script["recording"]
    for n, line in enumerate(demo["lines"], 1):
        if demo["model"] != model or (only and f"recording-{n}" not in only):
            continue
        # someone whose hands are busy stops between two phrases
        told = record(f"recording-{n}", line["text"], demo["voice"], demo["speed"], line.get("take", 1))
        print(f"r{n:>2}  {told}")


if __name__ == "__main__":
    main()
