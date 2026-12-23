"""HIPAA Emergency Access — break-glass procedure for critical situations."""
import uuid
import logging
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
# FIXME: Module 'database' not found
from database import Base

logger = logging.getLogger("hipaa_emergency")


class EmergencyAccessLog(Base):
    """Logs every emergency (break-glass) access to PHI.
    HIPAA § 164.312(a)(2)(ii) — Emergency Access Procedure.
    """
    __tablename__ = "emergency_access_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    patient_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    accessed_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    reason = Column(Text, nullable=False)  # Must provide justification
    reviewed = Column(Boolean, default=False)
    reviewed_by = Column(UUID(as_uuid=True), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    review_outcome = Column(String(50), nullable=True)  # approved, flagged, violation
