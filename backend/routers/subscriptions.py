"""Subscriptions. Every price is decided here; only Razorpay, signed, says a
subscription is active. Without gateway keys nothing starts and the screen says so."""
import base64
import json
import os
import urllib.error
import urllib.request
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import payments_gateway as gateway
from auth import get_current_user
from database import get_db
from models.subscriptions import MemberPlan, MemberSubscription, MemberSubscriptionEvent

router = APIRouter(tags=["Subscriptions"])

CURRENCY = "USD"
ZERO_DECIMAL = ['CLP', 'JPY', 'KRW', 'VND']
CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
API = "https://api.razorpay.com/v1"
ENDED = {"cancelled", "completed", "expired"}
GATEWAY_STATES = {"created", "authenticated", "active", "pending", "halted", "paused"} | ENDED
# Razorpay needs a count of charges; about ten years, and it renews no further than that.
TOTAL_COUNT = {"daily": 3650, "weekly": 520, "monthly": 120, "yearly": 10}


class GatewayError(Exception):
    pass


def _rzp(method: str, path: str, body: Optional[dict] = None) -> dict:
    """One call to Razorpay Subscriptions. No SDK, as payments_gateway."""
    key, secret = os.getenv("RAZORPAY_KEY_ID", "").strip(), os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={"content-type": "application/json", "authorization":
                                          "Basic " + base64.b64encode(f"{key}:{secret}".encode()).decode()})
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            return json.loads(res.read().decode())
    except (urllib.error.URLError, OSError, ValueError) as exc:
        raise GatewayError(type(exc).__name__) from exc


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def staff(u=Depends(get_current_user)):
    if is_customer(u):
        raise HTTPException(status_code=403, detail="Staff only")
    return u


def writer(u=Depends(staff)):
    if READ_ONLY_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}:
        raise HTTPException(status_code=403, detail="Read-only access")
    return u


def customer(u=Depends(get_current_user)):
    if not is_customer(u):
        raise HTTPException(status_code=403, detail="Only customers can do that.")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None


def _major(cents: int, currency: str) -> float:
    return float(cents) if currency in ZERO_DECIMAL else cents / 100


def _minor(amount, currency: str) -> int:
    try:
        value = Decimal(str(amount))
    except InvalidOperation:
        raise HTTPException(status_code=422, detail="Enter a valid price.")
    return int(value if currency in ZERO_DECIMAL else (value * 100).to_integral_value())


def _plan_out(p: MemberPlan) -> dict:
    return {"id": p.id, "name": p.name, "description": p.description, "amount": _major(p.amount_cents, p.currency),
            "currency": p.currency, "period": p.period, "every": p.every, "active": p.active,
            "locked": bool(p.gateway_plan_id)}


def _sub_out(s: MemberSubscription) -> dict:
    return {"id": s.id, "plan_id": s.plan_id, "plan_name": s.plan_name, "amount": _major(s.amount_cents, s.currency),
            "currency": s.currency, "status": s.status, "cancel_at_period_end": s.cancel_at_period_end,
            "current_period_end": _iso(s.current_period_end),
            # nothing will be charged after a cancel, whatever the date says
            "next_charge": None if (s.cancel_at_period_end or s.status in ENDED) else _iso(s.current_period_end),
            "created_at": _iso(s.created_at), "ended_at": _iso(s.ended_at)}


def _from_unix(v) -> Optional[datetime]:
    try:
        return datetime.utcfromtimestamp(int(v)) if v else None
    except (TypeError, ValueError, OverflowError, OSError):
        return None


def _mirror(s: MemberSubscription, entity: dict) -> None:
    """Razorpay's word on this subscription. An ended one stays ended."""
    if s.status in ENDED:
        return
    state = str(entity.get("status") or "")
    if state in GATEWAY_STATES:
        s.status = state
    end = _from_unix(entity.get("current_end"))
    if end:
        s.current_period_end = end
    if s.status in ENDED:
        s.live_key = None
        s.ended_at = s.ended_at or datetime.utcnow()
        s.cancel_at_period_end = False


@router.get("/status")
def status(u=Depends(get_current_user)):
    """What the screen may say. The key id is publishable; the secret never leaves the server."""
    cfg = gateway.public_config()
    return {"configured": cfg["enabled"], "mode": cfg["mode"], "currency": CURRENCY}


# ── plans ──

class PlanIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=2000)
    amount: float = Field(gt=0, le=10_000_000)
    period: Literal["daily", "weekly", "monthly", "yearly"] = "monthly"
    every: int = Field(1, ge=1, le=365)
    active: bool = True


def _check_interval(body: PlanIn) -> None:
    # Razorpay's own rule: a daily plan repeats at 7 days or more (every 28 days is daily, 28)
    if body.period == "daily" and body.every < 7:
        raise HTTPException(status_code=422, detail="A plan counted in days must repeat every 7 days or more.")
    if body.period != "daily" and body.every > 12:
        raise HTTPException(status_code=422, detail="Repeat at most every 12 weeks, months or years.")


