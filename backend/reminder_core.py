"""Sending what is due. The claim is the whole of "sent once": it comes before the send."""
import json
import logging
import threading
import time
from datetime import datetime, timedelta
from typing import Dict, Optional

from starlette.concurrency import run_in_threadpool

import database
from models.reminder import Reminder, ReminderOptOut, ReminderSettings
from wall_clock import to_local

log = logging.getLogger(__name__)

CHANNELS = ("in-app", "email", "sms")
EVENT = "reminder"                 # the outbox's notice: "You have a reminder from <app>"
SWEEP_EVERY_SECONDS = 60
MAX_PER_SWEEP = 20
BUDGET_SECONDS = 8                 # one more send can take 10: API Gateway allows 29
STUCK_AFTER = timedelta(minutes=15)
GENERAL_GRACE = timedelta(hours=24)


def settings(db) -> ReminderSettings:
    """The saved row, or the defaults. Nothing is written here: this runs inside
    a booking's transaction, whose only reason to fail must be a clash."""
    return db.query(ReminderSettings).filter(ReminderSettings.id == 1).first() or ReminderSettings(
        id=1, quiet_on=True, quiet_start="21:00", quiet_end="08:00",
        offsets_minutes="[1440]", channels=json.dumps(list(CHANNELS)))


def _key(ref: str, event_at: Optional[datetime], offset: int, channel: str) -> str:
    return "|".join((ref, event_at.isoformat() if event_at else "", str(offset), channel))


# ── a visit's reminders: no commit here, they are part of the visit's own transaction ──

def plan(db, ref: str, kind: str, user_id: str, event_at: datetime, label: str = "") -> int:
    """The rows for a new visit. A reminder whose moment has already passed is not made."""
    s = settings(db)
    now, made = datetime.utcnow(), 0
    for offset in json.loads(s.offsets_minutes or "[]"):
        due = event_at - timedelta(minutes=int(offset))
        if due <= now:
            continue
        for channel in json.loads(s.channels or "[]"):
            db.add(Reminder(kind=kind, ref=ref, user_id=str(user_id), channel=channel, offset_minutes=int(offset),
                            due_at=due, event_at=event_at, expires_at=event_at, label=label[:160],
                            dedupe_key=_key(ref, event_at, int(offset), channel)))
            made += 1
    db.flush()
    return made


def move(db, ref: str, event_at: datetime) -> int:
    """A moved visit moves its reminders. One not yet sent is simply re-timed; one
    already sent gets a new row, because the person now needs the new time too."""
    now, moved = datetime.utcnow(), 0
    rows = db.query(Reminder).filter(Reminder.ref == ref).order_by(Reminder.id).all()
    keys = {r.dedupe_key for r in rows}
    for r in rows:
        due = max(event_at - timedelta(minutes=r.offset_minutes), now)
        key = _key(ref, event_at, r.offset_minutes, r.channel)
        if r.status == "pending":
            if key in keys and key != r.dedupe_key:     # moved back to a time already reminded of
                r.status, r.reason = "cancelled", "Already sent for this time."
                continue
            keys.discard(r.dedupe_key)
            r.due_at, r.event_at, r.expires_at, r.dedupe_key = due, event_at, event_at, key
            keys.add(key)
            moved += 1
        elif r.status in ("sent", "sending") and key not in keys:
            db.add(Reminder(kind=r.kind, ref=ref, user_id=r.user_id, channel=r.channel, offset_minutes=r.offset_minutes,
                            due_at=due, event_at=event_at, expires_at=event_at, label=r.label, dedupe_key=key))
            keys.add(key)
            moved += 1
    db.flush()
    return moved


def cancel(db, ref: str, reason: str = "") -> int:
    return (db.query(Reminder).filter(Reminder.ref == ref, Reminder.status == "pending")
            .update({Reminder.status: "cancelled", Reminder.reason: reason or None}, synchronize_session=False))


# ── the sweep ──

def claim(db, rid: int) -> bool:
    """One UPDATE: of any number of sweeps, exactly one gets rowcount 1. Committed before anything is sent."""
    got = (db.query(Reminder).filter(Reminder.id == rid, Reminder.status == "pending")
           .update({Reminder.status: "sending", Reminder.claimed_at: datetime.utcnow()}, synchronize_session=False))
    db.commit()
    return got == 1


