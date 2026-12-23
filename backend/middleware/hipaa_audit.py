"""HIPAA Audit Logging Middleware — logs every API request touching PHI."""
import json
import time
import logging
from datetime import datetime
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from database import SessionLocal
from models.audit_log import AuditLog

logger = logging.getLogger("hipaa_audit")

# Paths that access Protected Health Information
PHI_PATHS = [
    "/api/patients", "/api/records", "/api/prescriptions", "/api/orders",
    "/api/claims", "/api/policies", "/api/tests", "/api/bookings",
    "/api/consultations", "/api/reports", "/api/doctors",
]

# Paths to exclude from audit logging
EXCLUDE_PATHS = ["/health", "/docs", "/redoc", "/openapi.json", "/api/auth/login", "/api/auth/register"]


class HIPAAAuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Skip non-API and excluded paths
        path = request.url.path
        if not path.startswith("/api") or any(path.startswith(e) for e in EXCLUDE_PATHS):
            return await call_next(request)

        start_time = time.time()
        response = await call_next(request)
        duration = time.time() - start_time

        # Determine if PHI was accessed
        phi_accessed = any(path.startswith(p) for p in PHI_PATHS)

        # Extract user info from request state (set by auth middleware)
        user_id = getattr(request.state, "user_id", None)
        user_email = getattr(request.state, "user_email", None)
        user_role = getattr(request.state, "user_role", None)

        audit_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "user_id": str(user_id) if user_id else "anonymous",
            "user_email": user_email or "unknown",
            "user_role": user_role or "unknown",
            "action": request.method,
            "resource": path,
            "ip_address": request.client.host if request.client else "unknown",
            "status_code": response.status_code,
            "duration_ms": round(duration * 1000, 2),
            "phi_accessed": phi_accessed,
        }

        # Log to structured logger (can be sent to SIEM)
        if phi_accessed:
            logger.warning("PHI_ACCESS: %s", json.dumps(audit_entry))
        else:
            logger.info("API_ACCESS: %s", json.dumps(audit_entry))

        # Persist to database (async, non-blocking)
        try:
            db = SessionLocal()
            try:
                log = AuditLog(
                    user_id=audit_entry["user_id"],
                    user_email=audit_entry["user_email"],
                    user_role=audit_entry["user_role"],
                    action=request.method,
                    resource_type=path.split("/")[2] if len(path.split("/")) > 2 else "unknown",
                    resource_id=path.split("/")[3] if len(path.split("/")) > 3 else None,
                    ip_address=audit_entry["ip_address"],
                    status_code=audit_entry["status_code"],
                    phi_accessed="yes" if phi_accessed else "no",
                    details=json.dumps(audit_entry),
                )
                db.add(log)
                db.commit()
            finally:
                db.close()
        except Exception as e:
            logger.error(f"Failed to persist audit log: {e}")

        return response
