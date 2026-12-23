"""
Auto-generated CRUD router for treatment_plan_workflow.
Generated from API contract to match frontend expectations.
"""

from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
import scaffold_crud as crud


def _role_screens_only(current_user = Depends(get_current_user)):
    """Refused when only screens hidden from this staff role call treatment_plan_workflow."""
    crud.refuse_other_roles_screens("treatment_plan_workflow", current_user)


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
    from models import TreatmentPlanWorkflow
except ImportError:
    try:
        from models.treatment_plan_workflow import TreatmentPlanWorkflow
    except ImportError:
        # Create a minimal in-memory model so the router doesn't crash
        from sqlalchemy import Column, Integer, String, DateTime, func
        from database import Base
        class TreatmentPlanWorkflow(Base):
            __tablename__ = "treatment_plan_workflow"
            id = Column(Integer, primary_key=True, index=True)
            name = Column(String, default="")
            status = Column(String, default="active")
            created_at = Column(DateTime(timezone=True), server_default=func.now())

# The states a treatment plan moves through. Anything else is refused.
PLAN_STATUSES = ("proposed", "accepted", "in_progress", "completed", "cancelled")


def _check_status(value):
    """422 unless the status is one a treatment plan can have."""
    if value is None:
        return
    s = str(value).strip().lower()
    if s not in PLAN_STATUSES:
        raise HTTPException(status_code=422,
                            detail="status must be one of: " + ", ".join(PLAN_STATUSES))


def _clean_status(data):
    """The body with its status checked and written in its canonical form."""
    body = dict(data) if isinstance(data, dict) else {}
    if "status" in body:
        _check_status(body["status"])
        body["status"] = str(body["status"]).strip().lower()
    return body


@router.get("/")
@crud.own_rows
def list_items(request: Request, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """List treatment_plan_workflow (?page, ?limit, ?search, ?status, ?sort, ?order)."""
    return crud.list_rows(db, TreatmentPlanWorkflow, request.query_params, current_user)


@router.get("/{item_id:int}")
@crud.own_rows
def get_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Get treatment_plan_workflow by ID (someone else's row is a 404 to a customer)."""
    item = crud.scoped(db.query(TreatmentPlanWorkflow), TreatmentPlanWorkflow, current_user).filter(TreatmentPlanWorkflow.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="TreatmentPlanWorkflow not found")
    return crud.row_out(db, item)


@router.post("/", status_code=201)
@crud.own_rows
def create_item(data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Create a new treatment_plan_workflow entry (a new plan starts as 'proposed')."""
    body = _clean_status(data)
    if body.get("status") in (None, ""):
        body["status"] = "proposed"
    return crud.create_row(db, TreatmentPlanWorkflow, body, current_user)


@router.put("/{item_id:int}")
@crud.own_rows
def update_item(item_id: int, data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Update a treatment_plan_workflow entry."""
    return crud.update_row(db, TreatmentPlanWorkflow, item_id, _clean_status(data), current_user)


# PATCH/POST on an item and POST /{id}/{word} set a status too; they are
# declared before crud.add_extras so the same status check answers them.
@router.api_route("/{item_id:int}", methods=["PATCH", "POST"], include_in_schema=False)
@crud.own_rows
def save_item(item_id: int, data: Optional[dict] = Body(None), db: Session = Depends(get_db),
              current_user = Depends(_require_staff)):
    """Save a treatment_plan_workflow entry."""
    return crud.update_row(db, TreatmentPlanWorkflow, item_id, _clean_status(data), current_user)


@router.api_route("/{item_id:int}/{word}", methods=["POST", "PUT", "PATCH"], include_in_schema=False)
@crud.own_rows
def item_action(item_id: int, word: str, data: Optional[dict] = Body(None), db: Session = Depends(get_db),
                current_user = Depends(_require_staff)):
    """An action on a plan (accept, complete, cancel ...), its status checked."""
    body = _clean_status(data)
    status = body.get("status") or crud.status_for(word)
    if status is not None:
        _check_status(status)
    return crud.item_action(db, TreatmentPlanWorkflow, "treatment_plan_workflow", item_id, word, body, current_user)


@router.delete("/{item_id:int}")
@crud.own_rows
def delete_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Delete a treatment_plan_workflow entry."""
    return crud.delete_row(db, TreatmentPlanWorkflow, item_id, current_user)


# Sub-paths, actions and the slash-less list path, from real rows.
crud.add_extras(router, TreatmentPlanWorkflow, "treatment_plan_workflow", reader=_require_staff, writer=_require_staff)
crud.mark_own_rows(router)
