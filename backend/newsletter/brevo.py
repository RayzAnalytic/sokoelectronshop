import hashlib, hmac, logging, requests
from django.conf import settings

log = logging.getLogger(__name__)
BREVO_API_BASE = "https://api.brevo.com/v3"

def get_api_key() -> str:
    return (getattr(settings, "BREVO_API_KEY", "") or (getattr(settings, "ANYMAIL", {}) or {}).get("BREVO_API_KEY", "") or "").strip()

def is_configured() -> bool: return bool(get_api_key())
def _headers() -> dict: return {"accept": "application/json", "content-type": "application/json", "api-key": get_api_key()}

def _split_name(full_name: str) -> tuple[str, str]:
    parts = (full_name or "").strip().split(maxsplit=1)
    return ("", "") if not parts else ((parts[0], "") if len(parts) == 1 else (parts[0], parts[1]))

def _brevo_err(resp) -> str:
    try:
        data = resp.json()
        msg = data.get("message") or data.get("code") or resp.text
    except Exception:
        msg = resp.text
    return f"Brevo {resp.status_code}: {str(msg).strip()[:240]}"

def sync_contact(subscriber) -> dict:
    if not get_api_key(): return {"skipped": True, "reason": "BREVO_API_KEY not configured"}
    fn, ln = _split_name(subscriber.name)
    payload = {
        "email": subscriber.email,
        "attributes": {"FIRSTNAME": fn, "LASTNAME": ln, "SOURCE": subscriber.source or "website"},
        "emailBlacklisted": not bool(subscriber.is_active),
        "updateEnabled": True,
    }
    lid = str(getattr(settings, "BREVO_LIST_ID", "") or "").strip()
    if lid.isdigit() and subscriber.is_active:
        payload["listIds"] = [int(lid)]
    resp = requests.post(f"{BREVO_API_BASE}/contacts", json=payload, headers=_headers(), timeout=10)
    if resp.status_code >= 400:
        raise RuntimeError(_brevo_err(resp))
    return {"ok": True, "status_code": resp.status_code}

def sync_all_contacts() -> dict:
    from .models import Subscriber
    if not is_configured():
        return {"configured": False, "total": 0, "synced": 0, "failed": 0, "errors": ["BREVO_API_KEY is not configured."]}
    total, synced, failed, errors = Subscriber.objects.count(), 0, 0, []
    for sub in Subscriber.objects.all().iterator(chunk_size=200):
        try: sync_contact(sub); synced += 1
        except Exception as exc:
            failed += 1
            if len(errors) < 10: errors.append(f"{sub.email}: {exc}")
    return {"configured": True, "total": total, "synced": synced, "failed": failed, "errors": errors}

def webhook_url() -> str:
    return f"{(getattr(settings, 'BACKEND_PUBLIC_URL', '') or '').rstrip('/')}/api/v1/newsletter/webhooks/brevo/"

def get_status() -> dict:
    from .models import Subscriber
    api_key = get_api_key()
    connected, account_email, plan, error = False, "", "", ""
    if api_key:
        if api_key.startswith("xsmtpsib-"):
            error = "BREVO_API_KEY is an SMTP key (xsmtpsib-). Generate a v3 API key (xkeysib-) in Brevo."
        else:
            try:
                resp = requests.get(f"{BREVO_API_BASE}/account", headers=_headers(), timeout=8)
                if resp.status_code == 200:
                    d = resp.json(); connected = True; account_email = d.get("email", "")
                    plans = d.get("plan") or []
                    if plans and isinstance(plans, list): plan = str(plans[0].get("type", ""))
                elif resp.status_code == 403:
                    c_resp = requests.get(f"{BREVO_API_BASE}/contacts?limit=1", headers=_headers(), timeout=8)
                    if c_resp.status_code == 200:
                        connected = True; plan = "Contacts + Transactional"
                    else:
                        s_resp = requests.get(f"{BREVO_API_BASE}/smtp/statistics/aggregatedReport", headers=_headers(), timeout=8)
                        if s_resp.status_code == 200:
                            connected = True
                            plan = "Transactional only (enable Contacts permission in Brevo for contact sync)"
                        else:
                            error = _brevo_err(s_resp)
                else:
                    error = _brevo_err(resp)
            except Exception as exc:
                error = str(exc)[:250]
    else:
        error = "BREVO_API_KEY is not set in backend .env"
    return {
        "configured": bool(api_key), "connected": connected, "account_email": account_email, "plan": plan,
        "sender_email": (getattr(settings, "BREVO_SENDER_EMAIL", "") or "").strip(),
        "sender_name": (getattr(settings, "BREVO_SENDER_NAME", "") or "").strip(),
        "default_from_email": getattr(settings, "DEFAULT_FROM_EMAIL", ""),
        "list_id": str(getattr(settings, "BREVO_LIST_ID", "") or "").strip(),
        "webhook_url": webhook_url(),
        "webhook_secret_set": bool((getattr(settings, "BREVO_WEBHOOK_SECRET", "") or "").strip()),
        "total_subscribers": Subscriber.objects.count(),
        "active_subscribers": Subscriber.objects.filter(is_active=True).count(),
        "error": error,
    }

def verify_webhook_request(request) -> bool:
    secret = (getattr(settings, "BREVO_WEBHOOK_SECRET", "") or "").strip()
    if not secret: return True
    tok = (request.GET.get("token") or "").strip()
    if tok and hmac.compare_digest(tok, secret): return True
    sig = (request.headers.get("X-Mailin-Signature") or request.headers.get("X-Brevo-Signature") or "").strip()
    if sig:
        digest = hmac.new(secret.encode("utf-8"), request.body or b"", hashlib.sha256).hexdigest()
        if hmac.compare_digest(sig.lower(), digest.lower()): return True
    return False
