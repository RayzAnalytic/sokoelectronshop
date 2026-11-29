import re
from urllib.parse import quote

from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Product
from catalog.services import whatsapp_product_url
from checkout.models import Order

from .models import WhatsAppConfig
from .serializers import WhatsAppConfigSerializer


def _active_wa_digits() -> str:
    cfg = WhatsAppConfig.objects.first()
    raw = (
        (cfg.phone_number if cfg and cfg.enabled and cfg.phone_number else "")
        or getattr(settings, "WHATSAPP_BUSINESS_NUMBER_FALLBACK", "")
        or getattr(settings, "WHATSAPP_DISPLAY_PHONE", "")
    )
    return re.sub(r"\D+", "", raw or "")


class WhatsAppConfigView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        config = WhatsAppConfig.objects.first()
        if config is None or not config.enabled:
            return Response({"enabled": False})
        return Response(WhatsAppConfigSerializer(config).data)


class WhatsAppProductLinkView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, product_id):
        product = (
            Product.objects.filter(id=product_id).first()
            or Product.objects.filter(slug=product_id).first()
        )
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        product_url = whatsapp_product_url(product)
        msg = f"Hi! I'm interested in {product.name} (KES {product.price:,.0f}). {product_url}"
        digits = _active_wa_digits()
        wa_url = f"https://wa.me/{digits}?text={quote(msg)}" if digits else f"https://wa.me/?text={quote(msg)}"
        return Response(
            {
                "productId": str(product.id),
                "productName": product.name,
                "productUrl": product_url,
                "whatsappUrl": wa_url,
                "message": msg,
            }
        )


class WhatsAppOrderLinkView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, reference):
        order = Order.objects.filter(reference__iexact=reference).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        msg = f"Hi! I need help with my order {order.reference} (Total: KES {order.total:,.0f})."
        digits = _active_wa_digits()
        wa_url = f"https://wa.me/{digits}?text={quote(msg)}" if digits else f"https://wa.me/?text={quote(msg)}"
        return Response(
            {
                "reference": order.reference,
                "whatsappUrl": wa_url,
                "message": msg,
            }
        )
