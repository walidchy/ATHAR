"""A practitioner's own gesture, made into an exercise.

What a learner is asked for is the practitioner's: how many movements, at which pace, how far. How close a beginner has
to come is still set by ATHAR, as for every exercise done with the hand, and the bench says which is which.
"""

from __future__ import annotations

from typing import Any

from app.models.entities import GivenGesture
from app.services.simulations import gesture
from app.services.simulations.verdict import round_half_up

#: Each kind of movement, and the line the engine reads it along.
WAYS = {"blow": "down", "pass": "own", "turn": "round"}
#: Fewer movements than this do not show how a practitioner repeats one.
FEWEST = 8
#: A learner is not asked for more than this, however long the practitioner went on.
MOST = 20
#: The part of the practitioner's reach a learner has to cover.
REACH = 0.8
#: Out of sight for more than a tenth of the time, a hand was not read well enough to be followed.
SEEN = 0.9
#: In milliseconds from one movement to the next. Outside of this a metronome cannot be followed, or nothing repeats.
PACES = (250.0, 3000.0)

#: Every exercise made from a gesture carries this in front of the id of the gesture.
PREFIX = "given-"

RUBRICS = {
    "blow": {"count": 15, "tempo": 35, "beat": 25, "long": 25},
    "pass": {"count": 15, "tempo": 30, "beat": 20, "long": 20, "ways": 15},
    "turn": {"count": 15, "tempo": 35, "round": 25, "long": 25},
}

STORY = {
    "en": "Follow this gesture as it was made: {count} times, at the same pace, as far. The sound gives the pace.",
    "fr": "Suivez ce geste tel qu'il a été fait : {count} fois, à la même cadence, aussi loin. Le son donne la cadence.",
    "ar": "اتبع هذه الحركة كما أُدّيت: {count} مرة، بالإيقاع نفسه وإلى المدى نفسه. الصوت يعطي الإيقاع.",
}
LEARN = {
    "en": "You kept a practitioner's pace and reach. What the tool weighs, and what the matter answers, is learned beside one.",
    "fr": "Vous avez tenu la cadence et l'amplitude d'un praticien. Le poids de l'outil et la réponse de la matière s'apprennent auprès de l'un d'eux.",
    "ar": "حافظت على إيقاع حِرفيّ ومدى حركته. أما ثقل الأداة وما تجيب به المادة فيُتعلمان بجانب أحدهم.",
}
HINTS = [
    {
        "en": "Turn the sound on: the beat you hear is the practitioner's own.",
        "fr": "Activez le son : la cadence que vous entendez est celle du praticien.",
        "ar": "شغّل الصوت: الإيقاع الذي تسمعه هو إيقاع الحِرفيّ نفسه.",
    },
    {
        "en": "Keep the pace first. The reach comes once the pace is yours.",
        "fr": "Tenez d'abord la cadence. L'amplitude vient une fois la cadence acquise.",
        "ar": "حافظ على الإيقاع أولاً. المدى يأتي حين يصير الإيقاع إيقاعك.",
    },
]
SEES = {
    "en": "The camera sees where the hand goes. It sees neither the weight of the tool, nor its sound, nor the matter.",
    "fr": "La caméra voit où va la main. Elle ne voit ni le poids de l'outil, ni son bruit, ni la matière.",
    "ar": "ترى الكاميرا أين تذهب اليد، ولا ترى ثقل الأداة ولا صوتها ولا المادة.",
}
OWN = {
    "en": "The count, the pace and the reach asked here are a practitioner's own. How close you have to come is our choice.",
    "fr": "Le nombre, la cadence et l'amplitude demandés ici sont ceux d'un praticien. L'écart toléré, lui, est notre choix.",
    "ar": "العدد والإيقاع والمدى المطلوبة هنا هي لحِرفيّ. أما مقدار القرب المطلوب منك فمن اختيارنا.",
}
# a demonstration account is nobody's hand at work: what it gives shows how the bench follows a gesture, and says so
SAMPLE = {
    "en": "This one is a sample, given from a demonstration account to show how a gesture is followed. No practitioner made it.",
    "fr": "Celui-ci est un exemple, donné depuis un compte de démonstration pour montrer comment un geste se suit. Aucun praticien ne l'a fait.",
    "ar": "هذه عيّنة قُدّمت من حساب تجريبي لإظهار كيف تُتّبع الحركة. لم يؤدِّها أي حِرفيّ.",
}


def read(trace: gesture.Trace, counts: str) -> dict[str, Any]:
    """What the engine finds in a trace that is given as an example."""
    return gesture.report(trace, {"way": WAYS[counts], "counts": counts})


def lacking(trace: gesture.Trace, reading: dict[str, Any]) -> str | None:
    """Why a trace cannot be followed by anybody, if it cannot."""
    # a pointer has no palm, and the bench lends it one that never changes: a hand before a camera is never that still
    if trace and len({palm for *_, palm in trace}) == 1:
        return "drawn"
    if len(reading["strokes"]) < FEWEST:
        return "few"
    if reading["seen"] < SEEN:
        return "sight"
    if not PACES[0] <= reading["measure"].get("beat", 0.0) <= PACES[1]:
        return "pace"
    return None


def exercise(row: GivenGesture) -> dict[str, Any]:
    """The exercise a learner finds at the bench: the practitioner's count, pace and reach."""
    strokes, measure = row.reading["strokes"][:MOST], row.reading["measure"]
    return {
        "id": PREFIX + row.id,
        "level": "intermediate",
        "minutes": 2,
        "title": {row.language: row.title},
        "story": {lang: words.format(count=len(strokes)) for lang, words in STORY.items()},
        "learn": LEARN,
        "hints": HINTS,
        "gesture": {
            "way": WAYS[row.counts],
            "counts": row.counts,
            "count": len(strokes),
            "tempo": round(measure["beat"]),
            "least": round_half_up(REACH * measure["length"], 2),
        },
        "rubric": RUBRICS[row.counts],
        "mustPass": ["count", "tempo"],
        "passScore": 75,
        "limitation": {lang: f"{SEES[lang]} {(SAMPLE if row.is_sample else OWN)[lang]}" for lang in SEES},
        # what the practitioner did, for the learner to look at: their words stay in the language they were written in
        "given": {
            "maker": row.maker,
            "note": row.note,
            "language": row.language,
            "sample": row.is_sample,
            "strokes": strokes,
            "beat": measure["beat"],
            "length": measure["length"],
        },
    }
