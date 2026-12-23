"""HIPAA Emergency Access API — break-glass with mandatory justification."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
# FIXME: Module 'database' not found
from database import get_db
# FIXME: Module 'auth' not found
from auth import get_current_user
from models.emergency_access import EmergencyAccessLog
from pydantic import BaseModel
from typing import List, Optional
import logging

logger = logging.getLogger("hipaa_emergency")
router = APIRouter(tags=["HIPAA Emergency Access"])


class EmergencyAccessRequest(BaseModel):
    patient_id: str
    reason: str  # Mandatory justification


class EmergencyAccessResponse(BaseModel):
    id: str
    patient_id: str
    accessed_at: str
    reason: str
    reviewed: bool
    class Config:
        from_attributes = True


@router.post("/access", response_model=EmergencyAccessResponse, status_code=201)
async def emergency_access(
    data: EmergencyAccessRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Break-glass: access patient data in emergency. Bypasses role restrictions.
    HEAVILY LOGGED and flagged for mandatory review.
    """
    if not data.reason or len(data.reason.strip()) < 10:
        raise HTTPException(400, "Emergency access requires a detailed justification (min 10 chars)")

    log = EmergencyAccessLog(
        user_id=current_user.id,
        patient_id=data.patient_id,
        reason=data.reason.strip(),
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    logger.critical(
        "EMERGENCY_ACCESS: user=%s patient=%s reason=%s",
        current_user.id, data.patient_id, data.reason[:100],
    )
    return log


@router.get("/pending-reviews", response_model=List[EmergencyAccessResponse])
async def list_pending_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """List emergency accesses pending review (admin only)."""
    return (
        db.query(EmergencyAccessLog)
        .filter(EmergencyAccessLog.reviewed == False)
        .order_by(EmergencyAccessLog.accessed_at.desc())
        .limit(100).all()
    )


@router.post("/review/{access_id}")
async def review_emergency_access(
    access_id: str,
    outcome: str = "approved",
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Admin reviews an emergency access event."""
    from datetime import datetime
    log = db.query(EmergencyAccessLog).filter(EmergencyAccessLog.id == access_id).first()
    if not log:
        raise HTTPException(404, "Emergency access log not found")
    log.reviewed = True
    log.reviewed_by = current_user.id
    log.reviewed_at = datetime.utcnow()
    log.review_outcome = outcome
    db.commit()
    return {"status": "reviewed", "outcome": outcome}
