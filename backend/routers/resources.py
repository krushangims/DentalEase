"""
Auto-generated CRUD router for resources.
Generated from API contract to match frontend expectations.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
import scaffold_crud as crud


def _role_screens_only(current_user = Depends(get_current_user)):
    """Refused when only screens hidden from this staff role call resources."""
    crud.refuse_other_roles_screens("resources", current_user)


router = APIRouter(dependencies=[Depends(_role_screens_only)])


# Import model — graceful fallback if not found
try:
    from models import Resource
except ImportError:
    try:
        from models.resource import Resource
    except ImportError:
        # Create a minimal in-memory model so the router doesn't crash
        from sqlalchemy import Column, Integer, String, DateTime, func
        from database import Base
        class Resource(Base):
            __tablename__ = "resources"
            id = Column(Integer, primary_key=True, index=True)
            name = Column(String, default="")
            status = Column(String, default="active")
            created_at = Column(DateTime(timezone=True), server_default=func.now())

@router.get("/")
@crud.own_rows
def list_items(request: Request, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """List resources (?page, ?limit, ?search, ?status, ?sort, ?order)."""
    return crud.list_rows(db, Resource, request.query_params, current_user)


@router.get("/{item_id:int}")
@crud.own_rows
def get_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Get resources by ID (someone else's row is a 404 to a customer)."""
    item = crud.scoped(db.query(Resource), Resource, current_user).filter(Resource.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")
    return crud.row_out(db, item)


@router.post("/", status_code=201)
@crud.own_rows
def create_item(data: dict, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Create a new resources entry."""
    return crud.create_row(db, Resource, data, current_user)


@router.put("/{item_id:int}")
@crud.own_rows
def update_item(item_id: int, data: dict, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Update a resources entry."""
    return crud.update_row(db, Resource, item_id, data, current_user)


@router.delete("/{item_id:int}")
@crud.own_rows
def delete_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Delete a resources entry."""
    return crud.delete_row(db, Resource, item_id, current_user)


# Sub-paths, actions and the slash-less list path, from real rows.
crud.add_extras(router, Resource, "resources", reader=get_current_user, writer=get_current_user)
crud.mark_own_rows(router)
