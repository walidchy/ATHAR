from __future__ import annotations

import re
from typing import Any

from fastapi import Request

LANGUAGES = ("en", "fr", "ar")
Lang = str


def ui_language(code: str) -> Lang:
    """Map a spoken language to an interface language (Darija is read in Arabic)."""
    code = (code or "").lower()
    if code.startswith("ar") or code in ("ary", "darija"):
        return "ar"
    return "fr" if code.startswith("fr") else "en"


def _bound(text: str) -> str:
    """French sets a space before ? ! : ; and %, and inside « ». A line must not break there."""
    return re.sub(r" (?=[?!:;»%])|(?<=«) ", "\u00a0", text)


def pick(value: Any, lang: Lang) -> str:
    """Localized text, falling back to a language that exists."""
    if not isinstance(value, dict):
        return "" if value is None else str(value)
    for code in (lang, "en", "fr", "ar"):
        if value.get(code):
            return _bound(value[code]) if code == "fr" else value[code]
    return next((v for v in value.values() if v), "")


def served(languages: list[str], lang: Lang) -> Lang:
    """The language `pick` answers in for something written in `languages`: a page says which, when it is not the reader's."""
    known = [ui_language(code) for code in languages]
    for code in (lang, "en", "fr", "ar"):
        if code in known:
            return code
    return known[0] if known else lang


def pick_all(value: Any, lang: Lang) -> Any:
    """Localize every {"en": …} mapping inside a JSON document."""
    if isinstance(value, list):
        return [pick_all(v, lang) for v in value]
    if isinstance(value, dict):
        if value and set(value) <= set(LANGUAGES):
            return pick(value, lang)
        return {k: pick_all(v, lang) for k, v in value.items()}
    return value


def request_language(request: Request) -> Lang:
    wanted = (
        request.query_params.get("lang")
        or request.headers.get("x-athar-lang")
        or request.cookies.get("athar_locale")
        or request.headers.get("accept-language", "")[:2]
    )
    return wanted if wanted in LANGUAGES else "en"
