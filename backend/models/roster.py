"""Staff roster: shifts, and the weeks that are published."""
from datetime import datetime

from sqlalchemy import Column, Date, DateTime, Integer, String

from database import Base


class RoShift(Base):
    __tablename__ = "ro_shifts"
    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(String(64), index=True, nullable=False)
    staff_name = Column(String(200), default="")
    role = Column(String(80), default="")
    area = Column(String(120), default="")         # ward or area, as typed
    day = Column(Date, index=True, nullable=False)  # the day the shift starts
    start_time = Column(String(5), nullable=False)  # HH:MM
    end_time = Column(String(5), nullable=False)    # HH:MM; at or before the start: the next day
    starts_at = Column(DateTime, index=True, nullable=False)
    ends_at = Column(DateTime, index=True, nullable=False)
    minutes = Column(Integer, nullable=False)
    note = Column(String(500), default="")
    by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class RoWeek(Base):
    """A published week (Monday). A week without a row is a draft."""
    __tablename__ = "ro_weeks"
    id = Column(Integer, primary_key=True, index=True)
    week_start = Column(Date, unique=True, index=True, nullable=False)
    published_at = Column(DateTime, default=datetime.utcnow)
    published_by = Column(String(200), default="")
