"""Auto-generated stub model for Progress."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, func
from database import Base


class Progress(Base):
    __tablename__ = "progresss"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, default="")
    description = Column(Text, default="")
    status = Column(String, default="active")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    data = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}

# --- Auto-generated missing definitions ---
ProgressEntry = False
ProgressMeasure = False
