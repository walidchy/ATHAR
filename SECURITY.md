# Security Policy — ATHAR

## Reporting a Vulnerability

Please report security vulnerabilities responsibly by emailing **chyboubwalid@gmail.com** with a clear description and reproduction steps. Do not open public issues for active security vulnerabilities.

## Implemented Controls

- **Password hashing**: `hashlib.scrypt` with per-user cryptographically random salts (and optional `argon2-cffi` when installed) with constant-time verification.
- **Sessions**: Cryptographically random opaque tokens stored hashed (SHA-256) in the database and delivered via `HttpOnly`, `SameSite=Lax` (and `Secure` in production) cookies.
- **Authorization**: Server-side RBAC enforcement on all protected routes (`learner`, `reviewer`, `artisan`, `admin`).
- **SSRF Protection**: Source registration validates URL schemes (`https`/`http` only), blocks localhost, link-local, RFC1918 private IPs, and unsafe redirects.
- **Prompt Injection Defense**: External transcripts and user-provided documents are strictly delimited as untrusted data and never executed as system instructions or code.
- **Simulation Safety**: Deterministic rule engines validate all workshop actions; zero `eval` or AI-generated code execution.
- **Security Headers**: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and strict `Content-Security-Policy` headers on API responses.
- **Rate Limiting**: In-memory sliding window rate limiter for auth and AI Tutor endpoints (Redis-backed when configured for multi-instance deployment).
- **Audit Logging**: Authentication events, role changes, source rights updates, course publications, and admin operations are logged to `audit_logs`.
