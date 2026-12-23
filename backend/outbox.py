"""tell(): one person, one event, every configured channel, every attempt logged.

No health information goes out: the notice says something is waiting in the
app, and nothing more. A failure is logged and never raised.
"""
import logging

import notify
from models.notify import Delivery

log = logging.getLogger(__name__)
APP = "DentalEase"
NOTICES = {"message": ["New message from {app}", "You have a new message from {app}. Sign in to read it."], "invoice": ["New invoice from {app}", "{app} has sent you an invoice. Sign in to see it and pay."], "results": ["New results from {app}", "{app} has shared test results with you. Sign in to see them."], "reminder": ["Reminder from {app}", "You have a reminder from {app}. Sign in to see it."], "alert": ["Urgent alert in {app}", "An urgent alert is waiting for you in {app}. Sign in now."]}


def _mask(value: str) -> str:
    v = str(value or "")
    if "@" in v:
        name, _, host = v.partition("@")
        return (name[:1] + "***@" + host)[:64]
    return ("***" + v[-4:]) if len(v) >= 4 else "***"


def _contact(user, *names):
    for n in names:
        v = user.get(n) if isinstance(user, dict) else getattr(user, n, None)
        if v:
            return str(v)
    return ""


def _wants(db, user_id, channel):
    """What the person chose in Settings. No choice saved: yes."""
    try:
        from models.user_setting import UserSetting
    except Exception:
        return True
    row = db.query(UserSetting).filter(UserSetting.user_id == str(user_id)).first()
    if row is None:
        return True
    return bool(row.sms_notifications if channel == "sms" else row.email_notifications)


def send_one(db, user_id, event: str, channel: str):
    """B5 reminders: one channel, one attempt, logged like the others. Returns
    (status, reason); a reminder row records it. Never raises."""
    try:
        from models.user import User
        key = int(user_id) if str(user_id).isdigit() else user_id
        user = db.query(User).filter(User.id == key).first()
        if user is None or event not in NOTICES:
            return "failed", "That person is no longer in the app."
        subject, body = (s.replace("{app}", APP) for s in NOTICES[event])
        to = _contact(user, "email") if channel == "email" else _contact(user, "phone", "mobile", "phone_number", "mobile_number")
        if not _wants(db, user_id, channel):
            status, reason = "turned-off", "Turned off by the person in Settings."
        else:
            result = (notify.send_email(to=to, subject=subject, body=body) if channel == "email"
                      else notify.send_sms(to=to, body=body))
            status, reason = result.status, result.failure_reason or None
        db.add(Delivery(event=event, channel=channel, user_id=str(user_id), to_masked=_mask(to), status=status, reason=reason))
        db.commit()
        return status, reason
    except Exception as exc:  # noqa: BLE001 — logged by the reminder row
        log.warning("reminder notice not sent: %s", type(exc).__name__)
        try:
            db.rollback()
        except Exception:
            pass
        return "failed", "It could not be sent."


def tell(db, user_id, event: str):
    """Tell the account `user_id` that `event` is waiting for them. Never raises."""
    try:
        if event not in NOTICES:
            return
        try:
            from models.user import User
        except Exception:
            return
        key = int(user_id) if str(user_id).isdigit() else user_id
        user = db.query(User).filter(User.id == key).first()
        if user is None:
            return
        subject, body = (s.replace("{app}", APP) for s in NOTICES[event])
        email = _contact(user, "email")
        phone = _contact(user, "phone", "mobile", "phone_number", "mobile_number")
        attempts = [("email", email, lambda: notify.send_email(to=email, subject=subject, body=body))]
        if phone or notify.sms_enabled():
            attempts.append(("sms", phone, lambda: notify.send_sms(to=phone, body=body)))
        for channel, to, send in attempts:
            if not _wants(db, user_id, channel):
                db.add(Delivery(event=event, channel=channel, user_id=str(user_id), to_masked=_mask(to),
                                status="turned-off", reason="Turned off by the person in Settings."))
                continue
            result = send()
            db.add(Delivery(event=event, channel=channel, user_id=str(user_id), to_masked=_mask(to),
                            status=result.status, reason=result.failure_reason or None))
        db.commit()
    except Exception as exc:  # noqa: BLE001 — what caused the notice already happened
        log.warning("notice not recorded: %s", exc)
        try:
            db.rollback()
        except Exception:
            pass
