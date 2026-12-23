"""Tooth chart: each tooth's entries over time, by FDI number. Entries are never edited."""
import re
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.toothchart import TcCondition, TcEntry

router = APIRouter(tags=["Tooth chart"])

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

# plain starting conditions (code, colour); the clinic renames, recolours, adds or hides them
START = [("caries", "#e53935"), ("filling", "#1e88e5"), ("crown", "#f9a825"), ("root_canal", "#8e24aa"),
         ("implant", "#00897b"), ("extraction_planned", "#fb8c00"), ("missing", "#9e9e9e")]
PERMANENT = {"%d%d" % (q, n) for q in (1, 2, 3, 4) for n in range(1, 9)}
PRIMARY = {"%d%d" % (q, n) for q in (5, 6, 7, 8) for n in range(1, 6)}
SURFACES = "MODBL"
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def _today() -> date:
    return datetime.utcnow().date()


def _conditions(db, all_: bool = False) -> list:
    if db.query(TcCondition).count() == 0:
        for i, (code, color) in enumerate(START):
            db.add(TcCondition(code=code, name="", color=color, position=i))
        db.commit()
    q = db.query(TcCondition)
    if not all_:
        q = q.filter(TcCondition.active.is_(True))
    return q.order_by(TcCondition.position, TcCondition.id).all()


def _cond_out(c: TcCondition) -> dict:
    return {"id": c.id, "code": c.code or "", "name": c.name or "", "color": c.color, "active": c.active}


def _entry_out(e: TcEntry, conds: dict) -> dict:
    c = conds.get(e.condition_id)
    return {"id": e.id, "tooth": e.tooth, "condition_id": e.condition_id, "code": e.cond_code or "",
            "name": e.cond_name or "", "color": c.color if c is not None else e.color, "surfaces": e.surfaces or "",
            "note": e.note or "", "done_on": e.done_on.isoformat(), "recorded_by_name": e.recorded_by_name or "",
            "created_at": _iso(e.created_at), "voided": e.voided, "void_reason": e.void_reason or "",
            "voided_by_name": e.voided_by_name or "", "voided_at": _iso(e.voided_at)}


def _who(db, pid, u):
    """The person whose chart this is, if the caller may see it: staff anyone; a person only themselves."""
    who = _person(db, pid)
    if who is None or not (is_staff(u) or (_is_customer(u) and str(pid) == _uid(u))):
        raise HTTPException(status_code=404, detail="Not found.")
    return who


def _chart(db, who, u) -> dict:
    conds = {c.id: c for c in _conditions(db, all_=True)}
    rows = (db.query(TcEntry).filter(TcEntry.person_id == _uid(who))
            .order_by(TcEntry.done_on.desc(), TcEntry.id.desc()).all())
    latest = {}
    for e in rows:
        if not e.voided and e.tooth not in latest:
            latest[e.tooth] = e.id
    return {"person": {"id": _uid(who), "name": _name(who)}, "entries": [_entry_out(e, conds) for e in rows],
            "latest": latest, "can_record": can_change(u)}


@router.get("/conditions")
def conditions(all: bool = False, db: Session = Depends(get_db), u=Depends(get_current_user)):
    return [_cond_out(c) for c in _conditions(db, all_=bool(all and is_staff(u)))]


class ConditionIn(BaseModel):
    name: str = Field("", max_length=80)
    color: str = Field(min_length=7, max_length=7)
    active: bool = True


def _color(v: str) -> str:
    if not _HEX.match(v or ""):
        raise HTTPException(status_code=422, detail="Choose a colour.")
    return v.lower()


@router.post("/conditions", status_code=201)
def add_condition(body: ConditionIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    last = _conditions(db, all_=True)
    c = TcCondition(code="", name=_clean(body.name, "Name"), color=_color(body.color), active=body.active,
                    position=max((x.position for x in last), default=0) + 1)
    db.add(c)
    db.commit()
    return _cond_out(c)


@router.put("/conditions/{cid}")
def edit_condition(cid: int, body: ConditionIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    c = db.query(TcCondition).filter(TcCondition.id == cid).first()
    if c is None:
        raise HTTPException(status_code=404, detail="Not found.")
    name = body.name.strip()
    if not name and not c.code:
        raise HTTPException(status_code=422, detail="Name cannot be empty.")
    c.name, c.color, c.active = name, _color(body.color), body.active
    db.commit()
    return _cond_out(c)


@router.get("/people")
def people(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    return _people(db, q, limit=200)


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(get_current_user)):
    if not _is_customer(u):
        raise HTTPException(status_code=403, detail="This is a person's own chart.")
    return _chart(db, _who(db, _uid(u), u), u)


@router.get("/for/{pid}")
def chart(pid: str, db: Session = Depends(get_db), u=Depends(get_current_user)):
    return _chart(db, _who(db, pid, u), u)


class EntryIn(BaseModel):
    tooth: str = Field(min_length=2, max_length=2)
    condition_id: int
    surfaces: str = Field("", max_length=5)
    note: str = Field("", max_length=1000)
    done_on: date


@router.post("/for/{pid}/entries", status_code=201)
def record(pid: str, body: EntryIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    who = _who(db, pid, u)
    if body.tooth not in PERMANENT | PRIMARY:
        raise HTTPException(status_code=422, detail="Choose a tooth.")
    c = db.query(TcCondition).filter(TcCondition.id == body.condition_id, TcCondition.active.is_(True)).first()
    if c is None:
        raise HTTPException(status_code=422, detail="Choose a condition from the list.")
    marks = body.surfaces.strip().upper()
    if any(s not in SURFACES for s in marks):
        raise HTTPException(status_code=422, detail="Surfaces are M, O, D, B or L.")
    if body.done_on > _today():
        raise HTTPException(status_code=422, detail="The day cannot be in the future.")
    db.add(TcEntry(person_id=_uid(who), tooth=body.tooth, condition_id=c.id, cond_code=c.code or "",
                   cond_name=c.name or "", color=c.color, surfaces="".join(s for s in SURFACES if s in marks),
                   note=body.note.strip(), done_on=body.done_on, recorded_by=_uid(u), recorded_by_name=_name(u)[:200]))
    db.commit()
    return _chart(db, who, u)


class VoidIn(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


@router.post("/entries/{eid}/void")
def void(eid: int, body: VoidIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    """A wrong entry is marked entered in error, with a reason; it is never erased or changed."""
    e = db.query(TcEntry).filter(TcEntry.id == eid, TcEntry.voided.is_(False)).first()
    if e is None:
        raise HTTPException(status_code=404, detail="Not found.")
    who = _who(db, e.person_id, u)
    e.voided, e.void_reason = True, _clean(body.reason, "Reason")
    e.voided_by_name, e.voided_at = _name(u)[:200], datetime.utcnow()
    db.commit()
    return _chart(db, who, u)
