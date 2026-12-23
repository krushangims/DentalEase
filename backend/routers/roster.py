"""Staff roster: shifts per staff member, no overlaps (night shifts included), published weeks."""
from datetime import date, datetime, time, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.roster import RoShift, RoWeek

router = APIRouter(tags=["Roster"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
STAFF_ROLES = ["clinic_administrator", "dental_assistant", "dental_surgeon", "dentist", "orthodontist"]   # by the brief's names; an unknown role is not staff


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _is_admin(u) -> bool:
    admins = {"admin", "administrator", "superuser", "super_admin", "superadmin", "owner"}
    try:
        from scaffold_crud import ADMIN_ROLES, _ALWAYS_ADMIN
        admins |= set(ADMIN_ROLES) | set(_ALWAYS_ADMIN)
    except Exception:  # noqa: BLE001 - an app without the module has only these admins
        pass
    return _norm(_get(u, "role")) in {_norm(r) for r in admins}


def is_staff(u) -> bool:
    role = _norm(_get(u, "role"))
    if role in {_norm(r) for r in CUSTOMER_ROLES}:
        return False
    return _is_admin(u) or role in {_norm(r) for r in STAFF_ROLES} or role in {_norm(r) for r in READ_ONLY_ROLES}


def can_change(u) -> bool:
    return is_staff(u) and _norm(_get(u, "role")) not in {_norm(r) for r in READ_ONLY_ROLES}


def staff_only(u=Depends(get_current_user)):
    if not is_staff(u):
        raise HTTPException(status_code=403, detail="Only staff can do that.")
    return u


def staff_writer(u=Depends(get_current_user)):
    if not can_change(u):
        raise HTTPException(status_code=403, detail="Only staff can do that.")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None


def _clean(text: str, field: str) -> str:
    """Input checked on the server: spaces alone are not a value."""
    text = (text or "").strip()
    if not text:
        raise HTTPException(status_code=422, detail=f"{field} cannot be empty.")
    return text



def _user_model():
    try:
        from models.user import User
        return User
    except Exception:  # noqa: BLE001 - an app without a user table has no people to list
        return None


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def _is_customer(u) -> bool:
    return _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def _person(db, pid):
    """A signed-in, active customer of this app, or None."""
    User = _user_model()
    if User is None or not str(pid or "").strip():
        return None
    key = int(pid) if str(pid).isdigit() else pid
    u = db.query(User).filter(User.id == key).first()
    if u is None or _get(u, "is_active") is False or not _is_customer(u):
        return None
    return u


def _people(db, q: str = "", staff: bool = False, limit: int = 50) -> list:
    """Customers (or, with staff=True, staff), by name; never more than `limit`."""
    User = _user_model()
    if User is None:
        return []
    out = []
    for u in db.query(User).all():
        if _get(u, "is_active") is False or (is_staff(u) if staff else _is_customer(u)) is False:
            continue
        n = _name(u)
        if q and q.lower() not in (n + " " + str(_get(u, "email") or "")).lower():
            continue
        out.append({"id": _uid(u), "name": n})
    return sorted(out, key=lambda p: p["name"].lower())[:limit]

CLOCK = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"


def _today() -> date:
    return datetime.utcnow().date()


def _monday(d: date) -> date:
    return d - timedelta(days=d.weekday())


def span(day: date, start: str, end: str):
    sh, sm = (int(x) for x in start.split(":")[:2])
    eh, em = (int(x) for x in end.split(":")[:2])
    s = datetime.combine(day, time(sh, sm))
    e = datetime.combine(day, time(eh, em))
    if e == s:
        raise HTTPException(status_code=422, detail="A shift needs different start and end times.")
    if e < s:
        e += timedelta(days=1)      # ends the next day
    return s, e


def _published(db, ws: date):
    return db.query(RoWeek).filter(RoWeek.week_start == ws).first()


def _out(s: RoShift) -> dict:
    return {"id": s.id, "staff_id": s.staff_id, "staff_name": s.staff_name, "role": s.role or "", "area": s.area or "",
            "day": s.day.isoformat(), "start_time": s.start_time, "end_time": s.end_time,
            "overnight": s.ends_at.date() > s.day, "minutes": s.minutes, "note": s.note or ""}


def _staff_member(db, sid: str, lock: bool = False):
    """An active staff member of this app; their row is locked while a shift is checked, so two saves cannot both pass."""
    User = _user_model()
    if User is None or not str(sid or "").strip():
        raise HTTPException(status_code=422, detail="Choose a staff member.")
    q = db.query(User).filter(User.id == (int(sid) if str(sid).isdigit() else sid))
    if lock:
        try:
            q = q.with_for_update()
        except Exception:  # noqa: BLE001 - SQLite has no row locks; a single writer there
            pass
    x = q.first()
    if x is None or _get(x, "is_active") is False or not is_staff(x):
        raise HTTPException(status_code=422, detail="Choose a staff member.")
    return x


@router.get("/status")
def status(u=Depends(staff_only)):
    return {"can_edit": can_change(u), "me": _uid(u)}


@router.get("/staff")
def staff(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    return _people(db, q, staff=True)


@router.get("/week")
def week(start: Optional[date] = None, db: Session = Depends(get_db), u=Depends(staff_only)):
    """The week from Monday: every shift and each person's hours. A draft week is shown only to those who edit."""
    ws = _monday(start or _today())
    pub = _published(db, ws)
    editor = can_change(u)
    rows = []
    if pub is not None or editor:
        rows = (db.query(RoShift).filter(RoShift.day >= ws, RoShift.day <= ws + timedelta(days=6))
                .order_by(RoShift.starts_at).all())
    people = {}
    for s in rows:
        p = people.setdefault(s.staff_id, {"staff_id": s.staff_id, "staff_name": s.staff_name, "minutes": 0, "shifts": 0})
        p["minutes"] += s.minutes
        p["shifts"] += 1
    return {"week_start": ws.isoformat(), "days": [(ws + timedelta(days=i)).isoformat() for i in range(7)],
            "published": pub is not None, "published_at": _iso(pub.published_at) if pub else None,
            "published_by": (pub.published_by or "") if pub else "", "can_edit": editor,
            "shifts": [_out(s) for s in rows],
            "people": sorted(people.values(), key=lambda p: p["staff_name"].lower())}


@router.get("/mine")
def mine(start: Optional[date] = None, weeks: int = Query(4, ge=1, le=12), db: Session = Depends(get_db),
         u=Depends(staff_only)):
    """The caller's own shifts in published weeks, from the week of `start`."""
    ws = _monday(start or _today())
    end = ws + timedelta(days=weeks * 7 - 1)
    published = {w.week_start for w in db.query(RoWeek).filter(RoWeek.week_start >= ws, RoWeek.week_start <= end).all()}
    rows = (db.query(RoShift).filter(RoShift.staff_id == _uid(u), RoShift.day >= ws, RoShift.day <= end)
            .order_by(RoShift.starts_at).all())
    rows = [s for s in rows if _monday(s.day) in published]
    out = []
    for i in range(weeks):
        w = ws + timedelta(days=7 * i)
        mine_w = [s for s in rows if _monday(s.day) == w]
        out.append({"week_start": w.isoformat(), "published": w in published, "minutes": sum(s.minutes for s in mine_w),
                    "items": [_out(s) for s in mine_w]})
    return {"weeks": out}


class ShiftIn(BaseModel):
    staff_id: str = Field(min_length=1, max_length=64)
    day: date
    start_time: str = Field(pattern=CLOCK)
    end_time: str = Field(pattern=CLOCK)
    area: str = Field("", max_length=120)
    role: str = Field("", max_length=80)
    note: str = Field("", max_length=500)


def _fill(db, s: RoShift, body: ShiftIn, u) -> RoShift:
    if abs((body.day - _today()).days) > 400:
        raise HTTPException(status_code=422, detail="The day is too far away.")
    who = _staff_member(db, body.staff_id, lock=True)
    starts, ends = span(body.day, body.start_time, body.end_time)
    q = db.query(RoShift).filter(RoShift.staff_id == _uid(who), RoShift.starts_at < ends, RoShift.ends_at > starts)
    if s.id is not None:
        q = q.filter(RoShift.id != s.id)
    if q.first() is not None:
        raise HTTPException(status_code=409, detail="This staff member already has a shift at that time.")
    s.staff_id, s.staff_name = _uid(who), _name(who)[:200]
    s.role = (body.role.strip() or str(_get(who, "role") or ""))[:80]
    s.area, s.note = body.area.strip(), body.note.strip()
    s.day, s.start_time, s.end_time = body.day, body.start_time, body.end_time
    s.starts_at, s.ends_at = starts, ends
    s.minutes = int((ends - starts).total_seconds() // 60)
    s.by_name = _name(u)[:200]
    return s


@router.post("/shifts", status_code=201)
def add(body: ShiftIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = _fill(db, RoShift(), body, u)
    db.add(s)
    db.commit()
    return _out(s)


def _shift(db, sid: int) -> RoShift:
    s = db.query(RoShift).filter(RoShift.id == sid).first()
    if s is None:
        raise HTTPException(status_code=404, detail="Not found.")
    return s


@router.put("/shifts/{sid}")
def edit(sid: int, body: ShiftIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = _fill(db, _shift(db, sid), body, u)
    db.commit()
    return _out(s)


@router.delete("/shifts/{sid}")
def delete(sid: int, db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = _shift(db, sid)
    db.delete(s)
    db.commit()
    return {"deleted": sid}


@router.post("/weeks/{start}/publish")
def publish(start: date, db: Session = Depends(get_db), u=Depends(staff_writer)):
    ws = _monday(start)
    w = _published(db, ws)
    if w is None:
        w = RoWeek(week_start=ws)
        db.add(w)
    w.published_at, w.published_by = datetime.utcnow(), _name(u)[:200]
    db.commit()
    return {"week_start": ws.isoformat(), "published": True}


@router.post("/weeks/{start}/unpublish")
def unpublish(start: date, db: Session = Depends(get_db), u=Depends(staff_writer)):
    ws = _monday(start)
    w = _published(db, ws)
    if w is not None:
        db.delete(w)
        db.commit()
    return {"week_start": ws.isoformat(), "published": False}
