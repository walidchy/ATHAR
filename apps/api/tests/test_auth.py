from __future__ import annotations

import re
from pathlib import Path

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from app.core import deps
from app.core.config import Settings
from app.core.security import hash_password, validate_external_url, verify_password
from app.main import app
from tests.conftest import API, new_account, sign_in


def test_health_reports_the_database():
    body = TestClient(app).get(f"{API}/health").json()
    assert body["status"] == "ok" and body["database"] == "connected"


def test_register_opens_a_session_and_queues_a_confirmation_mail(admin):
    client, user = new_account("Amina Test")
    assert user["roles"] == ["learner"] and user["email_verified"] is False
    assert client.get(f"{API}/auth/me").json()["user"]["email"] == user["email"]
    cookie = next(c for c in client.cookies.jar if c.name == "athar_session")
    assert cookie.has_nonstandard_attr("HttpOnly")
    mail = next(m for m in admin.get(f"{API}/admin/outbox").json() if m["to"] == user["email"])
    token = re.search(r"/verify-email#(\S+)", mail["body"]).group(1)
    assert client.post(f"{API}/auth/verify-email", json={"token": token}).json() == {"verified": True}
    assert client.get(f"{API}/auth/me").json()["user"]["email_verified"] is True
    # a link works once
    assert client.post(f"{API}/auth/verify-email", json={"token": token}).status_code == 400


def test_the_door_says_what_this_install_really_does(monkeypatch):
    client = TestClient(app)
    door = client.get(f"{API}/auth/options").json()
    # no mail server in the tests: the pages must not promise a message
    assert door["mail"] is False
    # and no language model: the privacy page must not say that a question is sent to one
    assert door["model"] is False
    assert [a["email"] for a in door["demo"]] == [
        "admin@athar.example",
        "reviewer@athar.example",
        "artisan@athar.example",
        "learner@athar.example",
    ]
    # what it lists really opens: a demo account is never advertised with a password that fails
    for account in door["demo"]:
        signed = TestClient(app).post(
            f"{API}/auth/login", json={"email": account["email"], "password": account["password"]}
        )
        assert (
            signed.status_code == 200
            and signed.json()["roles"] == sorted(account["roles"])
            and signed.json()["is_demo"] is True
        )

    from app.api.v1 import auth
    from app.services.ai import llm

    live = Settings(
        app_env="production",
        session_secret="s" * 40,
        cookie_secure=True,
        seed_demo_accounts=False,
        smtp_host="mail.tests.example",
        ai_llm_provider="anthropic",
    )
    monkeypatch.setattr(auth, "get_settings", lambda: live)
    monkeypatch.setattr(llm, "get_settings", lambda: live)
    assert client.get(f"{API}/auth/options").json() == {"mail": True, "model": True, "demo": []}


def test_the_door_names_the_roles_a_demo_account_holds_now(admin, reviewer):
    me = reviewer.get(f"{API}/auth/me").json()["user"]

    def listed() -> list[str]:
        door = TestClient(app).get(f"{API}/auth/options").json()
        return next(a["roles"] for a in door["demo"] if a["email"] == me["email"])

    assert listed() == ["reviewer", "learner"]
    try:
        # whoever records, gives a gesture or opens a place is a contributor from then on, a demo account too
        gained = admin.patch(f"{API}/admin/users/{me['id']}", json={"roles": ["reviewer", "artisan"]})
        assert gained.status_code == 200, gained.text
        # the role the account was made for stays first: the sign-in page calls the account by that one
        assert listed() == ["reviewer", "learner", "artisan"]
    finally:
        # the account is shared with every other test: it leaves this one as it came
        back = admin.patch(f"{API}/admin/users/{me['id']}", json={"roles": ["reviewer"]})
        assert back.json()["roles"] == ["learner", "reviewer"]


def test_a_message_that_was_sent_no_longer_holds_its_link(monkeypatch):
    from app.core import mailer
    from app.core.database import SessionLocal
    from app.models.entities import OutboxMessage

    delivered = []

    class Post:
        def __init__(self, host, port, timeout):
            self.host = host

        def __enter__(self):
            return self

        def __exit__(self, *problem):
            return False

        def starttls(self):
            pass

        def send_message(self, mail):
            delivered.append(mail)

    live = Settings(_env_file=None, smtp_host="mail.tests.example")
    monkeypatch.setattr(mailer, "get_settings", lambda: live)
    monkeypatch.setattr(mailer.smtplib, "SMTP", Post)
    link = "https://athar.tests.example/reset-password#single-use-token"
    with SessionLocal() as db:
        message_id = mailer.queue_mail(db, "someone@tests.example", "Reset your password", link).id
        db.commit()
    mailer._deliver(message_id)
    assert link in delivered[0].get_content()
    with SessionLocal() as db:
        kept = db.get(OutboxMessage, message_id)
        # the token is stored as a hash everywhere else: the outbox must not be the place it can be read
        assert (kept.status, kept.body, kept.to_address) == ("sent", "", "someone@tests.example")


