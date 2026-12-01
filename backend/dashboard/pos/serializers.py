from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers

from catalog.models import Product
from checkout.models import Payment
from .models import (
    PosAuditLog,
    PosCashMovement,
    PosCashier,
    PosCustomer,
    PosReturn,
    PosReturnItem,
    PosSale,
    PosSaleItem,
    PosSettings,
    PosShift,
)

User = get_user_model()


def _user_display_name(user) -> str:
    if not user:
        return ""
    full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
    return full or getattr(user, "email", "") or getattr(user, "username", str(user.pk))


def _product_image_url(product: Product, request=None):
    images = list(product.images.all())
    if not images:
        return None
    primary = next((img for img in images if img.is_primary), images[0])
    if primary.external_url:
        return primary.external_url
    if not primary.image:
        return None
    url = primary.image.url
    return request.build_absolute_uri(url) if request else url


class PosProductSerializer(serializers.ModelSerializer):
    price = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    brand = serializers.SerializerMethodField()
    stock = serializers.IntegerField(source="stock_quantity")
    barcode = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "sku",
            "barcode",
            "price",
            "image",
            "category",
            "brand",
            "stock",
        ]

    def get_price(self, obj: Product) -> float:
        return float(obj.price or 0)

    def get_image(self, obj: Product):
        return _product_image_url(obj, self.context.get("request"))

    def get_category(self, obj: Product):
        return obj.category.name if obj.category_id else None

    def get_brand(self, obj: Product):
        return obj.brand.name if obj.brand_id else None

    def get_barcode(self, obj: Product):
        return obj.barcode or None


class PosQuickProductCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255, trim_whitespace=True)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    category = serializers.CharField(required=False, allow_blank=True, default="")
    brand = serializers.CharField(required=False, allow_blank=True, default="")
    sku = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    barcode = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    initialStock = serializers.IntegerField(required=False, min_value=0, default=0)

    def validate_name(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Product name is required.")
        return value.strip()

    def validate_barcode(self, value: str) -> str:
        return (value or "").strip()

    def validate_sku(self, value: str) -> str:
        return (value or "").strip()


class PosCustomerSerializer(serializers.ModelSerializer):
    email = serializers.SerializerMethodField()

    class Meta:
        model = PosCustomer
        fields = ["id", "name", "phone", "email"]

    def get_email(self, obj: PosCustomer):
        return obj.email or None


class PosCustomerCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, trim_whitespace=True)
    phone = serializers.CharField(max_length=32, trim_whitespace=True)
    email = serializers.EmailField(required=False, allow_blank=True, allow_null=True, default="")

    def validate_name(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Customer name is required.")
        return value.strip()

    def validate_phone(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Customer phone is required.")
        return cleaned

    def validate_email(self, value):
        return (value or "").strip()


class PosSaleItemInputSerializer(serializers.Serializer):
    productId = serializers.CharField(max_length=64)
    sku = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    quantity = serializers.IntegerField(min_value=1)
    unitPrice = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        min_value=Decimal("0"),
    )
    discount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        min_value=Decimal("0"),
        default=Decimal("0"),
    )


class PosCustomerInlineSerializer(serializers.Serializer):
    id = serializers.CharField(required=False, allow_null=True, allow_blank=True)
    name = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    email = serializers.EmailField(required=False, allow_null=True, allow_blank=True, default="")


