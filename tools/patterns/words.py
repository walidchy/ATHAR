"""Sentences that are worked out from a pattern rather than written for each one, in three languages."""

from __future__ import annotations

Text = dict[str, str]


def L(en: str, fr: str, ar: str) -> Text:
    return {"en": en, "fr": fr, "ar": ar}


def arabic(n: int, one: str, two: str, few: str, many: str) -> str:
    """A number and what it counts: Arabic has its own word for two, one form from 3 to 10 and another from 11 on."""
    if n == 1:
        return one
    if n == 2:
        return two
    return f"{n} {few if 3 <= n % 100 <= 10 else many}"
