"""Free slots and bookings. What is free is decided here, and a clash stops at the database."""
from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.scheduling import SchedAddress, SchedBooking, SchedHold, SchedHours, SchedService, SchedTimeOff
from wall_clock import now_local, parse_local, show, to_local, to_utc, zone, zone_name

try:   # reminders_layer, when the idea asks for reminders too: they follow the visit
    import reminder_core
except Exception:
    reminder_core = None

router = APIRouter(tags=["Scheduling"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
HOME_VISITS = False        # visits at the person's home: address, length, notes, check-in
MAX_ADDRESSES = 20
CHECK_IN_EARLY = timedelta(hours=2)
CELL_MINUTES = 5
BOOK_AHEAD_DAYS = 180
_HHMM = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"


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


def is_admin(u) -> bool:
    admins = {"admin", "administrator", "superuser", "super_admin", "superadmin", "owner"}
    try:
        from scaffold_crud import ADMIN_ROLES, _ALWAYS_ADMIN
        admins |= set(ADMIN_ROLES) | set(_ALWAYS_ADMIN)
    except Exception:
        pass
    return _norm(_get(u, "role")) in {_norm(r) for r in admins}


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


def _user(db, uid: str):
    try:
        from models.user import User
    except Exception:
        return None
    key = int(uid) if str(uid).isdigit() else uid
    u = db.query(User).filter(User.id == key).first()
    return u if u is not None and _get(u, "is_active") is not False else None


def _day(text: str) -> date:
    try:
        return date.fromisoformat(str(text))
    except ValueError:
        raise HTTPException(status_code=422, detail="That time could not be read.")


def _manage_own(u, staff_id: str) -> str:
    """Your own hours and time off; an admin sets anyone's."""
    staff_id = str(staff_id or _uid(u))
    if staff_id != _uid(u) and not is_admin(u):
        raise HTTPException(status_code=403, detail="You can change only your own hours.")
    return staff_id


# ── what is open ──

def _open_starts(db, staff_id: str, minutes: int, day: date) -> list:
    """(local, utc) starts inside working hours, not in time off, not past. Bookings are not looked at here."""
    span = timedelta(minutes=minutes)
    utc_now = datetime.utcnow()
    offs = db.query(SchedTimeOff).filter(SchedTimeOff.staff_id == staff_id).all()
    out = []
    for h in db.query(SchedHours).filter(SchedHours.staff_id == staff_id, SchedHours.weekday == day.weekday()).order_by(SchedHours.start).all():
        at = datetime.fromisoformat(f"{day.isoformat()}T{h.start}")
        end = datetime.fromisoformat(f"{day.isoformat()}T{h.end}")
        while at + span <= end:
            u = to_utc(at)
            if u is not None and u > utc_now and not any(o.start_at < u + span and o.end_at > u for o in offs):
                out.append((at, u))
            at += span
    return out


def _cells(start_utc: datetime, minutes: int) -> list:
    return [start_utc + timedelta(minutes=m) for m in range(0, minutes, CELL_MINUTES)]


def _busy(db, owner: str, day: date) -> set:
    # a day's wall clock is within a day of the same UTC date, whatever the zone
    a = datetime.combine(day, datetime.min.time()) - timedelta(days=1)
    rows = db.query(SchedHold.cell_at).filter(SchedHold.owner == owner, SchedHold.cell_at >= a,
                                              SchedHold.cell_at < a + timedelta(days=3)).all()
    return {r[0] for r in rows}


def _bookable_staff(db) -> list:
    ids = {r[0] for r in db.query(SchedHours.staff_id).distinct().all()}
    out = []
    for sid in sorted(ids):
        u = _user(db, sid)
        if u is not None and not is_customer(u):
            out.append({"id": sid, "name": _name(u) or sid})
    return out


def _service(db, sid: int) -> SchedService:
    s = db.query(SchedService).filter(SchedService.id == sid, SchedService.active.is_(True)).first()
    if s is None:
        raise HTTPException(status_code=422, detail="Choose a service.")
    return s


@router.get("/meta")
def meta(u=Depends(get_current_user)):
    return {"timezone": zone_name(), "timezone_set": zone() is not None, "today": now_local().date().isoformat(),
            "is_staff": not is_customer(u), "is_admin": is_admin(u), "me": _uid(u),
            "reminders": reminder_core is not None, "home_visits": HOME_VISITS}


@router.get("/staff")
def bookable(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Who can be booked: anyone who has set working hours. Names only."""
    return _bookable_staff(db)


@router.get("/slots")
def slots(service_id: int = Query(ge=1), date_: str = Query(alias="date", max_length=10), staff_id: str = Query("", max_length=64),
          db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Free times on one day: working hours, minus time off, minus what is booked.
    `staff_id` empty is "anyone": each time once, with the first person free then."""
    svc = _service(db, service_id)
    day = _day(date_)
    today = now_local().date()
    if day < today or day > today + timedelta(days=BOOK_AHEAD_DAYS):
        return {"timezone": zone_name(), "slots": []}
    people = _bookable_staff(db)
    if staff_id:
        people = [p for p in people if p["id"] == str(staff_id)]
    mine = _busy(db, "c:" + _uid(u), day) if is_customer(u) else set()
    seen, out = set(), []
    for p in people:
        taken = _busy(db, "s:" + p["id"], day)
        for local, utc in _open_starts(db, p["id"], svc.minutes, day):
            key = show(local)
            cells = set(_cells(utc, svc.minutes))
            if key in seen or cells & taken or cells & mine:
                continue
            seen.add(key)
            out.append({"start": key, "time": local.strftime("%H:%M"), "staff_id": p["id"], "staff_name": p["name"]})
    return {"timezone": zone_name(), "slots": sorted(out, key=lambda s: s["start"])}


# ── services, hours, time off (the staff) ──

class ServiceIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    minutes: int = Field(ge=5, le=480, multiple_of=5)
    place: str = Field("", max_length=300)
    active: bool = True


def _svc_out(s: SchedService) -> dict:
    return {"id": s.id, "name": s.name, "minutes": s.minutes, "place": s.place, "active": s.active}


@router.get("/services")
def services(all: bool = False, db: Session = Depends(get_db), u=Depends(get_current_user)):
    rows = db.query(SchedService)
    if not all or is_customer(u):
        rows = rows.filter(SchedService.active.is_(True))
    return [_svc_out(s) for s in rows.order_by(SchedService.name).limit(200).all()]


@router.post("/services", status_code=201)
def add_service(body: ServiceIn, db: Session = Depends(get_db), u=Depends(writer)):
    s = SchedService(name=body.name.strip(), minutes=body.minutes, place=body.place.strip(), active=body.active, created_by=_uid(u))
    db.add(s)
    db.commit()
    return _svc_out(s)


@router.put("/services/{sid}")
def edit_service(sid: int, body: ServiceIn, db: Session = Depends(get_db), u=Depends(writer)):
    s = db.query(SchedService).filter(SchedService.id == sid).first()
    if s is None:
        raise HTTPException(status_code=404, detail="Not found.")
    s.name, s.minutes, s.place, s.active = body.name.strip(), body.minutes, body.place.strip(), body.active
    db.commit()
    return _svc_out(s)


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(staff)):
    """The staff, for an admin choosing whose hours to set."""
    rows = [x for x in _users(db) if not is_customer(x)]
    if not is_admin(u):
        rows = [x for x in rows if _uid(x) == _uid(u)]
    return [{"id": _uid(x), "name": _name(x) or _uid(x)} for x in rows][:300]


@router.get("/customers")
def customers(q: str = Query("", max_length=80), limit: int = Query(20, ge=1, le=50),
              db: Session = Depends(get_db), u=Depends(writer)):
    """Who the staff can book for: name only, by search."""
    needle = q.strip().lower()
    out = [{"id": _uid(x), "name": _name(x) or _uid(x)} for x in _users(db) if is_customer(x)]
    return [c for c in out if not needle or needle in c["name"].lower()][:limit]


class HoursIn(BaseModel):
    staff_id: str = Field("", max_length=64)
    weekday: int = Field(ge=0, le=6)
    start: str = Field(pattern=_HHMM)
    end: str = Field(pattern=_HHMM)


def _on_grid(hhmm: str) -> bool:
    return int(hhmm[3:]) % CELL_MINUTES == 0


@router.get("/hours")
def hours(staff_id: str = Query("", max_length=64), db: Session = Depends(get_db), u=Depends(staff)):
    sid = str(staff_id or _uid(u))
    rows = db.query(SchedHours).filter(SchedHours.staff_id == sid).order_by(SchedHours.weekday, SchedHours.start).all()
    return [{"id": h.id, "staff_id": h.staff_id, "weekday": h.weekday, "start": h.start, "end": h.end} for h in rows]


@router.post("/hours", status_code=201)
def add_hours(body: HoursIn, db: Session = Depends(get_db), u=Depends(writer)):
    sid = _manage_own(u, body.staff_id)
    if body.end <= body.start or not _on_grid(body.start) or not _on_grid(body.end):
        raise HTTPException(status_code=422, detail="The end must be after the start, in steps of 5 minutes.")
    for h in db.query(SchedHours).filter(SchedHours.staff_id == sid, SchedHours.weekday == body.weekday).all():
        if h.start < body.end and h.end > body.start:
            raise HTTPException(status_code=409, detail="These hours overlap hours already set for that day.")
    h = SchedHours(staff_id=sid, weekday=body.weekday, start=body.start, end=body.end)
    db.add(h)
    db.commit()
    return {"id": h.id, "staff_id": sid, "weekday": h.weekday, "start": h.start, "end": h.end}


@router.delete("/hours/{hid}")
def remove_hours(hid: int, db: Session = Depends(get_db), u=Depends(writer)):
    h = db.query(SchedHours).filter(SchedHours.id == hid).first()
    if h is None:
        raise HTTPException(status_code=404, detail="Not found.")
    _manage_own(u, h.staff_id)
    db.delete(h)
    db.commit()
    return {"ok": True}


class TimeOffIn(BaseModel):
    staff_id: str = Field("", max_length=64)
    start: str = Field(max_length=16)
    end: str = Field(max_length=16)
    reason: str = Field("", max_length=300)


def _off_out(o: SchedTimeOff) -> dict:
    return {"id": o.id, "staff_id": o.staff_id, "start": show(to_local(o.start_at)), "end": show(to_local(o.end_at)), "reason": o.reason}


@router.get("/time-off")
def time_off(staff_id: str = Query("", max_length=64), db: Session = Depends(get_db), u=Depends(staff)):
    sid = str(staff_id or _uid(u))
    rows = db.query(SchedTimeOff).filter(SchedTimeOff.staff_id == sid, SchedTimeOff.end_at >= datetime.utcnow())
    return [_off_out(o) for o in rows.order_by(SchedTimeOff.start_at).limit(100).all()]


@router.post("/time-off", status_code=201)
def add_time_off(body: TimeOffIn, db: Session = Depends(get_db), u=Depends(writer)):
    sid = _manage_own(u, body.staff_id)
    a, b = parse_local(body.start), parse_local(body.end)
    a, b = (to_utc(a) if a else None), (to_utc(b) if b else None)
    if a is None or b is None or b <= a:
        raise HTTPException(status_code=422, detail="That time could not be read.")
    o = SchedTimeOff(staff_id=sid, start_at=a, end_at=b, reason=body.reason.strip())
    db.add(o)
    db.commit()
    # time off takes no visit away by itself: the staff are told which remain
    clashes = db.query(SchedBooking).filter(SchedBooking.staff_id == sid, SchedBooking.status == "booked",
                                            SchedBooking.start_at < b, SchedBooking.end_at > a).count()
    return {**_off_out(o), "clashes": clashes}


@router.delete("/time-off/{oid}")
def remove_time_off(oid: int, db: Session = Depends(get_db), u=Depends(writer)):
    o = db.query(SchedTimeOff).filter(SchedTimeOff.id == oid).first()
    if o is None:
        raise HTTPException(status_code=404, detail="Not found.")
    _manage_own(u, o.staff_id)
    db.delete(o)
    db.commit()
    return {"ok": True}


# ── bookings ──

def _sees_address(b: SchedBooking, u) -> bool:
    """The visit address: the person, the staff member making the visit, admins."""
    return u is not None and (_uid(u) in (b.customer_id, b.staff_id) or is_admin(u))


def _b_out(b: SchedBooking, u=None) -> dict:
    local, local_end = to_local(b.start_at), to_local(b.end_at)
    address = b.visit_address or ""
    sees = _sees_address(b, u)
    visitor = u is not None and _uid(u) == b.staff_id
    return {"id": b.id, "number": b.number, "customer_id": b.customer_id, "customer_name": b.customer_name,
            "staff_id": b.staff_id, "staff_name": b.staff_name, "service_id": b.service_id, "service_name": b.service_name,
            "minutes": b.minutes, "place": b.place, "start": show(local), "end": show(local_end),
            "date": local.date().isoformat(), "time": local.strftime("%H:%M"), "status": b.status,
            "cancel_reason": b.cancel_reason,
            "visit_address": address if sees else "", "address_hidden": bool(address) and not sees,
            "care_amount": b.care_amount, "care_unit": b.care_unit or "", "instructions": b.instructions or "",
            "checked_in": show(to_local(b.checked_in_at)) if b.checked_in_at else None,
            "checked_out": show(to_local(b.checked_out_at)) if b.checked_out_at else None,
            # N35 / N20: only the staff member making the visit
            "can_direct": bool(address) and visitor, "is_visitor": visitor}


class BookIn(BaseModel):
    service_id: int = Field(ge=1)
    staff_id: str = Field(min_length=1, max_length=64)
    start: str = Field(max_length=16)        # YYYY-MM-DDTHH:MM, the clinic's wall clock
    customer_id: str = Field("", max_length=64)   # the staff, booking for someone
    # a home visit (N33); ignored when the app's visits are not at home
    visit_address: str = Field("", max_length=500)
    care_amount: Optional[int] = Field(None, ge=1, le=365)
    care_unit: str = Field("", max_length=8)
    instructions: str = Field("", max_length=2000)
    save_address: bool = False                     # N34: keep it for next time
    address_label: str = Field("", max_length=80)


_CARE_MAX = {"hours": 24, "days": 90}


def _visit_details(body: BookIn) -> dict:
    """Where, how long and notes for a home visit, checked on the server."""
    if not HOME_VISITS:
        return {}
    address = " ".join(body.visit_address.split())
    if len(address) < 5:
        raise HTTPException(status_code=422, detail="Give the address for the visit.")
    unit = body.care_unit.strip().lower()
    if body.care_amount is not None or unit:
        if unit not in _CARE_MAX or body.care_amount is None or body.care_amount > _CARE_MAX[unit]:
            raise HTTPException(status_code=422, detail="Say how long the visit is: 1 to 24 hours or 1 to 90 days.")
    return {"visit_address": address, "care_amount": body.care_amount if unit else None, "care_unit": unit,
            "instructions": body.instructions.strip()}


def _keep_address(db, user_id: str, address: str, label: str) -> None:
    """N34: saved once, whatever the spacing; never past the limit."""
    mine = db.query(SchedAddress).filter(SchedAddress.user_id == user_id).all()
    if any(" ".join(a.address.split()).lower() == address.lower() for a in mine) or len(mine) >= MAX_ADDRESSES:
        return
    db.add(SchedAddress(user_id=user_id, label=label.strip()[:80], address=address))


def _check_slot(db, staff_id: str, minutes: int, start: str):
    """The slot again, on the server: inside hours, not in time off, not past, on the grid."""
    local = parse_local(start)
    if local is None:
        raise HTTPException(status_code=422, detail="That time could not be read.")
    if _user(db, staff_id) is None or not any(p["id"] == staff_id for p in _bookable_staff(db)):
        raise HTTPException(status_code=422, detail="Choose who the visit is with.")
    match = next((u for at, u in _open_starts(db, staff_id, minutes, local.date()) if at == local), None)
    if match is None:
        raise HTTPException(status_code=409, detail="That time is not open for booking.")
    return match


def _hold(db, b: SchedBooking):
    """Takes the person's and the staff member's time. Only one booking can: the unique key decides."""
    for owner in ("s:" + b.staff_id, "c:" + b.customer_id):
        for cell in _cells(b.start_at, b.minutes):
            db.add(SchedHold(owner=owner, cell_at=cell, booking_id=b.id))
    db.flush()


def _clash(db, customer_id: str, start_utc: datetime, minutes: int):
    db.rollback()
    if db.query(SchedHold).filter(SchedHold.owner == "c:" + customer_id,
                                  SchedHold.cell_at.in_(_cells(start_utc, minutes))).first():
        raise HTTPException(status_code=409, detail="You already have a visit at that time.")
    raise HTTPException(status_code=409, detail="That time was just taken. Choose another.")


def _visit(db, bid: int, u) -> SchedBooking:
    b = db.query(SchedBooking).filter(SchedBooking.id == bid).first()
    if b is None or (is_customer(u) and b.customer_id != _uid(u)):
        raise HTTPException(status_code=404, detail="Not found.")
    if not is_customer(u) and READ_ONLY_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}:
        raise HTTPException(status_code=403, detail="Read-only access")
    return b


@router.post("/bookings", status_code=201)
def book(body: BookIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    if is_customer(u):
        who = u                                   # a customer books for themselves, whatever was sent
    else:
        writer(u)
        who = _user(db, body.customer_id) if body.customer_id else None
        if who is None or not is_customer(who):
            raise HTTPException(status_code=422, detail="Choose who the visit is for.")
    svc = _service(db, body.service_id)
    who_id, minutes = _uid(who), svc.minutes
    details = _visit_details(body)
    start_utc = _check_slot(db, body.staff_id, minutes, body.start)
    try:
        b = SchedBooking(customer_id=who_id, customer_name=_name(who)[:200], staff_id=body.staff_id,
                         staff_name=_name(_user(db, body.staff_id))[:200], service_id=svc.id,
                         service_name=svc.name, minutes=minutes, place=svc.place, start_at=start_utc,
                         end_at=start_utc + timedelta(minutes=minutes), created_by=_uid(u), **details)
        db.add(b)
        db.flush()
        b.number = "AP-%05d" % b.id
        _hold(db, b)
        if details and body.save_address:
            _keep_address(db, who_id, details["visit_address"], body.address_label)
        if reminder_core is not None:
            reminder_core.plan(db, ref=f"booking:{b.id}", kind="visit", user_id=who_id, event_at=start_utc, label=svc.name)
        db.commit()
    except IntegrityError:
        _clash(db, who_id, start_utc, minutes)
    return _b_out(b, u)


@router.get("/bookings")
def bookings(from_: str = Query("", alias="from", max_length=10), to: str = Query("", max_length=10),
             staff_id: str = Query("", max_length=64), status: str = Query("", max_length=15),
             limit: int = Query(100, ge=1, le=300), offset: int = Query(0, ge=0),
             db: Session = Depends(get_db), u=Depends(get_current_user)):
    """A customer: their own, whatever was asked for. The staff: everyone's, or one person's.
    `from` and `to` are the clinic's days."""
    rows = db.query(SchedBooking)
    if is_customer(u):
        rows = rows.filter(SchedBooking.customer_id == _uid(u))
    elif staff_id:
        rows = rows.filter(SchedBooking.staff_id == str(staff_id))
    if from_:
        a = to_utc(datetime.combine(_day(from_), datetime.min.time()))
        rows = rows.filter(SchedBooking.start_at >= (a or datetime.combine(_day(from_), datetime.min.time())))
    if to:
        b = datetime.combine(_day(to), datetime.min.time()) + timedelta(days=1)
        rows = rows.filter(SchedBooking.start_at < (to_utc(b) or b))
    if status:
        rows = rows.filter(SchedBooking.status == status)
    total = rows.count()
    return {"total": total, "timezone": zone_name(),
            "items": [_b_out(b, u) for b in rows.order_by(SchedBooking.start_at).offset(offset).limit(limit).all()]}


@router.get("/upcoming")
def upcoming(limit: int = Query(5, ge=1, le=20), db: Session = Depends(get_db), u=Depends(get_current_user)):
    """My next visits, for My Home."""
    rows = (db.query(SchedBooking).filter(SchedBooking.customer_id == _uid(u), SchedBooking.status == "booked",
                                          SchedBooking.start_at >= datetime.utcnow())
            .order_by(SchedBooking.start_at).limit(limit).all())
    return [_b_out(b, u) for b in rows]


class MoveIn(BaseModel):
    staff_id: str = Field(min_length=1, max_length=64)
    start: str = Field(max_length=16)


@router.post("/bookings/{bid}/move")
def move(bid: int, body: MoveIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """A new time, or the old one stays: the swap is one transaction."""
    b = _visit(db, bid, u)
    if b.status != "booked" or b.start_at <= datetime.utcnow():
        raise HTTPException(status_code=409, detail="This visit can no longer be changed.")
    customer_id, minutes = b.customer_id, b.minutes
    start_utc = _check_slot(db, body.staff_id, minutes, body.start)
    try:
        db.query(SchedHold).filter(SchedHold.booking_id == b.id).delete(synchronize_session=False)
        b.staff_id, b.staff_name = body.staff_id, _name(_user(db, body.staff_id))[:200]
        b.start_at, b.end_at = start_utc, start_utc + timedelta(minutes=minutes)
        db.flush()
        _hold(db, b)
        if reminder_core is not None:
            reminder_core.move(db, ref=f"booking:{b.id}", event_at=start_utc)
        db.commit()
    except IntegrityError:
        _clash(db, customer_id, start_utc, minutes)
    return _b_out(b, u)


class CancelIn(BaseModel):
    reason: str = Field("", max_length=500)


@router.post("/bookings/{bid}/cancel")
def cancel(bid: int, body: CancelIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    b = _visit(db, bid, u)
    if b.status != "booked" or (is_customer(u) and b.start_at <= datetime.utcnow()):
        raise HTTPException(status_code=409, detail="This visit can no longer be changed.")
    b.status, b.cancel_reason = "cancelled", body.reason.strip()
    db.query(SchedHold).filter(SchedHold.booking_id == b.id).delete(synchronize_session=False)
    if reminder_core is not None:
        reminder_core.cancel(db, ref=f"booking:{b.id}", reason="The visit was cancelled.")
    db.commit()
    return _b_out(b, u)


class StatusIn(BaseModel):
    status: Literal["completed", "no_show"]


@router.post("/bookings/{bid}/status")
def set_status(bid: int, body: StatusIn, db: Session = Depends(get_db), u=Depends(writer)):
    b = _visit(db, bid, u)
    if b.status != "booked":
        raise HTTPException(status_code=409, detail="This visit can no longer be changed.")
    b.status = body.status
    if reminder_core is not None:
        reminder_core.cancel(db, ref=f"booking:{b.id}", reason="The visit is over.")
    db.commit()
    return _b_out(b, u)


# ── N20: the staff member making a home visit checks in and out ──

def _my_visit(db, bid: int, u) -> SchedBooking:
    b = _visit(db, bid, u)
    if b.staff_id != _uid(u):
        raise HTTPException(status_code=403, detail="Only the person making the visit can check in or out.")
    if b.status != "booked":
        raise HTTPException(status_code=409, detail="This visit can no longer be changed.")
    return b


@router.post("/bookings/{bid}/check-in")
def check_in(bid: int, db: Session = Depends(get_db), u=Depends(writer)):
    b = _my_visit(db, bid, u)
    if b.checked_in_at is not None:
        raise HTTPException(status_code=409, detail="You have already checked in.")
    if datetime.utcnow() < b.start_at - CHECK_IN_EARLY:
        raise HTTPException(status_code=409, detail="It is too early to check in.")
    b.checked_in_at = datetime.utcnow()
    db.commit()
    return _b_out(b, u)


@router.post("/bookings/{bid}/check-out")
def check_out(bid: int, db: Session = Depends(get_db), u=Depends(writer)):
    """Leaving completes the visit."""
    b = _my_visit(db, bid, u)
    if b.checked_in_at is None:
        raise HTTPException(status_code=409, detail="Check in first.")
    b.checked_out_at, b.status = datetime.utcnow(), "completed"
    if reminder_core is not None:
        reminder_core.cancel(db, ref=f"booking:{b.id}", reason="The visit is over.")
    db.commit()
    return _b_out(b, u)


# ── N34: a person's own saved addresses ──

class AddressIn(BaseModel):
    label: str = Field("", max_length=80)
    address: str = Field(min_length=5, max_length=500)


def _a_out(a: SchedAddress) -> dict:
    return {"id": a.id, "label": a.label or "", "address": a.address}


def _address_owner(db, u, customer_id: str) -> str:
    """Your own. Staff reach a customer's saved addresses only with the same
    rule as a visit address (_sees_address): admins, or a staff member who has
    a visit with that customer. Anyone else gets 404, as if there were none,
    and can still type the address for a new booking."""
    if customer_id and not is_customer(u):
        writer(u)
        who = _user(db, customer_id)
        if who is None or not is_customer(who):
            raise HTTPException(status_code=404, detail="Not found.")
        if not is_admin(u) and db.query(SchedBooking).filter(SchedBooking.customer_id == str(customer_id),
                                                             SchedBooking.staff_id == _uid(u)).first() is None:
            raise HTTPException(status_code=404, detail="Not found.")
        return str(customer_id)
    return _uid(u)


@router.get("/addresses")
def addresses(customer_id: str = Query("", max_length=64), db: Session = Depends(get_db), u=Depends(get_current_user)):
    owner = _address_owner(db, u, customer_id)
    return [_a_out(a) for a in db.query(SchedAddress).filter(SchedAddress.user_id == owner).order_by(SchedAddress.id).all()]


@router.post("/addresses", status_code=201)
def add_address(body: AddressIn, customer_id: str = Query("", max_length=64), db: Session = Depends(get_db),
                u=Depends(get_current_user)):
    owner = _address_owner(db, u, customer_id)
    if db.query(SchedAddress).filter(SchedAddress.user_id == owner).count() >= MAX_ADDRESSES:
        raise HTTPException(status_code=409, detail="You can keep up to 20 addresses.")
    a = SchedAddress(user_id=owner, label=body.label.strip(), address=" ".join(body.address.split()))
    db.add(a)
    db.commit()
    db.refresh(a)
    return _a_out(a)


def _own_address(db, aid: int, u) -> SchedAddress:
    a = db.query(SchedAddress).filter(SchedAddress.id == aid).first()
    if a is None or a.user_id != _uid(u):
        raise HTTPException(status_code=404, detail="Not found.")
    return a


@router.put("/addresses/{aid}")
def edit_address(aid: int, body: AddressIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    a = _own_address(db, aid, u)
    a.label, a.address = body.label.strip(), " ".join(body.address.split())
    db.commit()
    return _a_out(a)


@router.delete("/addresses/{aid}")
def remove_address(aid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Booked visits keep the address they were booked with."""
    db.delete(_own_address(db, aid, u))
    db.commit()
    return {"ok": True}