class PosCompleteSaleSerializer(serializers.Serializer):
    channel = serializers.CharField(required=False, default="walk_in")
    customerId = serializers.UUIDField(required=False, allow_null=True)
    customer = PosCustomerInlineSerializer(required=False, allow_null=True)
    items = PosSaleItemInputSerializer(many=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=Decimal("0"))
    itemDiscounts = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, min_value=Decimal("0"), default=Decimal("0"),
    )
    wholeDiscount = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, min_value=Decimal("0"), default=Decimal("0"),
    )
    total = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=Decimal("0"))

    method = serializers.ChoiceField(choices=["cash", "mpesa", "mpesa_stk", "mpesa_manual"])
    amountReceived = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0"),
    )
    change = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0"),
    )
    mpesaReference = serializers.CharField(max_length=64, required=False, allow_null=True, allow_blank=True, default="")
    mpesaPhone = serializers.CharField(max_length=32, required=False, allow_null=True, allow_blank=True, default="")
    checkoutRequestId = serializers.CharField(max_length=64, required=False, allow_null=True, allow_blank=True, default="")
    merchantRequestId = serializers.CharField(max_length=64, required=False, allow_null=True, allow_blank=True, default="")
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Cart cannot be empty.")
        return value


class PosInitiateStkSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32, trim_whitespace=True)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1"))
    reference = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")


class PosVerifyMpesaRefSerializer(serializers.Serializer):
    reference = serializers.CharField(max_length=64, trim_whitespace=True)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))


class PosReceiptItemSerializer(serializers.ModelSerializer):
    unitPrice = serializers.FloatField(source="unit_price")
    subtotal = serializers.FloatField()

    class Meta:
        model = PosSaleItem
        fields = ["name", "sku", "quantity", "unitPrice", "subtotal"]


class PosReceiptSerializer(serializers.ModelSerializer):
    receiptNumber = serializers.CharField(source="receipt_number")
    saleId = serializers.CharField(source="id")
    createdAt = serializers.DateTimeField(source="created_at")
    cashierName = serializers.CharField(source="cashier_name")
    customerName = serializers.SerializerMethodField()
    customerPhone = serializers.SerializerMethodField()
    items = PosReceiptItemSerializer(many=True, read_only=True)
    subtotal = serializers.FloatField()
    itemDiscounts = serializers.FloatField(source="item_discounts")
    wholeDiscount = serializers.FloatField(source="whole_discount")
    total = serializers.FloatField()
    paymentMethod = serializers.SerializerMethodField()
    mpesaReference = serializers.SerializerMethodField()

    class Meta:
        model = PosSale
        fields = [
            "receiptNumber",
            "saleId",
            "createdAt",
            "cashierName",
            "customerName",
            "customerPhone",
            "items",
            "subtotal",
            "itemDiscounts",
            "wholeDiscount",
            "total",
            "paymentMethod",
            "mpesaReference",
        ]

    def get_customerName(self, obj: PosSale):
        return obj.customer_name or None

    def get_customerPhone(self, obj: PosSale):
        return obj.customer_phone or None

    def get_paymentMethod(self, obj: PosSale) -> str:
        return obj.get_payment_method_display()

    def get_mpesaReference(self, obj: PosSale):
        return obj.payment_reference or None


class PosTxItemSerializer(serializers.ModelSerializer):
    productId = serializers.SerializerMethodField()
    unitPrice = serializers.FloatField(source="unit_price")
    discount = serializers.FloatField()
    subtotal = serializers.FloatField()
    returnedQuantity = serializers.IntegerField(source="returned_quantity")
    image = serializers.SerializerMethodField()

    class Meta:
        model = PosSaleItem
        fields = [
            "id",
            "productId",
            "name",
            "sku",
            "quantity",
            "unitPrice",
            "discount",
            "subtotal",
            "returnedQuantity",
            "image",
        ]

    def get_productId(self, obj: PosSaleItem) -> str:
        return str(obj.product_id or "")

    def get_image(self, obj: PosSaleItem):
        if obj.product_id:
            url = _product_image_url(obj.product, self.context.get("request"))
            if url:
                return url
        return obj.image or None


class PosTxReturnItemSerializer(serializers.ModelSerializer):
    itemId = serializers.CharField(source="sale_item_id")
    name = serializers.CharField(source="sale_item.name")

    class Meta:
        model = PosReturnItem
        fields = ["itemId", "name", "quantity", "condition", "restocked"]


class PosTxReturnSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at")
    items = PosTxReturnItemSerializer(many=True, read_only=True)
    refundAmount = serializers.FloatField(source="refund_amount")
    refundMethod = serializers.CharField(source="refund_method")
    refundReference = serializers.SerializerMethodField()
    authorizedBy = serializers.SerializerMethodField()
    processedBy = serializers.SerializerMethodField()

    class Meta:
        model = PosReturn
        fields = [
            "id",
            "createdAt",
            "items",
            "reason",
            "refundAmount",
            "refundMethod",
            "refundReference",
            "status",
            "authorizedBy",
            "processedBy",
        ]

    def get_refundReference(self, obj: PosReturn):
        return obj.refund_reference or None

    def get_authorizedBy(self, obj: PosReturn):
        return _user_display_name(obj.authorized_by) or None

    def get_processedBy(self, obj: PosReturn):
        return _user_display_name(obj.processed_by) or None


class PosTxAuditSerializer(serializers.ModelSerializer):
    at = serializers.DateTimeField(source="created_at")
    actor = serializers.SerializerMethodField()
    note = serializers.SerializerMethodField()

    class Meta:
        model = PosAuditLog
        fields = ["id", "at", "actor", "action", "note"]

    def get_actor(self, obj: PosAuditLog) -> str:
        return obj.actor_label or _user_display_name(obj.actor) or "System"

    def get_note(self, obj: PosAuditLog):
        return obj.note or None


class PosTransactionSerializer(serializers.ModelSerializer):
    receiptNumber = serializers.CharField(source="receipt_number")
    createdAt = serializers.DateTimeField(source="created_at")
    cashierName = serializers.CharField(source="cashier_name")
    cashierId = serializers.SerializerMethodField()
    customerId = serializers.SerializerMethodField()
    customerName = serializers.SerializerMethodField()
    customerPhone = serializers.SerializerMethodField()
    customerEmail = serializers.SerializerMethodField()
    itemsCount = serializers.SerializerMethodField()
    items = PosTxItemSerializer(many=True, read_only=True)
    subtotal = serializers.FloatField()
    itemDiscounts = serializers.FloatField(source="item_discounts")
    wholeDiscount = serializers.FloatField(source="whole_discount")
    total = serializers.FloatField()
    paymentMethod = serializers.CharField(source="payment_method")
    paymentReference = serializers.SerializerMethodField()
    paymentStatus = serializers.CharField(source="payment_status")
    saleStatus = serializers.CharField(source="sale_status")
    refundedAmount = serializers.FloatField(source="refunded_amount")
    refundStatus = serializers.CharField(source="refund_status")
    refunds = PosTxReturnSerializer(source="returns", many=True, read_only=True)
    audit = PosTxAuditSerializer(source="audit_logs", many=True, read_only=True)
    mpesaVerified = serializers.BooleanField(source="mpesa_verified", allow_null=True)
    notes = serializers.SerializerMethodField()

    class Meta:
        model = PosSale
        fields = [
            "id",
            "receiptNumber",
            "createdAt",
            "cashierName",
            "cashierId",
            "customerId",
            "customerName",
            "customerPhone",
            "customerEmail",
            "itemsCount",
            "items",
            "subtotal",
            "itemDiscounts",
            "wholeDiscount",
            "total",
            "paymentMethod",
            "paymentReference",
            "paymentStatus",
            "saleStatus",
            "refundedAmount",
            "refundStatus",
            "refunds",
            "audit",
            "mpesaVerified",
            "notes",
        ]

    def get_cashierId(self, obj: PosSale) -> str:
        return str(obj.cashier_id or "")

    def get_customerId(self, obj: PosSale):
        return str(obj.customer_id) if obj.customer_id else None

    def get_customerName(self, obj: PosSale):
        return obj.customer_name or None

    def get_customerPhone(self, obj: PosSale):
        return obj.customer_phone or None

    def get_customerEmail(self, obj: PosSale):
        return obj.customer_email or None

    def get_itemsCount(self, obj: PosSale) -> int:
        return sum(i.quantity for i in obj.items.all())

    def get_paymentReference(self, obj: PosSale):
        return obj.payment_reference or None

    def get_notes(self, obj: PosSale):
        return obj.notes or None


