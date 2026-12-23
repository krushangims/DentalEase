"""A time a person types is the clinic's wall clock (APP_TIMEZONE); the database holds UTC."""
import os
from datetime import datetime, timezone
from typing import Optional


def zone():
    """The clinic's zone, or None when APP_TIMEZONE is empty or not a zone (never guessed)."""
    name = os.getenv("APP_TIMEZONE", "").strip()
    if not name:
        return None
    try:
        from zoneinfo import ZoneInfo
        return ZoneInfo(name)
    except Exception:
        return None


def zone_name() -> str:
    return os.getenv("APP_TIMEZONE", "").strip() if zone() else "UTC"


def to_utc(local: datetime) -> Optional[datetime]:
    """UTC for a wall-clock time. None: the clock skips that time (daylight saving)."""
    z = zone()
    if z is None:
        return local
    at = local.replace(tzinfo=z).astimezone(timezone.utc)
    if at.astimezone(z).replace(tzinfo=None) != local:
        return None
    return at.replace(tzinfo=None)


def to_local(utc: datetime) -> datetime:
    z = zone()
    return utc if z is None else utc.replace(tzinfo=timezone.utc).astimezone(z).replace(tzinfo=None)


def now_local() -> datetime:
    return to_local(datetime.utcnow())


def parse_local(text: str) -> Optional[datetime]:
    """YYYY-MM-DDTHH:MM, with no zone: the zone is the clinic's."""
    try:
        return datetime.strptime(str(text or "").strip(), "%Y-%m-%dT%H:%M")
    except ValueError:
        return None


def show(local: datetime) -> str:
    return local.strftime("%Y-%m-%dT%H:%M")
