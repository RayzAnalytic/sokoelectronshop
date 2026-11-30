from django.contrib import admin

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


class PosSaleItemInline(admin.TabularInline):
    model = PosSaleItem
    extra = 0
    readonly_fields = (
        "product",
        "order_item",
        "name",
        "sku",
        "barcode",
        "quantity",
        "unit_price",
        "discount",
        "subtotal",
        "returned_quantity",
    )


class PosReturnItemInline(admin.TabularInline):
    model = PosReturnItem
    extra = 0
    readonly_fields = ("sale_item", "quantity", "condition", "restocked")


@admin.register(PosCustomer)
class PosCustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "email", "user", "created_at")
    search_fields = ("name", "phone", "email")
    readonly_fields = ("created_at", "updated_at")


@admin.register(PosCashier)
class PosCashierAdmin(admin.ModelAdmin):
    list_display = (
        "display_name",
        "role",
        "active",
        "discount_limit",
        "last_active_at",
    )
    list_filter = ("role", "active")
    search_fields = ("user__email", "user__first_name", "user__last_name")
    readonly_fields = ("last_active_at", "created_at", "updated_at")


@admin.register(PosShift)
class PosShiftAdmin(admin.ModelAdmin):
    list_display = (
        "cashier",
        "terminal",
        "status",
        "opened_at",
        "closed_at",
        "opening_balance",
        "expected_cash",
        "closing_balance",
        "difference",
    )
    list_filter = ("status", "terminal")
    search_fields = ("cashier__user__email", "cashier__user__first_name")
    readonly_fields = ("opened_at", "created_at", "updated_at")


@admin.register(PosSale)
class PosSaleAdmin(admin.ModelAdmin):
    list_display = (
        "receipt_number",
        "order",
        "cashier_name",
        "customer_name",
        "total",
        "payment_method",
        "payment_status",
        "sale_status",
        "refunded_amount",
        "created_at",
    )
    list_filter = ("payment_method", "payment_status", "sale_status", "refund_status")
    search_fields = (
        "receipt_number",
        "order__reference",
        "customer_name",
        "customer_phone",
        "payment_reference",
    )
    readonly_fields = ("receipt_number", "created_at", "updated_at")
    inlines = [PosSaleItemInline]


@admin.register(PosSaleItem)
class PosSaleItemAdmin(admin.ModelAdmin):
    list_display = (
        "sale",
        "name",
        "sku",
        "barcode",
        "quantity",
        "unit_price",
        "subtotal",
        "returned_quantity",
    )
    search_fields = ("sale__receipt_number", "name", "sku", "barcode")


@admin.register(PosReturn)
class PosReturnAdmin(admin.ModelAdmin):
    list_display = (
        "sale",
        "refund_amount",
        "refund_method",
        "refund_reference",
        "status",
        "created_at",
    )
    list_filter = ("status", "refund_method")
    search_fields = ("sale__receipt_number", "refund_reference", "reason")
    readonly_fields = ("created_at", "updated_at")
    inlines = [PosReturnItemInline]


@admin.register(PosReturnItem)
class PosReturnItemAdmin(admin.ModelAdmin):
    list_display = ("pos_return", "sale_item", "quantity", "condition", "restocked")
    list_filter = ("condition", "restocked")


@admin.register(PosCashMovement)
class PosCashMovementAdmin(admin.ModelAdmin):
    list_display = (
        "movement_type",
        "amount",
        "cashier",
        "shift",
        "sale",
        "reason",
        "created_at",
    )
    list_filter = ("movement_type",)
    search_fields = ("reason", "sale__receipt_number")
    readonly_fields = ("created_at",)


@admin.register(PosSettings)
class PosSettingsAdmin(admin.ModelAdmin):
    list_display = (
        "shop_name",
        "paper_size",
        "label_width",
        "label_height",
        "currency",
        "require_shift",
        "updated_at",
    )
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not PosSettings.objects.exists()


@admin.register(PosAuditLog)
class PosAuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "actor_label", "target", "sale", "created_at")
    search_fields = ("action", "actor_label", "target", "note")
    readonly_fields = ("created_at",)