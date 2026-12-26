"""Outgoing mail goes through an outbox table.

Without SMTP settings nothing is sent and nothing pretends to be: the message
stays ``queued`` and an administrator of a development install can read it.
A message that was sent keeps its address, subject and date, and loses its text.
"""

from __future__ import annotations

import logging
import smtplib
import threading
from email.message import EmailMessage

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.entities import OutboxMessage

log = logging.getLogger("athar.mail")


def queue_mail(db: Session, to: str, subject: str, body: str) -> OutboxMessage:
    message = OutboxMessage(to_address=to, subject=subject, body=body)
    db.add(message)
    db.flush()
    return message


def deliver_later(message_id: str) -> None:
    if get_settings().smtp_host:
        threading.Thread(target=_deliver, args=(message_id,), daemon=True, name="athar-mail").start()


def _deliver(message_id: str) -> None:
    s = get_settings()
    with SessionLocal() as db:
        row = db.get(OutboxMessage, message_id)
        if not row or row.status == "sent":
            return
        mail = EmailMessage()
        mail["From"], mail["To"], mail["Subject"] = s.smtp_from, row.to_address, row.subject
        mail.set_content(row.body)
        try:
            with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as smtp:
                smtp.starttls()
                if s.smtp_username:
                    smtp.login(s.smtp_username, s.smtp_password)
                smtp.send_message(mail)
            row.status = "sent"
            # The link in it is kept elsewhere as a hash only. Once delivered it has no reason to stay readable here.
            row.body = ""
        except (OSError, smtplib.SMTPException) as exc:
            row.status, row.error = "failed", type(exc).__name__
            log.warning("mail delivery failed: %s", type(exc).__name__)
        db.commit()
