"""Video visits: book, join, signal. The server passes the handshake; the media goes browser to browser."""
import os
from datetime import datetime, timedelta, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.video import VideoSignal, VideoVisit

router = APIRouter(tags=["Video visits"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
SIGNAL_TTL_SECONDS = 300          # a handshake is over in seconds; older envelopes are from an ended call
SIGNAL_TOUCH_SECONDS = 60         # how often a waiting browser's messages are marked as still wanted
MAX_SIGNALS_PER_CALL = 200        # a browser sends a dozen candidates; a runaway loop sends thousands
OPENS_BEFORE = timedelta(minutes=15)
DEFAULT_STUN = "stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302"


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def read_only(u) -> bool:
    return bool(READ_ONLY_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}


def staff(u=Depends(get_current_user)):
    if is_customer(u):
        raise HTTPException(status_code=403, detail="Only the staff can do that.")
    return u


def writer(u=Depends(staff)):
    if read_only(u):
        raise HTTPException(status_code=403, detail="Read-only access")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None


def _users(db):
    try:
        from models.user import User
    except Exception:
        return []
    return db.query(User).all()


def _out(v, me):
    return {"id": v.id, "number": v.number, "patient_id": v.patient_id, "patient_name": v.patient_name,
            "clinician_id": v.clinician_id, "clinician_name": v.clinician_name, "scheduled_at": _iso(v.scheduled_at),
            "status": v.status, "ended_at": _iso(v.ended_at), "opens_at": _iso(v.scheduled_at - OPENS_BEFORE),
            "patient_joined": v.patient_joined_at is not None, "clinician_joined": v.clinician_joined_at is not None,
            "my_role": "patient" if v.patient_id == me else ("clinician" if v.clinician_id == me else None)}


def _visit(db, vid) -> VideoVisit:
    v = db.query(VideoVisit).filter(VideoVisit.id == vid).first()
    if v is None:
        raise HTTPException(status_code=404, detail="No such video visit")
    return v


def _role(v, u) -> str:
    """Only the visit's own person and its own clinician are in the call."""
    me = str(_get(u, "id"))
    if v.patient_id == me:
        return "patient"
    if v.clinician_id == me:
        return "clinician"
    raise HTTPException(status_code=403, detail="This video visit is not yours")


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(staff)):
    users = _users(db)
    return {"patients": [{"id": str(x.id), "name": _name(x) or str(x.id)} for x in users if is_customer(x)],
            "clinicians": [{"id": str(x.id), "name": _name(x) or str(x.id)} for x in users
                           if not is_customer(x) and not read_only(x)]}


class VisitIn(BaseModel):
    patient_id: str
    clinician_id: str
    scheduled_at: str            # ISO 8601 with its zone


def _when(text) -> datetime:
    try:
        at = datetime.fromisoformat(str(text).strip().replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=422, detail="The time could not be read")
    if at.tzinfo is None:
        raise HTTPException(status_code=422, detail="The time needs its time zone")
    return at.astimezone(timezone.utc).replace(tzinfo=None)


@router.post("/visits", status_code=201)
def book(body: VisitIn, db: Session = Depends(get_db), u=Depends(writer)):
    ppl = people(db, u)
    patient = next((p for p in ppl["patients"] if p["id"] == body.patient_id), None)
    clinician = next((p for p in ppl["clinicians"] if p["id"] == body.clinician_id), None)
    if patient is None:
        raise HTTPException(status_code=422, detail="Choose who the visit is with")
    if clinician is None:
        raise HTTPException(status_code=422, detail="Choose the clinician")
    at = _when(body.scheduled_at)
    if at < datetime.utcnow() - timedelta(hours=1):
        raise HTTPException(status_code=422, detail="A video visit cannot be booked in the past")
    v = VideoVisit(patient_id=patient["id"], patient_name=patient["name"][:200], clinician_id=clinician["id"],
                   clinician_name=clinician["name"][:200], scheduled_at=at, created_by=str(_get(u, "id")))
    db.add(v)
    db.flush()
    v.number = "VV-%05d" % v.id
    db.commit()
    return _out(v, str(_get(u, "id")))


@router.get("/visits")
def visits(db: Session = Depends(get_db), u=Depends(get_current_user)):
    me = str(_get(u, "id"))
    q = db.query(VideoVisit)
    if is_customer(u):
        q = q.filter(VideoVisit.patient_id == me)
    return [_out(v, me) for v in q.order_by(VideoVisit.scheduled_at.desc()).limit(300)]


@router.post("/visits/{vid}/cancel")
def cancel(vid: int, db: Session = Depends(get_db), u=Depends(writer)):
    v = _visit(db, vid)
    if v.status != "scheduled":
        raise HTTPException(status_code=409, detail="Only a visit that has not started can be cancelled")
    v.status = "cancelled"
    db.commit()
    return _out(v, str(_get(u, "id")))


@router.post("/visits/{vid}/end")
def end(vid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """The clinician closes the visit. Nobody can join it again."""
    v = _visit(db, vid)
    if _role(v, u) != "clinician":
        raise HTTPException(status_code=403, detail="Only the visit's clinician can end it")
    if v.status in ("ended", "cancelled"):
        raise HTTPException(status_code=409, detail="This visit is already over")
    v.status, v.ended_at = "ended", datetime.utcnow()
    db.query(VideoSignal).filter(VideoSignal.visit_id == v.id).delete(synchronize_session=False)
    db.commit()
    return _out(v, str(_get(u, "id")))


class SignalIn(BaseModel):
    kind: Literal["offer", "answer", "candidate", "bye"]
    payload: str = Field(min_length=1, max_length=64_000)


def _open(v):
    if v.status in ("ended", "cancelled"):
        raise HTTPException(status_code=409, detail="This visit is over")
    if datetime.utcnow() < v.scheduled_at - OPENS_BEFORE:
        raise HTTPException(status_code=409, detail="This visit opens 15 minutes before its time")


def _sweep(db, vid):
    """Drop what no open browser still holds: a browser that polls keeps its own messages fresh (signals)."""
    cutoff = datetime.utcnow() - timedelta(seconds=SIGNAL_TTL_SECONDS)
    db.query(VideoSignal).filter(VideoSignal.visit_id == vid, VideoSignal.created_at < cutoff).delete(synchronize_session=False)


@router.post("/visits/{vid}/join")
def join(vid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """A browser starts a call. What this person left before, and the other side's answers and goodbye
    to it, belong to a call that is over. An offer the other side is still waiting on stays."""
    v = _visit(db, vid)
    role = _role(v, u)
    _open(v)
    _sweep(db, v.id)
    db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role == role).delete(synchronize_session=False)
    db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role != role,
                                 VideoSignal.kind.in_(("answer", "bye"))).delete(synchronize_session=False)
    db.commit()
    return {"ok": True, "role": role}


@router.post("/visits/{vid}/signal")
def signal(vid: int, body: SignalIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    v = _visit(db, vid)
    role = _role(v, u)
    _open(v)
    _sweep(db, v.id)
    # A browser sends again when the reply was lost, though the first may have arrived: one copy is kept.
    if db.query(VideoSignal.id).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role == role,
                                       VideoSignal.kind == body.kind, VideoSignal.payload == body.payload).first():
        return {"ok": True, "role": role}
    if db.query(VideoSignal).filter(VideoSignal.visit_id == v.id).count() >= MAX_SIGNALS_PER_CALL:
        raise HTTPException(status_code=429, detail="Too many call messages: hang up and join again")
    if body.kind == "bye":      # the call those messages set up is over: no one should answer them
        db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role == role).delete(synchronize_session=False)
    if body.kind == "answer":   # an answer settles the offers before it: a rejoin must not answer them again
        db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.kind == "offer").delete(synchronize_session=False)
    db.add(VideoSignal(visit_id=v.id, from_role=role, kind=body.kind, payload=body.payload))
    if body.kind == "offer":
        now = datetime.utcnow()
        if role == "patient" and v.patient_joined_at is None:
            v.patient_joined_at = now
        if role == "clinician" and v.clinician_joined_at is None:
            v.clinician_joined_at = now
        v.status = "in_progress"
    db.commit()
    return {"ok": True, "role": role}


