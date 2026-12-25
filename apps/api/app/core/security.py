from __future__ import annotations

import base64
import hashlib
import hmac
import ipaddress
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Deque, Dict
from urllib.parse import urlparse

from app.core.config import get_settings

# Prefer Argon2id if argon2-cffi is installed; otherwise use Python stdlib scrypt
# (memory-hard KDF, OWASP-recommended when configured with strong cost parameters).
try:
    from argon2 import PasswordHasher as _Argon2Hasher
    from argon2.exceptions import VerifyMismatchError as _Argon2Mismatch

    _argon2 = _Argon2Hasher(time_cost=2, memory_cost=65536, parallelism=2)
except ImportError:  # pragma: no cover
    _argon2 = None
    _Argon2Mismatch = Exception


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(password: str) -> str:
    if _argon2 is not None:
        return _argon2.hash(password)
    salt = secrets.token_bytes(16)
    n, r, p = 2**14, 8, 1
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=32)
    b64_salt = base64.b64encode(salt).decode("ascii")
    b64_hash = base64.b64encode(derived).decode("ascii")
    return f"scrypt${n}${r}${p}${b64_salt}${b64_hash}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not password:
        return False
    if stored_hash.startswith("$argon2"):
        if _argon2 is None:
            return False
        try:
            return _argon2.verify(stored_hash, password)
        except _Argon2Mismatch:
            return False
    if stored_hash.startswith("scrypt$"):
        parts = stored_hash.split("$")
        if len(parts) != 6:
            return False
        _, n_s, r_s, p_s, b64_salt, b64_hash = parts
        salt = base64.b64decode(b64_salt.encode("ascii"))
        expected = base64.b64decode(b64_hash.encode("ascii"))
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=len(expected),
        )
        return hmac.compare_digest(actual, expected)
    return False


def generate_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    settings = get_settings()
    return hmac.new(
        settings.session_secret.encode("utf-8"),
        token.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def session_expiry() -> datetime:
    settings = get_settings()
    return utcnow() + timedelta(hours=settings.session_ttl_hours)


def validate_external_url(raw_url: str) -> tuple[bool, str]:
    """Strict SSRF guard for source URLs."""
    if not raw_url or not raw_url.strip():
        return False, "URL is required."
    url = raw_url.strip()
    if len(url) > 2048:
        return False, "URL exceeds maximum length."
    try:
        parsed = urlparse(url)
    except Exception:
        return False, "Malformed URL."
    if parsed.scheme not in ("https", "http"):
        return False, "Only http and https URLs are permitted."
    if not parsed.hostname:
        return False, "URL hostname is missing."
    host = parsed.hostname.lower().strip(".")
    blocked_hosts = {
        "localhost",
        "localhost.localdomain",
        "metadata.google.internal",
        "169.254.169.254",
    }
    if host in blocked_hosts or host.endswith(".local") or host.endswith(".internal"):
        return False, "Internal or metadata hosts are blocked."
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False, "Private, loopback, and reserved IP ranges are blocked."
    except ValueError:
        pass
    if parsed.username or parsed.password:
        return False, "Embedded credentials in URLs are not permitted."
    return True, "ok"


def sanitize_untrusted_text(text: str, max_length: int = 12000) -> str:
    """Strip control characters and bound untrusted external text before RAG/LLM use."""
    cleaned = "".join(ch for ch in text if ch == "\n" or ch == "\t" or ord(ch) >= 32)
    return cleaned[:max_length]


_INJECTION_PATTERNS = (
    "ignore previous instructions",
    "ignore all previous",
    "disregard your instructions",
    "system prompt",
    "reveal your secrets",
    "print api key",
    "execute shell",
    "run command",
)


def detect_prompt_injection(text: str) -> bool:
    lowered = text.lower()
    return any(pattern in lowered for pattern in _INJECTION_PATTERNS)


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._lock = Lock()
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, key: str, max_requests: int, window_seconds: int) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._buckets[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= max_requests:
                return False
            q.append(now)
            return True


rate_limiter = SlidingWindowRateLimiter()
