"""Every attempt to tell someone something: sent, failed or not-configured."""
from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


class Delivery(Base):
    __tablename__ = "notify_deliveries"

    id = Column(Integer, primary_key=True, index=True)
    event = Column(String(30), index=True)        # message | invoice
    channel = Column(String(10))                  # email | sms
    user_id = Column(String(64), index=True)
    to_masked = Column(String(64))                # j***@x.com, ***1234 — never the whole address
    status = Column(String(20))                   # sent | failed | not-configured | turned-off
    reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
