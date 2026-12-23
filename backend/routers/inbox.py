"""Conversations between the app's staff and the people it serves.

Messages are stored here and shown in the app. When staff write, outbox.tell()
lets the person know one is waiting (email/SMS only if configured, never the text).
"""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.inbox import Message, Thread, ThreadRead

try:
    from outbox import tell        # notify_layer: email/SMS when configured, every attempt logged
except ImportError:                # this app has no delivery layer
    def tell(*_a, **_k):
        return None

router = APIRouter(tags=["Messages"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
MAX_BODY = 4000


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k, default=""):
    return u.get(k, default) if isinstance(u, dict) else getattr(u, k, default)


def _uid(u) -> str:
    return str(_get(u, "id"))


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def _read_only(u) -> bool:
    return _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}


def _thread(db, tid: int, u) -> Thread:
    t = db.query(Thread).filter(Thread.id == tid).first()
    if not t or (is_customer(u) and t.customer_id != _uid(u)):
        raise HTTPException(status_code=404, detail="No such conversation")
    return t


def _unread(db, t: Thread, uid: str) -> int:
    seen = db.query(ThreadRead).filter(ThreadRead.thread_id == t.id, ThreadRead.user_id == uid).first()
    last = seen.last_read_id if seen else 0
    return db.query(func.count(Message.id)).filter(Message.thread_id == t.id, Message.id > last,
                                                   Message.author_id != uid).scalar() or 0


def _out(db, t: Thread, uid: str) -> dict:
    last = db.query(Message).filter(Message.thread_id == t.id).order_by(Message.id.desc()).first()
    return {"id": t.id, "subject": t.subject, "customer_id": t.customer_id, "customer_name": t.customer_name,
            "status": t.status, "unread": _unread(db, t, uid),
            "last_message": (last.body[:140] if last else ""), "last_from_staff": bool(last and last.from_staff),
            "last_message_at": t.last_message_at.isoformat() if t.last_message_at else None}


def _mine(db, u):
    q = db.query(Thread)
    if is_customer(u):
        q = q.filter(Thread.customer_id == _uid(u))
    return q


@router.get("/threads")
def threads(status: str = "", db: Session = Depends(get_db), u=Depends(get_current_user)):
    q = _mine(db, u)
    if status:
        q = q.filter(Thread.status == status)
    return [_out(db, t, _uid(u)) for t in q.order_by(Thread.last_message_at.desc()).all()]


@router.get("/unread")
def unread(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """How many messages this person has not read, across their conversations."""
    return {"unread": sum(_unread(db, t, _uid(u)) for t in _mine(db, u).all())}


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Who staff can start a conversation with."""
    if is_customer(u):
        raise HTTPException(status_code=403, detail="Staff only")
    try:
        from models.user import User
    except Exception:
        return []
    rows = [x for x in db.query(User).all() if is_customer(x)]
    return [{"id": str(x.id), "name": _name(x) or str(x.id)} for x in rows]


class NewThread(BaseModel):
    subject: str
    body: str
    customer_id: Optional[str] = None


def _body(text: str) -> str:
    b = (text or "").strip()
    if not b:
        raise HTTPException(status_code=422, detail="Write a message first")
    if len(b) > MAX_BODY:
        raise HTTPException(status_code=422, detail="That message is too long")
    return b


def _add(db, t: Thread, u, body: str) -> Message:
    m = Message(thread_id=t.id, author_id=_uid(u), author_name=_name(u), from_staff=0 if is_customer(u) else 1,
                body=_body(body))
    db.add(m)
    db.flush()
    t.last_message_at = datetime.utcnow()
    _mark_read(db, t, _uid(u), m.id)        # what I wrote, I have read
    return m


def _mark_read(db, t: Thread, uid: str, upto: int) -> None:
    seen = db.query(ThreadRead).filter(ThreadRead.thread_id == t.id, ThreadRead.user_id == uid).first()
    if not seen:
        db.add(ThreadRead(thread_id=t.id, user_id=uid, last_read_id=upto))
    elif upto > (seen.last_read_id or 0):
        seen.last_read_id = upto


@router.post("/threads")
def start(data: NewThread, db: Session = Depends(get_db), u=Depends(get_current_user)):
    if _read_only(u):
        raise HTTPException(status_code=403, detail="Read-only access")
    subject = (data.subject or "").strip()[:200]
    if not subject:
        raise HTTPException(status_code=422, detail="Give the conversation a subject")
    if is_customer(u):
        cid, cname = _uid(u), _name(u)
    else:
        if not data.customer_id:
            raise HTTPException(status_code=422, detail="Choose who the conversation is with")
        cid, cname = str(data.customer_id), ""
        try:
            from models.user import User
            who = db.query(User).filter(User.id == (int(cid) if cid.isdigit() else cid)).first()
            if who is None or not is_customer(who):
                raise HTTPException(status_code=422, detail="Choose who the conversation is with")
            cname = _name(who)
        except ImportError:
            pass
    t = Thread(customer_id=cid, customer_name=cname, subject=subject, created_by=_uid(u))
    db.add(t)
    db.flush()
    _add(db, t, u, data.body)
    db.commit()
    if not is_customer(u):
        tell(db, t.customer_id, "message")     # staff wrote first: tell the person
    return _out(db, t, _uid(u))


@router.get("/threads/{thread_id}")
def read(thread_id: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """The conversation; opening it marks it read for this person only."""
    t = _thread(db, thread_id, u)
    msgs = db.query(Message).filter(Message.thread_id == t.id).order_by(Message.id).all()
    if msgs:
        _mark_read(db, t, _uid(u), msgs[-1].id)
        db.commit()
    return {**_out(db, t, _uid(u)),
            "messages": [{"id": m.id, "body": m.body, "author_name": m.author_name, "mine": m.author_id == _uid(u),
                          "from_staff": bool(m.from_staff), "at": m.created_at.isoformat()} for m in msgs]}


class Reply(BaseModel):
    body: str


@router.post("/threads/{thread_id}/messages")
def reply(thread_id: int, data: Reply, db: Session = Depends(get_db), u=Depends(get_current_user)):
    if _read_only(u):
        raise HTTPException(status_code=403, detail="Read-only access")
    t = _thread(db, thread_id, u)
    if t.status == "closed":
        raise HTTPException(status_code=409, detail="This conversation is closed")
    m = _add(db, t, u, data.body)
    db.commit()
    if not is_customer(u):
        tell(db, t.customer_id, "message")     # a reply from staff: tell the person (staff read the inbox)
    return {"id": m.id, "body": m.body, "mine": True, "from_staff": bool(m.from_staff), "at": m.created_at.isoformat()}


class StatusIn(BaseModel):
    status: str


@router.post("/threads/{thread_id}/status")
def set_status(thread_id: int, data: StatusIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    if is_customer(u) or _read_only(u):
        raise HTTPException(status_code=403, detail="Staff only")
    if data.status not in ("open", "closed"):
        raise HTTPException(status_code=422, detail="A conversation is open or closed")
    t = _thread(db, thread_id, u)
    t.status = data.status
    db.commit()
    return _out(db, t, _uid(u))
