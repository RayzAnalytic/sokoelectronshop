import logging, threading
from datetime import timedelta
from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.html import escape
from . import brevo
from .models import Campaign, CampaignRecipient, EmailTemplate, Subscriber

log = logging.getLogger(__name__)

def enqueue_task(task, *args, fallback_thread: bool = False) -> None:
    try: task.delay(*args)
    except Exception as exc:
        log.warning("Celery enqueue failed for %s: %s", getattr(task, "name", task), exc)
        if fallback_thread: threading.Thread(target=task, args=args, daemon=True).start()

def _render_values(text: str, *, name: str, email: str) -> str:
    for k, v in {"name": name or email.split("@")[0], "email": email, "store_url": getattr(settings, "STORE_URL", ""), "order_number": "", "amount": ""}.items():
        text = text.replace("{{" + k + "}}", str(v))
    return text

def _render(text: str, sub: Subscriber) -> str: return _render_values(text, name=sub.name, email=sub.email)
def _unsubscribe_url(sub: Subscriber) -> str: return f"{getattr(settings, 'BACKEND_PUBLIC_URL', '').rstrip('/')}/api/v1/newsletter/unsubscribe/{sub.unsubscribe_token}/"

def _build_html_raw(*, body: str, hero_image_url: str, cta_text: str, cta_url: str, name: str, email: str, unsubscribe_url: str) -> str:
    body_html = escape(_render_values(body, name=name, email=email))
    hero = f'<img src="{escape(hero_image_url)}" style="width:100%;border-radius:8px;margin-bottom:16px" alt="">' if hero_image_url else ""
    cta = f'<p style="margin-top:24px"><a href="{escape(cta_url)}" style="display:inline-block;background:#172554;color:#fff;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:600">{escape(cta_text)}</a></p>' if cta_text and cta_url else ""
    shop = getattr(settings, "SHOP_NAME", "our store")
    return f"""<!DOCTYPE html><html><body style="margin:0;background:#f8fafc"><div style="max-width:600px;margin:0 auto;padding:24px;background:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;line-height:1.6">{hero}<div style="white-space:pre-wrap">{body_html}</div>{cta}<hr style="margin-top:32px;border:none;border-top:1px solid #e2e8f0"><p style="font-size:12px;color:#94a3b8;margin-top:16px">You're receiving this because you subscribed to {escape(shop)}.<br><a href="{unsubscribe_url}" style="color:#94a3b8">Unsubscribe</a></p></div></body></html>"""

def _build_html(c: Campaign, sub: Subscriber) -> str:
    return _build_html_raw(body=c.body, hero_image_url=c.hero_image_url, cta_text=c.cta_text, cta_url=c.cta_url, name=sub.name, email=sub.email, unsubscribe_url=_unsubscribe_url(sub))

class _SkipRecipient(Exception): pass

def _send_one(campaign: Campaign, recipient: CampaignRecipient) -> str:
    sub = recipient.subscriber
    if not sub: raise _SkipRecipient("Subscriber record no longer exists")
    if not sub.is_active: raise _SkipRecipient("Subscriber unsubscribed before send")
    msg = EmailMultiAlternatives(subject=_render(campaign.subject, sub), body=_render(campaign.body, sub), from_email=settings.DEFAULT_FROM_EMAIL, to=[recipient.email])
    msg.attach_alternative(_build_html(campaign, sub), "text/html")
    msg.tags = [f"campaign:{campaign.id}"]
    msg.metadata = {"campaign_id": str(campaign.id), "recipient_id": str(recipient.id)}
    unsub = _unsubscribe_url(sub)
    msg.extra_headers["List-Unsubscribe"] = f"<{unsub}>"
    msg.extra_headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    msg.send(fail_silently=False)
    st = getattr(msg, "anymail_status", None)
    return str(getattr(st, "message_id", "") or "")

def send_campaign_test_email(campaign: Campaign, to_email: str) -> str:
    base = getattr(settings, "STORE_URL", "/") or "/"
    msg = EmailMultiAlternatives(subject="[TEST] " + _render_values(campaign.subject, name="Preview Customer", email=to_email), body=_render_values(campaign.body, name="Preview Customer", email=to_email), from_email=settings.DEFAULT_FROM_EMAIL, to=[to_email])
    msg.attach_alternative(_build_html_raw(body=campaign.body, hero_image_url=campaign.hero_image_url, cta_text=campaign.cta_text, cta_url=campaign.cta_url, name="Preview Customer", email=to_email, unsubscribe_url=base), "text/html")
    msg.tags = [f"campaign-test:{campaign.id}"]
    msg.send(fail_silently=False)
    st = getattr(msg, "anymail_status", None)
    return str(getattr(st, "message_id", "") or "")

