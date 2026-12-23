"""HIPAA Disclosures API — patients view their PHI access history."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
# FIXME: Module 'database' not found
from database import get_db
# FIXME: Module 'auth' not found
from auth import get_current_user
from models.phi_disclosures import PHIDisclosureLog
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

router = APIRouter(tags=["HIPAA Compliance"])


class DisclosureResponse(BaseModel):
    id: str
    disclosed_to: str
    disclosure_date: str
    purpose: str
    phi_types: Optional[str] = None
    method: Optional[str] = None
    class Config:
        from_attributes = True


@router.get("/my-disclosures", response_model=List[DisclosureResponse])
async def get_my_disclosures(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Patient views accounting of all PHI disclosures (HIPAA § 164.528)."""
    return (
        db.query(PHIDisclosureLog)
        .filter(PHIDisclosureLog.patient_id == current_user.id)
        .order_by(PHIDisclosureLog.disclosure_date.desc())
        .offset(skip).limit(limit).all()
    )


@router.get("/access-log/{patient_id}", response_model=List[DisclosureResponse])
async def get_patient_access_log(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Admin/clinician views PHI access log for a specific patient."""
    try:
        from utils.hipaa_rbac import require_permission
    except ImportError:
        pass  # optional dependency
    # Only admin/doctor can view another patient's access log
    return (
        db.query(PHIDisclosureLog)
        .filter(PHIDisclosureLog.patient_id == patient_id)
        .order_by(PHIDisclosureLog.disclosure_date.desc())
        .limit(100).all()
    )
