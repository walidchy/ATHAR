"""Normalisation shared by the lexical index, the local embedder and the lexicon.

The aim is modest: a question typed by hand in English, French or Arabic should
meet the same word written slightly differently in a lesson.
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache

_WORD = re.compile(r"[^\W_]+(?:[’'][^\W_]+)?", re.UNICODE)
_ARABIC = re.compile(r"[\u0600-\u06FF]")
_TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
_AR_MAP = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي", "ڭ": "ك", "گ": "ك"})
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")

STOP = frozenset(
    ["a", "an", "the", "and", "or", "but", "if", "of", "in", "on", "at", "to", "for", "from", "by", "with", "as", "is", "are", "was", "were", "be", "been", "being", "it", "its", "this", "that", "these", "those", "there", "what", "which", "who", "whom", "whose", "when", "where", "why", "how", "do", "does", "did", "done", "can", "could", "should", "would", "will", "shall", "may", "might", "must", "not", "no", "yes", "i", "you", "he", "she", "we", "they", "me", "my", "your", "our", "their", "his", "her", "them", "us", "so", "than", "then", "too", "very", "just", "into", "about", "over", "under", "between", "have", "has", "had", "having", "explain", "tell", "give", "show", "example", "please", "mean", "means", "meaning", "le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "et", "ou", "mais", "si", "en", "dans", "sur", "sous", "a", "au", "aux", "par", "pour", "avec", "sans", "ce", "cet", "cette", "ces", "c", "est", "sont", "etait", "etre", "ete", "il", "elle", "on", "nous", "vous", "ils", "elles", "je", "tu", "me", "te", "se", "sa", "son", "ses", "mon", "ma", "mes", "ton", "ta", "tes", "notre", "votre", "leur", "leurs", "qui", "que", "quoi", "dont", "ou", "quand", "comment", "pourquoi", "quel", "quelle", "quels", "quelles", "combien", "ne", "pas", "plus", "moins", "tres", "faire", "fait", "peut", "doit", "expliquez", "explique", "donne", "donnez", "moi", "exemple", "veut", "dire", "signifie", "qu", "n", "s", "j", "m", "t", "y", "في", "من", "على", "الى", "عن", "مع", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي", "الذين", "هو", "هي", "هم", "ما", "ماذا", "لماذا", "كيف", "متى", "اين", "كم", "هل", "ان", "او", "ثم", "قد", "لا", "لم", "لن", "كل", "بين", "بعد", "قبل", "عند", "حتى", "كان", "كانت", "يكون", "تكون", "اشرح", "اعط", "اعطني", "مثال", "معني", "ديال", "ديالها", "ديالو", "واش", "شنو", "شنا", "علاش", "كيفاش", "فين", "فوقاش", "هاد", "هادشي", "لي", "اللي", "و", "ف", "ب", "ل", "ك", "غير", "بزاف", "many", "much", "some", "any", "each", "every", "other", "such", "only", "own", "same", "both", "few", "more", "most", "while", "during", "also", "here", "again", "pendant", "lors", "aussi", "comme", "tout", "tous", "toute", "toutes", "autre", "autres", "meme", "chaque", "quelque", "quelques", "vers", "chez", "donc", "alors", "اثناء", "خلال", "ايضا", "بعض", "اي", "كذلك"]
)


def is_arabic(text: str) -> bool:
    letters = [ch for ch in text if ch.isalpha()]
    return bool(letters) and sum(1 for ch in letters if _ARABIC.match(ch)) / len(letters) > 0.5


def fold(text: str) -> str:
    """Lower case, no accents, no tashkeel, one spelling per Arabic letter."""
    if "°" in text:
        # lessons write 45°, people ask about "degrees": make them the same word
        text = text.replace("°", " درجة " if is_arabic(text) else " degrees ")
    text = _TASHKEEL.sub("", text).translate(_AR_MAP).translate(_DIGITS)
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch)).replace("œ", "oe").replace("’", "'")


@lru_cache(maxsize=50_000)
def stem(word: str) -> str:
    if _ARABIC.match(word):
        for prefix in ("وال", "بال", "كال", "فال", "لل", "ال"):
            if word.startswith(prefix) and len(word) - len(prefix) >= 3:
                word = word[len(prefix):]
                break
        for suffix in ("ات", "ون", "ين", "ها", "هم", "يه", "ه", "ي"):
            if word.endswith(suffix) and len(word) - len(suffix) >= 3:
                return word[: -len(suffix)]
        return word
    for suffix in ("ements", "ement", "ments", "ings", "ing", "edly", "ed", "ees", "ee", "es", "er", "ez", "s", "x", "e"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 4:
            word = word[: -len(suffix)]
            break
    return word[:-1] if len(word) > 4 and word[-1] == word[-2] else word


def words(text: str) -> list[str]:
    out = []
    for raw in _WORD.findall(fold(text)):
        if "'" in raw:
            # l'étoile, d'argile, qu'un lose their article; potter's keeps its noun
            head, tail = raw.split("'", 1)
            raw = tail if len(head) <= 2 else head
        out.append(raw)
    return [w for w in out if w]


def tokens(text: str) -> list[str]:
    return [stem(w) for w in words(text) if w not in STOP and (len(w) > 1 or w.isdigit())]


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?؟…])\s+|\n+", text.strip())
    return [p.strip() for p in parts if p.strip()]
