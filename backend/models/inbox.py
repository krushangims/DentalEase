"""Conversations, their messages, and how far each person has read."""
from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


class Thread(Base):
    __tablename__ = "inbox_threads"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(String(64), index=True, nullable=False)   # the person the conversation is with
    customer_name = Column(String(200), default="")
    subject = Column(String(200), nullable=False)
    status = Column(String(10), default="open")                   # open | closed
    created_by = Column(String(64))
    created_at = Column(DateTime, default=datetime.utcnow)
    last_message_at = Column(DateTime, default=datetime.utcnow, index=True)


class Message(Base):
    __tablename__ = "inbox_messages"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(Integer, index=True, nullable=False)
    author_id = Column(String(64), nullable=False)
    author_name = Column(String(200), default="")
    from_staff = Column(Integer, default=0)                       # 1 when staff wrote it
    body = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ThreadRead(Base):
    """The last message a person has read in a conversation."""
    __tablename__ = "inbox_reads"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(Integer, index=True, nullable=False)
    user_id = Column(String(64), index=True, nullable=False)
    last_read_id = Column(Integer, default=0)
