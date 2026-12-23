"""Care plans: goals written by the care team, seen and checked in on by the person."""
from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.careplan import CareGoal, GoalCheckin

try:    # B3: a goal can follow a progress measure
    from models.progress import ProgressEntry, ProgressMeasure
    from routers.progress import _seed as _seed_measures    # the idea's measures exist from the first request
except Exception:   # this app tracks no measures
    ProgressEntry = ProgressMeasure = _seed_measures = None

router = APIRouter(tags=["Care plans"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
CARE_ROLES = ["admin", "clinic_administrator", "clinician", "dental_assistant", "dental_surgeon", "dentist", "doctor", "nurse", "orthodontist"]      # the brief's roles that reach health records
NEXT = {"open": {"met", "stopped"}, "met": {"open"}, "stopped": {"open"}}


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


def care(u=Depends(get_current_user)):
    if is_customer(u) or _norm(_get(u, "role")) not in {_norm(r) for r in CARE_ROLES}:
        raise HTTPException(status_code=403, detail="Only the care team can do that.")
    return u


def writer(u=Depends(care)):
    if READ_ONLY_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}:
        raise HTTPException(status_code=403, detail="Read-only access")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None


def _people(db):
    try:
        from models.user import User
    except Exception:
        return {}
    return {str(x.id): x for x in db.query(User).all() if is_customer(x)}


def _progress(db, g: CareGoal) -> Optional[dict]:
    """How far the person's own values have come, from their first to the target."""
    if ProgressEntry is None or not g.measure_key:
        return None
    m = db.query(ProgressMeasure).filter(ProgressMeasure.key == g.measure_key).first()
    if m is None:
        return None
    q = db.query(ProgressEntry).filter(ProgressEntry.person_id == g.person_id, ProgressEntry.measure_key == g.measure_key)
    first = q.order_by(ProgressEntry.at.asc(), ProgressEntry.id.asc()).first()
    latest = q.order_by(ProgressEntry.at.desc(), ProgressEntry.id.desc()).first()
    pct = None
    if first and latest and g.target_value is not None and g.target_value != first.value:
        pct = round(max(0.0, min(1.0, (latest.value - first.value) / (g.target_value - first.value))) * 100)
    return {"key": m.key, "label": m.label, "i18n": m.i18n, "unit": m.unit, "first": first.value if first else None,
            "latest": latest.value if latest else None, "target": g.target_value, "percent": pct}


def _out(db, g: CareGoal) -> dict:
    rows = db.query(GoalCheckin).filter(GoalCheckin.goal_id == g.id).order_by(GoalCheckin.on_date.desc()).limit(30).all()
    return {"id": g.id, "person_id": g.person_id, "title": g.title, "details": g.details,
            "target_date": g.target_date.isoformat(), "status": g.status, "measure_key": g.measure_key,
            "target_value": g.target_value, "created_by_name": g.created_by_name, "closed_by_name": g.closed_by_name,
            "closed_at": _iso(g.closed_at), "progress": _progress(db, g),
            "checkins": [{"on_date": c.on_date.isoformat(), "done": c.done, "note": c.note} for c in rows]}


def _goal(db, gid: int) -> CareGoal:
    g = db.query(CareGoal).filter(CareGoal.id == gid).first()
    if g is None:
        raise HTTPException(status_code=404, detail="No such goal")
    return g


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(care)):
    return sorted(({"id": k, "name": _name(p) or k} for k, p in _people(db).items()), key=lambda x: x["name"])


@router.get("/goals")
def goals(person_id: str = Query("", max_length=64), limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0),
          db: Session = Depends(get_db), u=Depends(get_current_user)):
    """A person's own plan; the care team's for the person they ask for."""
    q = db.query(CareGoal)
    if is_customer(u):
        if person_id and person_id != _uid(u):
            raise HTTPException(status_code=403, detail="This plan is not yours")
        q = q.filter(CareGoal.person_id == _uid(u))
    else:
        care(u)
        if person_id:
            q = q.filter(CareGoal.person_id == person_id)
    total = q.count()
    rows = q.order_by(CareGoal.status.desc(), CareGoal.target_date.asc(), CareGoal.id.asc()).offset(offset).limit(limit).all()
    return {"total": total, "items": [_out(db, g) for g in rows]}


