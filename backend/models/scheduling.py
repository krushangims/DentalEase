"""Scheduling: services, working hours, time off, bookings, and the holds that make a clash impossible."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, UniqueConstraint

from database import Base


class SchedService(Base):
    __tablename__ = "sched_services"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    minutes = Column(Integer, nullable=False)
    place = Column(String(300), default="")
    active = Column(Boolean, default=True, nullable=False)
    created_by = Column(String(64), default="")


class SchedHours(Base):
    __tablename__ = "sched_hours"
    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(String(64), index=True, nullable=False)
    weekday = Column(Integer, nullable=False)          # 0 Monday ... 6 Sunday
    start = Column(String(5), nullable=False)          # HH:MM, wall clock
    end = Column(String(5), nullable=False)


class SchedTimeOff(Base):
    __tablename__ = "sched_time_off"
    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(String(64), index=True, nullable=False)
    start_at = Column(DateTime, nullable=False)        # UTC
    end_at = Column(DateTime, nullable=False)
    reason = Column(String(300), default="")


class SchedBooking(Base):
    __tablename__ = "sched_bookings"
    id = Column(Integer, primary_key=True, index=True)
    number = Column(String(32), index=True)
    customer_id = Column(String(64), index=True, nullable=False)
    customer_name = Column(String(200), default="")
    staff_id = Column(String(64), index=True, nullable=False)
    staff_name = Column(String(200), default="")
    service_id = Column(Integer, index=True, nullable=False)
    service_name = Column(String(160), default="")     # as booked, whatever it is renamed to later
    minutes = Column(Integer, nullable=False)
    place = Column(String(300), default="")
    start_at = Column(DateTime, index=True, nullable=False)    # UTC
    end_at = Column(DateTime, nullable=False)
    status = Column(String(15), default="booked", nullable=False)  # booked | completed | no_show | cancelled
    cancel_reason = Column(Text, default="")
    # A visit at the person's home (N33): where, how long, notes for the visit.
    # The address is private: the router shows it only to the person, the staff
    # member making the visit and admins.
    visit_address = Column(Text, default="")
    care_amount = Column(Integer, nullable=True)
    care_unit = Column(String(8), default="")          # hours | days
    instructions = Column(Text, default="")
    # N20: the staff member making the visit checks in and out (UTC)
    checked_in_at = Column(DateTime, nullable=True)
    checked_out_at = Column(DateTime, nullable=True)
    created_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class SchedAddress(Base):
    """N34: a person's own saved addresses, picked when booking a home visit."""
    __tablename__ = "sched_addresses"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), index=True, nullable=False)
    label = Column(String(80), default="")
    address = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class SchedHold(Base):
    """One row per 5 minutes of a person's time. The unique key is what refuses a
    clash: two bookings cannot both write the same person's same 5 minutes."""
    __tablename__ = "sched_holds"
    __table_args__ = (UniqueConstraint("owner", "cell_at", name="uq_sched_hold"),)
    id = Column(Integer, primary_key=True, index=True)
    owner = Column(String(70), nullable=False)         # s:<staff id> | c:<customer id>
    cell_at = Column(DateTime, nullable=False)         # UTC
    booking_id = Column(Integer, index=True, nullable=False)
