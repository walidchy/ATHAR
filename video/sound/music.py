"""Composes and plays the music of the film, and the small sounds of its pieces of clay and wood.

Nothing here is a recording or a sample: every string, drum and chime is computed, so there is no licence to clear.
The film runs at 90 beats a minute, one bar for every 80 frames, and the score below is written in those bars.

    python sound/music.py        needs numpy; writes public/sound/*.mp3

The mode is the one of Andalusian music, D hijaz: it leans on G minor until the last chord, which is D major.
"""

import wave

import numpy as np
from encode import SOUND, WORK, encode, ffmpeg

RATE = 48_000
FRAMES = 2280  # of the film, at 30 a second
BEAT = 20 / 30
BAR = 4 * BEAT
LENGTH = FRAMES / 30

NAMES = {"C": 0, "C#": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "Bb": 10, "B": 11}
rng = np.random.default_rng(1377)


def hertz(note: str) -> float:
    """The frequency of a note written like "Bb3"; A4 is 440."""
    name, octave = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((NAMES[name] + 12 * (octave + 1) - 69) / 12)


def seconds(duration: float) -> np.ndarray:
    return np.arange(int(duration * RATE)) / RATE


def ramp(t: np.ndarray, start: float, end: float) -> np.ndarray:
    """0 before `start`, 1 after `end`, smooth in between."""
    x = np.clip((t - start) / (end - start), 0, 1)
    return x * x * (3 - 2 * x)


class Track:
    """Two channels as long as the piece. What is played may ring past the end, and is cut there."""

    def __init__(self, length: float):
        self.sound = np.zeros((int(length * RATE), 2))

    def play(self, sound: np.ndarray, at: float, gain: float = 1.0, pan: float = 0.0) -> None:
        """`pan` runs from -1, left, to 1, right, at equal power."""
        first = round(at * RATE)
        if sound.ndim == 1:
            angle = (pan + 1) * np.pi / 4
            sound = np.stack([sound * np.cos(angle), sound * np.sin(angle)], axis=1) * np.sqrt(2)
        if first < 0:
            sound, first = sound[-first:], 0
        room = self.sound[first : first + len(sound)]
        room += sound[: len(room)] * gain


def band(sound: np.ndarray, low: float | None = None, high: float | None = None, order: int = 2) -> np.ndarray:
    """Keeps what lies between two frequencies, with the slopes of a Butterworth filter and no delay."""
    size = 2 ** int(np.ceil(np.log2(len(sound) + RATE // 10)))
    f = np.fft.rfftfreq(size, 1 / RATE)
    gain = np.ones_like(f)
    if high:
        gain /= np.sqrt(1 + (f / high) ** (2 * order))
    if low:
        gain *= 1 / np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** (2 * order))
    shaped = np.fft.irfft(np.fft.rfft(sound, size, axis=0) * (gain if sound.ndim == 1 else gain[:, None]), size, axis=0)
    return shaped[: len(sound)]


def noise(duration: float) -> np.ndarray:
    return rng.standard_normal(int(duration * RATE))


# ---------------------------------------------------------------- instruments


def body(f: np.ndarray) -> np.ndarray:
    """The wooden bowl of an oud: it answers some frequencies more than others."""
    peaks = ((108, 0.9, 40), (205, 0.8, 60), (390, 0.55, 110), (690, 0.35, 180), (1450, 0.25, 420))
    return 0.55 + sum(gain * np.exp(-(((f - centre) / width) ** 2)) for centre, gain, width in peaks)


def string(note: str, ring: float = 2.6, bright: float = 1.0, soft: float = 1.0) -> np.ndarray:
    """One course of an oud: two strings a hair apart, plucked near the bridge, each partial dying at its own pace."""
    t = seconds(ring + 0.4)
    first = hertz(note)
    sound = np.zeros_like(t)
    for detune in (-1.6, 1.9):
        f0 = first * 2 ** (detune / 1200)
        for k in range(1, 30):
            f = f0 * k * np.sqrt(1 + 0.00007 * k * k)
            if f > 9000:
                break
            weight = abs(np.sin(np.pi * k * 0.19)) / k ** (1.35 / bright) * body(np.array(f))
            life = ring / (1 + 0.16 * k + 0.0042 * k * k) * (180 / max(first, 90)) ** 0.25
            sound += weight * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.283)) * np.exp(-3.2 * t / life)
    # the pick leaves the string: a short breath, not a click
    pick = band(noise(0.03), 1500, 5200) * np.exp(-seconds(0.03) / 0.005)
    sound[: len(pick)] += 0.10 * bright * pick
    return sound * ramp(t, 0, 0.0035 * soft) * (1 - ramp(t, ring, ring + 0.4)) * 0.42


