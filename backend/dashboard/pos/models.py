import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Sum
from django.utils import timezone


def generate_pos_receipt_number(prefix: str = "POS-") -> str:
    return f"{prefix}{uuid.uuid4().hex[:8].upper()}"


class PosCustomer(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_customer_profiles",
    )
    name = models.CharField(max_length=160)
    phone = models.CharField(max_length=32, unique=True, db_index=True)
    email = models.EmailField(blank=True, default="")
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["name"]),
            models.Index(fields=["phone"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.phone})"


class PosCashier(models.Model):
    class Role(models.TextChoices):
        POS_ADMIN = "pos_admin", "POS Administrator"
        POS_MANAGER = "pos_manager", "POS Manager"
        CASHIER = "cashier", "Cashier"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="pos_cashier",
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CASHIER,
        db_index=True,
    )
    active = models.BooleanField(default=True, db_index=True)

    can_apply_discounts = models.BooleanField(default=False)
    can_process_refunds = models.BooleanField(default=False)
    can_process_returns = models.BooleanField(default=False)
    can_manage_cash_drawer = models.BooleanField(default=False)
    can_void_transactions = models.BooleanField(default=False)

    discount_limit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )
    last_active_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def display_name(self) -> str:
        full = f"{getattr(self.user, 'first_name', '')} {getattr(self.user, 'last_name', '')}".strip()
        return full or getattr(self.user, "email", "") or getattr(self.user, "username", str(self.pk))

    def __str__(self):
        return f"{self.display_name} ({self.get_role_display()})"


class PosShift(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    cashier = models.ForeignKey(
        PosCashier,
        on_delete=models.PROTECT,
        related_name="shifts",
    )
    terminal = models.CharField(max_length=64, default="POS Terminal 1")
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )
    opened_at = models.DateTimeField(default=timezone.now, db_index=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    expected_cash = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    closing_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )
    difference = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )
    notes = models.TextField(blank=True, default="")

    opened_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_opened_shifts",
    )
    closed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_closed_shifts",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-opened_at"]
        indexes = [
            models.Index(fields=["status", "-opened_at"]),
            models.Index(fields=["cashier", "-opened_at"]),
        ]

    def recompute_expected_cash(self, *, save: bool = True) -> Decimal:
        agg = self.cash_movements.aggregate(total=Sum("amount"))
        computed = (self.opening_balance or Decimal("0")) + (agg["total"] or Decimal("0"))
        self.expected_cash = computed
        if save:
            self.save(update_fields=["expected_cash", "updated_at"])
        return computed

    def __str__(self):
        return f"Shift {self.cashier.display_name} ({self.status}) @ {self.opened_at:%Y-%m-%d %H:%M}"


class PosSale(models.Model):
    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Cash"
        MPESA = "mpesa", "M-Pesa"
        MPESA_STK = "mpesa_stk", "M-Pesa STK"
        MPESA_MANUAL = "mpesa_manual", "M-Pesa Ref"

    class PaymentStatus(models.TextChoices):
        COMPLETED = "completed", "Completed"
        PENDING = "pending", "Pending"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"
        PARTIAL_REFUND = "partial_refund", "Partial refund"

    class SaleStatus(models.TextChoices):
        COMPLETED = "completed", "Completed"
        PENDING = "pending", "Pending"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        PARTIALLY_REFUNDED = "partially_refunded", "Partially refunded"
        FULLY_REFUNDED = "fully_refunded", "Fully refunded"
        RETURN_PENDING = "return_pending", "Return pending"
        RETURN_APPROVED = "return_approved", "Return approved"

    class RefundStatus(models.TextChoices):
        NONE = "none", "None"
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        PROCESSED = "processed", "Processed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    receipt_number = models.CharField(
        max_length=40,
        unique=True,
        db_index=True,
        default=generate_pos_receipt_number,
    )

    order = models.OneToOneField(
        "checkout.Order",
        on_delete=models.PROTECT,
        related_name="pos_sale",
    )
    payment = models.ForeignKey(
        "checkout.Payment",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_sales",
    )

    cashier = models.ForeignKey(
        PosCashier,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sales",
    )
    cashier_name = models.CharField(max_length=160, blank=True, default="")
    shift = models.ForeignKey(
        PosShift,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sales",
    )

    customer = models.ForeignKey(
        PosCustomer,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sales",
    )
    customer_name = models.CharField(max_length=160, blank=True, default="")
    customer_phone = models.CharField(max_length=32, blank=True, default="")
    customer_email = models.EmailField(blank=True, default="")

    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    item_discounts = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    whole_discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.COMPLETED,
        db_index=True,
    )
    sale_status = models.CharField(
        max_length=24,
        choices=SaleStatus.choices,
        default=SaleStatus.COMPLETED,
        db_index=True,
    )

    cash_received = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )
    change_due = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    payment_reference = models.CharField(max_length=64, blank=True, default="", db_index=True)
    mpesa_phone = models.CharField(max_length=32, blank=True, default="")
    mpesa_verified = models.BooleanField(null=True, blank=True)

    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    refund_status = models.CharField(
        max_length=20,
        choices=RefundStatus.choices,
        default=RefundStatus.NONE,
        db_index=True,
    )

    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["sale_status", "-created_at"]),
            models.Index(fields=["payment_status", "-created_at"]),
            models.Index(fields=["payment_method", "-created_at"]),
            models.Index(fields=["cashier", "-created_at"]),
            models.Index(fields=["shift", "-created_at"]),
        ]

    @property
    def items_count(self) -> int:
        return sum(i.quantity for i in self.items.all())

    def __str__(self):
        return f"{self.receipt_number} — KES {self.total}"


class PosSaleItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sale = models.ForeignKey(
        PosSale,
        on_delete=models.CASCADE,
        related_name="items",
    )
    order_item = models.OneToOneField(
        "checkout.OrderItem",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_sale_item",
    )
    product = models.ForeignKey(
        "catalog.Product",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_sale_items",
    )

    name = models.CharField(max_length=255)
    sku = models.CharField(max_length=64, blank=True, default="")
    barcode = models.CharField(max_length=64, blank=True, default="")
    image = models.CharField(max_length=500, blank=True, default="")

    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    cost_price_snapshot = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    returned_quantity = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["id"]

    @property
    def remaining_returnable_quantity(self) -> int:
        return max(0, self.quantity - self.returned_quantity)

    def __str__(self):
        return f"{self.sale.receipt_number}: {self.name} ×{self.quantity}"


class PosReturn(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        PROCESSED = "processed", "Processed"

    class RefundMethod(models.TextChoices):
        CASH = "cash", "Cash"
        MPESA = "mpesa", "M-Pesa"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sale = models.ForeignKey(
        PosSale,
        on_delete=models.CASCADE,
        related_name="returns",
    )
    reason = models.TextField()
    refund_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    refund_method = models.CharField(
        max_length=16,
        choices=RefundMethod.choices,
        default=RefundMethod.CASH,
    )
    refund_reference = models.CharField(max_length=64, blank=True, default="")
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    authorized_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_authorized_returns",
    )
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_processed_returns",
    )

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Return {self.sale.receipt_number} — KES {self.refund_amount} ({self.status})"


class PosReturnItem(models.Model):
    class Condition(models.TextChoices):
        SELLABLE = "sellable", "Sellable"
        DAMAGED = "damaged", "Damaged"
        DEFECTIVE = "defective", "Defective"
        EXPIRED = "expired", "Expired"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pos_return = models.ForeignKey(
        PosReturn,
        on_delete=models.CASCADE,
        related_name="items",
    )
    sale_item = models.ForeignKey(
        PosSaleItem,
        on_delete=models.PROTECT,
        related_name="return_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    condition = models.CharField(
        max_length=20,
        choices=Condition.choices,
        default=Condition.SELLABLE,
    )
    restocked = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.sale_item.name} ×{self.quantity} ({self.condition})"


