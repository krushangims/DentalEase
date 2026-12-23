"""Optional email and SMS delivery — same drop-in role as `llm.py` and
`payments.py`, and the same honesty contract.

A message is really sent ONLY when the channel is configured: SMTP_HOST for
email, TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM for SMS. Otherwise
nothing leaves the building and the row says `not-configured` — never `sent`.

That distinction is the whole reason this module exists. Before it, every
in-app notice was written to the database as `channel="email", status="sent"`,
so the notifications table asserted that twenty-three emails had gone out, two
had been delivered and one had been opened. None of that had happened. A member
looking at their notification list was being told they had been emailed, and a
practice reading the same rows would have concluded the reminders were working.

Both transports are the standard library — `smtplib` for mail, `urllib` for
Twilio's HTTP API — so configuring delivery adds no dependency to the template.
"""
from __future__ import annotations

import os
import smtplib
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass
from email.message import EmailMessage


def email_enabled() -> bool:
    return bool(os.getenv("SMTP_HOST"))


def sms_enabled() -> bool:
    return bool(os.getenv("TWILIO_ACCOUNT_SID")
                and os.getenv("TWILIO_AUTH_TOKEN")
                and os.getenv("TWILIO_FROM"))


@dataclass(frozen=True)
class Delivery:
    #: sent | failed | not-configured — never "sent" unless something was.
    status: str
    reference: str = ""
    failure_reason: str = ""

    @property
    def ok(self) -> bool:
        return self.status == "sent"


def send_email(*, to: str, subject: str, body: str) -> Delivery:
    if not email_enabled():
        return Delivery(status="not-configured")
    if not to:
        return Delivery(status="failed", failure_reason="No email address on file.")

    message = EmailMessage()
    message["From"] = os.getenv("SMTP_FROM", os.getenv("SMTP_USER", "no-reply@localhost"))
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    host = os.getenv("SMTP_HOST", "")
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASSWORD", "")
    try:
        with smtplib.SMTP(host, port, timeout=10) as server:
            if os.getenv("SMTP_STARTTLS", "1") == "1":
                server.starttls()
            if user:
                server.login(user, password)
            server.send_message(message)
    except Exception as exc:
        # A delivery failure is an ordinary outcome, not an exception to throw
        # at the caller: booking an appointment must not fail because the mail
        # server is down.
        return Delivery(status="failed", failure_reason=str(exc)[:300])
    return Delivery(status="sent", reference=f"smtp_{uuid.uuid4().hex[:12]}")


def send_sms(*, to: str, body: str) -> Delivery:
    if not sms_enabled():
        return Delivery(status="not-configured")
    if not to:
        return Delivery(status="failed", failure_reason="No mobile number on file.")

    sid = os.getenv("TWILIO_ACCOUNT_SID", "")
    token = os.getenv("TWILIO_AUTH_TOKEN", "")
    payload = urllib.parse.urlencode({
        "To": to, "From": os.getenv("TWILIO_FROM", ""),
        # SMS is billed per 160 characters and read on a lock screen; a clinical
        # notice that runs to three messages is worse than one that fits in one.
        "Body": body[:320],
    }).encode()
    request = urllib.request.Request(
        f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
        data=payload, method="POST")
    import base64
    basic = base64.b64encode(f"{sid}:{token}".encode()).decode()
    request.add_header("Authorization", f"Basic {basic}")
    request.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            import json
            body_json = json.loads(response.read() or b"{}")
    except Exception as exc:
        return Delivery(status="failed", failure_reason=str(exc)[:300])
    return Delivery(status="sent", reference=body_json.get("sid", ""))


def configured_channels() -> list[str]:
    """What can actually leave the building, for the UI to state plainly."""
    channels = ["in-app"]
    if email_enabled():
        channels.append("email")
    if sms_enabled():
        channels.append("sms")
    return channels