def strings(notes: tuple[str, ...], duration: float, swell: float = 0.9, open_to: float = 1500.0) -> np.ndarray:
    """A bowed section: several players to a note, none quite in tune or in time with the next."""
    tail = 1.6
    t = seconds(duration + tail)
    out = np.zeros((len(t), 2))
    breath = 0.75 + 0.25 * np.sin(np.pi * np.clip(t / duration, 0, 1))
    for note in notes:
        for player in range(5):
            drift = 5 * np.sin(2 * np.pi * rng.uniform(0.07, 0.16) * t + rng.uniform(0, 6.283))
            vibrato = 3.5 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6.283)) * ramp(t, 0.5, 1.6)
            cents = (player - 2) * 3.4 + drift + vibrato
            phase = 2 * np.pi * np.cumsum(hertz(note) * 2 ** (cents / 1200)) / RATE + rng.uniform(0, 6.283)
            voice = np.zeros_like(t)
            for k in range(1, 15):
                f = hertz(note) * k
                if f > 7000:
                    break
                voice += np.sin(k * phase) / k * (1 / (1 + (f / (open_to * breath)) ** 2.2))
            angle = (np.clip((player - 2) * 0.38, -1, 1) + 1) * np.pi / 4
            out += np.stack([voice * np.cos(angle), voice * np.sin(angle)], axis=1)
    shape = ramp(t, 0, swell) * (1 - ramp(t, duration - 0.1, duration + tail))
    return out * shape[:, None] * 0.055


def low(note: str, duration: float) -> np.ndarray:
    """What is felt under the rest."""
    t = seconds(duration + 0.3)
    f = hertz(note)
    sound = np.sin(2 * np.pi * f * t) + 0.32 * np.sin(4 * np.pi * f * t + 0.4) + 0.1 * np.sin(6 * np.pi * f * t)
    held = ramp(t, 0, 0.03) * (1 - ramp(t, duration - 0.12, duration + 0.3))
    return sound * held * (0.55 + 0.45 * np.exp(-t / 0.6)) * 0.3


def dum(size: float = 1.0) -> np.ndarray:
    """The middle of a bendir, struck with the flat of the fingers: the skin, and the gut strings that buzz under it."""
    t = seconds(1.0)
    fall = 2 * np.pi * np.cumsum(64 + 34 * np.exp(-t / 0.035)) / RATE
    skin = np.sin(fall) * np.exp(-t / (0.27 * size))
    for ratio, gain, life in ((1.59, 0.34, 0.12), (2.14, 0.2, 0.08), (2.65, 0.12, 0.06)):
        skin += gain * np.sin(fall * ratio + 0.7) * np.exp(-t / life)
    hand = band(noise(1.0), 120, 900) * np.exp(-t / 0.016) * 0.7
    buzz = band(noise(1.0), 700, 2600) * np.exp(-t / 0.14) * (0.5 + 0.5 * np.sin(fall)) * 0.10
    return (skin + hand + buzz) * ramp(t, 0, 0.0012) * 0.5


def tak(size: float = 1.0) -> np.ndarray:
    """Its rim, with the tip of a finger."""
    t = seconds(0.35)
    ring = sum(
        gain * np.sin(2 * np.pi * f * t + 0.5) * np.exp(-t / life)
        for f, gain, life in ((318, 0.5, 0.055), (512, 0.4, 0.04), (836, 0.25, 0.028))
    )
    skin = band(noise(0.35), 900, 5200) * np.exp(-t / 0.022) * 0.5
    return (ring + skin) * ramp(t, 0, 0.0008) * 0.3 * size


