import logging

from django.conf import settings
from django.core.mail import send_mail
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from dashboard.settings.models import GeneralSettings, NotificationSettings
from .models import SupportEnquiry
from .serializers import SupportEnquiryCreateSerializer, SupportEnquiryReadSerializer

logger = logging.getLogger(__name__)


def _client_ip(request) -> str | None:
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


class SupportEnquiryView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_scope = "support_enquiry"

    def get_permissions(self):
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.request.method == "POST":
            return [ScopedRateThrottle()]
        return []

    def get(self, request):
        qs = SupportEnquiry.objects.filter(user=request.user).order_by("-created_at")
        enquiry_type = (request.query_params.get("type") or "").strip()
        if enquiry_type:
            qs = qs.filter(enquiry_type=enquiry_type)
        serializer = SupportEnquiryReadSerializer(qs[:50], many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = SupportEnquiryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user if request.user.is_authenticated else None
        enquiry = serializer.save(user=user, ip_address=_client_ip(request))

        try:
            general = GeneralSettings.load()
            notif = NotificationSettings.load()
            shop_name = general.business_name or "RAZE STORE"
            if notif.email_enabled and getattr(settings, "DEFAULT_FROM_EMAIL", None):
                send_mail(
                    subject=f"[{shop_name}] Support Request Received ({enquiry.reference})",
                    message=(
                        f"Hello {enquiry.full_name},\n\n"
                        f"We have received your support request ({enquiry.reference}).\n"
                        f"Subject: {enquiry.subject}\n"
                        f"Category: {enquiry.get_category_display()}\n"
                        f"{f'Order Reference: {enquiry.order_reference}' if enquiry.order_reference else ''}\n\n"
                        f"Our team will review your request and respond shortly.\n\n"
                        f"Regards,\n{shop_name} Support"
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[enquiry.email],
                    fail_silently=True,
                )
                if notif.admin_alert_email:
                    send_mail(
                        subject=f"[{shop_name}] New Support Request {enquiry.reference}: {enquiry.subject}",
                        message=(
                            f"Reference: {enquiry.reference}\n"
                            f"From: {enquiry.full_name} <{enquiry.email}> ({enquiry.phone or 'No phone'})\n"
                            f"Type: {enquiry.get_enquiry_type_display()} / {enquiry.get_category_display()}\n"
                            f"Order: {enquiry.order_reference or 'N/A'}\n"
                            f"Serial/IMEI: {enquiry.product_serial_or_imei or 'N/A'}\n\n"
                            f"{enquiry.message}"
                        ),
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        recipient_list=[notif.admin_alert_email],
                        fail_silently=True,
                    )
        except Exception:
            logger.exception("Failed sending support notification email for %s", enquiry.reference)

        return Response(
            {
                "reference": enquiry.reference,
                "status": enquiry.status,
                "status_label": enquiry.get_status_display(),
                "created_at": enquiry.created_at,
                "message": "Your support request has been submitted successfully.",
            },
            status=status.HTTP_201_CREATED,
        )
