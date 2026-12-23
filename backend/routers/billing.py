"""Invoices: staff raise them, the person who owes one pays it.

Gateway: payments_gateway.py (Razorpay when keyed; simulated, and labelled so,
otherwise). Mounted at /api/billing by main.py.
"""
import base64
import json
import urllib.request
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

import payments_gateway as gateway
from auth import get_current_user
from database import get_db
from models.billing import Invoice, Payment

try:
    from outbox import tell        # notify_layer: email/SMS when configured, every attempt logged
except ImportError:                # this app has no delivery layer
    def tell(*_a, **_k):
        return None

router = APIRouter(tags=["Billing"])

CURRENCY = "USD"
ZERO_DECIMAL = ['CLP', 'JPY', 'KRW', 'VND']
# The roles that are this app's customers (the same list as auth/session.ts).
CUSTOMER_ROLES = ["patients"]


def _norm(role) -> str:
    return str(role or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _role(user) -> str:
    return user.get("role") if isinstance(user, dict) else getattr(user, "role", "")


def _uid(user) -> str:
    return str(user.get("id") if isinstance(user, dict) else getattr(user, "id", ""))


def is_customer(user) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_role(user)) in {_norm(r) for r in CUSTOMER_ROLES}


def require_staff(user=Depends(get_current_user)):
    if is_customer(user):
        raise HTTPException(status_code=403, detail="Staff only")
    return user


def _decimal_text(raw) -> str:
    """'250,50' · '1.250,50' · '1,250.50' · 'R$ 250,50' -> '250.50' / '1250.50'.

    People type amounts the way their country writes them: Brazil, Spain,
    France and Germany put the decimals after a comma, and '250,50' was
    refused as "not a number". The separator written last is the decimal one,
    unless it is followed by exactly three digits (a thousands mark)."""
    import re as _re
    t = _re.sub(r"[^0-9.,-]", "", str(raw or ""))
    if "," in t and "." in t:
        dec = "," if t.rfind(",") > t.rfind(".") else "."
    elif "," in t or "." in t:
        sep = "," if "," in t else "."
        tail = t.rsplit(sep, 1)[1]
        dec = sep if (t.count(sep) == 1 and len(tail) != 3) else ""
    else:
        dec = ""
    thousands = {",", "."} - {dec}
    for ch in thousands:
        t = t.replace(ch, "")
    return t.replace(dec, ".") if dec else t


def _minor(amount, currency: str) -> int:
    from decimal import Decimal, InvalidOperation
    try:
        value = Decimal(_decimal_text(amount))
    except (InvalidOperation, ValueError):
        raise HTTPException(status_code=422, detail="Enter the amount as a number")
    cents = int((value * (1 if currency in ZERO_DECIMAL else 100)).to_integral_value())
    if cents <= 0:
        raise HTTPException(status_code=422, detail="The amount must be more than zero")
    return cents


def _out(inv: Invoice, rows=()) -> dict:
    return {"id": inv.id, "number": inv.number, "user_id": inv.user_id, "description": inv.description,
            "amount_cents": inv.amount_cents, "paid_cents": inv.paid_cents, "currency": inv.currency,
            "status": inv.status, "due_date": inv.due_date, "note": inv.note,
            "created_at": inv.created_at.isoformat() if inv.created_at else None,
            "paid_at": inv.paid_at.isoformat() if inv.paid_at else None,
            "payments": [{"id": p.id, "status": p.status, "simulated": p.simulated, "provider": p.provider,
                          "amount_cents": p.amount_cents, "failure_reason": p.failure_reason} for p in rows]}


def _note() -> str:
    m = gateway.mode()
    if m == "live":
        return "Payments are live: cards are charged."
    if m == "test":
        return "Test mode: Razorpay test cards only, no real money moves."
    return "Online payment is not set up yet. Payments here are simulated and no card is charged."


@router.get("/gateway")
def gateway_status():
    return {**gateway.public_config(), "currency": CURRENCY, "note": _note()}


class InvoiceIn(BaseModel):
    user_id: str
    description: str
    amount: str
    currency: Optional[str] = None
    due_date: Optional[str] = None


@router.get("/payers")
def payers(db: Session = Depends(get_db), staff=Depends(require_staff)):
    """The accounts an invoice can be raised to."""
    try:
        from models.user import User
    except Exception:
        return []
    users = db.query(User).all()
    rows = [u for u in users if is_customer(u)] or users
    return [{"id": str(u.id), "name": getattr(u, "full_name", "") or getattr(u, "email", ""),
             "email": getattr(u, "email", "")} for u in rows]


