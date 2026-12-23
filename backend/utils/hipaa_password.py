"""HIPAA Password Policy — complexity, expiry, history, lockout."""
import re
import logging
from datetime import datetime, timedelta
from typing import Optional, Tuple

logger = logging.getLogger("hipaa_password")

# Configuration
MIN_LENGTH = 8
REQUIRE_UPPERCASE = True
REQUIRE_LOWERCASE = True
REQUIRE_NUMBER = True
REQUIRE_SPECIAL = True
PASSWORD_EXPIRY_DAYS = 90
PASSWORD_HISTORY_COUNT = 5  # Cannot reuse last N passwords
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 30


def validate_password_strength(password: str) -> Tuple[bool, str]:
    """Validate password meets HIPAA complexity requirements.
    Returns (is_valid, error_message).
    """
    if len(password) < MIN_LENGTH:
        return False, f"Password must be at least {MIN_LENGTH} characters"
    if REQUIRE_UPPERCASE and not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter"
    if REQUIRE_LOWERCASE and not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter"
    if REQUIRE_NUMBER and not re.search(r"[0-9]", password):
        return False, "Password must contain at least one number"
    if REQUIRE_SPECIAL and not re.search(r"[!@#$%^&*()_+\-=\[\]{}|;:,.<>?/~`]", password):
        return False, "Password must contain at least one special character"
    return True, ""


def check_password_expiry(last_changed: Optional[datetime]) -> Tuple[bool, int]:
    """Check if password has expired.
    Returns (is_expired, days_remaining).
    """
    if not last_changed:
        return True, 0
    expiry_date = last_changed + timedelta(days=PASSWORD_EXPIRY_DAYS)
    remaining = (expiry_date - datetime.utcnow()).days
    return remaining <= 0, max(remaining, 0)


def check_password_history(new_password_hash: str, password_history: list) -> bool:
    """Check if password was used recently.
    Returns True if password is in history (not allowed).
    """
    recent = password_history[-PASSWORD_HISTORY_COUNT:] if password_history else []
    return new_password_hash in recent


def check_account_lockout(failed_attempts: int, last_failed: Optional[datetime]) -> Tuple[bool, int]:
    """Check if account is locked due to failed attempts.
    Returns (is_locked, minutes_remaining).
    """
    if failed_attempts < MAX_FAILED_ATTEMPTS:
        return False, 0
    if not last_failed:
        return False, 0
    lockout_until = last_failed + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
    remaining = (lockout_until - datetime.utcnow()).total_seconds() / 60
    if remaining <= 0:
        return False, 0
    return True, int(remaining)