def test_register_refuses_a_weak_password_and_a_second_account_on_one_address():
    client = TestClient(app)
    weak = client.post(
        f"{API}/auth/register", json={"full_name": "Weak One", "email": "weak@tests.example", "password": "short"}
    )
    assert weak.status_code == 422
    _, user = new_account()
    again = client.post(
        f"{API}/auth/register",
        json={"full_name": "Second", "email": user["email"].upper(), "password": "a-long-passphrase-42"},
    )
    assert again.status_code == 409


def test_wrong_password_and_unknown_address_look_the_same():
    client = TestClient(app)
    a = client.post(f"{API}/auth/login", json={"email": "learner@athar.example", "password": "not-the-password"})
    b = client.post(f"{API}/auth/login", json={"email": "nobody@tests.example", "password": "not-the-password"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()
    assert "athar_session" not in client.cookies


def test_too_many_wrong_passwords_are_slowed_down():
    client = TestClient(app)
    codes = [
        client.post(f"{API}/auth/login", json={"email": "slow@tests.example", "password": "x"}).status_code
        for _ in range(10)
    ]
    assert codes[:8] == [401] * 8 and codes[-1] == 429


def test_logout_ends_the_session_on_the_server():
    client, _ = new_account()
    token = client.cookies["athar_session"]
    assert client.post(f"{API}/auth/logout").status_code == 204
    stolen = TestClient(app)
    stolen.cookies.set("athar_session", token)
    assert stolen.get(f"{API}/auth/me").json() == {"user": None}
    assert stolen.get(f"{API}/dashboard").status_code == 401


def test_roles_are_checked_on_the_server(visitor, learner, reviewer, admin):
    assert visitor.get(f"{API}/dashboard").status_code == 401
    assert visitor.get(f"{API}/review/queue").status_code == 401
    assert learner.get(f"{API}/review/queue").status_code == 403
    assert learner.get(f"{API}/admin/overview").status_code == 403
    assert reviewer.get(f"{API}/review/queue").status_code == 200
    assert reviewer.get(f"{API}/admin/users").status_code == 403
    assert admin.get(f"{API}/admin/users").status_code == 200


def test_a_request_from_another_site_is_refused():
    client, _ = new_account()
    refused = client.post(f"{API}/auth/logout", headers={"Origin": "https://elsewhere.example"})
    assert refused.status_code == 403
    assert client.get(f"{API}/auth/me").json()["user"] is not None  # still signed in
    assert client.post(f"{API}/auth/logout", headers={"Referer": "https://elsewhere.example/page"}).status_code == 403
    assert client.post(f"{API}/auth/logout", headers={"Origin": "http://localhost:3000"}).status_code == 204


def test_every_answer_carries_security_headers(visitor):
    headers = visitor.get(f"{API}/atlas").headers
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in headers["content-security-policy"]
    assert len(headers["x-request-id"]) >= 8


def test_an_oversized_body_is_refused(learner):
    huge = {"question": "x" * 400_000}
    assert learner.post(f"{API}/tutor/ask", json=huge).status_code == 413


def test_password_reset_ends_every_session(admin):
    client, user = new_account()
    assert TestClient(app).post(f"{API}/auth/forgot-password", json={"email": user["email"]}).status_code == 202
    # the answer is the same for an address nobody uses
    assert TestClient(app).post(f"{API}/auth/forgot-password", json={"email": "ghost@tests.example"}).json() == {
        "queued": True
    }
    mail = next(
        m for m in admin.get(f"{API}/admin/outbox").json() if m["to"] == user["email"] and "reset-password" in m["body"]
    )
    token = re.search(r"/reset-password#(\S+)", mail["body"]).group(1)
    assert (
        TestClient(app)
        .post(f"{API}/auth/reset-password", json={"token": token, "password": "another-long-passphrase-7"})
        .status_code
        == 200
    )
    assert client.get(f"{API}/auth/me").json() == {"user": None}
    sign_in(user["email"], "another-long-passphrase-7")
    assert (
        TestClient(app)
        .post(f"{API}/auth/login", json={"email": user["email"], "password": user["password"]})
        .status_code
        == 401
    )


def test_change_password_keeps_this_session_and_ends_the_others():
    client, user = new_account()
    other = sign_in(user["email"], user["password"])
    wrong = client.post(
        f"{API}/auth/change-password", json={"current_password": "nope", "new_password": "brand-new-passphrase-9"}
    )
    assert wrong.status_code == 400
    assert (
        client.post(
            f"{API}/auth/change-password",
            json={"current_password": user["password"], "new_password": "brand-new-passphrase-9"},
        ).status_code
        == 200
    )
    assert client.get(f"{API}/auth/me").json()["user"] is not None
    assert other.get(f"{API}/auth/me").json() == {"user": None}


def test_demo_accounts_keep_their_password(learner):
    answer = learner.post(
        f"{API}/auth/change-password",
        json={"current_password": "AtharLearn!2026", "new_password": "something-else-long-1"},
    )
    assert answer.status_code == 403


def test_sessions_can_be_listed_and_ended_one_by_one():
    client, user = new_account()
    second = sign_in(user["email"], user["password"])
    sessions = client.get(f"{API}/auth/sessions").json()
    assert len(sessions) == 2 and sum(s["current"] for s in sessions) == 1
    other = next(s for s in sessions if not s["current"])
    assert client.delete(f"{API}/auth/sessions/{other['id']}").status_code == 204
    assert second.get(f"{API}/auth/me").json() == {"user": None}


def test_profile_export_and_account_deletion():
    client, user = new_account("Exported Person")
    saved = client.patch(
        f"{API}/users/me/profile", json={"bio": "I weave.", "region": "Fès", "interests": ["weaving"], "language": "fr"}
    )
    assert saved.status_code == 200 and saved.json()["bio"] == "I weave."
    assert saved.json()["mentor_uses_model"] is False, "the test install has no language model, and the profile says so"
    export = client.get(f"{API}/users/me/export").json()
    assert export["profile"]["email"] == user["email"] and "password_hash" not in str(export)
    assert client.request("DELETE", f"{API}/users/me", json={"password": "wrong"}).status_code in (400, 403)
    assert client.request("DELETE", f"{API}/users/me", json={"password": user["password"]}).status_code == 204
    assert (
        TestClient(app)
        .post(f"{API}/auth/login", json={"email": user["email"], "password": user["password"]})
        .status_code
        == 401
    )


def test_portfolio_is_private_until_its_owner_says_otherwise(visitor):
    client, _ = new_account("Portfolio Owner")
    slug = client.get(f"{API}/users/me/profile").json()["portfolio_slug"]
    assert visitor.get(f"{API}/portfolios/{slug}").status_code == 404
    client.patch(f"{API}/users/me/profile", json={"portfolio_public": True})
    slug = client.get(f"{API}/users/me/profile").json()["portfolio_slug"]
    shown = visitor.get(f"{API}/portfolios/{slug}")
    assert shown.status_code == 200 and "email" not in shown.json()


def test_passwords_are_hashed_with_argon2id():
    digest = hash_password("a-long-passphrase-42")
    assert digest.startswith("$argon2id$") and verify_password("a-long-passphrase-42", digest)
    assert not verify_password("a-long-passphrase-43", digest) and not verify_password("x", None)


@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1/admin",
        "http://localhost:8000",
        "http://169.254.169.254/latest/meta-data",
        "http://10.0.0.5/",
        "http://[::1]/",
        "file:///etc/passwd",
        "ftp://example.org/x",
        "http://user:pass@example.org/",
        "http://0x7f.1/",
        "http://2130706433/",
        "javascript:alert(1)",
    ],
)
def test_private_and_odd_addresses_are_refused(url):
    assert validate_external_url(url)[0] is False


