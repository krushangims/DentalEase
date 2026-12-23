"""What the app can really send, and what it tried to."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import notify
from auth import get_current_user
from database import get_db
from models.notify import Delivery

router = APIRouter(tags=["Notifications delivery"])
CUSTOMER_ROLES = ["patients"]


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _role(u):
    return u.get("role") if isinstance(u, dict) else getattr(u, "role", "")


@router.get("/channels")
def channels(u=Depends(get_current_user)):
    """in-app always; email and sms only when configured."""
    return {"channels": notify.configured_channels()}


@router.get("/log")
def delivery_log(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """The last 200 attempts, for the staff: sent, failed, not-configured or turned-off.
    Addresses are masked and no notice holds content; a customer is refused."""
    if _norm(_role(u)) in {_norm(r) for r in CUSTOMER_ROLES}:
        raise HTTPException(status_code=403, detail="Only the staff can read the delivery log.")
    rows = db.query(Delivery).order_by(Delivery.id.desc()).limit(200).all()
    return [{"id": d.id, "event": d.event, "channel": d.channel, "to": d.to_masked, "status": d.status,
             "reason": d.reason, "at": d.created_at.isoformat()} for d in rows]