class PosCashMovement(models.Model):
    class MovementType(models.TextChoices):
        SALE = "sale", "Sale"
        REFUND = "refund", "Refund"
        DEPOSIT = "deposit", "Deposit"
        WITHDRAWAL = "withdrawal", "Withdrawal"
        ADJUSTMENT = "adjustment", "Adjustment"
        OPENING = "opening", "Opening"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    shift = models.ForeignKey(
        PosShift,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cash_movements",
    )
    sale = models.ForeignKey(
        PosSale,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cash_movements",
    )
    cashier = models.ForeignKey(
        PosCashier,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cash_movements",
    )
    movement_type = models.CharField(
        max_length=20,
        choices=MovementType.choices,
        db_index=True,
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Signed cash drawer delta: positive for inflow, negative for outflow.",
    )
    reason = models.CharField(max_length=255, blank=True, default="")
    authorized_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_authorized_cash_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["shift", "-created_at"]),
            models.Index(fields=["movement_type", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.movement_type}: {self.amount} @ {self.created_at:%Y-%m-%d %H:%M}"


class PosSettings(models.Model):
    class PaperSize(models.TextChoices):
        MM58 = "58mm", "58mm"
        MM80 = "80mm", "80mm"
        A4 = "a4", "A4"

    class VerificationMode(models.TextChoices):
        AUTO = "auto", "Auto"
        MANUAL = "manual", "Manual"

    class DefaultPayment(models.TextChoices):
        CASH = "cash", "Cash"
        MPESA = "mpesa", "M-Pesa"

    # Devices & Printing
    printer_name = models.CharField(max_length=120, blank=True, default="")
    paper_size = models.CharField(
        max_length=10,
        choices=PaperSize.choices,
        default=PaperSize.MM80,
    )
    label_width = models.PositiveSmallIntegerField(default=80)
    label_height = models.PositiveSmallIntegerField(default=100)
    print_receipts = models.BooleanField(default=True)
    print_qr_on_receipt = models.BooleanField(default=True)
    auto_print = models.BooleanField(default=False)
    scanners = models.JSONField(default=list, blank=True)

    # Payments
    cash_enabled = models.BooleanField(default=True)
    stk_enabled = models.BooleanField(default=True)
    till_enabled = models.BooleanField(default=True)
    paybill_enabled = models.BooleanField(default=False)
    till_number = models.CharField(max_length=32, blank=True, default="")
    paybill_number = models.CharField(max_length=32, blank=True, default="")
    paybill_account = models.CharField(max_length=64, blank=True, default="")
    verification_mode = models.CharField(
        max_length=16,
        choices=VerificationMode.choices,
        default=VerificationMode.AUTO,
    )

    # Receipt & Sticker Branding
    shop_name = models.CharField(max_length=120, default="RazeStore")
    shop_phone = models.CharField(max_length=32, default="+254 116 103 872")
    shop_address = models.CharField(max_length=255, default="Biashara Street, Nairobi CBD")
    shop_email = models.EmailField(default="hello@razestore.co.ke")
    receipt_header = models.TextField(
        blank=True,
        default="Genuine Electronics · Nationwide Delivery",
    )
    receipt_footer = models.TextField(
        blank=True,
        default="12 Months Hardware Coverage · Warranty Void If Seal Is Damaged",
    )
    show_qr = models.BooleanField(default=True)
    show_customer = models.BooleanField(default=True)
    show_cashier = models.BooleanField(default=True)
    whatsapp_share = models.BooleanField(default=True)

    # Operational Preferences
    currency = models.CharField(max_length=8, default="KES")
    default_payment_method = models.CharField(
        max_length=16,
        choices=DefaultPayment.choices,
        default=DefaultPayment.CASH,
    )
    discount_limit = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    stock_validation = models.BooleanField(default=True)
    low_stock_warnings = models.BooleanField(default=True)
    require_shift = models.BooleanField(default=False)
    receipt_prefix = models.CharField(max_length=16, default="POS-")
    pending_timeout_minutes = models.PositiveSmallIntegerField(default=15)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "POS Settings"
        verbose_name_plural = "POS Settings"

    @classmethod
    def get_solo(cls) -> "PosSettings":
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return f"POS Settings ({self.shop_name})"


class PosAuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sale = models.ForeignKey(
        PosSale,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="audit_logs",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="pos_audit_logs",
    )
    actor_label = models.CharField(max_length=160, blank=True, default="")
    action = models.CharField(max_length=160)
    target = models.CharField(max_length=160, blank=True, default="")
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["sale", "-created_at"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self):
        return f"{self.action} ({self.actor_label or 'System'})"