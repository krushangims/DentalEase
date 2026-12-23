"""Reminders: the staff's list and settings; the person's own reminders and their opt-out."""
import json
import uuid
from datetime import datetime
from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import reminder_core
from auth import get_current_user
from database import get_db
from models.reminder import Reminder, ReminderOptOut
from wall_clock import now_local, parse_local, show, to_local, to_utc, zone, zone_name

router = APIRouter(tags=["Reminders"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
KINDS = ("visit", "general")
_HHMM = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"
GROUPS = {"upcoming": ("pending", "sending"), "sent": ("sent",),
          "problems": ("failed", "not-configured", "missed", "turned-off", "opted-out"), "cancelled": ("cancelled",)}
Channel = Literal["in-app", "email", "sms"]


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def staff(u=Depends(get_current_user)):
    if is_customer(u):
        raise HTTPException(status_code=403, detail="Only the staff can do that.")
    return u


def writer(u=Depends(staff)):
    if READ_ONLY_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}:
        raise HTTPException(status_code=403, detail="Read-only access")
    return u


def _users(db) -> list:
    try:
        from models.user import User
    except Exception:
        return []
    return db.query(User).all()


def _configured() -> List[str]:
    """What can really leave the building (notify_layer)."""
    try:
        import notify
        return notify.configured_channels()
    except Exception:
        return ["in-app"]


def _out(r: Reminder, names=None) -> dict:
    return {"id": r.id, "kind": r.kind, "user_id": r.user_id, "person": (names or {}).get(r.user_id, ""),
            "channel": r.channel, "status": r.status, "reason": r.reason, "label": r.label,
            "due": show(to_local(r.due_at)), "event": show(to_local(r.event_at)) if r.event_at else None,
            "sent": show(to_local(r.sent_at)) if r.sent_at else None}


@router.get("/meta")
def meta(db: Session = Depends(get_db), u=Depends(get_current_user)):
    s = reminder_core.settings(db)
    return {"channels": _configured(), "timezone": zone_name(), "timezone_set": zone() is not None,
            "today": now_local().date().isoformat(), "is_staff": not is_customer(u),
            "quiet_on": s.quiet_on, "quiet_start": s.quiet_start, "quiet_end": s.quiet_end,
            "offsets_hours": [m // 60 for m in json.loads(s.offsets_minutes or "[]")],
            "visit_channels": json.loads(s.channels or "[]")}


class SettingsIn(BaseModel):
    quiet_on: bool = True
    quiet_start: str = Field(pattern=_HHMM)
    quiet_end: str = Field(pattern=_HHMM)
    offsets_hours: List[int] = Field(max_length=5)
    visit_channels: List[Channel] = Field(max_length=3)


@router.put("/settings")
def save_settings(body: SettingsIn, db: Session = Depends(get_db), u=Depends(writer)):
    """For visits booked from now on. The ones already planned keep their times."""
    if any(h < 1 or h > 24 * 30 for h in body.offsets_hours):
        raise HTTPException(status_code=422, detail="A reminder goes out between 1 hour and 30 days before.")
    s = reminder_core.settings(db)
    s.quiet_on, s.quiet_start, s.quiet_end = body.quiet_on, body.quiet_start, body.quiet_end
    s.offsets_minutes = json.dumps(sorted({h * 60 for h in body.offsets_hours}))
    s.channels = json.dumps(sorted(set(body.visit_channels)))
    db.merge(s)
    db.commit()
    return {"ok": True}


@router.get("/people")
def people(q: str = Query("", max_length=80), limit: int = Query(20, ge=1, le=50),
           db: Session = Depends(get_db), u=Depends(writer)):
    needle = q.strip().lower()
    out = [{"id": _uid(x), "name": _name(x) or _uid(x)} for x in _users(db) if is_customer(x)]
    return [c for c in out if not needle or needle in c["name"].lower()][:limit]


@router.get("")
def board(group: Literal["upcoming", "sent", "problems", "cancelled"] = "upcoming",
          limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
          db: Session = Depends(get_db), u=Depends(staff)):
    rows = db.query(Reminder).filter(Reminder.status.in_(GROUPS[group]))
    total = rows.count()
    # newest first once it is history; the next one first while it is ahead
    order = Reminder.due_at.asc() if group == "upcoming" else Reminder.due_at.desc()
    items = rows.order_by(order, Reminder.id).offset(offset).limit(limit).all()
    wanted = {r.user_id for r in items}
    names = {_uid(x): (_name(x) or _uid(x)) for x in _users(db) if _uid(x) in wanted}
    return {"total": total, "items": [_out(r, names) for r in items]}


class ReminderIn(BaseModel):
    user_id: str = Field(min_length=1, max_length=64)
    due: str = Field(max_length=16)                # YYYY-MM-DDTHH:MM, the clinic's wall clock
    channels: List[Channel] = Field(min_length=1, max_length=3)
    label: str = Field(min_length=1, max_length=160)


@router.post("", status_code=201)
def add(body: ReminderIn, db: Session = Depends(get_db), u=Depends(writer)):
    who = next((x for x in _users(db) if _uid(x) == body.user_id and is_customer(x)), None)
    if who is None:
        raise HTTPException(status_code=422, detail="Choose who the reminder is for.")
    local = parse_local(body.due)
    due = to_utc(local) if local else None
    if due is None or due <= datetime.utcnow():
        raise HTTPException(status_code=422, detail="Choose a time in the future.")
    ref = "manual:" + uuid.uuid4().hex[:16]
    rows = [Reminder(kind="general", ref=ref, user_id=body.user_id, channel=ch, due_at=due,
                     expires_at=due + reminder_core.GENERAL_GRACE, label=body.label.strip(),
                     dedupe_key=reminder_core._key(ref, None, 0, ch), created_by=_uid(u))
            for ch in sorted(set(body.channels))]
    db.add_all(rows)
    db.commit()
    return [_out(r) for r in rows]


@router.post("/sweep")
def run_sweep(db: Session = Depends(get_db), u=Depends(writer)):
    """Send what is due, now. Sending twice is impossible, so pressing it twice is harmless."""
    return reminder_core.sweep(db)


@router.post("/{rid}/cancel")
def cancel_one(rid: int, db: Session = Depends(get_db), u=Depends(writer)):
    got = (db.query(Reminder).filter(Reminder.id == rid, Reminder.status == "pending")
           .update({Reminder.status: "cancelled", Reminder.reason: "Cancelled by the staff."}, synchronize_session=False))
    db.commit()
    if not got:
        raise HTTPException(status_code=409, detail="This reminder has already gone or been stopped.")
    return {"ok": True}


@router.post("/{rid}/retry")
def retry(rid: int, db: Session = Depends(get_db), u=Depends(writer)):
    """A person's decision, never automatic: a failed send may have got through."""
    now = datetime.utcnow()
    got = (db.query(Reminder).filter(Reminder.id == rid, Reminder.status.in_(("failed", "not-configured")),
                                     (Reminder.expires_at.is_(None)) | (Reminder.expires_at > now))
           .update({Reminder.status: "pending", Reminder.reason: None, Reminder.due_at: now, Reminder.claimed_at: None},
                   synchronize_session=False))
    db.commit()
    if not got:
        raise HTTPException(status_code=409, detail="This reminder cannot be sent again.")
    return {"ok": True}


# ── the person's own ──

@router.get("/mine")
def mine(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db), u=Depends(get_current_user)):
    """In-app reminders that have come due, and what is ahead. One line per reminder,
    not one per channel; always only the signed-in person's."""
    me = _uid(u)
    rows = (db.query(Reminder).filter(Reminder.user_id == me, Reminder.status.in_(("pending", "sending", "sent")))
            .order_by(Reminder.due_at.desc()).limit(limit * 3).all())
    seen, out = set(), []
    for r in rows:
        key = (r.ref, r.due_at)
        if key not in seen:
            seen.add(key)
            out.append({"id": r.id, "kind": r.kind, "label": r.label, "due": show(to_local(r.due_at)),
                        "event": show(to_local(r.event_at)) if r.event_at else None,
                        "state": "sent" if any(x.status == "sent" and (x.ref, x.due_at) == key for x in rows) else "ahead"})
    return out[:limit]


@router.get("/opt-outs")
def opt_outs(db: Session = Depends(get_db), u=Depends(get_current_user)):
    stopped = {o.kind for o in db.query(ReminderOptOut).filter(ReminderOptOut.user_id == _uid(u)).all()}
    return [{"kind": k, "stopped": k in stopped} for k in KINDS]


class OptOutIn(BaseModel):
    stopped: bool


@router.put("/opt-outs/{kind}")
def set_opt_out(kind: Literal["visit", "general"], body: OptOutIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Only ever the signed-in person's own choice."""
    q = db.query(ReminderOptOut).filter(ReminderOptOut.user_id == _uid(u), ReminderOptOut.kind == kind)
    if body.stopped and not q.first():
        db.add(ReminderOptOut(user_id=_uid(u), kind=kind))
    elif not body.stopped:
        q.delete(synchronize_session=False)
    db.commit()
    return {"kind": kind, "stopped": body.stopped}
