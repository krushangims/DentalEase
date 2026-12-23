"""Plans a customer can subscribe to, their subscriptions, and what Razorpay said."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text

from database import Base


class MemberPlan(Base):
    __tablename__ = "member_plans"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    description = Column(Text, default="")
    amount_cents = Column(Integer, nullable=False)       # minor units
    currency = Column(String(3), nullable=False)
    period = Column(String(10), nullable=False)          # daily, weekly, monthly, yearly
    every = Column(Integer, default=1, nullable=False)   # every 28 days: daily, 28
    active = Column(Boolean, default=True, nullable=False)
    gateway_plan_id = Column(String(64), nullable=True)  # set once Razorpay has it; then the price is fixed
    created_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class MemberSubscription(Base):
    __tablename__ = "member_subscriptions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), index=True, nullable=False)
    # the owner's id while live, null once ended: unique, so one live subscription each
    live_key = Column(String(64), unique=True, nullable=True)
    plan_id = Column(Integer, index=True, nullable=False)
    plan_name = Column(String(120), default="")          # as bought, whatever the plan is renamed to
    amount_cents = Column(Integer, nullable=False)
    currency = Column(String(3), nullable=False)
    # starting -> created -> authenticated -> active -> pending/halted/paused -> cancelled/completed/expired
    status = Column(String(16), default="starting", index=True, nullable=False)
    gateway_id = Column(String(64), unique=True, nullable=True)
    cancel_at_period_end = Column(Boolean, default=False, nullable=False)
    current_period_end = Column(DateTime, nullable=True)
    last_event_at = Column(Integer, default=0, nullable=False)  # the newest signed event applied
    created_at = Column(DateTime, default=datetime.utcnow)
    ended_at = Column(DateTime, nullable=True)


class MemberSubscriptionEvent(Base):
    """What Razorpay told us, once each: it retries."""
    __tablename__ = "member_subscription_events"
    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(120), unique=True, nullable=False)
    gateway_id = Column(String(64), index=True, default="")
    event = Column(String(60), default="")
    received_at = Column(DateTime, default=datetime.utcnow)