def bells(size: float = 1.0) -> np.ndarray:
    """The small cymbals of a riq, barely moved."""
    t = seconds(0.16)
    return band(noise(0.16), 6200, 12500) * np.exp(-t / 0.028) * ramp(t, 0, 0.004) * 0.16 * size


def clay(pitch: float = 1.0, hard: float = 1.0) -> np.ndarray:
    """A piece of glazed clay set down beside another."""
    t = seconds(0.5)
    partials = ((1870, 0.8, 0.032), (2960, 0.6, 0.045), (4310, 0.42, 0.030), (5980, 0.25, 0.018), (940, 0.35, 0.02))
    ring = sum(
        g * np.sin(2 * np.pi * f * pitch * t + rng.uniform(0, 6.283)) * np.exp(-t / life) for f, g, life in partials
    )
    knock = band(noise(0.5), 300, 1700) * np.exp(-t / 0.009) * 0.9
    return (ring * 0.55 * hard + knock) * ramp(t, 0, 0.0006) * 0.34


def wood(pitch: float = 1.0, weight: float = 1.0) -> np.ndarray:
    """A tenon reaching the bottom of its mortise."""
    t = seconds(0.6)
    partials = ((236, 1.0, 0.055), (388, 0.7, 0.045), (705, 0.42, 0.028), (1180, 0.25, 0.016))
    ring = sum(
        g * np.sin(2 * np.pi * f * pitch * t + rng.uniform(0, 6.283)) * np.exp(-t / (life * weight))
        for f, g, life in partials
    )
    knock = band(noise(0.6), 150, 1300) * np.exp(-t / 0.011) * 0.9
    thud = np.sin(2 * np.pi * np.cumsum(78 + 40 * np.exp(-t / 0.02)) / RATE) * np.exp(-t / 0.09) * 0.8 * (weight - 0.6)
    return (ring + knock + thud) * ramp(t, 0, 0.0008) * 0.36


def chime(notes: tuple[str, ...], apart: float = 0.09, ring: float = 1.8) -> np.ndarray:
    """Something is right: soft metal, no attack to speak of."""
    t = seconds(apart * len(notes) + ring)
    out = np.zeros((len(t), 2))
    for n, note in enumerate(notes):
        later = np.maximum(t - n * apart, 0)
        f = hertz(note)
        tone = sum(
            g * np.sin(2 * np.pi * f * k * later) * np.exp(-later / (ring * life))
            for k, g, life in ((1, 1.0, 0.36), (2.0, 0.28, 0.2), (3.01, 0.12, 0.1), (4.2, 0.05, 0.05))
        )
        tone *= ramp(later, 0, 0.006)
        side = (n - (len(notes) - 1) / 2) * 0.35
        angle = (side + 1) * np.pi / 4
        out += np.stack([tone * np.cos(angle), tone * np.sin(angle)], axis=1)
    return out * (1 - ramp(t, t[-1] - 0.3, t[-1]))[:, None] * 0.2


def air(duration: float, rise: float, low_to: float, high_to: float) -> np.ndarray:
    """Something large goes by: noise whose colour opens, then closes. `rise` is the share of it spent coming."""
    t = seconds(duration)
    out = np.zeros((len(t), 2))
    x = t / duration
    near = np.where(x < rise, (x / rise) ** 2, np.exp(-5 * (x - rise) / (1 - rise)))
    for side in range(2):
        dark = band(noise(duration), 90, low_to)
        clear = band(noise(duration), low_to * 0.6, high_to)
        out[:, side] = dark * (1 - 0.6 * near) + clear * near
    return out * (near * ramp(t, 0, 0.05) * (1 - ramp(t, duration - 0.15, duration)))[:, None] * 0.12


def hall(sound: np.ndarray, length: float = 2.6, dark: float = 3400.0) -> np.ndarray:
    """A tiled courtyard: the high notes die first, the first echo comes a little late."""
    t = seconds(length)
    out = np.zeros_like(sound)
    size = 2 ** int(np.ceil(np.log2(len(sound) + len(t))))
    for side in range(2):
        wet = np.zeros_like(t)
        for lowest, highest, life in ((120, 500, 0.92), (500, 1700, 0.74), (1700, dark, 0.46), (dark, 9000, 0.2)):
            wet += band(noise(length), lowest, highest) * np.exp(-6.9 * t / (length * life))
        wet *= ramp(t, 0.012, 0.03)
        wet /= np.sqrt(np.sum(wet**2))
        out[:, side] = np.fft.irfft(np.fft.rfft(sound[:, side], size) * np.fft.rfft(wet, size), size)[: len(sound)]
    return out


