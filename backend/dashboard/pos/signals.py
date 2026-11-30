from django.conf import settings
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from django.utils import timezone

from checkout.models import Order, Payment
from .models import (
    PosAuditLog,
    PosCashMovement,
    PosCashier,
    PosSale,
)


@receiver(post_save, sender=Payment)
def sync_payment_to_pos_sale(sender, instance: Payment, **kwargs):
    sale = PosSale.objects.filter(payment=instance).first()
    if not sale:
        sale = PosSale.objects.filter(order_id=instance.order_id).first()
    if not sale:
        return

    if instance.status == Payment.Status.SUCCESS:
        if sale.payment_status != PosSale.PaymentStatus.COMPLETED:
            sale.payment_status = PosSale.PaymentStatus.COMPLETED
            sale.sale_status = PosSale.SaleStatus.COMPLETED
            if instance.mpesa_receipt_number:
                sale.payment_reference = instance.mpesa_receipt_number
            sale.mpesa_verified = True
            sale.save(
                update_fields=[
                    "payment_status",
                    "sale_status",
                    "payment_reference",
                    "mpesa_verified",
                    "updated_at",
                ]
            )
            if sale.order_id:
                Order.objects.filter(pk=sale.order_id).update(
                    payment_status=Order.PaymentStatus.PAID,
                    status=Order.Status.DELIVERED,
                    confirmed_at=timezone.now(),
                    updated_at=timezone.now(),
                )
            PosAuditLog.objects.create(
                sale=sale,
                actor_label="System",
                action="M-Pesa payment confirmed",
                target=sale.receipt_number,
                note=instance.mpesa_receipt_number or "",
            )
    elif instance.status in {
        Payment.Status.FAILED,
        Payment.Status.CANCELLED,
        Payment.Status.TIMEOUT,
    }:
        if sale.payment_status == PosSale.PaymentStatus.PENDING:
            sale.payment_status = PosSale.PaymentStatus.FAILED
            sale.sale_status = PosSale.SaleStatus.FAILED
            sale.mpesa_verified = False
            sale.save(
                update_fields=[
                    "payment_status",
                    "sale_status",
                    "mpesa_verified",
                    "updated_at",
                ]
            )
            PosAuditLog.objects.create(
                sale=sale,
                actor_label="System",
                action="M-Pesa payment failed",
                target=sale.receipt_number,
                note=instance.result_description or instance.status,
            )
    elif instance.status == Payment.Status.REVERSED:
        if sale.payment_status != PosSale.PaymentStatus.REFUNDED:
            sale.payment_status = PosSale.PaymentStatus.REFUNDED
            sale.sale_status = PosSale.SaleStatus.FULLY_REFUNDED
            sale.refund_status = PosSale.RefundStatus.PROCESSED
            sale.save(
                update_fields=[
                    "payment_status",
                    "sale_status",
                    "refund_status",
                    "updated_at",
                ]
            )
            PosAuditLog.objects.create(
                sale=sale,
                actor_label="System",
                action="M-Pesa payment reversed",
                target=sale.receipt_number,
                note=instance.reversal_reason or "",
            )


@receiver(post_save, sender=Order)
def sync_order_to_pos_sale(sender, instance: Order, **kwargs):
    if instance.source != Order.Source.IN_STORE:
        return
    sale = PosSale.objects.filter(order=instance).first()
    if not sale:
        return

    if (
        instance.status == Order.Status.CANCELLED
        and sale.sale_status != PosSale.SaleStatus.CANCELLED
    ):
        sale.sale_status = PosSale.SaleStatus.CANCELLED
        sale.save(update_fields=["sale_status", "updated_at"])
        PosAuditLog.objects.create(
            sale=sale,
            actor_label="System",
            action="Order cancelled from admin",
            target=sale.receipt_number,
        )

    if (
        instance.payment_status == Order.PaymentStatus.REFUNDED
        and sale.payment_status != PosSale.PaymentStatus.REFUNDED
    ):
        sale.payment_status = PosSale.PaymentStatus.REFUNDED
        sale.sale_status = PosSale.SaleStatus.FULLY_REFUNDED
        sale.refund_status = PosSale.RefundStatus.PROCESSED
        sale.save(
            update_fields=[
                "payment_status",
                "sale_status",
                "refund_status",
                "updated_at",
            ]
        )
        PosAuditLog.objects.create(
            sale=sale,
            actor_label="System",
            action="Order refunded from admin",
            target=sale.receipt_number,
        )


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def deactivate_pos_cashier_on_user_disable(sender, instance, **kwargs):
    if not getattr(instance, "is_active", True):
        PosCashier.objects.filter(user=instance, active=True).update(
            active=False,
            updated_at=timezone.now(),
        )


@receiver(post_save, sender=PosCashMovement)
def recompute_shift_expected_cash_on_save(sender, instance: PosCashMovement, **kwargs):
    if instance.shift_id:
        instance.shift.recompute_expected_cash()


@receiver(post_delete, sender=PosCashMovement)
def recompute_shift_expected_cash_on_delete(sender, instance: PosCashMovement, **kwargs):
    if instance.shift_id:
        instance.shift.recompute_expected_cash()