def send_plain_brevo_test_email(to_email: str) -> str:
    shop = getattr(settings, "SHOP_NAME", "Raze Store")
    msg = EmailMultiAlternatives(subject=f"{shop} — Brevo Newsletter Connection Test", body=f"Your Brevo email integration for {shop} is active and sending properly.", from_email=settings.DEFAULT_FROM_EMAIL, to=[to_email])
    msg.attach_alternative(f"<p>Your <strong>Brevo</strong> email integration for <strong>{escape(shop)}</strong> is active and sending properly.</p>", "text/html")
    msg.tags = ["brevo-test"]
    msg.send(fail_silently=False)
    st = getattr(msg, "anymail_status", None)
    return str(getattr(st, "message_id", "") or "")

def resolve_audience(campaign: Campaign):
    if campaign.audience_type == Campaign.AudienceType.LIST and campaign.audience_id:
        return Subscriber.objects.filter(is_active=True, lists__id=campaign.audience_id).distinct()
    if campaign.audience_type == Campaign.AudienceType.SEGMENT and campaign.audience_id:
        seg, base = campaign.audience_id, Subscriber.objects.filter(is_active=True)
        if seg == "new_subscribers": return base.filter(subscribed_at__gte=timezone.now() - timedelta(days=30))
        if seg == "vip":
            vip_ids = [s.id for s in base.only("id", "tags").iterator(chunk_size=500) if "vip" in [str(t).strip().lower() for t in (s.tags or [])]]
            return base.filter(id__in=vip_ids)
        if seg == "inactive": return Subscriber.objects.none()
        return base
    return Subscriber.objects.filter(is_active=True)

def _ensure_recipients(campaign: Campaign) -> int:
    with transaction.atomic():
        campaign.refresh_from_db(fields=["recipient_count"])
        existing = campaign.recipients.count()
        if existing:
            if campaign.recipient_count != existing:
                campaign.recipient_count = existing; campaign.save(update_fields=["recipient_count"])
            return existing
        rows = [CampaignRecipient(campaign=campaign, subscriber=sub, email=sub.email) for sub in resolve_audience(campaign).iterator(chunk_size=500)]
        CampaignRecipient.objects.bulk_create(rows, batch_size=500)
        campaign.recipient_count = len(rows); campaign.save(update_fields=["recipient_count"])
        return len(rows)

@shared_task(autoretry_for=(Exception,), retry_backoff=True, retry_backoff_max=300, max_retries=3)
def send_campaign(campaign_id: int) -> dict:
    try: campaign = Campaign.objects.get(id=campaign_id)
    except Campaign.DoesNotExist: return {"campaign_id": campaign_id, "status": "missing"}
    if campaign.status not in (Campaign.Status.QUEUED, Campaign.Status.SENDING, Campaign.Status.PAUSED):
        return {"campaign_id": campaign_id, "status": campaign.status}
    if _ensure_recipients(campaign) == 0:
        campaign.status = Campaign.Status.SENT; campaign.sent_at = timezone.now()
        campaign.save(update_fields=["status", "sent_at"])
        return {"campaign_id": campaign_id, "status": "sent", "recipients": 0}
    if campaign.status != Campaign.Status.PAUSED:
        campaign.status = Campaign.Status.SENDING; campaign.save(update_fields=["status"])

    pending = campaign.recipients.filter(status=CampaignRecipient.Status.QUEUED).select_related("subscriber")
    sent = failed = skipped = 0
    for i, recipient in enumerate(pending.iterator(chunk_size=200)):
        if i and i % 50 == 0:
            campaign.refresh_from_db(fields=["status"])
            if campaign.status == Campaign.Status.PAUSED:
                _recount(campaign)
                return {"campaign_id": campaign_id, "status": "paused", "sent": sent, "failed": failed, "skipped": skipped}
        try:
            msg_id = _send_one(campaign, recipient)
            recipient.status = CampaignRecipient.Status.SENT; recipient.sent_at = timezone.now(); recipient.error_message = ""
            if msg_id: recipient.brevo_message_id = msg_id[:128]
            recipient.save(update_fields=["status", "sent_at", "error_message", "brevo_message_id"])
            sent += 1
        except _SkipRecipient as exc:
            recipient.status = CampaignRecipient.Status.FAILED; recipient.error_message = str(exc)[:500]
            recipient.save(update_fields=["status", "error_message"]); skipped += 1
        except Exception as exc:
            log.exception("send_campaign: %s failed for %s", campaign_id, recipient.email)
            recipient.status = CampaignRecipient.Status.FAILED; recipient.error_message = str(exc)[:500]
            recipient.save(update_fields=["status", "error_message"]); failed += 1

    _recount(campaign)
    campaign.status = Campaign.Status.FAILED if (sent == 0 and failed > 0) else Campaign.Status.SENT
    campaign.sent_at = timezone.now()
    campaign.save(update_fields=["status", "sent_count", "failed_count", "sent_at"])
    return {"campaign_id": campaign_id, "status": campaign.status, "sent": sent, "failed": failed, "skipped": skipped}

