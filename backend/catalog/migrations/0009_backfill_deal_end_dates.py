from datetime import timedelta
from django.db import migrations
from django.utils import timezone


def backfill_deal_end_dates(apps, schema_editor):
    Discount = apps.get_model("catalog", "Discount")
    target = timezone.now() + timedelta(days=7)
    Discount.objects.filter(
        display_on_deals_page=True,
        end_date__isnull=True,
    ).update(end_date=target)


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0008_alter_product_barcode_and_more"),
    ]

    operations = [
        migrations.RunPython(backfill_deal_end_dates, migrations.RunPython.noop),
    ]
