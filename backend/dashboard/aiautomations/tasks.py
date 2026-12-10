from __future__ import annotations

import logging
from datetime import timedelta

from celery import shared_task
from django.db.models import Sum
from django.utils import timezone

from .models import (
    AIAlert,
    AIAuditLog,
    AIAutomation,
    AIInsight,
    AISettings,
    AIUsageLog,
)
from .services import dispatch_detailed

logger = logging.getLogger(__name__)


@shared_task(name="dashboard.aiautomations.tasks.generate_insights")
def generate_insights() -> dict:
    """Scan store + Customer AI signals and create actionable AIAlerts & AIInsights."""
    created_alerts = 0
    created_insights = 0

    try:
        from catalog.models import Product

        low_count = Product.objects.filter(stock_quantity__lte=5).count()
        if low_count > 0 and not AIAlert.objects.filter(
            category="inventory", is_dismissed=False, title__startswith="Low stock"
        ).exists():
            AIAlert.objects.create(
                severity="high" if low_count >= 5 else "medium",
                category="inventory",
                source="system",
                title=f"Low stock on {low_count} product(s)",
                description="Products are at or below threshold (<= 5 units).",
                href="/admin/inventory",
                action_label="Review Inventory",
                count=low_count,
            )
            created_alerts += 1
    except Exception:
        logger.debug("generate_insights: product check skipped", exc_info=True)

    try:
        from checkout.models import Order

        cutoff = timezone.now() - timedelta(hours=24)
        unpaid = Order.objects.filter(payment_status__in=["unpaid", "pending"], created_at__lte=cutoff).count()
        if unpaid > 0 and not AIAlert.objects.filter(
            category="orders", is_dismissed=False, title__startswith="Unpaid orders"
        ).exists():
            AIAlert.objects.create(
                severity="medium",
                category="orders",
                source="system",
                title=f"Unpaid orders older than 24h ({unpaid})",
                description="Follow up or send WhatsApp payment reminders.",
                href="/admin/orders",
                action_label="View Orders",
                count=unpaid,
            )
            created_alerts += 1
    except Exception:
        logger.debug("generate_insights: order check skipped", exc_info=True)

    try:
        from ai.models import ChatMessage

        cutoff = timezone.now() - timedelta(days=7)
        misses = ChatMessage.objects.filter(
            role="assistant",
            created_at__gte=cutoff,
            content__icontains="having trouble finding",
        ).count()
        if misses > 0 and not AIInsight.objects.filter(
            category="customer", is_dismissed=False, text__contains="customer AI"
        ).exists():
            AIInsight.objects.create(
                category="customer",
                priority="medium",
                text=f"{misses} customer AI queries in the last 7 days found no matching products.",
                action_label="Inspect Products",
                href="/admin/products",
                evidence={"unanswered_queries_7d": misses},
            )
            created_insights += 1
    except Exception:
        logger.debug("generate_insights: customer AI check skipped", exc_info=True)

    return {"alerts_created": created_alerts, "insights_created": created_insights}


@shared_task(name="dashboard.aiautomations.tasks.check_budget")
def check_budget() -> dict:
    cfg = AISettings.get_solo()
    if not cfg.budget_alert or not cfg.monthly_budget_kes:
        return {"checked": False}

    month_start = timezone.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    cost = float(
        AIUsageLog.objects.filter(created_at__gte=month_start).aggregate(c=Sum("cost_kes"))["c"] or 0.0
    )
    pct = (cost / float(cfg.monthly_budget_kes)) * 100.0
    if pct >= 80.0 and not AIAlert.objects.filter(
        category="messages", is_dismissed=False, title__startswith="AI monthly budget"
    ).exists():
        AIAlert.objects.create(
            severity="high" if pct >= 100.0 else "medium",
            category="messages",
            source="system",
            title=f"AI monthly budget at {pct:.0f}% (KES {cost:,.2f})",
            description=f"Monthly budget is KES {cfg.monthly_budget_kes:,}.",
            href="/admin",
            action_label="Open AI Settings",
            count=1,
        )
    return {"checked": True, "cost_kes": round(cost, 2), "pct": round(pct, 1)}


@shared_task(name="dashboard.aiautomations.tasks.prune_audit_log")
def prune_audit_log() -> dict:
    cfg = AISettings.get_solo()
    days = max(1, int(cfg.audit_retention_days or 30))
    cutoff = timezone.now() - timedelta(days=days)
    deleted, _ = AIAuditLog.objects.filter(created_at__lt=cutoff).delete()
    return {"deleted": deleted}


@shared_task(name="dashboard.aiautomations.tasks.prune_usage")
def prune_usage() -> dict:
    cfg = AISettings.get_solo()
    days = max(90, int(cfg.audit_retention_days or 30))
    cutoff = timezone.now() - timedelta(days=days)
    deleted, _ = AIUsageLog.objects.filter(created_at__lt=cutoff).delete()
    return {"deleted": deleted}


@shared_task(name="dashboard.aiautomations.tasks.sweep_due_automations")
def sweep_due_automations() -> dict:
    """Evaluate scheduled/periodic active AIAutomations."""
    summary = {"checked": 0, "fired": 0}
    try:
        from catalog.models import Product

        if AIAutomation.objects.filter(trigger="Stock below threshold", status="Active", is_enabled=True).exists():
            low_prods = list(
                Product.objects.filter(stock_quantity__lte=5).values("id", "name", "stock_quantity")[:10]
            )
            if low_prods:
                res = dispatch_detailed(
                    "stock.low",
                    {"products": [{"product_id": p["id"], "name": p["name"], "stock": p["stock_quantity"]} for p in low_prods]},
                    dedupe_key=f"sweep_low_stock:{timezone.now().strftime('%Y%m%d%H')}",
                )
                summary["fired"] += res["fired"]
            summary["checked"] += 1
    except Exception:
        logger.debug("sweep_due_automations: stock sweep skipped", exc_info=True)
    return summary