@router.get("/plans")
def plans(include_retired: bool = False, db: Session = Depends(get_db), u=Depends(get_current_user)):
    rows = db.query(MemberPlan)
    if not include_retired or is_customer(u):
        rows = rows.filter(MemberPlan.active.is_(True))
    return [_plan_out(p) for p in rows.order_by(MemberPlan.amount_cents).limit(100).all()]


@router.post("/plans")
def add_plan(body: PlanIn, db: Session = Depends(get_db), u=Depends(writer)):
    _check_interval(body)
    p = MemberPlan(name=body.name.strip(), description=body.description.strip(), amount_cents=_minor(body.amount, CURRENCY),
                   currency=CURRENCY, period=body.period, every=body.every, active=body.active, created_by=_uid(u))
    db.add(p)
    db.commit()
    db.refresh(p)
    return _plan_out(p)


@router.put("/plans/{pid}")
def edit_plan(pid: int, body: PlanIn, db: Session = Depends(get_db), u=Depends(writer)):
    _check_interval(body)
    p = db.query(MemberPlan).filter(MemberPlan.id == pid).first()
    if not p:
        raise HTTPException(status_code=404, detail="No such plan")
    cents = _minor(body.amount, p.currency)
    if p.gateway_plan_id and (cents != p.amount_cents or body.period != p.period or body.every != p.every):
        raise HTTPException(status_code=409, detail="This plan is already with the payment gateway, so its price and interval are fixed. Retire it and add a new one.")
    p.name, p.description, p.active = body.name.strip(), body.description.strip(), body.active
    p.amount_cents, p.period, p.every = cents, body.period, body.every
    db.commit()
    return _plan_out(p)


# ── the customer's own ──

def _live(db, u) -> Optional[MemberSubscription]:
    return db.query(MemberSubscription).filter(MemberSubscription.live_key == _uid(u)).first()


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(customer)):
    s = _live(db, u)
    return {"subscription": _sub_out(s) if s else None}


class SubscribeIn(BaseModel):
    plan_id: int = Field(ge=1)


@router.post("/subscribe")
def subscribe(body: SubscribeIn, db: Session = Depends(get_db), u=Depends(customer)):
    if not gateway.gateway_enabled():
        # never a pretend subscription: nothing is stored and nothing is charged
        raise HTTPException(status_code=409, detail="Online payment is not set up for this app, so no subscription was started and nothing was charged.")
    p = db.query(MemberPlan).filter(MemberPlan.id == body.plan_id, MemberPlan.active.is_(True)).first()
    if not p:
        raise HTTPException(status_code=404, detail="No such plan")
    # Claim the one live slot before Razorpay hears of it: two tabs cannot both start one.
    s = MemberSubscription(user_id=_uid(u), live_key=_uid(u), plan_id=p.id, plan_name=p.name,
                           amount_cents=p.amount_cents, currency=p.currency, status="starting")
    db.add(s)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="You already have a subscription.")
    try:
        if not p.gateway_plan_id:
            made = _rzp("POST", "/plans", {"period": p.period, "interval": p.every,
                                           "item": {"name": p.name[:120], "amount": p.amount_cents, "currency": p.currency}})
            p.gateway_plan_id = str(made.get("id") or "") or None
            db.commit()
        if not p.gateway_plan_id:
            raise GatewayError("no plan id")
        made = _rzp("POST", "/subscriptions", {"plan_id": p.gateway_plan_id, "total_count": TOTAL_COUNT[p.period],
                                               "customer_notify": 1, "notes": {"subscription_row": str(s.id)}})
        if not made.get("id"):
            raise GatewayError("no subscription id")
    except GatewayError:
        db.delete(s)
        db.commit()
        raise HTTPException(status_code=502, detail="The payment gateway is unreachable. No subscription was started and nothing was charged.")
    s.gateway_id = str(made["id"])
    _mirror(s, made)
    if s.status == "starting":
        s.status = "created"
    db.commit()
    return {"subscription": _sub_out(s), "checkout": {"key_id": gateway.public_config()["keyId"], "subscription_id": s.gateway_id,
                                                      "name": p.name, "mode": gateway.mode()}}


class ReceiptIn(BaseModel):
    razorpay_payment_id: str = Field(min_length=3, max_length=120, pattern=r"^[A-Za-z0-9_-]+$")
    razorpay_subscription_id: str = Field(min_length=3, max_length=120, pattern=r"^[A-Za-z0-9_-]+$")
    razorpay_signature: str = Field(min_length=3, max_length=200, pattern=r"^[A-Za-z0-9_-]+$")


