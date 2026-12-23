"""Invoices and the attempts to pay them."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text

from database import Base


class Invoice(Base):
    __tablename__ = "billing_invoices"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True)
    number = Column(String(32), unique=True, index=True)
    user_id = Column(String(64), index=True, nullable=False)     # the account that owes it
    description = Column(Text, nullable=False)
    amount_cents = Column(Integer, nullable=False)               # minor units
    paid_cents = Column(Integer, default=0, nullable=False)
    currency = Column(String(3), nullable=False)
    status = Column(String(20), default="unpaid", nullable=False)  # unpaid, paid, void, refunded
    due_date = Column(String(10), nullable=True)
    note = Column(Text, nullable=True)
    created_by = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)


class Payment(Base):
    __tablename__ = "billing_payments"

    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, index=True, nullable=False)
    user_id = Column(String(64), index=True, nullable=False)
    amount_cents = Column(Integer, nullable=False)
    currency = Column(String(3), nullable=False)
    # created -> authorized (a hold) -> captured (money) | failed | refunded
    status = Column(String(20), default="created", nullable=False)
    simulated = Column(Boolean, default=True, nullable=False)
    provider = Column(String(20), default="simulated")
    order_ref = Column(String(64), index=True)
    payment_ref = Column(String(64), nullable=True)
    refund_ref = Column(String(64), nullable=True)
    failure_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
