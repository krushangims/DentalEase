"""Auto-generated stub model for Prescription."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, func
from database import Base


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(Integer, primary_key=True, index=True)
    prescription_id = Column(String, nullable=True, index=True)
    patient_id = Column(Integer, nullable=True, index=True)
    provider_id = Column(Integer, nullable=True, index=True)
    date_issued = Column(DateTime, nullable=True)
    medications = Column(String, default="")
    notes = Column(String, default="")
    status = Column(String, default="")
    user_id = Column(Integer, nullable=True, index=True)
    name = Column(String, default="")
    description = Column(String, default="")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}
