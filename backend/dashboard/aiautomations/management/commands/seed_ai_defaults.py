from django.core.management.base import BaseCommand

from dashboard.aiautomations.models import AIAutomation, AISettings
from dashboard.aiautomations.tasks import generate_insights


DEFAULTS = [
    {
        "name": "Low Stock Alert",
        "kind": "low_stock",
        "description": "Alert admin via WhatsApp when product stock falls below threshold.",
        "trigger": "Stock below threshold",
        "action": "Notify admin on low stock",
        "schedule_kind": "event",
        "status": "Active",
        "is_enabled": True,
        "trigger_config": {"threshold": 5},
        "action_config": {"channel": "whatsapp"},
        "cooldown_minutes": 60,
        "max_runs_per_day": 10,
    },
    {
        "name": "Order Placed Confirmation",
        "kind": "custom",
        "description": "Log & notify on new checkout orders.",
        "trigger": "Order placed",
        "action": "Notify admin on new order",
        "schedule_kind": "event",
        "status": "Active",
        "is_enabled": True,
        "action_config": {"channel": "system"},
        "cooldown_minutes": 0,
        "max_runs_per_day": 100,
    },
    {
        "name": "Failed Payment Alert",
        "kind": "failed_payment",
        "description": "Alert customer and admin when a payment fails.",
        "trigger": "Payment failed",
        "action": "Notify customer & admin on failed payment",
        "schedule_kind": "event",
        "status": "Active",
        "is_enabled": True,
        "action_config": {"channel": "whatsapp"},
        "cooldown_minutes": 5,
        "max_runs_per_day": 50,
    },
    {
        "name": "First Customer AI Message",
        "kind": "custom",
        "description": "Track new customer storefront AI conversations.",
        "trigger": "First message from new customer",
        "action": "Notify admin of new customer AI chat",
        "schedule_kind": "event",
        "status": "Active",
        "is_enabled": True,
        "action_config": {"channel": "system"},
        "cooldown_minutes": 0,
        "max_runs_per_day": 200,
    },
]


class Command(BaseCommand):
    help = "Seed default AIAutomations and generate initial alerts/insights."

    def handle(self, *args, **options):
        cfg, cfg_created = AISettings.objects.get_or_create(
            pk=1,
            defaults={"enabled": True},
        )
        if cfg_created:
            self.stdout.write("Created AISettings(pk=1) with enabled=True")
        elif not cfg.enabled and cfg.updated_by_id is None and cfg.resolved_api_key():
            cfg.enabled = True
            cfg.save(update_fields=["enabled", "updated_at"])
            self.stdout.write("Enabled untouched AISettings(pk=1) because an API key is configured")

        created = 0
        if not AIAutomation.objects.exists():
            for row in DEFAULTS:
                _, was_created = AIAutomation.objects.get_or_create(
                    name=row["name"],
                    defaults=row,
                )
                if was_created:
                    created += 1

        res = generate_insights()
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {created} automation(s); generated alerts/insights: {res}"
            )
        )
