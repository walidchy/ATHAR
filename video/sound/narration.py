"""Speaks the narration of the film with Kokoro, an open voice model that runs on this computer (Apache 2.0).

One file for each line of script.json, so that a line can be moved in the film without being spoken again.

    python sound/narration.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
"""

import json
import sys
from pathlib import Path

import numpy as np
import soundfile
from encode import SOUND, WORK, encode, ffmpeg
from kokoro_onnx import Kokoro

HERE = Path(__file__).resolve().parent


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


def speak(kokoro: Kokoro, text: str, voice: str, speed: float, say: dict[str, str]) -> tuple[np.ndarray, int]:
    """A name the model cannot know is given as sounds; the rest of the line is read as usual."""
    sounds = kokoro.tokenizer.phonemize(text, "en-us" if voice[0] == "a" else "en-gb")
    for name, wanted in say.items():
        if name in text:
            sounds = sounds.replace(kokoro.tokenizer.phonemize(name, "en-us").strip(), wanted)
    sound, rate = kokoro.create(sounds, voice=voice, speed=speed, is_phonemes=True)
    return close(trimmed(sound, rate), rate), rate


def save(name: str, sound: np.ndarray, rate: int, tool: str) -> None:
    raw = WORK / "voice" / f"{name}.wav"
    raw.parent.mkdir(parents=True, exist_ok=True)
    soundfile.write(raw, sound, rate)
    encode(tool, raw, SOUND / "voice" / f"{name}.mp3", "96k")


def main() -> None:
    tool = ffmpeg()
    models = Path(sys.argv[1])
    script = json.loads((HERE / "script.json").read_text(encoding="utf8"))
    kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
    for line in script["lines"]:
        # the phrases of a line are for the eye: it is spoken in one breath
        text = " ".join(line["text"])
        sound, rate = speak(kokoro, text, script["voice"], script["speed"], script["say"])
        save(line["id"], sound, rate, tool)
        print(f"{line['id']:>3}  {len(sound) / rate:5.2f} s  from {line['at']:5.1f}  {text}")
    demo = script["recording"]
    for n, text in enumerate(demo["lines"], 1):
        sound, rate = speak(kokoro, text, demo["voice"], demo["speed"], {})
        save(f"recording-{n}", sound, rate, tool)
        print(f"r{n:>2}  {len(sound) / rate:5.2f} s  {text}")


if __name__ == "__main__":
    main()