@router.post("/mine/verify")
def verify(body: ReceiptIn, db: Session = Depends(get_db), u=Depends(customer)):
    """The receipt is checked, then Razorpay is asked; the receipt alone activates nothing."""
    s = _live(db, u)
    if not s or s.gateway_id != body.razorpay_subscription_id:
        raise HTTPException(status_code=404, detail="No such subscription")
    # Razorpay signs a subscription's receipt as payment_id|subscription_id
    if not gateway.verify_payment_signature(body.razorpay_payment_id, body.razorpay_subscription_id, body.razorpay_signature):
        raise HTTPException(status_code=400, detail="The payment could not be verified.")
    try:
        _mirror(s, _rzp("GET", "/subscriptions/" + s.gateway_id))
        db.commit()
    except GatewayError:
        db.rollback()     # the signed webhook will still bring the news
    return {"subscription": _sub_out(s)}


@router.post("/mine/cancel")
def cancel(db: Session = Depends(get_db), u=Depends(customer)):
    """At the end of the period. Before the first payment there is no period to keep."""
    s = _live(db, u)
    if not s:
        raise HTTPException(status_code=404, detail="You have no subscription to cancel.")
    if s.cancel_at_period_end:
        return {"subscription": _sub_out(s)}
    if not s.gateway_id:
        # Razorpay never heard of it. A start that died half way must not hold the slot for ever.
        if (datetime.utcnow() - s.created_at).total_seconds() < 300:
            raise HTTPException(status_code=409, detail="This subscription is still starting. Try again in a moment.")
        s.status, s.live_key, s.ended_at = "cancelled", None, datetime.utcnow()
        db.commit()
        return {"subscription": _sub_out(s)}
    paid =s.status in ("active", "pending", "halted", "paused")
    try:
        made = _rzp("POST", f"/subscriptions/{s.gateway_id}/cancel", {"cancel_at_cycle_end": 1 if paid else 0})
    except GatewayError:
        raise HTTPException(status_code=502, detail="The payment gateway is unreachable. Your subscription was not changed.")
    if paid:
        s.cancel_at_period_end = True
        end = _from_unix(made.get("current_end"))
        if end:
            s.current_period_end = end
    else:
        s.status, s.live_key, s.ended_at = "cancelled", None, datetime.utcnow()
    db.commit()
    return {"subscription": _sub_out(s)}


# ── the staff's view ──

@router.get("/subscribers")
def subscribers(state: str = Query("", max_length=20), limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
                db: Session = Depends(get_db), u=Depends(staff)):
    rows = db.query(MemberSubscription)
    if state:
        rows = rows.filter(MemberSubscription.status == state)
    total = rows.count()
    page = rows.order_by(MemberSubscription.id.desc()).offset(offset).limit(limit).all()
    names = {}
    try:
        from models.user import User
        ids = [int(s.user_id) if s.user_id.isdigit() else s.user_id for s in page]
        names = {str(a.id): (getattr(a, "full_name", "") or getattr(a, "email", "")) for a in db.query(User).filter(User.id.in_(ids or [0])).all()}
    except ImportError:
        pass
    return {"total": total, "items": [{**_sub_out(s), "person": names.get(s.user_id, "")} for s in page]}


# ── Razorpay ──

@router.post("/webhook")
async def webhook(request: Request, x_razorpay_signature: str = Header(default=""),
                  x_razorpay_event_id: str = Header(default=""), db: Session = Depends(get_db)):
    """Signed by Razorpay or refused; with no webhook secret, always refused."""
    raw = await request.body()
    if not x_razorpay_signature.isascii() or not gateway.verify_webhook_signature(raw, x_razorpay_signature):
        raise HTTPException(status_code=401, detail="Unsigned webhook")
    try:
        event = json.loads(raw or b"{}")
    except ValueError:
        raise HTTPException(status_code=400, detail="Malformed webhook")
    kind = str(event.get("event") or "")
    if not kind.startswith("subscription."):
        return {"status": "ignored", "reason": kind or "unknown event"}
    entity = ((event.get("payload") or {}).get("subscription") or {}).get("entity") or {}
    s = db.query(MemberSubscription).filter(MemberSubscription.gateway_id == str(entity.get("id") or "-")).first()
    if not s:
        return {"status": "ignored", "reason": "unknown subscription"}
    if x_razorpay_event_id:
        if db.query(MemberSubscriptionEvent).filter(MemberSubscriptionEvent.event_id == x_razorpay_event_id).first():
            return {"status": "already applied"}
        db.add(MemberSubscriptionEvent(event_id=x_razorpay_event_id[:120], gateway_id=s.gateway_id, event=kind[:60]))
    at = int(event.get("created_at") or 0)
    if at and at < (s.last_event_at or 0):
        db.commit()
        return {"status": "older than what is known"}    # events can arrive out of order
    s.last_event_at = max(at, s.last_event_at or 0)
    _mirror(s, entity)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return {"status": "already applied"}
    return {"status": s.status}
