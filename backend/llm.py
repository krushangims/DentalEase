"""Shared optional-LLM layer (reusable across templates — same drop-in role as
ratelimit.py / the security-headers middleware).

Honesty contract: a REAL language model is called ONLY when OPENAI_API_KEY is
set in the environment. Otherwise the caller's deterministic fallback runs and
the result is marked is_mock=True / model='rule-based'. We never fabricate an AI
call. Route any existing rule-based AI surface through complete()/classify() to
make it real-when-configured without losing the offline demo. Requires the
`openai` package only when a key is present (imported lazily).
"""
from __future__ import annotations

import os
from collections.abc import Callable


def llm_enabled() -> bool:
    return bool(os.getenv("OPENAI_API_KEY"))


def model_name() -> str:
    return os.getenv("OPENAI_MODEL", "gpt-4o-mini")


def complete(prompt: str, *, system: str | None = None, fallback: Callable[[], str],
             max_tokens: int = 320, temperature: float = 0.2) -> tuple[str, str, bool]:
    """Return (text, model_used, is_mock). Calls OpenAI when keyed, else fallback()."""
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        return fallback(), "rule-based", True
    try:
        from openai import OpenAI

        model = model_name()
        client = OpenAI(api_key=key)
        messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]
        resp = client.chat.completions.create(model=model, messages=messages,
                                              temperature=temperature, max_tokens=max_tokens)
        return (resp.choices[0].message.content or "").strip(), model, False
    except Exception:  # noqa: BLE001 — any LLM failure falls back transparently
        return fallback(), "rule-based", True


def describe_image(data: bytes, mime: str, prompt: str, *, system: str | None = None,
                   max_tokens: int = 500) -> tuple[str, str, bool]:
    """An image and a question to a vision model, only when keyed. Returns
    (text, model_used, is_mock). Without a key, or on any failure, the text is
    empty and is_mock is True: an image is never "read" by a rule, so nothing
    is made up in its place."""
    key = os.getenv("OPENAI_API_KEY")
    if not key or not data:
        return "", "none", True
    try:
        import base64

        from openai import OpenAI

        model = os.getenv("OPENAI_VISION_MODEL", model_name())
        url = "data:%s;base64,%s" % (mime, base64.b64encode(data).decode("ascii"))
        content = [{"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": url}}]
        messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": content}]
        resp = OpenAI(api_key=key).chat.completions.create(model=model, messages=messages, temperature=0.1,
                                                           max_tokens=max_tokens)
        return (resp.choices[0].message.content or "").strip(), model, False
    except Exception:  # noqa: BLE001 — the caller says the AI could not read it
        return "", "none", True


def classify(text: str, labels: list[str], *, fallback: Callable[[], str]) -> tuple[str, str, bool]:
    """Single-label classification (e.g. sentiment of free text). Returns
    (label, model_used, is_mock). Falls back to the deterministic classifier
    when no key is set or the text is empty."""
    key = os.getenv("OPENAI_API_KEY")
    if not key or not text.strip():
        return fallback(), "rule-based", True
    opts = ", ".join(labels)
    out, model, mock = complete(
        f"Classify the sentiment of this patient feedback as exactly one of: {opts}. "
        f"Reply with only the single label.\n\nFeedback: {text}",
        fallback=fallback, max_tokens=4, temperature=0.0)
    if mock:
        return out, model, mock
    pick = out.strip().lower()
    for label in labels:
        if label.lower() in pick:
            return label, model, False
    return fallback(), "rule-based", True
