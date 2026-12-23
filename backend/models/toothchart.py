"""The clinic's tooth conditions, and every entry on a person's chart."""
from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Integer, String, Text

from database import Base


class TcCondition(Base):
    __tablename__ = "tc_conditions"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), default="")          # a starting condition; its name is in the app's languages
    name = Column(String(80), default="")          # the clinic's own name; empty keeps the starting one
    color = Column(String(7), nullable=False)
    position = Column(Integer, default=0, nullable=False)
    active = Column(Boolean, default=True, nullable=False)


class TcEntry(Base):
    """One finding on one tooth. Never edited: a wrong one is marked entered in error."""
    __tablename__ = "tc_entries"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    tooth = Column(String(2), nullable=False)        # FDI number, e.g. "36" or "75"
    condition_id = Column(Integer, nullable=True)
    cond_code = Column(String(40), default="")       # as it was when recorded
    cond_name = Column(String(80), default="")
    color = Column(String(7), default="#9e9e9e")
    surfaces = Column(String(5), default="")         # any of M O D B L
    note = Column(Text, default="")
    done_on = Column(Date, nullable=False)
    recorded_by = Column(String(64), default="")
    recorded_by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    voided = Column(Boolean, default=False, nullable=False)
    void_reason = Column(Text, default="")
    voided_by_name = Column(String(200), default="")
    voided_at = Column(DateTime, nullable=True)
