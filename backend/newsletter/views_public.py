import json, logging
from django.conf import settings
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from . import brevo
from .models import Campaign, CampaignRecipient, Subscriber, SubscriberList
from .serializers import SubscribeSerializer, UnsubscribeSerializer
from .tasks import _recount, enqueue_task, send_welcome_email, sync_subscriber_to_brevo

log = logging.getLogger(__name__)

def _client_ip(request) -> str | None:
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    return xff.split(",")[0].strip() if xff and xff.split(",")[0].strip() else request.META.get("REMOTE_ADDR")

def _default_list() -> SubscriberList | None: return SubscriberList.objects.filter(name__iexact="All Subscribers").first()
class SubscribeThrottle(AnonRateThrottle): scope = "subscribe"
class UnsubscribeThrottle(AnonRateThrottle): scope = "unsubscribe"

class SubscribeView(APIView):
    permission_classes = [AllowAny]; authentication_classes = []; throttle_classes = [SubscribeThrottle]
    def post(self, request):
        ser = SubscribeSerializer(data=request.data); ser.is_valid(raise_exception=True)
        email, name, source, ip = ser.validated_data["email"], ser.validated_data.get("name", ""), ser.validated_data.get("source", "Footer Popup"), _client_ip(request)
        existing = Subscriber.objects.filter(email=email).first()
        if existing and existing.is_active:
            return Response({"detail": "This email is already subscribed to our newsletter.", "status": "already_subscribed"}, status=status.HTTP_200_OK)
        if existing and not existing.is_active:
            existing.mark_subscribed(source=source, save=False)
            fields = ["is_active", "unsubscribed_at", "subscribed_at", "source", "updated_at"]
            if ip and not existing.ip_address: existing.ip_address = ip; fields.append("ip_address")
            if name and not existing.name: existing.name = name; fields.append("name")
            existing.save(update_fields=fields)
            dl = _default_list()
            if dl and not existing.lists.filter(pk=dl.pk).exists(): existing.lists.add(dl)
            enqueue_task(sync_subscriber_to_brevo, existing.id, fallback_thread=True)
            return Response({"detail": "Welcome back! Your subscription has been reactivated.", "status": "reactivated"}, status=status.HTTP_200_OK)
        sub = Subscriber.objects.create(email=email, name=name, source=source, ip_address=ip, is_active=True)
        dl = _default_list()
        if dl: sub.lists.add(dl)
        enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        enqueue_task(send_welcome_email, sub.id, fallback_thread=True)
        return Response({"detail": "Subscribed successfully.", "status": "subscribed"}, status=status.HTTP_201_CREATED)

class UnsubscribeView(APIView):
    permission_classes = [AllowAny]; authentication_classes = []; throttle_classes = [UnsubscribeThrottle]
    def post(self, request):
        ser = UnsubscribeSerializer(data=request.data); ser.is_valid(raise_exception=True)
        email, token = ser.validated_data.get("email"), ser.validated_data.get("token")
        sub = Subscriber.objects.filter(unsubscribe_token=token).first() if token else (Subscriber.objects.filter(email=email).first() if email else None)
        if sub and sub.is_active:
            sub.mark_unsubscribed(); enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return Response({"detail": "If that address was subscribed, it has been removed from our mailing list."}, status=status.HTTP_200_OK)

