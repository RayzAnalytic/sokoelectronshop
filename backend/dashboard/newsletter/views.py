from datetime import timedelta
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from newsletter import brevo
from newsletter.models import Campaign, CampaignRecipient, EmailTemplate, Subscriber, SubscriberList
from newsletter.serializers_admin import (
    CampaignAdminReadSerializer, CampaignAdminWriteSerializer, CampaignImageUploadSerializer,
    CampaignRecipientAdminSerializer, CampaignStatusSerializer, EmailTemplateAdminReadSerializer,
    EmailTemplateAdminWriteSerializer, SubscriberAdminReadSerializer, SubscriberAdminWriteSerializer,
    SubscriberBulkImportSerializer, SubscriberListAdminReadSerializer, SubscriberListAdminWriteSerializer,
    TestEmailSerializer,
)
from newsletter.tasks import (
    enqueue_task, resolve_audience, send_campaign, send_campaign_test_email,
    send_plain_brevo_test_email, sync_subscriber_to_brevo,
)

def _pct(n, d) -> float: return 0.0 if not d else round((n or 0) / d * 100, 1)
def _month_cursor_start(now, months_back: int = 11):
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    y, m = start.year, start.month - months_back
    while m <= 0: m += 12; y -= 1
    return start.replace(year=y, month=m)
def _advance_month(dt): return dt.replace(year=dt.year + 1, month=1) if dt.month == 12 else dt.replace(month=dt.month + 1)
def _count_vip_active() -> int:
    return sum(1 for s in Subscriber.objects.filter(is_active=True).only("tags").iterator(chunk_size=500) if "vip" in [str(t).strip().lower() for t in (s.tags or [])])

class SubscriberAdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminUser]; lookup_field = "id"
    def get_serializer_class(self): return SubscriberAdminWriteSerializer if self.action in ("create", "update", "partial_update") else SubscriberAdminReadSerializer
    def get_queryset(self):
        qs = Subscriber.objects.prefetch_related("lists").order_by("-subscribed_at")
        st = self.request.query_params.get("status")
        if st == "active": qs = qs.filter(is_active=True)
        elif st == "unsubscribed": qs = qs.filter(is_active=False)
        active = self.request.query_params.get("active")
        if active == "true": qs = qs.filter(is_active=True)
        elif active == "false": qs = qs.filter(is_active=False)
        for param, field in (("source", "source"), ("list", "lists__id")):
            val = self.request.query_params.get(param)
            if val: qs = qs.filter(**{field: val})
        search = self.request.query_params.get("search")
        if search: qs = qs.filter(Q(email__icontains=search) | Q(name__icontains=search))
        return qs.distinct()
    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data); ser.is_valid(raise_exception=True); sub = ser.save()
        enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return Response(SubscriberAdminReadSerializer(sub, context=self.get_serializer_context()).data, status=status.HTTP_201_CREATED)
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False); inst = self.get_object()
        ser = self.get_serializer(inst, data=request.data, partial=partial); ser.is_valid(raise_exception=True); sub = ser.save()
        enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return Response(SubscriberAdminReadSerializer(sub, context=self.get_serializer_context()).data)
    @action(detail=False, methods=["get"])
    def stats(self, request):
        total, active = Subscriber.objects.count(), Subscriber.objects.filter(is_active=True).count()
        unsub = total - active; new_m = Subscriber.objects.filter(subscribed_at__gte=timezone.now() - timedelta(days=30)).count()
        return Response({"total": total, "active": active, "unsubscribed": unsub, "new_this_month": new_m, "churn_rate": _pct(unsub, total)})
    @action(detail=True, methods=["post"], url_path="toggle-active")
    def toggle_active(self, request, id=None):
        sub = self.get_object()
        if sub.is_active: sub.mark_unsubscribed()
        else: sub.mark_subscribed(source=sub.source)
        enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return Response(SubscriberAdminReadSerializer(sub, context=self.get_serializer_context()).data)
    @action(detail=False, methods=["post"], url_path="import")
    def bulk_import(self, request):
        ser = SubscriberBulkImportSerializer(data=request.data); ser.is_valid(raise_exception=True)
        emails, source, lid, tags = ser.validated_data["emails"], ser.validated_data.get("source") or "Manual Import", ser.validated_data.get("list_id"), ser.validated_data.get("tags") or []
        target = SubscriberList.objects.filter(pk=lid).first() if lid else None
        added = reactivated = skipped = 0
        for raw in emails:
            email = raw.strip().lower(); sub = Subscriber.objects.filter(email=email).first()
            if sub:
                if not sub.is_active: sub.mark_subscribed(source=source); reactivated += 1
                else: skipped += 1
            else: sub = Subscriber.objects.create(email=email, source=source, tags=tags, is_active=True); added += 1
            if target and not sub.lists.filter(pk=target.pk).exists(): sub.lists.add(target)
            enqueue_task(sync_subscriber_to_brevo, sub.id, fallback_thread=True)
        return Response({"added": added, "reactivated": reactivated, "skipped": skipped})

class SubscriberListAdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminUser]; lookup_field = "id"
    def get_serializer_class(self): return SubscriberListAdminWriteSerializer if self.action in ("create", "update", "partial_update") else SubscriberListAdminReadSerializer
    def get_queryset(self): return SubscriberList.objects.annotate(active_subscriber_count=Count("subscribers", filter=Q(subscribers__is_active=True), distinct=True)).order_by("name")

class SegmentListView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request):
        now = timezone.now()
        return Response([
            {"id": "all_active", "name": "All Active Subscribers", "description": "Every currently subscribed customer.", "rules": ["is_active = True"], "count": Subscriber.objects.filter(is_active=True).count(), "color": "bg-blue-50 text-blue-950 border-blue-100"},
            {"id": "new_subscribers", "name": "New Subscribers (30d)", "description": "Subscribers who joined within the last 30 days.", "rules": ["is_active = True", "subscribed_at >= now - 30d"], "count": Subscriber.objects.filter(is_active=True, subscribed_at__gte=now - timedelta(days=30)).count(), "color": "bg-emerald-50 text-emerald-700 border-emerald-100"},
            {"id": "vip", "name": "VIP Subscribers", "description": "Active contacts tagged with 'vip'.", "rules": ["is_active = True", "'vip' in tags"], "count": _count_vip_active(), "color": "bg-amber-50 text-amber-700 border-amber-100"},
        ])

class EmailTemplateAdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminUser]; lookup_field = "id"
    def get_serializer_class(self): return EmailTemplateAdminWriteSerializer if self.action in ("create", "update", "partial_update") else EmailTemplateAdminReadSerializer
    def get_queryset(self):
        qs = EmailTemplate.objects.all().order_by("-updated_at")
        cat = self.request.query_params.get("category")
        if cat: qs = qs.filter(category=cat)
        search = self.request.query_params.get("search")
        if search: qs = qs.filter(Q(name__icontains=search) | Q(subject__icontains=search))
        return qs