def _settle(db, rid: int, status: str, reason: Optional[str] = None, only_from: str = "sending") -> None:
    values = {Reminder.status: status, Reminder.reason: reason}
    if status == "sent":
        values[Reminder.sent_at] = datetime.utcnow()
    db.query(Reminder).filter(Reminder.id == rid, Reminder.status == only_from).update(values, synchronize_session=False)
    db.commit()


def in_quiet_hours(s: ReminderSettings, now_utc: datetime) -> bool:
    if not s.quiet_on or s.quiet_start == s.quiet_end:
        return False
    now = to_local(now_utc).strftime("%H:%M")
    if s.quiet_start < s.quiet_end:
        return s.quiet_start <= now < s.quiet_end
    return now >= s.quiet_start or now < s.quiet_end       # across midnight


def _deliver(db, r_user: str, channel: str):
    """(status, reason). In-app is the row itself, on the person's My reminders."""
    if channel == "in-app":
        return "sent", None
    try:
        from outbox import send_one
    except Exception:
        return "not-configured", "Email and text messages are not set up."
    return send_one(db, r_user, EVENT, channel)


def sweep(db=None, now: Optional[datetime] = None, limit: int = MAX_PER_SWEEP) -> Dict[str, int]:
    """Send what is due. Safe to run any number of times, at the same time."""
    own = db is None
    db = db or database.SessionLocal()
    now = now or datetime.utcnow()
    done = {"sent": 0, "failed": 0, "not_configured": 0, "skipped": 0, "held": 0, "missed": 0}
    started = time.monotonic()
    try:
        # a process that died between the claim and the send: never sent again
        (db.query(Reminder).filter(Reminder.status == "sending", Reminder.claimed_at < now - STUCK_AFTER)
         .update({Reminder.status: "failed", Reminder.reason: "The app stopped while sending this. It may not have gone out."},
                 synchronize_session=False))
        db.commit()
        quiet = in_quiet_hours(settings(db), now)
        due = (db.query(Reminder.id, Reminder.user_id, Reminder.kind, Reminder.channel, Reminder.expires_at)
               .filter(Reminder.status == "pending", Reminder.due_at <= now)
               .order_by(Reminder.due_at, Reminder.id).limit(max(limit * 5, 100)).all())
        stopped = {(o.user_id, o.kind) for o in db.query(ReminderOptOut).filter(
            ReminderOptOut.user_id.in_({d.user_id for d in due} or {""})).all()}
        handled = 0
        for rid, user_id, kind, channel, expires_at in due:
            if handled >= limit or time.monotonic() - started > BUDGET_SECONDS:
                break
            if expires_at is not None and expires_at <= now:
                _settle(db, rid, "missed", "The time passed before anyone used the app to send it.", only_from="pending")
                done["missed"] += 1
                continue
            if (user_id, kind) in stopped:
                _settle(db, rid, "opted-out", "This person stopped these reminders.", only_from="pending")
                done["skipped"] += 1
                continue
            if quiet and channel != "in-app":
                done["held"] += 1           # stays pending: quiet hours end
                continue
            if not claim(db, rid):
                continue                    # another sweep has it
            handled += 1
            try:
                status, reason = _deliver(db, user_id, channel)
            except Exception as exc:  # noqa: BLE001 -- settled, never retried by itself
                log.warning("reminder %s not delivered: %s", rid, type(exc).__name__)
                db.rollback()
                status, reason = "failed", "It could not be sent."
            _settle(db, rid, status, reason)
            done["sent" if status == "sent" else "not_configured" if status == "not-configured"
                 else "skipped" if status == "turned-off" else "failed"] += 1
        return done
    finally:
        if own:
            db.close()


# ── on requests: no thread and no timer, so it works on a Lambda ──

_lock = threading.Lock()
_last = 0.0


def _tick() -> bool:
    """At most once a minute per process. The claim is what guards against other processes."""
    global _last
    with _lock:
        now = time.monotonic()
        if _last and now - _last < SWEEP_EVERY_SECONDS:
            return False
        _last = now
        return True


class SweepOnRequests:
    """After the app has answered. A server has sent the response by then; a Lambda
    holds it until this returns, so the budget above is what that request can wait."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        await self.app(scope, receive, send)
        if scope.get("type") == "http" and str(scope.get("path") or "").startswith("/api/") and _tick():
            try:
                await run_in_threadpool(sweep)
            except Exception as exc:  # noqa: BLE001 -- a request must never pay for a reminder
                log.warning("reminder sweep failed: %s", type(exc).__name__)


def install(app) -> None:
    """main.py calls this when this file is there, that is, when the idea asked for reminders."""
    app.add_middleware(SweepOnRequests)