class PosReturnItemInputSerializer(serializers.Serializer):
    itemId = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1)
    condition = serializers.ChoiceField(
        choices=PosReturnItem.Condition.choices,
        default=PosReturnItem.Condition.SELLABLE,
    )
    restock = serializers.BooleanField(default=True)


class PosCreateReturnSerializer(serializers.Serializer):
    items = PosReturnItemInputSerializer(many=True)
    reason = serializers.CharField(max_length=1000, trim_whitespace=True)
    refundMethod = serializers.ChoiceField(
        choices=PosReturn.RefundMethod.choices,
        default=PosReturn.RefundMethod.CASH,
    )
    refundReference = serializers.CharField(
        max_length=64, required=False, allow_null=True, allow_blank=True, default="",
    )
    refundAmount = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, min_value=Decimal("0.01"),
    )

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Select at least one item to return.")
        return value

    def validate_reason(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Enter a reason for the return.")
        return value.strip()


class PosApproveReturnSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")


class PosProcessRefundSerializer(serializers.Serializer):
    refundMethod = serializers.ChoiceField(
        choices=PosReturn.RefundMethod.choices,
        required=False,
    )
    refundReference = serializers.CharField(
        max_length=64, required=False, allow_null=True, allow_blank=True, default="",
    )


class PosCashierPermissionsSerializer(serializers.Serializer):
    discounts = serializers.BooleanField(default=False)
    refunds = serializers.BooleanField(default=False)
    returns = serializers.BooleanField(default=False)
    cashDrawer = serializers.BooleanField(default=False)
    voidTransactions = serializers.BooleanField(default=False)


class PosCashierSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    email = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    discountLimit = serializers.SerializerMethodField()
    lastActive = serializers.DateTimeField(source="last_active_at")
    todayRevenue = serializers.SerializerMethodField()
    todayTransactions = serializers.SerializerMethodField()

    class Meta:
        model = PosCashier
        fields = [
            "id",
            "name",
            "email",
            "role",
            "active",
            "permissions",
            "discountLimit",
            "lastActive",
            "todayRevenue",
            "todayTransactions",
        ]

    def get_name(self, obj: PosCashier) -> str:
        return obj.display_name

    def get_email(self, obj: PosCashier) -> str:
        return getattr(obj.user, "email", "") or ""

    def get_permissions(self, obj: PosCashier) -> dict:
        return {
            "discounts": obj.can_apply_discounts,
            "refunds": obj.can_process_refunds,
            "returns": obj.can_process_returns,
            "cashDrawer": obj.can_manage_cash_drawer,
            "voidTransactions": obj.can_void_transactions,
        }

    def get_discountLimit(self, obj: PosCashier):
        return float(obj.discount_limit) if obj.discount_limit is not None else None

    def _today_sales_qs(self, obj: PosCashier):
        today_start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
        return obj.sales.filter(
            created_at__gte=today_start,
            sale_status=PosSale.SaleStatus.COMPLETED,
        )

    def get_todayRevenue(self, obj: PosCashier) -> float:
        stats_map = self.context.get("today_stats")
        if stats_map is not None:
            return float(stats_map.get(str(obj.id), {}).get("revenue", 0))
        total = Decimal("0")
        for s in self._today_sales_qs(obj):
            total += s.total or Decimal("0")
        return float(total)

    def get_todayTransactions(self, obj: PosCashier) -> int:
        stats_map = self.context.get("today_stats")
        if stats_map is not None:
            return int(stats_map.get(str(obj.id), {}).get("count", 0))
        return self._today_sales_qs(obj).count()


class PosCashierCreateSerializer(serializers.Serializer):
    userId = serializers.CharField()
    role = serializers.ChoiceField(choices=PosCashier.Role.choices, default=PosCashier.Role.CASHIER)
    discountLimit = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0"),
    )
    permissions = PosCashierPermissionsSerializer(required=False)

    def validate_userId(self, value):
        try:
            user = User.objects.get(pk=value)
        except (User.DoesNotExist, ValueError, TypeError):
            raise serializers.ValidationError("User account not found.")
        if PosCashier.objects.filter(user=user).exists():
            raise serializers.ValidationError("This user is already a POS cashier.")
        return user


class PosCashierUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=PosCashier.Role.choices, required=False)
    active = serializers.BooleanField(required=False)
    discountLimit = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0"),
    )
    permissions = PosCashierPermissionsSerializer(required=False)


class PosShiftSerializer(serializers.ModelSerializer):
    cashierId = serializers.CharField(source="cashier_id")
    cashierName = serializers.SerializerMethodField()
    openedAt = serializers.DateTimeField(source="opened_at")
    closedAt = serializers.DateTimeField(source="closed_at")
    openingBalance = serializers.FloatField(source="opening_balance")
    closingBalance = serializers.SerializerMethodField()
    expectedCash = serializers.SerializerMethodField()
    difference = serializers.SerializerMethodField()
    notes = serializers.SerializerMethodField()
    closedByName = serializers.SerializerMethodField()

    class Meta:
        model = PosShift
        fields = [
            "id",
            "cashierId",
            "cashierName",
            "openedAt",
            "closedAt",
            "openingBalance",
            "closingBalance",
            "expectedCash",
            "difference",
            "status",
            "notes",
            "closedByName",
        ]

    def get_cashierName(self, obj: PosShift) -> str:
        return obj.cashier.display_name if obj.cashier_id else ""

    def get_closingBalance(self, obj: PosShift):
        return float(obj.closing_balance) if obj.closing_balance is not None else None

    def get_expectedCash(self, obj: PosShift):
        return float(obj.expected_cash) if obj.expected_cash is not None else None

    def get_difference(self, obj: PosShift):
        return float(obj.difference) if obj.difference is not None else None

    def get_notes(self, obj: PosShift):
        return obj.notes or None

    def get_closedByName(self, obj: PosShift):
        return _user_display_name(obj.closed_by) or None


class PosOpenShiftSerializer(serializers.Serializer):
    cashierId = serializers.UUIDField()
    openingBalance = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0"), default=Decimal("0"),
    )
    terminal = serializers.CharField(max_length=64, required=False, default="POS Terminal 1")


class PosCloseShiftSerializer(serializers.Serializer):
    closingBalance = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))
    notes = serializers.CharField(required=False, allow_null=True, allow_blank=True, default="")


class PosCashMovementSerializer(serializers.ModelSerializer):
    type = serializers.CharField(source="movement_type")
    amount = serializers.FloatField()
    at = serializers.DateTimeField(source="created_at")
    cashierName = serializers.SerializerMethodField()
    reason = serializers.SerializerMethodField()
    authorizedBy = serializers.SerializerMethodField()

    class Meta:
        model = PosCashMovement
        fields = ["id", "type", "amount", "at", "cashierName", "reason", "authorizedBy"]

    def get_cashierName(self, obj: PosCashMovement) -> str:
        return obj.cashier.display_name if obj.cashier_id else "System"

    def get_reason(self, obj: PosCashMovement):
        return obj.reason or None

    def get_authorizedBy(self, obj: PosCashMovement):
        return _user_display_name(obj.authorized_by) or None


class PosCashMovementCreateSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["deposit", "withdrawal", "adjustment"])
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    reason = serializers.CharField(max_length=255, trim_whitespace=True)

    def validate_reason(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Reason is required.")
        return value.strip()


class PosDeviceSettingsSerializer(serializers.ModelSerializer):
    printerName = serializers.SerializerMethodField()
    paperSize = serializers.CharField(source="paper_size")
    labelWidth = serializers.IntegerField(source="label_width")
    labelHeight = serializers.IntegerField(source="label_height")
    printReceipts = serializers.BooleanField(source="print_receipts")
    printQrOnReceipt = serializers.BooleanField(source="print_qr_on_receipt")
    autoPrint = serializers.BooleanField(source="auto_print")

    class Meta:
        model = PosSettings
        fields = [
            "printerName",
            "paperSize",
            "labelWidth",
            "labelHeight",
            "printReceipts",
            "printQrOnReceipt",
            "autoPrint",
            "scanners",
        ]

    def get_printerName(self, obj: PosSettings):
        return obj.printer_name or None


class PosDeviceSettingsUpdateSerializer(serializers.Serializer):
    printerName = serializers.CharField(max_length=120, required=False, allow_null=True, allow_blank=True)
    paperSize = serializers.ChoiceField(choices=PosSettings.PaperSize.choices, required=False)
    labelWidth = serializers.IntegerField(min_value=20, max_value=300, required=False)
    labelHeight = serializers.IntegerField(min_value=20, max_value=300, required=False)
    printReceipts = serializers.BooleanField(required=False)
    printQrOnReceipt = serializers.BooleanField(required=False)
    autoPrint = serializers.BooleanField(required=False)
    scanners = serializers.ListField(child=serializers.DictField(), required=False)


class PosPaymentSettingsSerializer(serializers.ModelSerializer):
    cashEnabled = serializers.BooleanField(source="cash_enabled")
    stkEnabled = serializers.BooleanField(source="stk_enabled")
    tillEnabled = serializers.BooleanField(source="till_enabled")
    paybillEnabled = serializers.BooleanField(source="paybill_enabled")
    tillNumber = serializers.SerializerMethodField()
    paybillNumber = serializers.SerializerMethodField()
    paybillAccount = serializers.SerializerMethodField()
    verificationMode = serializers.CharField(source="verification_mode")
    callbackUrlMasked = serializers.SerializerMethodField()
    pendingCount = serializers.SerializerMethodField()
    failedCount = serializers.SerializerMethodField()

    class Meta:
        model = PosSettings
        fields = [
            "cashEnabled",
            "stkEnabled",
            "tillEnabled",
            "paybillEnabled",
            "tillNumber",
            "paybillNumber",
            "paybillAccount",
            "verificationMode",
            "callbackUrlMasked",
            "pendingCount",
            "failedCount",
        ]

    def get_tillNumber(self, obj: PosSettings):
        return obj.till_number or None

    def get_paybillNumber(self, obj: PosSettings):
        return obj.paybill_number or None

    def get_paybillAccount(self, obj: PosSettings):
        return obj.paybill_account or None

    def get_callbackUrlMasked(self, obj: PosSettings):
        return "https://***/api/checkout/mpesa/callback/"

    def get_pendingCount(self, obj: PosSettings) -> int:
        return self.context.get(
            "pending_count",
            PosSale.objects.filter(payment_status=PosSale.PaymentStatus.PENDING).count(),
        )

    def get_failedCount(self, obj: PosSettings) -> int:
        return self.context.get(
            "failed_count",
            PosSale.objects.filter(payment_status=PosSale.PaymentStatus.FAILED).count(),
        )


class PosPaymentSettingsUpdateSerializer(serializers.Serializer):
    cashEnabled = serializers.BooleanField(required=False)
    stkEnabled = serializers.BooleanField(required=False)
    tillEnabled = serializers.BooleanField(required=False)
    paybillEnabled = serializers.BooleanField(required=False)
    tillNumber = serializers.CharField(max_length=32, required=False, allow_null=True, allow_blank=True)
    paybillNumber = serializers.CharField(max_length=32, required=False, allow_null=True, allow_blank=True)
    paybillAccount = serializers.CharField(max_length=64, required=False, allow_null=True, allow_blank=True)
    verificationMode = serializers.ChoiceField(choices=PosSettings.VerificationMode.choices, required=False)


class PosReceiptSettingsSerializer(serializers.ModelSerializer):
    header = serializers.CharField(source="receipt_header")
    footer = serializers.CharField(source="receipt_footer")
    showQr = serializers.BooleanField(source="show_qr")
    showCustomer = serializers.BooleanField(source="show_customer")
    showCashier = serializers.BooleanField(source="show_cashier")
    whatsappShare = serializers.BooleanField(source="whatsapp_share")
    shopName = serializers.CharField(source="shop_name")
    shopPhone = serializers.CharField(source="shop_phone")
    shopAddress = serializers.CharField(source="shop_address")
    shopEmail = serializers.CharField(source="shop_email")

    class Meta:
        model = PosSettings
        fields = [
            "header",
            "footer",
            "showQr",
            "showCustomer",
            "showCashier",
            "whatsappShare",
            "shopName",
            "shopPhone",
            "shopAddress",
            "shopEmail",
        ]


class PosReceiptSettingsUpdateSerializer(serializers.Serializer):
    header = serializers.CharField(required=False, allow_blank=True)
    footer = serializers.CharField(required=False, allow_blank=True)
    showQr = serializers.BooleanField(required=False)
    showCustomer = serializers.BooleanField(required=False)
    showCashier = serializers.BooleanField(required=False)
    whatsappShare = serializers.BooleanField(required=False)
    shopName = serializers.CharField(max_length=120, required=False)
    shopPhone = serializers.CharField(max_length=32, required=False)
    shopAddress = serializers.CharField(max_length=255, required=False)
    shopEmail = serializers.EmailField(required=False)


class PosPreferencesSerializer(serializers.ModelSerializer):
    defaultPaymentMethod = serializers.CharField(source="default_payment_method")
    discountLimit = serializers.FloatField(source="discount_limit")
    stockValidation = serializers.BooleanField(source="stock_validation")
    lowStockWarnings = serializers.BooleanField(source="low_stock_warnings")
    requireShift = serializers.BooleanField(source="require_shift")
    receiptPrefix = serializers.CharField(source="receipt_prefix")
    pendingTimeout = serializers.IntegerField(source="pending_timeout_minutes")

    class Meta:
        model = PosSettings
        fields = [
            "currency",
            "defaultPaymentMethod",
            "discountLimit",
            "stockValidation",
            "lowStockWarnings",
            "requireShift",
            "receiptPrefix",
            "pendingTimeout",
        ]


class PosPreferencesUpdateSerializer(serializers.Serializer):
    currency = serializers.CharField(max_length=8, required=False)
    defaultPaymentMethod = serializers.ChoiceField(choices=PosSettings.DefaultPayment.choices, required=False)
    discountLimit = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"), required=False)
    stockValidation = serializers.BooleanField(required=False)
    lowStockWarnings = serializers.BooleanField(required=False)
    requireShift = serializers.BooleanField(required=False)
    receiptPrefix = serializers.CharField(max_length=16, required=False)
    pendingTimeout = serializers.IntegerField(min_value=1, max_value=1440, required=False)


class PosAuditEntrySerializer(serializers.ModelSerializer):
    at = serializers.DateTimeField(source="created_at")
    actor = serializers.SerializerMethodField()
    target = serializers.SerializerMethodField()
    note = serializers.SerializerMethodField()

    class Meta:
        model = PosAuditLog
        fields = ["id", "at", "actor", "action", "target", "note"]

    def get_actor(self, obj: PosAuditLog) -> str:
        return obj.actor_label or _user_display_name(obj.actor) or "System"

    def get_target(self, obj: PosAuditLog):
        return obj.target or None

    def get_note(self, obj: PosAuditLog):
        return obj.note or None