# ----------------------------------------------------------------- the score

CHORDS = {
    "D": ("D2", ("D3", "A3", "D4", "F#4")),
    "Gm": ("G2", ("G3", "Bb3", "D4", "G4")),
    "Eb": ("Eb2", ("G3", "Bb3", "Eb4", "G4")),
    "F": ("F2", ("F3", "A3", "C4", "F4")),
    "Bb": ("Bb2", ("F3", "Bb3", "D4", "F4")),
}
# one chord a bar from the page that opens to the last one, a bar being 80 frames
FIRST = 4
HARMONY = dict(
    enumerate(
        (
            *("Gm", "Eb", "F"),
            *("Gm", "Eb", "F", "D", "Gm", "Eb"),
            *("Gm", "Eb", "F", "D", "D"),
            *("Bb", "F", "Gm", "Eb", "Bb", "F"),
            *("Eb", "F", "Gm"),
        ),
        FIRST,
    )
)
# eighths of a bar, as steps of the chord: 0 is its lowest note
RIPPLE = (0, 2, 3, 2, 1, 2, 3, 2)
WALK = (0, 1, 2, 3, 2, 1, 2, 1)

# where the narrator is silent, a string sings: (bar, beat, note, how long it rings in beats)
SONG = (
    # nobody has spoken yet
    (0, 0.0, "D4", 4),
    (0, 2.0, "Eb4", 2),
    (0, 3.0, "D4", 3),
    (1, 3.0, "A3", 3),
    (2, 0.5, "Bb3", 2),
    (2, 1.5, "A3", 3),
    # the page opens
    (4, 0.5, "D5", 2),
    (5, 2.5, "Bb4", 2),
    (6, 3.0, "C5", 1),
    # between two lines
    (9, 0.0, "A4", 1.5),
    (9, 1.0, "C5", 1),
    (9, 1.5, "Bb4", 1),
    (9, 2.0, "A4", 2),
    # the panel is turned over
    (11, 0.0, "D5", 1.5),
    (11, 1.5, "Eb5", 0.5),
    (11, 2.0, "D5", 1),
    (11, 3.0, "C5", 0.5),
    (11, 3.5, "Bb4", 0.5),
    (12, 0.0, "Bb4", 1.5),
    (12, 1.5, "C5", 0.5),
    (12, 2.0, "Bb4", 1),
    (12, 3.0, "A4", 0.5),
    (12, 3.5, "G4", 1.5),
    # the stool drawn apart, and round it
    (16, 0.0, "F#4", 1),
    (16, 1.0, "A4", 1),
    (16, 2.0, "D5", 1.5),
    (16, 3.5, "Eb5", 0.5),
    (17, 0.0, "D5", 1.5),
    (17, 1.5, "C5", 0.5),
    (17, 2.0, "Bb4", 1),
    (17, 3.0, "A4", 2),
    # a wall of one's own
    (22, 0.0, "F5", 1.5),
    (22, 1.5, "Eb5", 0.5),
    (22, 2.0, "D5", 1),
    (22, 3.0, "Bb4", 1),
    (23, 0.0, "C5", 1.5),
    (23, 1.5, "D5", 0.5),
    (23, 2.0, "C5", 1),
    (23, 3.0, "A4", 2),
    # what comes next
    (24, 0.0, "G4", 3),
    (24, 2.0, "Bb4", 3),
    (25, 0.0, "A4", 3),
    (25, 2.0, "C5", 3),
    (26, 0.0, "Bb4", 3),
    # the last word
    (27, 0.0, "D4", 6),
    (27, 0.5, "F#4", 6),
    (27, 1.0, "A4", 6),
    (27, 1.5, "D5", 6),
    (27, 2.0, "F#5", 6),
)


