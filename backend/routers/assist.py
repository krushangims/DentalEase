"""The assistant: summarise a record, or answer a staff member's question.

Through llm.py: OpenAI when OPENAI_API_KEY is set, otherwise a rule-based
result. Every answer says which (model, is_mock). Staff only. It writes
nothing into any record.
"""
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import llm
from auth import get_current_user
from database import Base, get_db

router = APIRouter(tags=["Assistant"])

CUSTOMER_ROLES = ["patients"]
RESOURCES = {"patients": "Patients", "appointments": "Appointments", "dental-records": "Dental Records", "dental-images": "Dental Images", "treatment-plans": "Treatment Plans", "prescriptions": "Prescriptions", "invoices": "Billing & Invoices", "follow-ups": "Follow-Ups", "messages": "Messages"}          # resource -> label: the only records it may read
FIELDS = {"patients": {"patient_id": "Patient ID", "first_name": "First Name", "last_name": "Last Name", "date_of_birth": "Date of Birth", "gender": "Gender", "phone": "Phone", "email": "Email", "address": "Address", "insurance_provider": "Insurance Provider", "insurance_number": "Insurance Number", "status": "Status"}, "appointments": {"appointment_id": "Appointment ID", "patient_id": "Patient", "provider_id": "Provider", "appointment_date": "Date & Time", "appointment_type": "Type", "notes": "Notes", "status": "Status"}, "dental-records": {"record_id": "Record ID", "patient_id": "Patient", "visit_date": "Visit Date", "chief_complaint": "Chief Complaint", "diagnosis": "Diagnosis", "clinical_notes": "Clinical Notes", "status": "Status"}, "dental-images": {"image_id": "Image ID", "patient_id": "Patient", "upload_date": "Upload Date", "image_type": "Image Type", "image_url": "Image URL", "notes": "Notes", "status": "Status"}, "treatment-plans": {"plan_id": "Plan ID", "patient_id": "Patient", "created_date": "Created Date", "plan_details": "Plan Details", "progress": "Progress (%)", "status": "Status"}, "prescriptions": {"prescription_id": "Prescription ID", "patient_id": "Patient", "provider_id": "Provider", "date_issued": "Date Issued", "medications": "Medications", "notes": "Notes", "status": "Status"}, "invoices": {"invoice_id": "Invoice ID", "patient_id": "Patient", "date_issued": "Date Issued", "amount": "Amount ($)", "services_rendered": "Services Rendered", "payment_status": "Payment Status", "due_date": "Due Date"}, "follow-ups": {"followup_id": "Follow-Up ID", "patient_id": "Patient", "scheduled_date": "Scheduled Date", "reminder_sent": "Reminder Sent", "notes": "Notes", "status": "Status"}, "messages": {"message_id": "Message ID", "sender_id": "Sender", "recipient_id": "Recipient", "sent_at": "Sent At", "subject": "Subject", "body": "Message Body", "read": "Read"}}                # resource -> {column: the name the app shows}
AI_FIELDS = {}          # resource -> {column: name}: the fields the AI drafts, a person saves
PER_MINUTE = 20
SECRET = ("password", "hash", "token", "secret", "otp", "mfa", "api_key")
SYSTEM = ("You help the staff of a healthcare organisation. Use only the facts given. Do not diagnose, "
          "do not recommend treatment, and say when the information is not there. Be brief.")
_calls = defaultdict(deque)


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def staff(u=Depends(get_current_user)):
    if CUSTOMER_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}:
        raise HTTPException(status_code=403, detail="Staff only")
    q = _calls[str(_get(u, "id"))]
    now = time.time()
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= PER_MINUTE:
        raise HTTPException(status_code=429, detail="Too many requests; wait a minute")
    q.append(now)
    return u


def _status() -> dict:
    on = llm.llm_enabled()
    return {"enabled": on, "model": llm.model_name() if on else "rule-based"}


@router.get("/status")
def status():
    return _status()


class SummarizeIn(BaseModel):
    resource: str
    record_id: str