class CampaignAdminViewSet(viewsets.ModelViewSet):
    queryset = Campaign.objects.all(); permission_classes = [IsAdminUser]; lookup_field = "id"
    def get_serializer_class(self): return CampaignAdminWriteSerializer if self.action in ("create", "update", "partial_update") else CampaignAdminReadSerializer
    def get_queryset(self):
        qs = Campaign.objects.select_related("template", "created_by").order_by("-created_at")
        st = self.request.query_params.get("status")
        if st: qs = qs.filter(status=st)
        search = self.request.query_params.get("search")
        if search: qs = qs.filter(Q(name__icontains=search) | Q(subject__icontains=search))
        return qs
    def _queue_and_dispatch(self, campaign: Campaign):
        audience = resolve_audience(campaign)
        if not audience.exists(): return False, "No active subscribers found for this campaign."
        if campaign.status != Campaign.Status.PAUSED: campaign.recipients.all().delete()
        existing = set(campaign.recipients.values_list("email", flat=True))
        to_create = [CampaignRecipient(campaign=campaign, email=sub.email, subscriber=sub, status=CampaignRecipient.Status.QUEUED) for sub in audience.iterator(chunk_size=500) if sub.email not in existing]
        if to_create: CampaignRecipient.objects.bulk_create(to_create, batch_size=500)
        campaign.recipient_count = campaign.recipients.count()
        campaign.sent_count = campaign.recipients.filter(status=CampaignRecipient.Status.SENT).count()
        campaign.failed_count = campaign.recipients.filter(status=CampaignRecipient.Status.FAILED).count()
        campaign.status = Campaign.Status.QUEUED
        campaign.save(update_fields=["recipient_count", "sent_count", "failed_count", "status"])
        enqueue_task(send_campaign, campaign.id, fallback_thread=True)
        return True, ""
    def create(self, request, *args, **kwargs):
        ser = CampaignAdminWriteSerializer(data=request.data); ser.is_valid(raise_exception=True)
        send_now, scheduled_at = bool(ser.validated_data.get("send_now")), ser.validated_data.get("scheduled_at")
        campaign = ser.save(created_by=request.user)
        if send_now and scheduled_at is None:
            ok, err = self._queue_and_dispatch(campaign)
            if not ok: campaign.delete(); return Response({"detail": err}, status=status.HTTP_400_BAD_REQUEST)
        return Response(CampaignAdminReadSerializer(campaign, context=self.get_serializer_context()).data, status=status.HTTP_201_CREATED)
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False); campaign = self.get_object()
        if campaign.status in (Campaign.Status.QUEUED, Campaign.Status.SENDING):
            return Response({"detail": "Cannot edit a campaign while it is sending."}, status=status.HTTP_400_BAD_REQUEST)
        ser = CampaignAdminWriteSerializer(campaign, data=request.data, partial=partial); ser.is_valid(raise_exception=True)
        send_now = bool(ser.validated_data.get("send_now")); campaign = ser.save()
        if send_now and campaign.scheduled_at is None:
            ok, err = self._queue_and_dispatch(campaign)
            if not ok: return Response({"detail": err}, status=status.HTTP_400_BAD_REQUEST)
        return Response(CampaignAdminReadSerializer(campaign, context=self.get_serializer_context()).data)
    @action(detail=True, methods=["post"])
    def send(self, request, id=None):
        c = self.get_object()
        if c.status not in (Campaign.Status.DRAFT, Campaign.Status.SCHEDULED, Campaign.Status.PAUSED, Campaign.Status.FAILED):
            return Response({"detail": f"Campaign cannot be sent while its status is '{c.status}'."}, status=status.HTTP_400_BAD_REQUEST)
        ok, err = self._queue_and_dispatch(c)
        if not ok: return Response({"detail": err}, status=status.HTTP_400_BAD_REQUEST)
        return Response(CampaignAdminReadSerializer(c, context=self.get_serializer_context()).data)
    @action(detail=True, methods=["post"])
    def pause(self, request, id=None):
        c = self.get_object()
        if c.status not in (Campaign.Status.QUEUED, Campaign.Status.SENDING):
            return Response({"detail": f"Campaign cannot be paused while its status is '{c.status}'."}, status=status.HTTP_400_BAD_REQUEST)
        c.status = Campaign.Status.PAUSED; c.save(update_fields=["status"])
        return Response(CampaignAdminReadSerializer(c, context=self.get_serializer_context()).data)
    @action(detail=True, methods=["post"])
    def resume(self, request, id=None):
        c = self.get_object()
        if c.status != Campaign.Status.PAUSED:
            return Response({"detail": f"Campaign cannot be resumed while its status is '{c.status}'."}, status=status.HTTP_400_BAD_REQUEST)
        c.status = Campaign.Status.QUEUED; c.save(update_fields=["status"]); enqueue_task(send_campaign, c.id, fallback_thread=True)
        return Response(CampaignAdminReadSerializer(c, context=self.get_serializer_context()).data)
    @action(detail=True, methods=["post"], url_path="send-test")
    def send_test(self, request, id=None):
        c = self.get_object(); ser = TestEmailSerializer(data=request.data); ser.is_valid(raise_exception=True); to_email = ser.validated_data["email"]
        try: msg_id = send_campaign_test_email(c, to_email)
        except Exception as exc: return Response({"detail": f"Brevo test send failed: {exc}"}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"ok": True, "email": to_email, "message_id": msg_id})
    @action(detail=True, methods=["get"])
    def status(self, request, id=None): return Response(CampaignStatusSerializer(self.get_object(), context=self.get_serializer_context()).data)
    @action(detail=True, methods=["get"])
    def recipients(self, request, id=None):
        c = self.get_object(); qs = CampaignRecipient.objects.filter(campaign=c).select_related("subscriber").order_by("-sent_at", "-id")
        st = request.query_params.get("status")
        if st: qs = qs.filter(status=st)
        return Response({"campaign_id": c.id, "count": qs.count(), "results": CampaignRecipientAdminSerializer(qs, many=True, context=self.get_serializer_context()).data})

