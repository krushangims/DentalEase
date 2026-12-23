"""Optional payment-gateway layer — the same drop-in role as `llm.py`.

Razorpay. Converted from Stripe, and the flow changed shape with it: Stripe was
charged server-side from a payment-method token, whereas Razorpay opens an
*order*, the member pays in Razorpay's own Checkout, and the browser comes back
with a receipt this module then verifies. That last step is not a formality —
it is the only part of what the browser says that cannot be fabricated by
whoever is holding the page.

Honesty contract: money moves ONLY when RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET
are set. Without them every order and refund is marked `simulated=True`, the
provider reads `simulated`, and the reference is prefixed `sim_` so that no row
in the `payments` table can be mistaken for a real one by a person or a report.
We never fabricate a settled charge — an unpaid invoice in a demo is honest, and
a demo that shows money arriving is not.

**No card data passes through here.** There is no parameter for a card number
and adding one would be a mistake: taking a PAN would put this application into
PCI scope, and the right amount of card data for it to hold is none. Razorpay's
Checkout collects it in its own frame; this module sees an order id, a payment
id and a signature.

Amounts are integer minor units throughout — cents, paise. Razorpay's API is
also in the smallest currency unit, so there is no conversion anywhere in this
file, which is the point: every currency bug starts with one.

No SDK. `razorpay` is a thin wrapper over two HTTPS calls and an HMAC, and a
package added to a template's requirements is added to the ONE Lambda layer
shared by every template, which then has to be rebuilt and republished for all
of them. `urllib` and `hmac` are in the standard library and speak the same API.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass

logger = logging.getLogger(__name__)

_ORDERS_URL = "https://api.razorpay.com/v1/orders"
_REFUNDS_URL = "https://api.razorpay.com/v1/payments/{payment_id}/refund"
_TIMEOUT_SECONDS = 15


def _key_id() -> str:
    return os.getenv("RAZORPAY_KEY_ID", "").strip()


def _key_secret() -> str:
    return os.getenv("RAZORPAY_KEY_SECRET", "").strip()


def _webhook_secret() -> str:
    return os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()


def gateway_enabled() -> bool:
    """True only when this deployment can actually charge a card."""
    return bool(_key_id() and _key_secret())


def provider_name() -> str:
    return "razorpay" if gateway_enabled() else "simulated"


def mode() -> str:
    """`live`, `test`, or `off` — what the UI is entitled to tell the member.

    Decided by the KEY, not by `RAZORPAY_MODE`. Razorpay key ids carry their
    environment in the prefix (`rzp_live_…` / `rzp_test_…`), and that prefix is
    the only thing that decides whether a card is really charged. The setting is
    a human label, and a label that disagrees with reality is how a portal ends
    up telling a member "test mode — no real money moves" while charging their
    card. So the key wins, and a contradiction is logged rather than quietly
    resolved.
    """
    if not gateway_enabled():
        return "off"
    actual = "live" if _key_id().lower().startswith("rzp_live") else "test"
    declared = os.getenv("RAZORPAY_MODE", "").lower().strip()
    if declared in ("live", "test") and declared != actual:
        print(f"[payments] RAZORPAY_MODE={declared!r} contradicts the key "
              f"({actual} key in use). Trusting the key: {actual}.", flush=True)
    return actual


def public_config() -> dict:
    """What the browser needs to open Checkout. The key id is publishable by
    design; the secret is not here and never leaves the server."""
    return {"enabled": gateway_enabled(), "mode": mode(), "keyId": _key_id()}


@dataclass(frozen=True)
class OrderResult:
    ok: bool
    order_ref: str
    amount_cents: int
    currency: str
    simulated: bool
    provider: str
    failure_reason: str = ""


@dataclass(frozen=True)
class ChargeResult:
    ok: bool
    reference: str
    simulated: bool
    provider: str
    brand: str = ""
    last4: str = ""
    failure_reason: str = ""


# A simulated payment has to be able to fail, or nothing downstream of a failure
# is ever exercised: not the failed-payment row, not the message a member sees,
# not the retry. These tokens are the documented way to make it fail on demand,
# and they survive the move from Stripe because the reason for them did.
DECLINE_TOKENS = {
    "tok_chargeDeclined": "The card was declined.",
    "tok_insufficientFunds": "The card has insufficient funds.",
    "tok_expiredCard": "That card has expired.",
}


def create_order(*, amount_cents: int, currency: str, receipt: str,
                 notes: dict | None = None) -> OrderResult:
    """Open an order, or return a clearly-marked simulated one.

    The simulated branch is not a failure path — it is the configuration most
    deployments run in, and the caller renders it as "no card is charged".
    """
    ccy = (currency or "INR").upper()
    if amount_cents <= 0:
        return OrderResult(ok=False, order_ref="", amount_cents=amount_cents,
                           currency=ccy, simulated=not gateway_enabled(),
                           provider=provider_name(),
                           failure_reason="An invoice with nothing owing cannot be paid.")

    if not gateway_enabled():
        return OrderResult(ok=True, order_ref=f"sim_{uuid.uuid4().hex[:16]}",
                           amount_cents=amount_cents, currency=ccy,
                           simulated=True, provider="simulated")

    body = json.dumps({"amount": amount_cents, "currency": ccy,
                       "receipt": receipt[:40], "notes": notes or {}}).encode()
    credentials = base64.b64encode(f"{_key_id()}:{_key_secret()}".encode()).decode()
    request = urllib.request.Request(
        _ORDERS_URL, data=body, method="POST",
        headers={"content-type": "application/json",
                 "authorization": f"Basic {credentials}"})
    try:
        with urllib.request.urlopen(request, timeout=_TIMEOUT_SECONDS) as response:
            order = json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="ignore")[:300]
        logger.error("[payments] order rejected (%s): %s", exc.code, detail)
        return OrderResult(ok=False, order_ref="", amount_cents=amount_cents,
                           currency=ccy, simulated=False, provider="razorpay",
                           failure_reason=f"The gateway refused the order ({exc.code}).")
    except Exception as exc:                      # noqa: BLE001 — never 500 a checkout
        logger.error("[payments] order failed: %s", exc)
        return OrderResult(ok=False, order_ref="", amount_cents=amount_cents,
                           currency=ccy, simulated=False, provider="razorpay",
                           failure_reason="The payment gateway is unreachable.")

    return OrderResult(ok=True, order_ref=order.get("id", ""),
                       amount_cents=order.get("amount", amount_cents),
                       currency=order.get("currency", ccy),
                       simulated=False, provider="razorpay")


def verify_payment_signature(order_ref: str, payment_ref: str, signature: str) -> bool:
    """Razorpay's HMAC over `order_id|payment_id`, checked in constant time.

    This is the whole security of the flow. Everything the browser sends about
    a payment is a claim; this signature, made with a secret only the practice
    and Razorpay hold, is the only part that cannot be fabricated.

    With no secret configured the answer is **False**, not "skip the check" — an
    unconfigured integration must fail closed, or the convenience of the demo
    becomes the hole in production.
    """
    if not (_key_secret() and order_ref and payment_ref and signature):
        return False
    expected = hmac.new(_key_secret().encode(),
                        f"{order_ref}|{payment_ref}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(body: bytes, signature: str) -> bool:
    """Same idea for webhooks, over the raw body and with the webhook secret.

    The raw bytes matter: re-serialising the parsed JSON changes whitespace and
    key order, and the digest stops matching for reasons that look like an
    attack and are not.

    Fails closed when unconfigured, for the same reason as above.

    A caller that has verified the signature still has to read the event name
    before it settles anything. Only `payment.captured` and `order.paid` mean
    the money is in the account. **`payment.authorized` does not** — it is a
    hold, and a practice with auto-capture switched off can let it expire or
    void it without a rupee ever moving. Record an authorisation if it is
    useful; do not clear a balance on one.
    """
    if not (_webhook_secret() and signature):
        return False
    expected = hmac.new(_webhook_secret().encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def simulate_payment(method_token: str) -> ChargeResult:
    """Settle — or decline — a simulated attempt. Never touches a network.

    Only reachable when no keys are configured; the caller refuses to use it
    once the gateway is live, because it would otherwise be a way to mark a real
    invoice paid without paying it.
    """
    if method_token in DECLINE_TOKENS:
        return ChargeResult(ok=False, reference=f"sim_{uuid.uuid4().hex[:16]}",
                            simulated=True, provider="simulated",
                            failure_reason=DECLINE_TOKENS[method_token])
    return ChargeResult(ok=True, reference=f"sim_{uuid.uuid4().hex[:16]}",
                        simulated=True, provider="simulated",
                        brand="Visa", last4=_last4_from(method_token))


def refund(*, payment_reference: str, amount_cents: int,
           idempotency_key: str) -> ChargeResult:
    """Send `amount_cents` back to the instrument that was charged."""
    if not gateway_enabled():
        return ChargeResult(ok=True, reference=f"sim_re_{uuid.uuid4().hex[:14]}",
                            simulated=True, provider="simulated")

    body = json.dumps({"amount": amount_cents}).encode()
    credentials = base64.b64encode(f"{_key_id()}:{_key_secret()}".encode()).decode()
    request = urllib.request.Request(
        _REFUNDS_URL.format(payment_id=payment_reference), data=body, method="POST",
        headers={"content-type": "application/json",
                 "authorization": f"Basic {credentials}",
                 # Razorpay deduplicates on this, so a double-tap on Refund does
                 # not send the money back twice.
                 "x-payment-idempotency": idempotency_key})
    try:
        with urllib.request.urlopen(request, timeout=_TIMEOUT_SECONDS) as response:
            row = json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="ignore")[:300]
        logger.error("[payments] refund rejected (%s): %s", exc.code, detail)
        return ChargeResult(ok=False, reference="", simulated=False,
                            provider="razorpay",
                            failure_reason=f"The gateway refused the refund ({exc.code}).")
    except Exception as exc:                      # noqa: BLE001
        logger.error("[payments] refund failed: %s", exc)
        return ChargeResult(ok=False, reference="", simulated=False,
                            provider="razorpay",
                            failure_reason="The payment gateway is unreachable.")

    return ChargeResult(ok=row.get("status") in ("processed", "pending"),
                        reference=row.get("id", ""), simulated=False,
                        provider="razorpay",
                        failure_reason="" if row.get("status") in ("processed", "pending")
                        else f"The refund did not complete ({row.get('status')}).")


def _last4_from(token: str) -> str:
    """Four digits for the simulated card, derived from the token.

    Stable per token, so a member who 'pays' twice sees the same card twice
    rather than a new one each time, which would look like a bug.
    """
    digits = [c for c in token if c.isdigit()]
    return "".join(digits[-4:]) if len(digits) >= 4 else "4242"
