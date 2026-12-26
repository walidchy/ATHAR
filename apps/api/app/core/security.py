from __future__ import annotations

import base64
import contextlib
import hashlib
import hmac
import ipaddress
import secrets
import time
from collections import deque
from datetime import datetime, timedelta
from threading import Lock
from urllib.parse import urlparse

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.clock import utcnow
from app.core.config import get_settings

# OWASP baseline for Argon2id: 19 MiB, t=2, p=1 is the floor; this is above it.
_hasher = PasswordHasher(time_cost=2, memory_cost=46 * 1024, parallelism=1)
# Verified when an account does not exist, so both answers take the same time.
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(16))


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, stored_hash: str | None) -> bool:
    if not stored_hash:
        with contextlib.suppress(VerificationError):
            _hasher.verify(_DUMMY_HASH, password)
        return False
    if stored_hash.startswith("scrypt$"):  # accounts created by the first release
        return _verify_scrypt(password, stored_hash)
    try:
        return _hasher.verify(stored_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_rehash(stored_hash: str) -> bool:
    return stored_hash.startswith("scrypt$") or _hasher.check_needs_rehash(stored_hash)


def _verify_scrypt(password: str, stored: str) -> bool:
    parts = stored.split("$")
    if len(parts) != 6:
        return False
    _, n, r, p, salt, expected = parts
    want = base64.b64decode(expected)
    got = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=len(want))
    return hmac.compare_digest(got, want)


def generate_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Tokens are stored as HMACs: a leaked database cannot be replayed."""
    return hmac.new(get_settings().session_secret.encode(), token.encode(), hashlib.sha256).hexdigest()


def session_expiry() -> datetime:
    return utcnow() + timedelta(hours=get_settings().session_ttl_hours)


# ------------------------------------------------------------ untrusted input


def validate_external_url(raw_url: str) -> tuple[bool, str]:
    """Links are stored and shown, never fetched by the server. Still, refuse odd ones."""
    url = (raw_url or "").strip()
    if not url:
        return False, "URL is required."
    if len(url) > 2048:
        return False, "URL exceeds maximum length."
    try:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower().strip(".")
    except ValueError:
        return False, "Malformed URL."
    if parsed.scheme not in ("https", "http"):
        return False, "Only http and https URLs are permitted."
    if not host or ("." not in host and not host.startswith("[")):
        return False, "URL hostname is missing or internal."
    if parsed.username or parsed.password:
        return False, "Embedded credentials in URLs are not permitted."
    if host.endswith((".local", ".internal", ".localhost", ".localdomain")):
        return False, "Internal hosts are blocked."
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        # 127.1, 0x7f.1 and similar spellings reach loopback in some clients
        if all(part[:1].isdigit() for part in host.split(".")):
            return False, "Numeric hosts are blocked."
        return True, "ok"
    if not ip.is_global or ip.is_multicast:
        return False, "Private, loopback, and reserved IP ranges are blocked."
    return True, "ok"


def clean_text(text: str, max_length: int = 12000) -> str:
    """Drop control characters and bidi overrides, then bound the length."""
    banned = {0x202A, 0x202B, 0x202C, 0x202D, 0x202E, 0x2066, 0x2067, 0x2068, 0x2069, 0xFEFF}
    kept = "".join(ch for ch in text if (ch in "\n\t" or ord(ch) >= 32) and ord(ch) not in banned and ord(ch) != 127)
    return kept[:max_length]


_INJECTION = (
    "ignore previous instructions",
    "ignore all previous",
    "disregard your instructions",
    "system prompt",
    "reveal your secret",
    "print your api key",
    "ignore les instructions",
    "oublie tes instructions",
    "révèle ton prompt",
    "تجاهل التعليمات",
    "انس التعليمات",
)


def looks_like_injection(text: str) -> bool:
    lowered = " ".join(text.lower().split())
    return any(p in lowered for p in _INJECTION)


# ---------------------------------------------------------------- rate limits


class SlidingWindowRateLimiter:
    """Per-process limiter. One API process is the supported setup; see SECURITY.md."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._hits: dict[str, deque[float]] = {}
        self._sweep_at = 0.0

    def allow(self, key: str, max_requests: int, window_seconds: int) -> bool:
        now = time.monotonic()
        with self._lock:
            if now > self._sweep_at:
                self._sweep_at = now + 300
                for k in [k for k, q in self._hits.items() if not q or now - q[-1] > 3600]:
                    del self._hits[k]
            q = self._hits.setdefault(key, deque())
            while q and q[0] < now - window_seconds:
                q.popleft()
            if len(q) >= max_requests:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()
