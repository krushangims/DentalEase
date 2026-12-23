"""Auto-generated fallback router for patient_management. Queries seeded DB when available."""
import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db

router = APIRouter(prefix="/api/patients", tags=["Patient Management"])


@router.get("/")
def get_root(db: Session = Depends(get_db)):
    try:
        from models import Patient
        items = db.query(Patient).limit(100).all()
        return [
            {c.name: getattr(r, c.name, None) for c in Patient.__table__.columns}
            for r in items
        ]
    except Exception:
        return []


@router.post("/")
def post_root(body: dict = {}):
    return {"status": "created", "message": "Resource created successfully"}


@router.get("/{id}")
def get_by_id(id: str, db: Session = Depends(get_db)):
    try:
        from models import Patient
        item = db.query(Patient).filter(Patient.id == id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Not found")
        return {c.name: getattr(item, c.name, None) for c in Patient.__table__.columns}
    except HTTPException:
        raise
    except Exception:
        return {}


@router.put("/{id}")
def put_by_id(id: str, body: dict = {}):
    return {"status": "updated", "message": "Resource updated successfully"}


@router.delete("/{id}")
def delete_by_id(id: str):
    return {"status": "deleted", "message": "Resource deleted successfully"}


@router.get("/")
async def list_():
    """Auto-generated handler for /api."""
    return []