@router.get("/invoices")
def list_invoices(status: str = "", db: Session = Depends(get_db), user=Depends(get_current_user)):
    q = db.query(Invoice)
    if is_customer(user):
        q = q.filter(Invoice.user_id == _uid(user))           # a customer sees their own
    if status:
        q = q.filter(Invoice.status == status)
    invs = q.order_by(Invoice.id.desc()).all()
    pays = {}
    for p in db.query(Payment).filter(Payment.invoice_id.in_([i.id for i in invs] or [0])).all():
        pays.setdefault(p.invoice_id, []).append(p)
    return [_out(i, pays.get(i.id, [])) for i in invs]


@router.post("/invoices")
def raise_invoice(data: InvoiceIn, db: Session = Depends(get_db), staff=Depends(require_staff)):
    if not data.description.strip():
        raise HTTPException(status_code=422, detail="Say what the invoice is for")
    ccy = (data.currency or CURRENCY).upper()[:3]
    n = (db.query(Invoice).count() or 0) + 1
    inv = Invoice(number=f"INV-{n:05d}", user_id=str(data.user_id), description=data.description.strip(),
                  amount_cents=_minor(data.amount, ccy), currency=ccy, due_date=data.due_date,
                  created_by=_uid(staff))
    db.add(inv)
    db.commit()
    db.refresh(inv)
    tell(db, inv.user_id, "invoice")           # the person who owes it is told it is waiting
    return _out(inv)


class NoteIn(BaseModel):
    note: Optional[str] = None


@router.post("/invoices/{invoice_id}/void")
def void_invoice(invoice_id: int, data: NoteIn = NoteIn(), db: Session = Depends(get_db),
                 staff=Depends(require_staff)):
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="No such invoice")
    if inv.paid_cents > 0 or inv.status != "unpaid":
        raise HTTPException(status_code=409, detail="Only an unpaid invoice can be voided; refund a paid one")
    inv.status, inv.note = "void", (data.note or "Voided")
    db.commit()
    return _out(inv)


def _mine(db: Session, invoice_id: int, user) -> Invoice:
    inv = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.user_id == _uid(user)).first()
    if not inv:
        raise HTTPException(status_code=404, detail="No such invoice")
    if inv.status == "void":
        raise HTTPException(status_code=409, detail="This invoice was voided")
    if inv.amount_cents - inv.paid_cents <= 0:
        raise HTTPException(status_code=409, detail="This invoice is already paid")
    return inv


def _settle(inv: Invoice, row: Payment, payment_ref: str, provider: str) -> None:
    """The one place a payment becomes a paid invoice."""
    row.status, row.payment_ref, row.provider = "captured", payment_ref, provider
    inv.paid_cents += row.amount_cents
    inv.status = "paid" if inv.paid_cents >= inv.amount_cents else "unpaid"
    inv.paid_at = datetime.utcnow()