@router.get("/visits/{vid}/signals")
def signals(vid: int, since: int = Query(default=0, ge=0), db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Everything the OTHER side has left since `since`."""
    v = _visit(db, vid)
    role = _role(v, u)
    _open(v)
    # Still polling means still there: the first to arrive may wait far longer than the TTL for the other.
    now = datetime.utcnow()
    db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role == role,
                                 VideoSignal.created_at < now - timedelta(seconds=SIGNAL_TOUCH_SECONDS)
                                 ).update({VideoSignal.created_at: now}, synchronize_session=False)
    db.commit()
    rows = (db.query(VideoSignal).filter(VideoSignal.visit_id == v.id, VideoSignal.from_role != role, VideoSignal.id > since)
            .order_by(VideoSignal.id.asc()).limit(50).all())
    return {"role": role, "signals": [{"id": r.id, "kind": r.kind, "payload": r.payload} for r in rows]}


@router.get("/ice-servers")
def ice_servers(u=Depends(get_current_user)):
    """Signed-in people only: a TURN credential relays anything for whoever holds it."""
    servers = [{"urls": s.strip()} for s in (os.getenv("STUN_URLS", DEFAULT_STUN) or "").split(",") if s.strip()]
    turn, user, cred = os.getenv("TURN_URL", ""), os.getenv("TURN_USERNAME", ""), os.getenv("TURN_CREDENTIAL", "")
    relay = bool(turn and user and cred)
    if relay:
        servers.append({"urls": turn, "username": user, "credential": cred})
    return {"iceServers": servers, "relayConfigured": relay}