def when(bar: float, beat: float = 0.0) -> float:
    return bar * BAR + beat * BEAT


def human(spread: float = 0.006) -> float:
    return float(rng.normal(0, spread))


def compose() -> np.ndarray:
    dry = Track(LENGTH)  # close to the listener
    wet = Track(LENGTH)  # what the courtyard hears

    def both(sound, at, gain=1.0, pan=0.0, far=0.3):
        dry.play(sound, at, gain, pan)
        wet.play(sound, at, gain * far, pan)

    # a held note under the first bars, before there is any harmony
    drone = strings(("D2", "A2", "D3"), when(3.45), swell=2.4, open_to=420)
    both(drone, 0, 0.42, far=0.35)
    # the name is said on the third beat of the fourth bar
    both(strings(("D3", "A3", "D4", "F#4", "A4"), BAR * 0.62, swell=0.16, open_to=1900), when(3, 2), 0.62, far=0.6)
    both(low("D2", BAR * 0.6), when(3, 2), 0.7, far=0.1)
    both(dum(1.7), when(3, 2), 0.95, far=0.55)
    for n, note in enumerate(("D4", "A4", "D5", "F#5")):
        both(string(note, 3.0), when(3, 2) + n * 0.05, 0.42, (n - 1.5) * 0.25, far=0.7)
    both(air(2.1, 0.93, 500, 5200), when(3, 2) - 1.96, 0.42, far=0.5)

    for bar, name in HARMONY.items():
        root, chord = CHORDS[name]
        quiet = bar >= 24
        full = 0.40 if bar < 7 else 0.36 if bar < 18 else 0.46 if bar < 24 else 0.52
        opened = 1100 if bar < 7 else 1400 if bar < 18 else 1900
        both(strings(chord, BAR * 0.98, swell=0.55, open_to=opened), when(bar), full, far=0.45)
        if not quiet:
            for beat, length in ((0, 1.4), (1.5, 0.45), (2, 1.8)) if bar >= 7 else ((0, 3.6),):
                dry.play(low(root, length * BEAT), when(bar, beat), 0.5 if bar >= 7 else 0.36)
        else:
            dry.play(low(root, 3.7 * BEAT), when(bar), 0.34)
        # the figure that carries the work along: eighths, the first of each half a little stronger
        if 5 <= bar < 24:
            figure = WALK if bar in (13, 14, 15) else RIPPLE
            for n, step in enumerate(figure):
                force = (0.36 if n in (0, 4) else 0.24) * (0.7 if bar < 7 else 1.0) * rng.uniform(0.9, 1.08)
                note = string(chord[step], 1.3, bright=0.9)
                both(note, when(bar, n / 2) + human(), force, -0.32 + 0.12 * step, far=0.28)

    for bar in range(7, 24):
        # dum tak . tak dum . tak . is how the hand goes in most of the music this mode belongs to
        strong = 0.62 if bar < 11 else 0.72 if bar < 18 else 0.58
        for beat, stroke, force in ((0, dum, 1.0), (0.5, tak, 0.55), (1.5, tak, 0.7), (2, dum, 0.85), (3, tak, 0.75)):
            both(stroke(), when(bar, beat) + human(0.004), strong * force, 0.12 if stroke is tak else 0, far=0.22)
        if bar % 4 == 2 or bar in (12, 17, 23):
            for beat, force in ((3.5, 0.45), (3.75, 0.6)):
                both(tak(), when(bar, beat) + human(0.004), strong * force, 0.2, far=0.25)
        if bar >= 9:
            for n in range(8):
                force = (0.5 if n % 2 else 0.32) * (1.0 if bar >= 11 else 0.6)
                both(bells(), when(bar, n / 2) + human(0.004), force * rng.uniform(0.8, 1.1), 0.42, far=0.2)

    for bar, beat, note, beats in SONG:
        loud = 0.5 if bar < 4 else 0.5 if bar in (4, 5, 6) else 0.66 if bar < 24 else 0.56
        both(string(note, max(1.4, beats * BEAT * 1.5), bright=1.06), when(bar, beat) + human(), loud, 0.1, far=0.62)

    # the pieces come back to the wall, and the last chord is a major one
    both(air(2.6, 0.96, 420, 6400), when(27) - 2.5, 0.36, far=0.5)
    for n in range(8):
        both(tak(), when(26, 2 + n / 4), 0.1 + 0.055 * n, 0.15, far=0.3)
    last = LENGTH - when(27)
    both(strings(("D3", "A3", "D4", "F#4", "A4", "D5"), last, swell=0.2, open_to=2300), when(27), 0.44, far=0.7)
    both(low("D2", last), when(27), 0.52, far=0.1)
    both(dum(1.9), when(27), 0.8, far=0.6)
    both(bells(2.2), when(27), 0.9, 0.3, far=0.8)

    mix = dry.sound + hall(wet.sound) * 1.15
    mix = band(mix, low=34, order=2)
    t = seconds(LENGTH)[: len(mix)]
    mix *= (ramp(t, 0, 0.5) * (1 - ramp(t, LENGTH - 1.5, LENGTH - 0.03)))[:, None]
    # leaning on a tape rather than hitting a wall
    peak = np.percentile(np.abs(mix), 99.95)
    return np.tanh(mix / peak * 0.8) / np.tanh(1) * 0.8


