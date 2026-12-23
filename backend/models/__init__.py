"""
Models package init — auto-discovers and imports all model files.
Re-exports ALL public classes so `from models import User, Appointment, ...` works.
"""

import importlib
import pkgutil
import os
import inspect

_models_dir = os.path.dirname(__file__)
_all_names = []

for _mod_info in pkgutil.iter_modules([_models_dir]):
    if _mod_info.name.startswith("_"):
        continue
    try:
        _mod = importlib.import_module(f"models.{_mod_info.name}")
        # Re-export all public classes (SQLAlchemy models) into this namespace
        for _name, _obj in inspect.getmembers(_mod, inspect.isclass):
            if not _name.startswith("_") and _obj.__module__ == _mod.__name__:
                globals()[_name] = _obj
                _all_names.append(_name)
    except Exception as _e:
        import logging
        logging.getLogger(__name__).warning(
            "Could not import model %s: %s", _mod_info.name, _e
        )

__all__ = _all_names
from .dental_image import DentalImage
from .dental_record import DentalRecord
from .follow_ups import FollowUps
from .invoice import Invoice
from .message import Message
from .profile import Profile
from .session import Session
