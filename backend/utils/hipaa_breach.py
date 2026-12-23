"""HIPAA Breach Detection — monitors failed logins, unusual access patterns."""
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Tuple
from collections import defaultdict

logger = logging.getLogger("hipaa_breach")

# Configuration
FAILED_LOGIN_THRESHOLD = 10      # per IP in window
UNUSUAL_ACCESS_THRESHOLD = 50    # requests per user in window
DETECTION_WINDOW_MINUTES = 15
OFF_HOURS_START = 22             # 10 PM
OFF_HOURS_END = 6                # 6 AM

# In-memory tracking (use Redis in production)
_failed_logins: Dict[str, List[datetime]] = defaultdict(list)
_access_counts: Dict[str, List[datetime]] = defaultdict(list)
_breach_incidents: List[dict] = []


def record_failed_login(ip_address: str, email: str = ""):
    """Record a failed login attempt. Triggers alert if threshold exceeded."""
    now = datetime.utcnow()
    _failed_logins[ip_address].append(now)

    # Clean old entries
    cutoff = now - timedelta(minutes=DETECTION_WINDOW_MINUTES)
    _failed_logins[ip_address] = [t for t in _failed_logins[ip_address] if t > cutoff]

    count = len(_failed_logins[ip_address])
    if count >= FAILED_LOGIN_THRESHOLD:
        incident = {
            "type": "brute_force_suspected",
            "ip_address": ip_address,
            "email_attempted": email,
            "failed_count": count,
            "window_minutes": DETECTION_WINDOW_MINUTES,
            "detected_at": now.isoformat(),
            "severity": "high",
        }
        _breach_incidents.append(incident)
        logger.critical("BREACH_ALERT: Brute force suspected from IP %s (%d failures in %d min)",
                       ip_address, count, DETECTION_WINDOW_MINUTES)
        return True
    return False


def record_phi_access(user_id: str, resource: str):
    """Record PHI access. Triggers alert if unusual volume detected."""
    now = datetime.utcnow()
    _access_counts[user_id].append(now)

    cutoff = now - timedelta(minutes=DETECTION_WINDOW_MINUTES)
    _access_counts[user_id] = [t for t in _access_counts[user_id] if t > cutoff]

    count = len(_access_counts[user_id])
    if count >= UNUSUAL_ACCESS_THRESHOLD:
        incident = {
            "type": "unusual_access_volume",
            "user_id": user_id,
            "access_count": count,
            "window_minutes": DETECTION_WINDOW_MINUTES,
            "detected_at": now.isoformat(),
            "severity": "medium",
        }
        _breach_incidents.append(incident)
        logger.warning("BREACH_ALERT: Unusual access volume for user %s (%d accesses in %d min)",
                      user_id, count, DETECTION_WINDOW_MINUTES)

    # Off-hours access check
    if OFF_HOURS_START <= now.hour or now.hour < OFF_HOURS_END:
        logger.info("OFF_HOURS_ACCESS: user=%s resource=%s time=%s", user_id, resource, now.isoformat())


def get_breach_incidents(since_hours: int = 24) -> List[dict]:
    """Get recent breach incidents for admin review."""
    cutoff = datetime.utcnow() - timedelta(hours=since_hours)
    return [i for i in _breach_incidents if i["detected_at"] > cutoff.isoformat()]


def get_security_summary() -> dict:
    """Get security summary for admin dashboard."""
    now = datetime.utcnow()
    cutoff = now - timedelta(hours=24)
    recent_incidents = [i for i in _breach_incidents if i["detected_at"] > cutoff.isoformat()]
    return {
        "total_incidents_24h": len(recent_incidents),
        "high_severity": len([i for i in recent_incidents if i.get("severity") == "high"]),
        "tracked_ips": len(_failed_logins),
        "tracked_users": len(_access_counts),
    }
