"""HIPAA Session Management — auto-logout, concurrent session limits."""
import uuid
import logging
from datetime import datetime, timedelta
from typing import Optional, Dict
from fastapi import HTTPException, Request

logger = logging.getLogger("hipaa_session")

# Configuration
SESSION_TIMEOUT_MINUTES = 15  # Auto-logout after 15 min inactivity
MAX_CONCURRENT_SESSIONS = 2   # Max sessions per user
SESSION_STORE: Dict[str, dict] = {}  # In production, use Redis


def create_session(user_id: str, ip_address: str, user_agent: str = "") -> str:
    """Create a new session, enforce concurrent session limit."""
    # Count active sessions for this user
    user_sessions = [
        sid for sid, s in SESSION_STORE.items()
        if s["user_id"] == user_id and not _is_expired(s)
    ]

    if len(user_sessions) >= MAX_CONCURRENT_SESSIONS:
        # Revoke oldest session
        oldest = min(user_sessions, key=lambda sid: SESSION_STORE[sid]["last_activity"])
        revoke_session(oldest)
        logger.warning("Session limit exceeded for user %s — revoked oldest session", user_id)

    session_id = str(uuid.uuid4())
    SESSION_STORE[session_id] = {
        "user_id": user_id,
        "created_at": datetime.utcnow(),
        "last_activity": datetime.utcnow(),
        "ip_address": ip_address,
        "user_agent": user_agent,
    }

    logger.info("Session created for user %s from %s", user_id, ip_address)
    return session_id


def validate_session(session_id: str) -> Optional[str]:
    """Validate session is active and not expired. Returns user_id or None."""
    session = SESSION_STORE.get(session_id)
    if not session:
        return None

    if _is_expired(session):
        logger.info("Session %s expired (inactive %d min)", session_id, SESSION_TIMEOUT_MINUTES)
        revoke_session(session_id)
        return None

    # Update last activity
    session["last_activity"] = datetime.utcnow()
    return session["user_id"]


def revoke_session(session_id: str):
    """Revoke/destroy a session."""
    if session_id in SESSION_STORE:
        user_id = SESSION_STORE[session_id]["user_id"]
        del SESSION_STORE[session_id]
        logger.info("Session %s revoked for user %s", session_id, user_id)


def revoke_all_sessions(user_id: str):
    """Revoke all sessions for a user (admin force-logout)."""
    to_revoke = [sid for sid, s in SESSION_STORE.items() if s["user_id"] == user_id]
    for sid in to_revoke:
        revoke_session(sid)
    logger.warning("All %d sessions revoked for user %s", len(to_revoke), user_id)


def get_active_sessions(user_id: str) -> list:
    """Get list of active sessions for a user."""
    return [
        {"session_id": sid, "ip": s["ip_address"], "last_activity": s["last_activity"].isoformat()}
        for sid, s in SESSION_STORE.items()
        if s["user_id"] == user_id and not _is_expired(s)
    ]


def _is_expired(session: dict) -> bool:
    return datetime.utcnow() - session["last_activity"] > timedelta(minutes=SESSION_TIMEOUT_MINUTES)
