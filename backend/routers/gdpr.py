"""Privacy rights: the notice, consent, a copy of your data, deletion requests,
and where the law gives them (India's DPDP Act) grievances and a nominee.

Built for: UK GDPR, GDPR. Building these screens does not by itself make an app
compliant with any law — registration, a data-protection officer, transfer
rules and breach reporting stay with the organisation running it.
"""
import json
import re
import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import Integer
from sqlalchemy.orm import Session

# FIXME: Module 'auth' not found
from auth import get_current_user
# FIXME: Module 'database' not found
from database import Base, get_db
from models.consent import ConsentRecord, PrivacyRequest

router = APIRouter(tags=["Privacy rights"])

NOTICE = json.loads(r'''{"laws": [{"id": "uk_gdpr", "name": "UK GDPR and the Data Protection Act 2018", "short": "UK GDPR", "regulator": "Information Commissioner's Office (ICO)", "deadline": "one month"}, {"id": "gdpr", "name": "General Data Protection Regulation", "short": "GDPR", "regulator": null, "deadline": "one month"}], "rights": [{"id": "access", "text": "You can get a copy of the personal data kept about you."}, {"id": "portability", "text": "You can receive it in a format you can take elsewhere."}, {"id": "correction", "text": "You can have inaccurate data corrected."}, {"id": "deletion", "text": "You can ask for your data to be deleted."}, {"id": "objection", "text": "You can object to some uses of your data."}, {"id": "withdraw_consent", "text": "You can withdraw consent you have given."}], "deadline_days": 30, "verified": false}''')
DEADLINE_DAYS = NOTICE.get("deadline_days")

# Columns that say a record belongs to an account.
LINK_COLUMNS = ("user_id", "owner_id", "created_by", "account_id", "patient_user_id", "client_user_id")
# Never in an export: they are credentials, not personal data.
SECRET = re.compile(r"password|hash|token|secret|otp|mfa|api_key", re.I)
OWN_TABLES = {"consent_records", "privacy_requests"}


def _uid(user) -> str:
    return str(getattr(user, "id", None) if not isinstance(user, dict) else user.get("id"))


def _is_admin(user) -> bool:
    role = str((user.get("role") if isinstance(user, dict) else getattr(user, "role", "")) or "").lower()
    return "admin" in role


def require_admin(current_user=Depends(get_current_user)):
    if not _is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admins only")
    return current_user


def _plain(value):
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return str(value)


def _row(mapping) -> dict:
    return {k: _plain(v) for k, v in dict(mapping).items() if not SECRET.search(str(k))}


@router.get("/notice")
def privacy_notice():
    """Which law this app is built for, the rights it gives, and the deadline."""
    return NOTICE


class ConsentIn(BaseModel):
    consent_type: str
    granted: bool
    purpose: Optional[str] = None


