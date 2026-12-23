"""Imaging: studies, images (DICOM stored for download), staff add, the person reads their own."""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.imaging import IwImage, IwStudy

router = APIRouter(tags=["Imaging"])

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

MAX_BYTES = 15 * 1024 * 1024
MAX_IMAGES = 60
DICOM = "application/dicom"


def _mime(data: bytes):
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if len(data) > 132 and data[128:132] == b"DICM":
        return DICOM
    return None


def _i_out(i: IwImage) -> dict:
    return {"id": i.id, "label": i.label, "filename": i.filename, "mime": i.mime, "size": i.size,
            "viewable": i.mime != DICOM, "created_at": _iso(i.created_at)}


def _out(db, s: IwStudy, staff: bool) -> dict:
    imgs = db.query(IwImage).filter(IwImage.study_id == s.id).order_by(IwImage.id).all()
    d = {"id": s.id, "modality": s.modality, "body_part": s.body_part,
         "study_date": s.study_date.isoformat() if s.study_date else None, "report": s.report or "",
         "images": [_i_out(i) for i in imgs], "created_at": _iso(s.created_at)}
    if staff:
        d.update(person_id=s.person_id, person_name=s.person_name, added_by_name=s.added_by_name)
    return d


def _study(db, sid: int, u) -> IwStudy:
    s = db.query(IwStudy).filter(IwStudy.id == sid).first()
    if s is None or not (is_staff(u) or (_is_customer(u) and s.person_id == _uid(u))):
        raise HTTPException(status_code=404, detail="Not found.")
    return s


@router.get("/people")
def people(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    return _people(db, q)


@router.get("/studies")
def studies(person_id: str = Query("", max_length=64), q: str = Query("", max_length=80),
            db: Session = Depends(get_db), u=Depends(staff_only)):
    rows = db.query(IwStudy)
    if person_id:
        rows = rows.filter(IwStudy.person_id == person_id)
    rows = rows.order_by(IwStudy.study_date.is_(None), IwStudy.study_date.desc(), IwStudy.id.desc()).limit(200).all()
    if q.strip():
        k = q.strip().lower()
        rows = [s for s in rows if k in (s.person_name + " " + s.modality + " " + s.body_part).lower()]
    return [_out(db, s, True) for s in rows]


class StudyIn(BaseModel):
    person_id: str = Field(min_length=1, max_length=64)
    modality: str = Field("", max_length=30)
    body_part: str = Field("", max_length=80)
    study_date: Optional[date] = None
    report: str = Field("", max_length=10000)


@router.post("/studies", status_code=201)
def add_study(body: StudyIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    who = _person(db, body.person_id)
    if who is None:
        raise HTTPException(status_code=422, detail="Choose the person.")
    s = IwStudy(person_id=_uid(who), person_name=_name(who)[:200], modality=body.modality.strip(),
                body_part=body.body_part.strip(), study_date=body.study_date, report=body.report.strip(),
                added_by_name=_name(u)[:200])
    db.add(s)
    db.commit()
    return _out(db, s, True)


class StudyEdit(BaseModel):
    modality: str = Field("", max_length=30)
    body_part: str = Field("", max_length=80)
    study_date: Optional[date] = None
    report: str = Field("", max_length=10000)


@router.put("/studies/{sid}")
def edit_study(sid: int, body: StudyEdit, db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = _study(db, sid, u)
    s.modality, s.body_part, s.study_date, s.report = body.modality.strip(), body.body_part.strip(), body.study_date, body.report.strip()
    db.commit()
    return _out(db, s, True)


@router.post("/studies/{sid}/images", status_code=201)
async def add_image(sid: int, file: UploadFile = File(...), label: str = Form("", max_length=120),
                    db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = _study(db, sid, u)
    if db.query(IwImage).filter(IwImage.study_id == s.id).count() >= MAX_IMAGES:
        raise HTTPException(status_code=409, detail="This study has the most images it can hold.")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="The file is too large.")
    mime = _mime(data)
    if mime is None:
        raise HTTPException(status_code=415, detail="Only JPEG, PNG, WebP or DICOM files.")
    i = IwImage(study_id=s.id, label=label.strip()[:120], filename=(file.filename or "image")[:200], mime=mime,
                size=len(data), data=data)
    db.add(i)
    db.commit()
    return _i_out(i)


@router.delete("/images/{iid}")
def remove_image(iid: int, db: Session = Depends(get_db), u=Depends(staff_writer)):
    i = db.query(IwImage).filter(IwImage.id == iid).first()
    if i is None:
        raise HTTPException(status_code=404, detail="Not found.")
    db.delete(i)
    db.commit()
    return {"ok": True}


@router.get("/images/{iid}/file")
def image_file(iid: int, download: bool = False, db: Session = Depends(get_db), u=Depends(get_current_user)):
    i = db.query(IwImage).filter(IwImage.id == iid).first()
    if i is None:
        raise HTTPException(status_code=404, detail="Not found.")
    _study(db, i.study_id, u)
    name = (i.filename or "image").replace('"', "")
    how = "attachment" if download or i.mime == DICOM else "inline"
    return Response(content=i.data, media_type=i.mime,
                    headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                             "Content-Disposition": '%s; filename="%s"' % (how, name)})


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(get_current_user)):
    if not _is_customer(u):
        raise HTTPException(status_code=403, detail="These are a person's own scans.")
    rows = (db.query(IwStudy).filter(IwStudy.person_id == _uid(u))
            .order_by(IwStudy.study_date.is_(None), IwStudy.study_date.desc(), IwStudy.id.desc()).limit(100).all())
    return [_out(db, s, False) for s in rows]
