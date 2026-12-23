"""Consent and privacy requests, for the privacy-rights router.

Portable types: the user id is kept as text so it matches an integer or a
UUID primary key alike.
"""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text

# FIXME: Module 'database' not found
from database import Base


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), nullable=False, index=True)
    consent_type = Column(String(100), nullable=False)
    granted = Column(Boolean, default=False, nullable=False)
    granted_at = Column(DateTime, nullable=True)
    revoked_at = Column(DateTime, nullable=True)
    purpose = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class PrivacyRequest(Base):
    """Something a person asked of their data that staff must answer."""
    __tablename__ = "privacy_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), nullable=False, index=True)
    kind = Column(String(30), default="deletion", nullable=False)
    status = Column(String(30), default="pending", nullable=False)   # pending, completed, declined
    reason = Column(Text, nullable=True)
    requested_at = Column(DateTime, default=datetime.utcnow)
    due_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    handled_by = Column(String(64), nullable=True)
    staff_note = Column(Text, nullable=True)
