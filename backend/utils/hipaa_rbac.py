"""HIPAA Role-Based Access Control — restricts data access by user role."""
from enum import Enum
from typing import List, Optional
from fastapi import HTTPException, Depends
from functools import wraps
from auth import get_current_user

class UserRole(str, Enum):
    ADMIN = "admin"
    DOCTOR = "doctor"
    NURSE = "nurse"
    PHARMACIST = "pharmacist"
    RECEPTIONIST = "receptionist"
    LAB_TECH = "lab_tech"
    BILLING = "billing"
    PATIENT = "patient"

# Permission matrix: role → list of allowed resource prefixes
ROLE_PERMISSIONS = {
    UserRole.ADMIN: ["*"],  # Full access
    UserRole.DOCTOR: [
        "patients", "records", "prescriptions", "appointments", "lab_results",
        "diagnosis", "treatment", "referrals", "vitals",
    ],
    UserRole.NURSE: [
        "patients", "vitals", "appointments", "medications", "records:read",
    ],
    UserRole.PHARMACIST: [
        "prescriptions", "medications", "inventory", "orders", "products",
    ],
    UserRole.RECEPTIONIST: [
        "appointments", "patients:read", "patients:create", "billing:read",
    ],
    UserRole.LAB_TECH: [
        "lab_results", "tests", "specimens", "reports",
    ],
    UserRole.BILLING: [
        "billing", "claims", "invoices", "payments", "patients:read",
    ],
    UserRole.PATIENT: [
        "own_data",  # Special: can only access their own records
    ],
}


def check_permission(user_role: str, resource: str, action: str = "read") -> bool:
    """Check if a role has permission to access a resource."""
    role = UserRole(user_role) if isinstance(user_role, str) else user_role
    perms = ROLE_PERMISSIONS.get(role, [])

    if "*" in perms:
        return True

    resource_lower = resource.lower()
    for perm in perms:
        if ":" in perm:
            perm_resource, perm_action = perm.split(":", 1)
            if perm_resource == resource_lower and perm_action == action:
                return True
        elif perm == resource_lower:
            return True

    return False


def require_role(*allowed_roles: UserRole):
    """FastAPI dependency — restricts endpoint to specific roles."""
    async def role_checker(current_user=Depends(get_current_user)):
        user_role = getattr(current_user, "role", None) or "patient"
        if UserRole(user_role) not in allowed_roles and UserRole.ADMIN not in [UserRole(user_role)]:
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Required role: {[r.value for r in allowed_roles]}",
            )
        return current_user

    return role_checker


def require_permission(resource: str, action: str = "read"):
    """FastAPI dependency — checks permission matrix for current user."""
    async def permission_checker(current_user=Depends(get_current_user)):
        user_role = getattr(current_user, "role", None) or "patient"
        if not check_permission(user_role, resource, action):
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Role '{user_role}' lacks '{action}' permission for '{resource}'",
            )
        return current_user

    return permission_checker