def _record(db, resource: str, record_id: str) -> dict:
    if resource not in RESOURCES:
        raise HTTPException(status_code=404, detail="The assistant cannot read that kind of record")
    # a Table has no truth value: `a or b` raises, so look up explicitly
    table = Base.metadata.tables.get(resource)
    if table is None:
        table = Base.metadata.tables.get(resource.replace("-", "_"))
    if table is None:
        raise HTTPException(status_code=404, detail="That kind of record does not exist yet")
    key = table.c.get("id")
    if key is None:
        raise HTTPException(status_code=404, detail="That kind of record does not exist yet")
    value = int(record_id) if str(record_id).isdigit() else record_id
    row = db.execute(table.select().where(key == value)).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="No such record")
    return {k: v for k, v in dict(row).items() if v not in (None, "") and not any(s in str(k).lower() for s in SECRET)}


def _facts(rec: dict, resource: str = "") -> str:
    names = FIELDS.get(resource, {})
    return "\n".join(f"{names.get(k) or str(k).replace('_', ' ').capitalize()}: {v}" for k, v in rec.items() if k != "id")


@router.post("/summarize")
def summarize(data: SummarizeIn, db: Session = Depends(get_db), u=Depends(staff)):
    rec = _record(db, data.resource, data.record_id)
    facts = _facts(rec, data.resource)
    text, model, mock = llm.complete(
        f"Summarise this {RESOURCES[data.resource]} record in three to five short bullet points.\n\n{facts}",
        system=SYSTEM, max_tokens=300,
        # without a model: the record's own facts, listed, and said to be so
        fallback=lambda: facts or "This record has nothing to summarise.")
    return {"text": text, "model": model, "is_mock": mock}


class DraftIn(BaseModel):
    resource: str
    record_id: str


@router.post("/draft-fields")
def draft_fields(data: DraftIn, db: Session = Depends(get_db), u=Depends(staff)):
    """Drafts for a record's AI fields (`ai_analysis`, `burnout_risk`...),
    from its other facts. Nothing is saved: the staff member sees the drafts
    in the record's form, changes them, and only their Save writes them."""
    fields = AI_FIELDS.get(data.resource) or {}
    if not fields:
        raise HTTPException(status_code=404, detail="This kind of record has no AI fields")
    rec = _record(db, data.resource, data.record_id)
    facts = _facts({k: v for k, v in rec.items() if k not in fields}, data.resource)
    if not facts:
        return {"fields": {}, "model": "rule-based", "is_mock": True,
                "note": "This record has nothing to draft from yet."}
    keys = ", ".join(f'"{k}" ({v})' for k, v in fields.items())
    text, model, mock = llm.complete(
        f"From this {RESOURCES.get(data.resource, 'record')} record, draft these fields: {keys}. "
        "Reply with one JSON object with exactly those keys and short plain-text values. "
        "Use only the facts given; write \"Not enough information\" when they do not say.\n\n" + facts,
        system=SYSTEM, max_tokens=500,
        # without a model nothing is drafted: an empty field is honest, a made-up one is not
        fallback=lambda: "{}")
    drafts = {}
    if not mock:
        import json as _json, re as _re
        m = _re.search(r"\{.*\}", text or "", _re.S)
        try:
            got = _json.loads(m.group(0)) if m else {}
        except ValueError:
            got = {}
        drafts = {k: str(got[k])[:2000] for k in fields if isinstance(got, dict) and got.get(k) not in (None, "")}
    return {"fields": drafts, "model": model, "is_mock": mock,
            "note": "Drafts only: check and change them, then Save to keep them." if drafts
                    else "No AI model is configured, so nothing was drafted."}


class AskIn(BaseModel):
    question: str


@router.post("/ask")
def ask(data: AskIn, u=Depends(staff)):
    q = (data.question or "").strip()
    if not q:
        raise HTTPException(status_code=422, detail="Ask a question first")
    if len(q) > 2000:
        raise HTTPException(status_code=422, detail="That question is too long")
    text, model, mock = llm.complete(q, system=SYSTEM, max_tokens=400,
                                     fallback=lambda: "No AI model is configured, so there is no answer.")
    return {"text": text, "model": model, "is_mock": mock}
