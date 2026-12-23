"""
Auto-generated CRUD router for appointments.
Generated from API contract to match frontend expectations.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
import scaffold_crud as crud


def _role_screens_only(current_user = Depends(get_current_user)):
    """Refused when only screens hidden from this staff role call appointments."""
    crud.refuse_other_roles_screens("appointments", current_user)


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
    from models import Appointment
except ImportError:
    try:
        from models.appointment import Appointment
    except ImportError:
        # Create a minimal in-memory model so the router doesn't crash
        from sqlalchemy import Column, Integer, String, DateTime, func
        from database import Base
        class Appointment(Base):
            __tablename__ = "appointments"
            id = Column(Integer, primary_key=True, index=True)
            name = Column(String, default="")
            status = Column(String, default="active")
            created_at = Column(DateTime(timezone=True), server_default=func.now())

@router.get("/")
@crud.own_rows
def list_items(request: Request, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """List appointments (?page, ?limit, ?search, ?status, ?sort, ?order)."""
    return crud.list_rows(db, Appointment, request.query_params, current_user)


@router.get("/{item_id:int}")
@crud.own_rows
def get_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Get appointments by ID (someone else's row is a 404 to a customer)."""
    item = crud.scoped(db.query(Appointment), Appointment, current_user).filter(Appointment.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return crud.row_out(db, item)


@router.post("/", status_code=201)
@crud.own_rows
def create_item(data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Create a new appointments entry."""
    return crud.create_row(db, Appointment, data, current_user)


@router.put("/{item_id:int}")
@crud.own_rows
def update_item(item_id: int, data: dict, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Update a appointments entry."""
    return crud.update_row(db, Appointment, item_id, data, current_user)


@router.delete("/{item_id:int}")
@crud.own_rows
def delete_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(_require_staff)):
    """Delete a appointments entry."""
    return crud.delete_row(db, Appointment, item_id, current_user)


# Sub-paths, actions and the slash-less list path, from real rows.
crud.add_extras(router, Appointment, "appointments", reader=_require_staff, writer=_require_staff)
crud.mark_own_rows(router)
