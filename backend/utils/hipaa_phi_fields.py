"""HIPAA PHI Field-Level Encryption — auto-encrypt sensitive fields in models."""
import logging
from typing import Any
from sqlalchemy import TypeDecorator, String
from utils.encryption import encrypt_phi, decrypt_phi

logger = logging.getLogger("hipaa_phi")

# Fields that MUST be encrypted when stored (PHI under HIPAA)
PHI_FIELD_NAMES = [
    "ssn", "social_security", "date_of_birth", "dob",
    "diagnosis", "diagnosis_code", "medical_record_number", "mrn",
    "insurance_id", "policy_number", "bank_account", "credit_card",
    "phone_number", "address", "email",
]


class EncryptedString(TypeDecorator):
    """SQLAlchemy column type that auto-encrypts/decrypts PHI data.

    Usage in models:
        ssn = Column(EncryptedString(255), nullable=True)
        diagnosis = Column(EncryptedString(1000), nullable=True)
    """
    impl = String
    cache_ok = True

    def process_bind_param(self, value: Any, dialect) -> Any:
        """Encrypt before storing in database."""
        if value is None:
            return None
        return encrypt_phi(str(value))

    def process_result_value(self, value: Any, dialect) -> Any:
        """Decrypt when reading from database."""
        if value is None:
            return None
        return decrypt_phi(str(value))
