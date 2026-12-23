"""
Auto-generated CRUD router for documentation.
Generated from API contract to match frontend expectations.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
import scaffold_crud as crud


def _role_screens_only(current_user = Depends(get_current_user)):
    """Refused when only screens hidden from this staff role call documentation."""
    crud.refuse_other_roles_screens("documentation", current_user)


router = APIRouter(dependencies=[Depends(_role_screens_only)])

# Customers of this app, as its own sign-in declares them.
CUSTOMER_ROLES = {'patient'}


def _require_staff(current_user = Depends(get_current_user)):
    """This resource belongs to the people running the app."""
    role = str(getattr(current_user, "role", "") or "").strip()
    role = role.lower().replace("-", "_").replace(" ", "_").rstrip("s")
    if role and role in CUSTOMER_ROLES:
        raise HTTPException(status_code=403, detail="Staff only")
    return current_user


# Import model — graceful fallback if not found
try:
    from models import Documentation
except ImportError:
    try:
        from models.documentation import Documentation
    except ImportError:
        # Create a minimal in-memory model so the router doesn't crash
        from sqlalchemy import Column, Integer, String, DateTime, func
        from database import Base
        class Documentation(Base):
            __tablename__ = "documentation"
            id = Column(Integer, primary_key=True, index=True)
            name = Column(String, default="")
            status = Column(String, default="active")
            created_at = Column(DateTime(timezone=True), server_default=func.now())

@router.get("/")
@crud.own_rows
def list_items(request: Request, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """List documentation (?page, ?limit, ?search, ?status, ?sort, ?order)."""
    return crud.list_rows(db, Documentation, request.query_params, current_user)


@router.get("/{item_id:int}")
@crud.own_rows
def get_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Get documentation by ID (someone else's row is a 404 to a customer)."""
    item = crud.scoped(db.query(Documentation), Documentation, current_user).filter(Documentation.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Documentation not found")
    return crud.row_out(db, item)


@router.post("/", status_code=201)
@crud.own_rows
def create_item(data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Create a new documentation entry."""
    return crud.create_row(db, Documentation, data, current_user)


@router.put("/{item_id:int}")
@crud.own_rows
def update_item(item_id: int, data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Update a documentation entry."""
    return crud.update_row(db, Documentation, item_id, data, current_user)


@router.delete("/{item_id:int}")
@crud.own_rows
def delete_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Delete a documentation entry."""
    return crud.delete_row(db, Documentation, item_id, current_user)


# ── AI-assisted drafting ────────────────────────────────────────────────────
# A draft is returned to the staff member's screen and never saved here: only
# their own Save (POST /) writes a note. The note text is never logged.
import time as _time
from collections import defaultdict as _defaultdict, deque as _deque
from typing import Optional as _Optional
from pydantic import BaseModel as _BaseModel
import llm

_DRAFT_SYSTEM = (
    "You help dental clinic staff write a clinical note from their own shorthand. "
    "Use only the facts given. Do not add a diagnosis, findings, medicines or treatment that are not in the "
    "shorthand, and do not recommend treatment. Write plain clinical prose with short headings "
    "(Complaint, Findings, Procedure). Where a part is not given, write 'Not recorded'.")
_DRAFT_PER_MINUTE = 20
_draft_calls = _defaultdict(_deque)


class DraftNoteIn(_BaseModel):
    patient_id: _Optional[int] = None
    complaint: str = ""
    findings: str = ""
    procedure: str = ""


@router.post("/draft")
def draft_note(data: DraftNoteIn, current_user = Depends(_require_staff)):
    """Draft a note from the staff member's shorthand. Nothing is saved."""
    q = _draft_calls[str(getattr(current_user, "id", ""))]
    now = _time.time()
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= _DRAFT_PER_MINUTE:
        raise HTTPException(status_code=429, detail="Too many requests; wait a minute")
    q.append(now)
    parts = [("Complaint", data.complaint), ("Findings", data.findings), ("Procedure", data.procedure)]
    parts = [(k, (v or "").strip()) for k, v in parts]
    if not any(v for _, v in parts):
        raise HTTPException(status_code=422, detail="Write some shorthand first")
    if sum(len(v) for _, v in parts) > 6000:
        raise HTTPException(status_code=422, detail="The shorthand is too long")
    facts = "\n".join(f"{k}: {v or 'Not recorded'}" for k, v in parts)
    text, model, mock = llm.complete(
        "Write a clinical note from this shorthand.\n\n" + facts,
        system=_DRAFT_SYSTEM, max_tokens=600,
        # without a model nothing is drafted: an empty box is honest, a made-up note is not
        fallback=lambda: "")
    if mock:
        return {"text": "", "model": "none", "is_mock": True,
                "note": "No AI model is configured, so nothing was drafted."}
    return {"text": text, "model": model, "is_mock": False,
            "note": "AI draft: check and change it before you save it."}


# Sub-paths, actions and the slash-less list path, from real rows.
crud.add_extras(router, Documentation, "documentation", reader=_require_staff, writer=_require_staff)
crud.mark_own_rows(router)
