from decimal import Decimal
from django.db import migrations


def seed_raze10(apps, schema_editor):
    Coupon = apps.get_model("checkout", "Coupon")
    Coupon.objects.get_or_create(
        code="RAZE10",
        defaults={
            "percent_off": Decimal("0.10"),
            "active": True,
            "min_subtotal": Decimal("0.00"),
        },
    )


class Migration(migrations.Migration):
    dependencies = [
        ("checkout", "0014_add_payment_source_and_instore"),
    ]

    operations = [
        migrations.RunPython(seed_raze10, migrations.RunPython.noop),
    ]
