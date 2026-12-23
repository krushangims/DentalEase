"""HIPAA Path-Pattern RBAC Middleware — § 164.312(a)(1) Access Control.
Default-deny: any request to a PHI path without the right role is rejected.
This catches AI-generated routers that forgot to add @require_role decorators.
"""
import os
import re
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

logger = logging.getLogger(__name__)

# Paths that unconditionally require a clinical role.
# Override via env var PHI_PATH_PREFIXES (comma-separated).
DEFAULT_PHI_PREFIXES = [
    "/api/patients", "/api/patient/",
    "/api/medical-records", "/api/medical/",
    "/api/labs", "/api/lab-results", "/api/lab/",
    "/api/prescriptions", "/api/prescription/",
    "/api/diagnoses", "/api/diagnosis/",
    "/api/ehr/", "/api/phi/",
]
ALLOWLIST_PREFIXES = ["/health", "/docs", "/openapi.json", "/api/auth", "/api/compliance-status"]

CLINICAL_ROLES = {'admin', 'clinic_administrator', 'clinician', 'dental_assistant', 'dental_surgeon', 'dentist', 'doctor', 'nurse'}


def _role_key(role) -> str:
    s = re.sub(r'[^a-z0-9]+', '_', str(role or '').strip().lower()).strip('_')
    if len(s) > 3 and s.endswith('s') and not s.endswith('ss'):
        s = s[:-1]
    return s


CUSTOMER_ROLES_FALLBACK = {'patient'}


def _is_customer(role) -> bool:
    try:
        import scaffold_crud as _sc
        r = _sc._norm_role(role)
        return r in {_sc._norm_role(c) for c in _sc.CUSTOMER_ROLES}
    except Exception:
        return bool(CUSTOMER_ROLES_FALLBACK) and _role_key(role) in CUSTOMER_ROLES_FALLBACK


def _own_rows_route(request) -> bool:
    """Does the endpoint that will answer this request keep a customer to
    their own rows? Only an endpoint scaffold_crud.mark_own_rows marked
    (`_own_rows_scoped`): the scaffold's CRUD endpoints, which all go through
    scaffold_crud.scoped. Anything else, an AI-written endpoint included, even
    in a file that imports scaffold_crud, stays closed to customers (fail
    closed): this middleware exists for exactly that endpoint."""
    try:
        from starlette.routing import Match
    except Exception:
        return False
    app = request.scope.get("app")
    for route in getattr(getattr(app, "router", None), "routes", None) or []:
        try:
            match, _ = route.matches(request.scope)
        except Exception:
            continue
        if match != Match.FULL:
            continue
        # The first full match is the endpoint Starlette will run.
        return getattr(getattr(route, "endpoint", None), "_own_rows_scoped", False) is True
    return False


def _matches_any(path: str, prefixes) -> bool:
    return any(path.startswith(p) for p in prefixes)


def _token_from_request(request):
    """Bearer header first, then the httpOnly access_token cookie (as auth.py does)."""
    header = request.headers.get("authorization", "")
    if header[:7].lower() == "bearer ":
        tok = header[7:].strip()
        if tok:
            return tok
    return request.cookies.get("access_token") or None


def _decode(token):
    """Decode with the app's own auth.decode_token; else its SECRET_KEY/ALGORITHM."""
    try:
        import auth as _auth
    except Exception:
        _auth = None
    fn = getattr(_auth, "decode_token", None) if _auth else None
    if callable(fn):
        try:
            payload = fn(token)
            return payload if isinstance(payload, dict) else None
        except Exception:
            return None
    try:
        from jose import jwt as _jwt
    except Exception:
        return None
    secret = (getattr(_auth, "SECRET_KEY", None) if _auth else None) or os.getenv("SECRET_KEY") \
        or os.getenv("JWT_SECRET_KEY")
    if not secret:
        return None
    alg = (getattr(_auth, "ALGORITHM", None) if _auth else None) or "HS256"
    try:
        return _jwt.decode(token, secret, algorithms=[alg])
    except Exception:
        return None


def _user_model():
    try:
        from models.user import User
        return User
    except Exception:
        pass
    try:
        from models import User
        return User
    except Exception:
        return None


def _load_user(payload):
    """The signed-in user (with its current role), or None when it no longer exists."""
    sub = payload.get("sub")
    if sub in (None, ""):
        return None
    User = _user_model()
    try:
        from database import SessionLocal
    except Exception:
        SessionLocal = None
    if User is None or SessionLocal is None:
        # No user table to look in: trust the signed token's own claims.
        return {"id": sub, "email": payload.get("email", ""), "role": payload.get("role", "")}
    db = SessionLocal()
    try:
        s = str(sub)
        if s.isdigit():
            return db.query(User).filter(User.id == int(s)).first()
        if hasattr(User, "email") and "@" in s:
            return db.query(User).filter(User.email == s).first()
        return db.query(User).filter(User.id == s).first()
    except Exception:
        logger.warning("RBAC: could not load user %r", sub, exc_info=True)
        return None
    finally:
        db.close()


async def _resolve_user(request):
    token = _token_from_request(request)
    if not token:
        return None
    payload = _decode(token)
    if not payload:
        return None
    from starlette.concurrency import run_in_threadpool
    return await run_in_threadpool(_load_user, payload)


def _role_of(user) -> str:
    role = getattr(user, "role", None)
    if role is None and isinstance(user, dict):
        role = user.get("role")
    role = getattr(role, "value", role)  # Enum column
    return str(role or "").strip().lower()


class HIPAARoleEnforcementMiddleware(BaseHTTPMiddleware):
    """Default-deny RBAC by URL pattern. Runs after auth middleware."""

    def __init__(self, app, phi_prefixes=None, allowlist=None):
        super().__init__(app)
        _env = os.getenv('PHI_PATH_PREFIXES', '')
        self.phi_prefixes = phi_prefixes or (
            [p.strip() for p in _env.split(',') if p.strip()]
            if _env else DEFAULT_PHI_PREFIXES
        )
        self.allowlist = allowlist or ALLOWLIST_PREFIXES

    async def dispatch(self, request, call_next):
        path = request.url.path
        # Allowlist first
        if _matches_any(path, self.allowlist):
            return await call_next(request)
        # Not a PHI path → pass through
        if not _matches_any(path, self.phi_prefixes):
            return await call_next(request)
        # PHI path — require authenticated user with clinical role
        user = getattr(request.state, 'user', None)
        if not user:
            user = await _resolve_user(request)
            if user:
                request.state.user = user
        if not user:
            logger.info('RBAC: unauthenticated access to PHI path %s', path)
            return JSONResponse({'detail': 'Authentication required'}, status_code=401)
        role = _role_of(user)
        if _role_key(role) not in CLINICAL_ROLES and _is_customer(role) and _own_rows_route(request):
            request.state.own_rows_only = True
            return await call_next(request)
        if _role_key(role) not in CLINICAL_ROLES:
            logger.info('RBAC: role %r denied PHI path %s', role, path)
            return JSONResponse({'detail': 'Insufficient permissions (HIPAA RBAC)'}, status_code=403)
        return await call_next(request)