def _recount(campaign: Campaign) -> None:
    agg = campaign.recipients.aggregate(
        sent=Count("id", filter=Q(status=CampaignRecipient.Status.SENT)),
        failed=Count("id", filter=Q(status=CampaignRecipient.Status.FAILED)),
        bounced=Count("id", filter=Q(status=CampaignRecipient.Status.BOUNCED)),
        opens=Count("id", filter=Q(opened_at__isnull=False)),
        clicks=Count("id", filter=Q(clicked_at__isnull=False)),
    )
    campaign.sent_count = agg["sent"] or 0; campaign.failed_count = agg["failed"] or 0
    campaign.bounce_count = agg["bounced"] or 0; campaign.open_count = agg["opens"] or 0
    campaign.click_count = agg["clicks"] or 0; campaign.recipient_count = campaign.recipients.count()
    campaign.save(update_fields=["sent_count", "failed_count", "bounce_count", "open_count", "click_count", "recipient_count"])

@shared_task
def sync_subscriber_to_brevo(subscriber_id: int) -> dict:
    sub = Subscriber.objects.filter(pk=subscriber_id).first()
    if not sub: return {"skipped": True, "reason": "missing"}
    try: return brevo.sync_contact(sub)
    except Exception as exc:
        log.warning("sync_subscriber_to_brevo(%s) failed: %s", subscriber_id, exc)
        return {"ok": False, "error": str(exc)}

@shared_task
def send_welcome_email(subscriber_id: int) -> dict:
    if not brevo.is_configured(): return {"skipped": True, "reason": "BREVO_API_KEY not configured"}
    sub = Subscriber.objects.filter(pk=subscriber_id, is_active=True).first()
    if not sub: return {"skipped": True, "reason": "missing_or_inactive"}
    tpl = EmailTemplate.objects.filter(category=EmailTemplate.Category.WELCOME).order_by("-updated_at").first()
    if not tpl: return {"skipped": True, "reason": "no_welcome_template"}
    try:
        msg = EmailMultiAlternatives(subject=_render(tpl.subject, sub), body=_render(tpl.body, sub), from_email=settings.DEFAULT_FROM_EMAIL, to=[sub.email])
        msg.attach_alternative(_build_html_raw(body=tpl.body, hero_image_url=tpl.hero_image_url, cta_text=tpl.cta_text, cta_url=tpl.cta_url, name=sub.name, email=sub.email, unsubscribe_url=_unsubscribe_url(sub)), "text/html")
        msg.tags = ["welcome-email"]
        unsub = _unsubscribe_url(sub)
        msg.extra_headers["List-Unsubscribe"] = f"<{unsub}>"
        msg.extra_headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
        msg.send(fail_silently=False)
        return {"ok": True}
    except Exception as exc:
        log.warning("send_welcome_email(%s) failed: %s", subscriber_id, exc)
        return {"ok": False, "error": str(exc)}

@shared_task
def send_scheduled_campaigns() -> None:
    for c in Campaign.objects.filter(status=Campaign.Status.SCHEDULED, scheduled_at__lte=timezone.now()).iterator():
        c.status = Campaign.Status.QUEUED; c.save(update_fields=["status"])
        enqueue_task(send_campaign, c.id, fallback_thread=True)
