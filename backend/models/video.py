"""Video visits and the handshake messages of their calls. No media is ever stored here."""
from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


class VideoVisit(Base):
    __tablename__ = "video_visits"

    id = Column(Integer, primary_key=True, index=True)
    number = Column(String(32), unique=True, index=True)
    patient_id = Column(String(64), index=True)
    patient_name = Column(String(200), default="")
    clinician_id = Column(String(64), index=True)
    clinician_name = Column(String(200), default="")
    scheduled_at = Column(DateTime, index=True)        # UTC
    status = Column(String(15), default="scheduled")   # scheduled | in_progress | ended | cancelled
    patient_joined_at = Column(DateTime, nullable=True)
    clinician_joined_at = Column(DateTime, nullable=True)
    ended_at = Column(DateTime, nullable=True)
    created_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class VideoSignal(Base):
    __tablename__ = "video_signals"
    # Each browser reads "id > the last I saw": an id used again would be a message never read.
    __table_args__ = {"sqlite_autoincrement": True}

    id = Column(Integer, primary_key=True, index=True)
    visit_id = Column(Integer, index=True)
    from_role = Column(String(10))                     # patient | clinician
    kind = Column(String(10))                          # offer | answer | candidate | bye
    payload = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