class GoalIn(BaseModel):
    person_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=2, max_length=200)
    details: str = Field("", max_length=2000)
    target_date: date
    measure_key: str = Field("", max_length=48)
    target_value: Optional[float] = None


def _check_link(db, body: GoalIn) -> None:
    if body.target_value is not None and not body.measure_key:
        raise HTTPException(status_code=422, detail="A target value needs a measure")
    if not body.measure_key:
        return
    if _seed_measures is not None:
        _seed_measures(db)
    m = db.query(ProgressMeasure).filter(ProgressMeasure.key == body.measure_key).first() if ProgressMeasure is not None else None
    if m is None:
        raise HTTPException(status_code=422, detail="That measure is not recorded here")
    if body.target_value is not None and not (m.low <= body.target_value <= m.high):
        raise HTTPException(status_code=422, detail="The target is outside this measure's range")


@router.post("/goals", status_code=201)
def add_goal(body: GoalIn, db: Session = Depends(get_db), u=Depends(writer)):
    if body.person_id not in _people(db):
        raise HTTPException(status_code=422, detail="Choose whose goal this is")
    _check_link(db, body)
    g = CareGoal(person_id=body.person_id, title=body.title.strip(), details=body.details.strip(), target_date=body.target_date,
                 measure_key=body.measure_key, target_value=body.target_value, created_by=_uid(u), created_by_name=_name(u)[:200])
    db.add(g)
    db.commit()
    return _out(db, g)


@router.put("/goals/{gid}")
def edit_goal(gid: int, body: GoalIn, db: Session = Depends(get_db), u=Depends(writer)):
    g = _goal(db, gid)
    if body.person_id != g.person_id:
        raise HTTPException(status_code=422, detail="A goal stays with its person")
    _check_link(db, body)
    g.title, g.details, g.target_date = body.title.strip(), body.details.strip(), body.target_date
    g.measure_key, g.target_value = body.measure_key, body.target_value
    db.commit()
    return _out(db, g)


class StatusIn(BaseModel):
    status: Literal["open", "met", "stopped"]


@router.post("/goals/{gid}/status")
def set_status(gid: int, body: StatusIn, db: Session = Depends(get_db), u=Depends(writer)):
    g = _goal(db, gid)
    if body.status not in NEXT.get(g.status, set()):
        raise HTTPException(status_code=409, detail="A goal cannot move that way")
    g.status = body.status
    g.closed_at, g.closed_by_name = (None, "") if body.status == "open" else (datetime.utcnow(), _name(u)[:200])
    db.commit()
    return _out(db, g)


class CheckinIn(BaseModel):
    on_date: date
    done: bool = True
    note: str = Field("", max_length=500)


@router.post("/goals/{gid}/checkins", status_code=201)
def check_in(gid: int, body: CheckinIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """The person's own check-in. One per goal and day; a second replaces the first."""
    g = _goal(db, gid)
    if g.person_id != _uid(u):
        raise HTTPException(status_code=403, detail="This goal is not yours")
    if g.status != "open":
        raise HTTPException(status_code=409, detail="This goal is closed")
    # the browser's own day, which may be a day ahead of the server's in another zone
    if body.on_date > date.today() + timedelta(days=1):
        raise HTTPException(status_code=422, detail="A check-in cannot be in the future")
    c = db.query(GoalCheckin).filter(GoalCheckin.goal_id == g.id, GoalCheckin.on_date == body.on_date).first()
    if c is None:
        c = GoalCheckin(goal_id=g.id, person_id=g.person_id, on_date=body.on_date)
        db.add(c)
    c.done, c.note = body.done, body.note.strip()
    db.commit()
    return _out(db, g)
