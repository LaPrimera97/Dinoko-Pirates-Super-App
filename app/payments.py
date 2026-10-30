import hashlib
import hmac
import logging
import os
from typing import Optional
from urllib.parse import quote

import httpx

PAYSTACK_BASE_URL = "https://api.paystack.co"
CURRENCY = "ZAR"


class PaymentError(Exception):
    pass


class PaymentsNotConfigured(PaymentError):
    pass


def is_configured() -> bool:
    return bool(os.environ.get("PAYSTACK_SECRET_KEY"))


def _secret_key() -> str:
    key = os.environ.get("PAYSTACK_SECRET_KEY")
    if not key:
        raise PaymentsNotConfigured("Payments are not set up yet.")
    return key


def _call(method: str, path: str, payload: Optional[dict] = None) -> dict:
    key = _secret_key()
    try:
        response = httpx.request(
            method,
            PAYSTACK_BASE_URL + path,
            headers={"Authorization": "Bearer " + key},
            json=payload,
            timeout=20.0,
        )
        response.raise_for_status()
        body = response.json()
    except httpx.HTTPStatusError as exc:
        logging.warning(
            "Paystack %s %s failed: HTTP %s %s",
            method,
            path,
            exc.response.status_code,
            exc.response.text[:200],
        )
        raise PaymentError("provider_error") from exc
    except Exception as exc:
        logging.warning("Paystack %s %s failed: %s", method, path, type(exc).__name__)
        raise PaymentError("provider_unreachable") from exc
    if not isinstance(body, dict) or not body.get("status"):
        logging.warning("Paystack %s %s was rejected", method, path)
        raise PaymentError("provider_rejected")
    data = body.get("data")
    return data if isinstance(data, dict) else {}


def initialize_transaction(
    email: str,
    amount_cents: int,
    reference: str,
    callback_url: str,
    metadata: Optional[dict] = None,
) -> dict:
    payload = {
        "email": email,
        "amount": int(amount_cents),
        "currency": CURRENCY,
        "reference": reference,
        "callback_url": callback_url,
    }
    if metadata:
        payload["metadata"] = metadata
    data = _call("POST", "/transaction/initialize", payload)
    if not isinstance(data.get("authorization_url"), str):
        raise PaymentError("missing_authorization_url")
    return data


def verify_transaction(reference: str) -> dict:
    return _call("GET", "/transaction/verify/" + quote(reference, safe=""))


def create_refund(reference: str) -> dict:
    return _call("POST", "/refund", {"transaction": reference})


def verify_webhook_signature(raw_body: bytes, signature: Optional[str]) -> bool:
    key = os.environ.get("PAYSTACK_SECRET_KEY")
    if not key or not signature:
        return False
    expected = hmac.new(key.encode(), raw_body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())
