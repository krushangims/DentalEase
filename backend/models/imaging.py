"""Imaging studies and their images (DICOM kept, not drawn)."""
from datetime import datetime

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.orm import deferred

from database import Base


class IwStudy(Base):
    __tablename__ = "iw_studies"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    person_name = Column(String(200), default="")
    modality = Column(String(30), default="")             # X-ray, CT, MRI, Ultrasound, Photo, Other
    body_part = Column(String(80), default="")
    study_date = Column(Date, nullable=True)
    report = Column(Text, default="")
    added_by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class IwImage(Base):
    __tablename__ = "iw_images"
    id = Column(Integer, primary_key=True, index=True)
    study_id = Column(Integer, ForeignKey("iw_studies.id", ondelete="CASCADE"), index=True, nullable=False)
    label = Column(String(120), default="")
    filename = Column(String(200), default="")
    mime = Column(String(40), nullable=False)
    size = Column(Integer, nullable=False)
    data = deferred(Column(LargeBinary, nullable=False))
    created_at = Column(DateTime, default=datetime.utcnow)