def fall() -> np.ndarray:
    """A wall that lets go: pieces against pieces, few, then many, then the last ones. As long as they fall."""
    track = Track(5.2)
    for _ in range(150):
        # most of them in the second half, as in the picture
        at = 5.0 * rng.beta(3.2, 2.4)
        far = rng.uniform(0.25, 1)
        piece = band(clay(rng.uniform(0.62, 1.25), 0.8), 200, 2200 + 5200 * far)
        track.play(piece, at, 0.05 + 0.16 * far**2, rng.uniform(-0.85, 0.85))
    return track.sound * 0.55 + hall(track.sound, 2.2, 2600) * 0.9


def room(sound: np.ndarray, ring: float, share: float) -> np.ndarray:
    """The same sound in a small room, with time for it to die away."""
    flat = sound if sound.ndim == 2 else np.stack([sound, sound], axis=1)
    flat = np.pad(flat, ((0, int(ring * RATE)), (0, 0)))
    return flat + hall(flat, 1.4) * share


def sheen() -> np.ndarray:
    """Light runs over glaze."""
    track = Track(1.6)
    track.play(chime(("D6", "A6", "D7"), 0.05, 1.4), 0, 0.5)
    track.play(air(1.5, 0.42, 1800, 9000), 0, 0.7)
    return track.sound


def effects() -> dict[str, np.ndarray]:
    return {
        "fall": fall(),
        **{f"clay-{n}": room(clay(pitch), 0.5, 0.28) for n, pitch in enumerate((1.0, 0.91, 1.08, 0.97), 1)},
        **{f"wood-{n}": room(wood(pitch), 0.5, 0.24) for n, pitch in enumerate((1.0, 0.9, 1.1), 1)},
        "turn": room(clay(1.5, 0.5) * 0.4, 0.3, 0.2),
        "joined": room(wood(0.72, 1.7) * 1.25, 0.9, 0.34),
        "pass": room(chime(("D5", "F#5", "A5")), 0.6, 0.5),
        "published": room(chime(("A4", "D5", "F#5", "A5"), 0.11), 0.6, 0.5),
        "air": air(1.0, 0.5, 700, 5600),
        "sheen": room(sheen(), 0.6, 0.6),
    }


def save(name: str, sound: np.ndarray, tool: str, bitrate: str) -> None:
    top = float(np.max(np.abs(sound)))
    if name != "music":
        sound = sound / top * 0.7
    WORK.mkdir(parents=True, exist_ok=True)
    raw = WORK / f"{name}.wav"
    with wave.open(str(raw), "wb") as file:
        file.setnchannels(2)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())
    made = SOUND / f"{name}.mp3"
    encode(tool, raw, made, bitrate)
    print(f"{name:>10}  {len(sound) / RATE:6.2f} s  peak {top:.2f}  {made.stat().st_size / 1024:6.0f} kB")


def main() -> None:
    tool = ffmpeg()
    for name, sound in effects().items():
        save(name, sound, tool, "128k")
    save("music", compose(), tool, "192k")


if __name__ == "__main__":
    main()
