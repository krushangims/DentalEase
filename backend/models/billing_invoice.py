"""Auto-generated stub model for BillingInvoice."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, func
from database import Base


class BillingInvoice(Base):
    __tablename__ = "billing_invoices"
    __table_args__ = {"extend_existing": True}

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
