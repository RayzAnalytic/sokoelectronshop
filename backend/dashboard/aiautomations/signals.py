from __future__ import annotations

import logging

from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

logger = logging.getLogger(__name__)


def _safe_dispatch(event_name: str, payload: dict, dedupe_key: str | None = None) -> None:
    def _run():
        try:
            from .models import AIAutomation
            from .services import EVENT_TO_TRIGGER, dispatch

            trigger = EVENT_TO_TRIGGER.get(event_name)
            if not trigger:
                return
            if not AIAutomation.objects.filter(trigger=trigger, status="Active", is_enabled=True).exists():
                return
            dispatch(event_name, payload, dedupe_key=dedupe_key)
        except Exception:
            logger.debug("AIAutomation signal dispatch skipped for %s", event_name, exc_info=True)

    try:
        transaction.on_commit(_run)
    except Exception:
        _run()


def connect_signals() -> None:
    try:
        from checkout.models import Order, Payment

        @receiver(post_save, sender=Order, weak=False)
        def _on_order_save(sender, instance, created, **kwargs):
            ref = getattr(instance, "reference", str(instance.pk))
            wa_id = getattr(instance, "contact_phone", "") or ""
            if created:
                _safe_dispatch("order.placed", {"reference": ref, "wa_id": wa_id}, dedupe_key=f"order.placed:{ref}")
            elif str(getattr(instance, "payment_status", "")).lower() == "paid":
                _safe_dispatch("order.paid", {"reference": ref, "wa_id": wa_id}, dedupe_key=f"order.paid:{ref}")

        @receiver(post_save, sender=Payment, weak=False)
        def _on_payment_save(sender, instance, created, **kwargs):
            if str(getattr(instance, "status", "")).lower() == "failed":
                order = getattr(instance, "order", None)
                ref = getattr(order, "reference", str(instance.pk))
                wa_id = getattr(order, "contact_phone", "") if order else ""
                _safe_dispatch("payment.failed", {"reference": ref, "wa_id": wa_id}, dedupe_key=f"payment.failed:{instance.pk}")
    except Exception:
        logger.debug("Checkout signals not connected", exc_info=True)

    try:
        from catalog.models import Product

        @receiver(post_save, sender=Product, weak=False)
        def _on_product_save(sender, instance, **kwargs):
            qty = int(getattr(instance, "stock_quantity", 0) or 0)
            if qty <= 5:
                _safe_dispatch(
                    "stock.low",
                    {"product_id": str(instance.pk), "name": instance.name, "stock": qty, "threshold": 5},
                    dedupe_key=f"stock.low:{instance.pk}:{qty}",
                )
    except Exception:
        logger.debug("Catalog signals not connected", exc_info=True)
