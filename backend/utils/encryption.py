"""AES-256 encryption utilities for PHI data at rest (HIPAA requirement)."""
import os
import base64
import logging
from cryptography.fernet import Fernet

logger = logging.getLogger(__name__)

# Generate or load encryption key from environment
_KEY = os.environ.get("ENCRYPTION_KEY")
if not _KEY:
    _KEY = Fernet.generate_key().decode()
    logger.warning("ENCRYPTION_KEY not set — generated ephemeral key. Set ENCRYPTION_KEY env var for persistence.")

_fernet = Fernet(_KEY.encode() if isinstance(_KEY, str) else _KEY)


def encrypt_phi(plaintext: str) -> str:
    """Encrypt a PHI string using AES-256 (Fernet). Returns base64 ciphertext."""
    if not plaintext:
        return ""
    return _fernet.encrypt(plaintext.encode()).decode()


def decrypt_phi(ciphertext: str) -> str:
    """Decrypt a PHI ciphertext back to plaintext."""
    if not ciphertext:
        return ""
    try:
        return _fernet.decrypt(ciphertext.encode()).decode()
    except Exception:
        logger.error("Failed to decrypt PHI — key may have changed")
        return "[ENCRYPTED]"