class BrevoStatusView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request): return Response(brevo.get_status())
class BrevoSyncView(APIView):
    permission_classes = [IsAdminUser]
    def post(self, request): return Response(brevo.sync_all_contacts())
class BrevoTestEmailView(APIView):
    permission_classes = [IsAdminUser]
    def post(self, request):
        ser = TestEmailSerializer(data=request.data); ser.is_valid(raise_exception=True); to_email = ser.validated_data["email"]
        try: msg_id = send_plain_brevo_test_email(to_email)
        except Exception as exc: return Response({"detail": f"Brevo test email failed: {exc}"}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"ok": True, "email": to_email, "message_id": msg_id})

class GrowthAnalyticsView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request):
        start = _month_cursor_start(timezone.now(), months_back=11)
        rows = Subscriber.objects.filter(subscribed_at__gte=start, is_active=True).annotate(month=TruncMonth("subscribed_at")).values("month").annotate(subscribers=Count("id"))
        by_month = {(r["month"].year, r["month"].month): r["subscribers"] for r in rows if r["month"] is not None}
        data, cursor = [], start
        for _ in range(12): data.append({"month": cursor.strftime("%b %Y"), "subscribers": by_month.get((cursor.year, cursor.month), 0)}); cursor = _advance_month(cursor)
        return Response(data)

class CampaignPerformanceView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request):
        return Response([{"name": (c.name[:24] or c.subject[:24]), "open": _pct(c.open_count, c.recipient_count), "click": _pct(c.click_count, c.recipient_count), "bounce": _pct(c.bounce_count, c.recipient_count)} for c in Campaign.objects.filter(status=Campaign.Status.SENT).order_by("-sent_at")[:10]])

class AnalyticsSummaryView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request):
        agg = Campaign.objects.aggregate(sent=Sum("sent_count"), opens=Sum("open_count"), clicks=Sum("click_count"), unsubs=Sum("unsubscribe_count"), recipients=Sum("recipient_count"))
        sent, recipients = agg["sent"] or 0, agg["recipients"] or 0
        return Response({"delivered_total": sent, "delivery_rate": _pct(sent, recipients), "avg_open_rate": _pct(agg["opens"] or 0, sent), "avg_click_rate": _pct(agg["clicks"] or 0, sent), "avg_unsub_rate": _pct(agg["unsubs"] or 0, sent)})

class CampaignImageUploadView(APIView):
    permission_classes = [IsAdminUser]; parser_classes = [MultiPartParser, FormParser]
    ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}; MAX_SIZE = 5 * 1024 * 1024
    def post(self, request):
        ser = CampaignImageUploadSerializer(data=request.data); ser.is_valid(raise_exception=True); image = ser.validated_data["file"]
        if image.content_type not in self.ALLOWED_TYPES: return Response({"detail": "Unsupported image type. Use JPEG, PNG, WebP, or GIF."}, status=status.HTTP_400_BAD_REQUEST)
        if image.size > self.MAX_SIZE: return Response({"detail": "Image must be smaller than 5MB."}, status=status.HTTP_400_BAD_REQUEST)
        from django.core.files.storage import default_storage
        filename = default_storage.save(f"newsletter/campaigns/{image.name}", image)
        return Response({"url": default_storage.url(filename), "filename": filename}, status=status.HTTP_201_CREATED)
