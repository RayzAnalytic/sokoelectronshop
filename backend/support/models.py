from django.conf import settings
from django.db import models
from django.utils import timezone


def support_attachment_path(instance, filename: str) -> str:
    ext = ""
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[-1].lower()
    stamp = timezone.now().strftime("%Y/%m")
    ref = instance.reference or "pending"
    return f"support_attachments/{stamp}/{ref}{ext}"


class SupportEnquiry(models.Model):
    class EnquiryType(models.TextChoices):
        GENERAL = "general", "General Support"
        ORDER_ISSUE = "order_issue", "Order Assistance"
        WARRANTY_REPAIR = "warranty_repair", "Warranty & Repair"

    class Category(models.TextChoices):
        ORDERS = "orders", "Orders & Purchases"
        PAYMENTS = "payments", "Payments & M-Pesa"
        DELIVERY = "delivery", "Shipping & Delivery"
        RETURNS = "returns", "Returns & Refunds"
        WARRANTY = "warranty", "Warranty Claims"
        REPAIRS = "repairs", "Repairs & Technical Support"
        ACCOUNT = "account", "Account Assistance"
        PRODUCTS = "products", "Products & Specifications"
        WEBSITE = "website", "Website & Technical Issues"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        WAITING_CUSTOMER = "WAITING_CUSTOMER", "Waiting for Customer"
        RESOLVED = "RESOLVED", "Resolved"
        CLOSED = "CLOSED", "Closed"

    reference = models.CharField(max_length=32, unique=True, db_index=True, blank=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="support_enquiries",
    )
    full_name = models.CharField(max_length=150)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=32, blank=True)
    order_reference = models.CharField(max_length=64, blank=True, db_index=True)

    enquiry_type = models.CharField(
        max_length=24,
        choices=EnquiryType.choices,
        default=EnquiryType.GENERAL,
        db_index=True,
    )
    category = models.CharField(
        max_length=24,
        choices=Category.choices,
        default=Category.ORDERS,
        db_index=True,
    )
    issue_subtype = models.CharField(max_length=64, blank=True)
    product_serial_or_imei = models.CharField(max_length=120, blank=True)

    subject = models.CharField(max_length=200)
    message = models.TextField()
    attachment = models.FileField(
        upload_to=support_attachment_path,
        blank=True,
        null=True,
    )

    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )
    staff_notes = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["status", "-created_at"]),
        ]
        verbose_name = "Support Enquiry"
        verbose_name_plural = "Support Enquiries"

    def __str__(self) -> str:
        return f"{self.reference} — {self.subject}"

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = self._generate_reference()
        super().save(*args, **kwargs)

    @classmethod
    def _generate_reference(cls) -> str:
        year = timezone.now().year
        prefix = f"SUP-{year}-"
        last = (
            cls.objects.filter(reference__startswith=prefix)
            .order_by("-reference")
            .values_list("reference", flat=True)
            .first()
        )
        n = 1
        if last:
            try:
                n = int(last.rsplit("-", 1)[1]) + 1
            except (ValueError, IndexError):
                n = 1
        return f"{prefix}{n:04d}"
