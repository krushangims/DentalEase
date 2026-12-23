"""Your own settings, and only yours: there is no id in the path to change."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.user_setting import UserSetting

router = APIRouter()


class SettingsIn(BaseModel):
    email_notifications: bool = True
    sms_notifications: bool = True


def _uid(user) -> str:
    uid = user.get("id") if isinstance(user, dict) else getattr(user, "id", None)
    if uid in (None, ""):
        raise HTTPException(status_code=401, detail="Not signed in")
    return str(uid)


def _out(row) -> dict:
    # No row yet: everything on, which is what the app does without one.
    return {"email_notifications": True if row is None else bool(row.email_notifications),
            "sms_notifications": True if row is None else bool(row.sms_notifications)}


@router.get("")
@router.get("/", include_in_schema=False)
def read_settings(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return _out(db.query(UserSetting).filter(UserSetting.user_id == _uid(user)).first())


@router.put("")
@router.put("/", include_in_schema=False)
def save_settings(data: SettingsIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    uid = _uid(user)
    row = db.query(UserSetting).filter(UserSetting.user_id == uid).first()
    if row is None:
        row = UserSetting(user_id=uid)
        db.add(row)
    row.email_notifications = data.email_notifications
    row.sms_notifications = data.sms_notifications
    db.commit()
    return _out(row)
