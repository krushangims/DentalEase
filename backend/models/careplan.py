"""Goals, each for one person, and that person's check-ins."""
from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, Integer, String, Text, UniqueConstraint

from database import Base


class CareGoal(Base):
    __tablename__ = "care_goals"

    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    title = Column(String(200), nullable=False)
    details = Column(Text, default="")
    target_date = Column(Date, nullable=False)
    status = Column(String(10), default="open", index=True, nullable=False)   # open | met | stopped
    measure_key = Column(String(48), default="")      # B3: the progress measure it follows
    target_value = Column(Float, nullable=True)
    created_by = Column(String(64), default="")
    created_by_name = Column(String(200), default="")
    closed_by_name = Column(String(200), default="")
    closed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class GoalCheckin(Base):
    __tablename__ = "care_goal_checkins"
    __table_args__ = (UniqueConstraint("goal_id", "on_date", name="uq_care_goal_checkin_day"),)

    id = Column(Integer, primary_key=True, index=True)
    goal_id = Column(Integer, index=True, nullable=False)
    person_id = Column(String(64), index=True, nullable=False)
    on_date = Column(Date, nullable=False)
    done = Column(Boolean, default=True, nullable=False)
    note = Column(String(500), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