@router.post("/invoices/{invoice_id}/checkout")
def checkout(invoice_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Open a payment attempt. Settles nothing."""
    inv = _mine(db, invoice_id, user)
    owing = inv.amount_cents - inv.paid_cents
    order = gateway.create_order(amount_cents=owing, currency=inv.currency, receipt=inv.number,
                                 notes={"invoice": inv.number})
    if not order.ok:
        raise HTTPException(status_code=502, detail=order.failure_reason or "The payment could not be started")
    row = Payment(invoice_id=inv.id, user_id=_uid(user), amount_cents=owing, currency=inv.currency,
                  status="created", simulated=order.simulated, provider=order.provider, order_ref=order.order_ref)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"payment_id": row.id, "order_id": order.order_ref, "amount_cents": owing, "currency": inv.currency,
            "key_id": gateway.public_config()["keyId"], "simulated": order.simulated, "mode": gateway.mode(),
            "description": inv.description, "number": inv.number}


class VerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


def _payment_status(payment_ref: str) -> str:
    """Razorpay's own word on a payment: captured, authorized, failed ...

    A signature proves Checkout finished; it is made for an authorised payment
    too, which is a hold and not money."""
    creds = base64.b64encode(f"{gateway._key_id()}:{gateway._key_secret()}".encode()).decode()
    req = urllib.request.Request(f"https://api.razorpay.com/v1/payments/{payment_ref}",
                                 headers={"authorization": f"Basic {creds}"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return str(json.loads(resp.read().decode()).get("status") or "")
    except Exception:
        return ""


@router.post("/payments/{payment_id}/verify")
def verify(payment_id: int, data: VerifyIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(Payment).filter(Payment.id == payment_id, Payment.user_id == _uid(user)).first()
    if not row:
        raise HTTPException(status_code=404, detail="No such payment")
    inv = db.query(Invoice).filter(Invoice.id == row.invoice_id).first()
    if row.status == "captured":
        return _out(inv, [row])
    if row.simulated:
        raise HTTPException(status_code=409, detail="This was a simulated payment")
    if data.razorpay_order_id != (row.order_ref or "") or not gateway.verify_payment_signature(
            data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature):
        row.status, row.failure_reason = "failed", "The payment could not be verified."
        db.commit()
        raise HTTPException(status_code=400, detail="The payment could not be verified")
    status = _payment_status(data.razorpay_payment_id)
    if status == "captured":
        _settle(inv, row, data.razorpay_payment_id, "razorpay")
    else:
        # authorised or unknown: the card accepted it, the money is not here
        # yet. The webhook settles it when Razorpay says it was captured.
        row.status, row.payment_ref = "authorized", data.razorpay_payment_id
    db.commit()
    return _out(inv, [row])


class SimulateIn(BaseModel):
    method_token: str = "tok_visa"


@router.post("/payments/{payment_id}/simulate")
def simulate(payment_id: int, data: SimulateIn = SimulateIn(), db: Session = Depends(get_db),
             user=Depends(get_current_user)):
    """A demo payment. Refused once a real gateway is configured."""
    row = db.query(Payment).filter(Payment.id == payment_id, Payment.user_id == _uid(user)).first()
    if not row:
        raise HTTPException(status_code=404, detail="No such payment")
    if gateway.gateway_enabled() or not row.simulated:
        raise HTTPException(status_code=409, detail="Payments are live here; a simulated payment is refused")
    inv = db.query(Invoice).filter(Invoice.id == row.invoice_id).first()
    if row.status == "captured":
        return _out(inv, [row])
    result = gateway.simulate_payment(data.method_token)
    if not result.ok:
        row.status, row.failure_reason = "failed", result.failure_reason
        db.commit()
        raise HTTPException(status_code=402, detail=result.failure_reason)
    _settle(inv, row, result.reference, "simulated")
    db.commit()
    return _out(inv, [row])


class RefundIn(BaseModel):
    reason: str


@router.post("/invoices/{invoice_id}/refund")
def refund(invoice_id: int, data: RefundIn, db: Session = Depends(get_db), staff=Depends(require_staff)):
    if len((data.reason or "").strip()) < 3:
        raise HTTPException(status_code=422, detail="Say why the money is being returned")
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="No such invoice")
    row = db.query(Payment).filter(Payment.invoice_id == inv.id, Payment.status == "captured").first()
    if not row:
        raise HTTPException(status_code=409, detail="Nothing was paid on this invoice")
    result = gateway.refund(payment_reference=row.payment_ref or "", amount_cents=row.amount_cents,
                            idempotency_key=f"refund-{inv.id}-{row.id}")
    if not result.ok:
        raise HTTPException(status_code=502, detail=result.failure_reason or "The refund did not go through")
    row.status, row.refund_ref = "refunded", result.reference
    inv.paid_cents -= row.amount_cents
    inv.status, inv.note = "refunded", data.reason.strip()
    db.commit()
    return _out(inv, [row])


@router.post("/webhook")
async def webhook(request: Request, x_razorpay_signature: str = Header(default=""),
                  db: Session = Depends(get_db)):
    """Signed by Razorpay or refused (fails closed with no webhook secret)."""
    raw = await request.body()
    if not gateway.verify_webhook_signature(raw, x_razorpay_signature):
        raise HTTPException(status_code=401, detail="Unsigned webhook")
    try:
        event = json.loads(raw or b"{}")
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Malformed webhook")
    entity = (((event.get("payload") or {}).get("payment") or {}).get("entity") or {})
    row = db.query(Payment).filter(Payment.order_ref == (entity.get("order_id") or "")).first()
    if not row:
        return {"status": "ignored", "reason": "unknown order"}
    if row.status in ("captured", "refunded"):
        return {"status": "already settled"}         # Razorpay retries
    kind = event.get("event") or ""
    if kind == "payment.authorized":
        row.status, row.payment_ref = "authorized", entity.get("id") or row.payment_ref
        db.commit()
        return {"status": "authorized", "reason": "awaiting capture"}
    if kind in ("payment.captured", "order.paid"):
        inv = db.query(Invoice).filter(Invoice.id == row.invoice_id).first()
        if inv:
            _settle(inv, row, entity.get("id") or row.payment_ref or "", "razorpay")
            db.commit()
            return {"status": "settled"}
    if kind == "payment.failed":
        row.status, row.failure_reason = "failed", (entity.get("error_description") or "declined")[:200]
        db.commit()
        return {"status": "failed recorded"}
    return {"status": "ignored", "reason": kind or "unknown event"}