class UnsubscribeLinkView(APIView):
    permission_classes = [AllowAny]; authentication_classes = []; throttle_classes = [UnsubscribeThrottle]
    HTML = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Unsubscribed · {shop}</title><style>body{{margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh}}.card{{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:32px;max-width:420px;text-align:center}}h1{{font-size:18px;font-weight:700;margin:0 0 8px}}p{{font-size:14px;color:#64748b;line-height:1.6;margin:0 0 20px}}a{{display:inline-block;background:#172554;color:#fff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 20px;border-radius:6px}}</style></head><body><div class="card"><h1>You've been unsubscribed</h1><p>You will no longer receive marketing emails from {shop}. Transactional emails about your orders will still be sent.</p><a href="{store_url}">Return to store</a></div></body></html>"""
    def get(self, request, token):
        sub = Subscriber.objects.filter(unsubscribe_token=token).first()
        if sub and sub.is_active:
            sub.mark_unsubscribed(); enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return HttpResponse(self.HTML.format(shop=getattr(settings, "SHOP_NAME", "our store"), store_url=getattr(settings, "STORE_URL", "/")), content_type="text/html")

def _extract_brevo_meta(payload: dict) -> tuple[str | None, str | None]:
    raw = payload.get("X-Mailin-custom") or payload.get("x-mailin-custom")
    if isinstance(raw, str) and raw.strip():
        try: raw = json.loads(raw)
        except Exception: raw = None
    if isinstance(raw, dict):
        return (str(raw["campaign_id"]) if raw.get("campaign_id") else None, str(raw["recipient_id"]) if raw.get("recipient_id") else None)
    tags = payload.get("tags") or []
    for tag in ([tags] if isinstance(tags, str) else tags):
        if isinstance(tag, str) and tag.startswith("campaign:"): return tag.split(":", 1)[1].strip(), None
    return None, None

def _process_brevo_event(ev: dict) -> None:
    if not isinstance(ev, dict): return
    event_name = str(ev.get("event") or "").strip().lower()
    email = str(ev.get("email") or "").strip().lower()
    msg_id = str(ev.get("message-id") or "").strip()
    cid, rid = _extract_brevo_meta(ev)
    rec = None
    if rid and rid.isdigit(): rec = CampaignRecipient.objects.select_related("campaign", "subscriber").filter(pk=int(rid)).first()
    if not rec and msg_id: rec = CampaignRecipient.objects.select_related("campaign", "subscriber").filter(brevo_message_id=msg_id).first()
    if not rec and cid and cid.isdigit() and email: rec = CampaignRecipient.objects.select_related("campaign", "subscriber").filter(campaign_id=int(cid), email=email).first()
    if not rec and email: rec = CampaignRecipient.objects.select_related("campaign", "subscriber").filter(email=email).order_by("-sent_at", "-id").first()
    now, touched = timezone.now(), (rec.campaign if rec else None)
    if event_name in ("opened", "unique_opened", "first_opening", "proxy_open", "unique_proxy_open"):
        if rec and rec.opened_at is None: rec.opened_at = now; rec.save(update_fields=["opened_at"])
    elif event_name in ("click", "clicked") and rec:
        fields = []
        if rec.opened_at is None: rec.opened_at = now; fields.append("opened_at")
        if rec.clicked_at is None: rec.clicked_at = now; fields.append("clicked_at")
        if fields: rec.save(update_fields=fields)
    elif event_name in ("hard_bounce", "hardbounce", "soft_bounce", "softbounce", "blocked", "invalid_email", "invalid") and rec:
        rec.status = CampaignRecipient.Status.BOUNCED; rec.error_message = str(ev.get("reason") or event_name)[:500]
        rec.save(update_fields=["status", "error_message"])
    elif event_name in ("unsubscribed", "spam"):
        sub = rec.subscriber if rec else Subscriber.objects.filter(email=email).first()
        if sub and sub.is_active: sub.mark_unsubscribed()
        if touched: Campaign.objects.filter(pk=touched.pk).update(unsubscribe_count=touched.unsubscribe_count + 1)
    if touched: _recount(touched)

class BrevoWebhookView(APIView):
    permission_classes = [AllowAny]; authentication_classes = []
    def post(self, request):
        if not brevo.verify_webhook_request(request):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)
        events = request.data if isinstance(request.data, list) else [request.data]
        for ev in events:
            try: _process_brevo_event(ev)
            except Exception: log.exception("Failed processing Brevo webhook event: %s", ev)
        return Response({"ok": True, "processed": len(events)})