def test_public_addresses_are_accepted():
    assert validate_external_url("https://www.youtube.com/watch?v=rWCMDGdGcFI")[0] is True


def test_the_example_settings_file_changes_nothing(monkeypatch):
    """Copying .env.example to .env is the documented first step.

    The file lists every setting at its built-in value, three of them as an empty line.
    """
    for name in Settings.model_fields:  # the test run sets some of these itself
        monkeypatch.delenv(name.upper(), raising=False)
    example = Path(__file__).resolve().parents[3] / ".env.example"
    assert Settings(_env_file=example).model_dump() == Settings(_env_file=None).model_dump()


def test_an_empty_secret_is_never_used_to_sign_a_session():
    assert Settings(session_secret="  ").session_secret == Settings.model_fields["session_secret"].default
    with pytest.raises(ValueError, match="SESSION_SECRET"):
        Settings(app_env="production", session_secret="", cookie_secure=True, seed_demo_accounts=False)


@pytest.mark.parametrize(
    ("trust", "proxies", "forwarded", "expected"),
    [
        (False, 1, "203.0.113.9", "10.0.0.5"),  # no proxy: the header is only the visitor's word
        (True, 1, "203.0.113.9", "203.0.113.9"),
        (True, 1, "198.51.100.1, 203.0.113.9", "203.0.113.9"),  # the visitor sent an address of their own
        (True, 2, "198.51.100.1, 203.0.113.9, 192.0.2.44", "203.0.113.9"),  # a second proxy in front
        (True, 2, "203.0.113.9", "10.0.0.5"),  # shorter than two proxies would have made it
        (True, 1, None, "10.0.0.5"),
    ],
)
def test_the_visitor_address_is_the_one_a_proxy_wrote(monkeypatch, trust, proxies, forwarded, expected):
    settings = Settings(trust_proxy_headers=trust, trusted_proxy_count=proxies)
    monkeypatch.setattr(deps, "get_settings", lambda: settings)
    headers = [] if forwarded is None else [(b"x-forwarded-for", forwarded.encode())]
    request = Request({"type": "http", "headers": headers, "client": ("10.0.0.5", 40000)})
    assert deps.client_ip(request) == expected


def test_production_refuses_development_settings():
    with pytest.raises(ValueError, match="SESSION_SECRET"):
        Settings(app_env="production")
    Settings(app_env="production", session_secret="x" * 40, cookie_secure=True, seed_demo_accounts=False)
