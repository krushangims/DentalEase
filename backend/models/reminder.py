"""Reminders: what is due, for whom, by which channel, and what became of it."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, UniqueConstraint

from database import Base


class Reminder(Base):
    __tablename__ = "reminders_due"
    __table_args__ = (UniqueConstraint("dedupe_key", name="uq_reminder_once"),)
    id = Column(Integer, primary_key=True, index=True)
    kind = Column(String(20), index=True, nullable=False)       # visit | general
    ref = Column(String(64), index=True, nullable=False)        # booking:12 | manual:<id>
    user_id = Column(String(64), index=True, nullable=False)
    channel = Column(String(10), nullable=False)                # in-app | email | sms
    offset_minutes = Column(Integer, default=0, nullable=False)
    due_at = Column(DateTime, index=True, nullable=False)       # UTC
    event_at = Column(DateTime, nullable=True)                  # the visit; UTC
    expires_at = Column(DateTime, nullable=True)                # too late to send after this
    label = Column(String(160), default="")                     # shown in the app; never sent
    # pending | sending | sent | failed | not-configured | turned-off | opted-out | missed | cancelled
    status = Column(String(20), index=True, default="pending", nullable=False)
    reason = Column(Text, nullable=True)
    dedupe_key = Column(String(160), nullable=False)
    claimed_at = Column(DateTime, nullable=True)
    sent_at = Column(DateTime, nullable=True)
    created_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class ReminderOptOut(Base):
    __tablename__ = "reminder_opt_outs"
    __table_args__ = (UniqueConstraint("user_id", "kind", name="uq_reminder_opt_out"),)
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), index=True, nullable=False)
    kind = Column(String(20), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ReminderSettings(Base):
    __tablename__ = "reminder_settings"
    id = Column(Integer, primary_key=True)
    quiet_on = Column(Boolean, default=True, nullable=False)
    quiet_start = Column(String(5), default="21:00", nullable=False)   # wall clock
    quiet_end = Column(String(5), default="08:00", nullable=False)
    offsets_minutes = Column(Text, default="[1440]", nullable=False)   # before a visit
    channels = Column(Text, default='["in-app", "email", "sms"]', nullable=False)