@router.get("/consents")
def my_consents(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rows = db.query(ConsentRecord).filter(ConsentRecord.user_id == _uid(current_user)).all()
    return [{"consent_type": r.consent_type, "granted": r.granted,
             "granted_at": _plain(r.granted_at), "revoked_at": _plain(r.revoked_at)} for r in rows]


@router.post("/consents")
def set_consent(data: ConsentIn, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    uid = _uid(current_user)
    rec = db.query(ConsentRecord).filter(ConsentRecord.user_id == uid,
                                         ConsentRecord.consent_type == data.consent_type).first()
    now = datetime.utcnow()
    if rec is None:
        rec = ConsentRecord(user_id=uid, consent_type=data.consent_type, purpose=data.purpose)
        db.add(rec)
    rec.granted = data.granted
    rec.granted_at, rec.revoked_at = (now, None) if data.granted else (rec.granted_at, now)
    db.commit()
    return {"consent_type": rec.consent_type, "granted": rec.granted}


@router.get("/export")
def export_my_data(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """A copy of the data kept about the person asking — and nobody else."""
    uid = _uid(current_user)
    profile = {}
    try:
        from sqlalchemy import inspect as _inspect
        profile = {a.key: _plain(getattr(current_user, a.key, None))
                   for a in _inspect(current_user).mapper.column_attrs if not SECRET.search(a.key)}
    except Exception:  # a dict-shaped user from a token
        profile = _row(current_user) if isinstance(current_user, dict) else {"id": uid}
    records = {}
    for table in Base.metadata.sorted_tables:
        if table.name in OWN_TABLES or table.name == "users":
            continue
        for col in LINK_COLUMNS:
            if col not in table.c:
                continue
            column = table.c[col]
            value = int(uid) if isinstance(column.type, Integer) and uid.isdigit() else uid
            rows = db.execute(table.select().where(column == value).limit(1000)).mappings().all()
            if rows:
                records.setdefault(table.name, []).extend(_row(r) for r in rows)
    consents = db.query(ConsentRecord).filter(ConsentRecord.user_id == uid).all()
    requests = db.query(PrivacyRequest).filter(PrivacyRequest.user_id == uid).all()
    body = {
        "exported_at": datetime.utcnow().isoformat(),
        "profile": profile,
        "records": records,
        "consents": [{"type": c.consent_type, "granted": c.granted} for c in consents],
        "privacy_requests": [{"kind": r.kind, "status": r.status, "requested_at": _plain(r.requested_at)}
                             for r in requests],
    }
    return Response(content=json.dumps(body, indent=2, ensure_ascii=False), media_type="application/json",
                    headers={"Content-Disposition": "attachment; filename=my-data.json"})


class DeletionIn(BaseModel):
    reason: Optional[str] = None


def _out(r: PrivacyRequest) -> dict:
    return {"id": r.id, "user_id": r.user_id, "kind": r.kind, "status": r.status, "reason": r.reason,
            "requested_at": _plain(r.requested_at), "due_at": _plain(r.due_at),
            "completed_at": _plain(r.completed_at), "staff_note": r.staff_note}


@router.post("/deletion-request")
def request_deletion(data: DeletionIn = DeletionIn(), db: Session = Depends(get_db),
                     current_user=Depends(get_current_user)):
    """Records the request. Nothing is deleted here: staff complete it."""
    uid = _uid(current_user)
    open_one = db.query(PrivacyRequest).filter(PrivacyRequest.user_id == uid, PrivacyRequest.kind == "deletion",
                                               PrivacyRequest.status == "pending").first()
    if open_one:
        raise HTTPException(status_code=409, detail="A deletion request is already open")
    now = datetime.utcnow()
    req = PrivacyRequest(user_id=uid, kind="deletion", reason=data.reason, requested_at=now,
                         due_at=now + timedelta(days=DEADLINE_DAYS) if DEADLINE_DAYS else None)
    db.add(req)
    db.commit()
    db.refresh(req)
    return _out(req)


class RightIn(BaseModel):
    kind: str
    details: str


# Requests a person writes in their own words, where the law gives the right
# (privacy_laws: DPDP s.13 grievance, s.14 nominee). Staff answer them with a
# note; answering one never touches the account.
WRITTEN_RIGHTS = {"grievance": "grievance", "nominate": "nominee"}


@router.post("/request")
def request_right(data: RightIn, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    given = {r.get("id") for r in NOTICE.get("rights") or []}
    kind = WRITTEN_RIGHTS.get(data.kind) or (data.kind if data.kind in WRITTEN_RIGHTS.values() else None)
    right = next((r for r, k in WRITTEN_RIGHTS.items() if k == kind), None)
    if kind is None or right not in given:
        raise HTTPException(status_code=404, detail="This app does not take that kind of request")
    details = (data.details or "").strip()
    if not details:
        raise HTTPException(status_code=422, detail="Say what the request is about")
    if len(details) > 4000:
        raise HTTPException(status_code=422, detail="That is too long")
    now = datetime.utcnow()
    req = PrivacyRequest(user_id=_uid(current_user), kind=kind, reason=details, requested_at=now,
                         due_at=now + timedelta(days=DEADLINE_DAYS) if DEADLINE_DAYS else None)
    db.add(req)
    db.commit()
    db.refresh(req)
    return _out(req)


@router.get("/requests/mine")
def my_requests(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rows = db.query(PrivacyRequest).filter(PrivacyRequest.user_id == _uid(current_user)) \
        .order_by(PrivacyRequest.requested_at.desc()).all()
    return [_out(r) for r in rows]


@router.get("/requests")
def all_requests(db: Session = Depends(get_db), admin=Depends(require_admin)):
    rows = db.query(PrivacyRequest).order_by(PrivacyRequest.requested_at.desc()).all()
    return [_out(r) for r in rows]


class DecisionIn(BaseModel):
    note: Optional[str] = None


def _user_model():
    for path in ("models.user", "models"):
        try:
            mod = __import__(path, fromlist=["User"])
            return getattr(mod, "User")
        except Exception:
            continue
    return None


@router.post("/requests/{request_id}/complete")
def complete_request(request_id: int, data: DecisionIn = DecisionIn(), db: Session = Depends(get_db),
                     admin=Depends(require_admin)):
    """Close the account and remove the personal details on it.

    Records linked to the account (visits, notes, invoices) are not deleted
    here: a health or tax law may require them to be kept. Staff decide, and
    the note says what was done."""
    req = db.query(PrivacyRequest).filter(PrivacyRequest.id == request_id).first()
    if req is None:
        raise HTTPException(status_code=404, detail="No such request")
    if req.status != "pending":
        raise HTTPException(status_code=409, detail="This request has already been answered")
    # Only a deletion request closes the account. A grievance or a nominee is
    # answered with a note, and answering it must never remove anyone's data.
    if req.kind != "deletion":
        if not (data.note or "").strip():
            raise HTTPException(status_code=422, detail="Say how the request was answered")
        req.status, req.completed_at, req.handled_by, req.staff_note = "completed", datetime.utcnow(), _uid(admin), data.note
        db.commit()
        return _out(req)
    User = _user_model()
    user = None
    if User is not None:
        key = int(req.user_id) if str(req.user_id).isdigit() else req.user_id
        user = db.query(User).filter(User.id == key).first()
    if user is not None:
        for field, value in (("email", f"deleted-{req.user_id}@deleted.invalid"), ("full_name", ""),
                             ("first_name", ""), ("last_name", ""), ("phone", None), ("is_active", False),
                             ("hashed_password", secrets.token_hex(32))):
            if hasattr(user, field):
                setattr(user, field, value)
    for c in db.query(ConsentRecord).filter(ConsentRecord.user_id == req.user_id).all():
        c.granted, c.revoked_at = False, datetime.utcnow()
    req.status, req.completed_at = "completed", datetime.utcnow()
    req.handled_by = _uid(admin)
    req.staff_note = data.note or ("Account closed and its personal details removed." if user is not None
                                   else "No account was found for this request.")
    db.commit()
    return _out(req)


@router.post("/requests/{request_id}/decline")
def decline_request(request_id: int, data: DecisionIn, db: Session = Depends(get_db),
                    admin=Depends(require_admin)):
    if not (data.note or "").strip():
        raise HTTPException(status_code=422, detail="Say why the request is declined")
    req = db.query(PrivacyRequest).filter(PrivacyRequest.id == request_id).first()
    if req is None:
        raise HTTPException(status_code=404, detail="No such request")
    if req.status != "pending":
        raise HTTPException(status_code=409, detail="This request has already been answered")
    req.status, req.completed_at, req.handled_by, req.staff_note = "declined", datetime.utcnow(), _uid(admin), data.note
    db.commit()
    return _out(req)
