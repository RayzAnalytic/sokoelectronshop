import logging
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from checkout import mpesa
from checkout.exceptions import CheckoutError, MpesaError
from checkout.models import (
    Order,
    Payment,
    PaymentEvent,
    ReconciliationLog,
)
from checkout.services import change_order_status, transition_payment

logger = logging.getLogger(__name__)


@transaction.atomic
def retry_payment(
    *,
    payment: Payment,
    user=None,
    phone: str | None = None,
) -> Payment:
    if payment.status not in {
        Payment.Status.FAILED,
        Payment.Status.CANCELLED,
        Payment.Status.TIMEOUT,
    }:
        raise CheckoutError(f"Cannot retry a payment in status {payment.status}.")

    if payment.method != Payment.Method.MPS:
        raise CheckoutError(
            "Only M-Pesa payments can be retried through the gateway. "
            "Use reconcile to mark cash or account payments as settled."
        )

    target_phone_raw = phone or payment.phone_number
    if not target_phone_raw:
        raise CheckoutError("No phone number available to retry against.")

    normalized_phone = mpesa.normalize_phone(target_phone_raw)
    order = payment.order
    amount = int(payment.amount)

    retry_key = f"retry-{payment.id}-{int(timezone.now().timestamp())}"[:64]

    new_payment = Payment.objects.create(
        order=order,
        method=Payment.Method.MPS,
        status=Payment.Status.PENDING,
        amount=payment.amount,
        phone_number=normalized_phone,
        idempotency_key=retry_key,
    )

    PaymentEvent.log(
        new_payment,
        "Retry initiated",
        detail=f"Retry of {payment.id}",
    )

    try:
        result = mpesa.stk_push(
            phone=normalized_phone,
            amount=amount,
            reference=order.reference,
        )
    except MpesaError as exc:
        transition_payment(
            new_payment,
            Payment.Status.FAILED,
            result_description=str(exc),
        )
        raise

    transition_payment(
        new_payment,
        Payment.Status.PROCESSING,
        merchant_request_id=result["merchant_request_id"],
        checkout_request_id=result["checkout_request_id"],
    )
    PaymentEvent.log(
        new_payment,
        "Awaiting customer PIN",
        state=PaymentEvent.State.ACTIVE,
        detail=f"CheckoutRequestID {result['checkout_request_id']}",
    )

    return new_payment


@transaction.atomic
def reconcile_payment(
    *,
    payment: Payment,
    action: str,
    order_reference: str = "",
    note: str = "",
    actor=None,
) -> Payment:
    if not payment:
        raise CheckoutError("Payment is required.")

    valid_actions = {c for c, _ in ReconciliationLog.Action.choices}
    if action not in valid_actions:
        raise CheckoutError(f"Unknown reconciliation action: {action}")

    if order_reference and action == ReconciliationLog.Action.MATCHED:
        clean_ref = order_reference.strip()
        if clean_ref and clean_ref != payment.order.reference:
            target = Order.objects.filter(reference=clean_ref).first()
            if not target:
                raise CheckoutError(f"No order found with reference {clean_ref}.")
            payment.order = target
            payment.save(update_fields=["order", "updated_at"])

    if action == ReconciliationLog.Action.CASH_PAID:
        if payment.status in Payment.TERMINAL_STATUSES:
            logger.warning(
                "CASH_PAID on terminal payment %s (status=%s) — logging only",
                payment.id, payment.status,
            )
        else:
            payment.status = Payment.Status.SUCCESS
            payment.fee = Decimal("0")
            payment.settled_at = timezone.now()
            payment.save(update_fields=[
                "status", "fee", "settled_at", "updated_at",
            ])

            actor_name = getattr(actor, "get_full_name", lambda: "")() or "Admin"
            PaymentEvent.log(
                payment,
                "Cash collected by rider",
                detail=f"Recorded by {actor_name}",
            )

            order = payment.order
            total_settled = sum(
                (
                    p.amount
                    for p in order.payments.filter(status=Payment.Status.SUCCESS)
                ),
                Decimal("0"),
            )
            if total_settled >= order.total:
                Order.objects.filter(pk=order.pk).update(
                    payment_status=Order.PaymentStatus.PAID,
                    payment_method=Order.PaymentMethod.COD,
                )
                order.refresh_from_db(
                    fields=["payment_status", "payment_method"],
                )
                if order.status == Order.Status.PENDING:
                    change_order_status(
                        order,
                        Order.Status.CONFIRMED,
                        actor=actor,
                        actor_label="Admin",
                        note="Cash collected on delivery.",
                    )

    actor_name = getattr(actor, "get_full_name", lambda: "")() or "Admin"
    ReconciliationLog.objects.create(
        payment=payment,
        action=action,
        actor=actor if getattr(actor, "pk", None) else None,
        actor_label=actor_name[:120],
        matched_order_reference=order_reference[:64] if order_reference else "",
        note=note or "",
    )

    return payment


@transaction.atomic
def mark_cash_collected(
    *,
    payment: Payment,
    actor=None,
    note: str = "",
) -> Payment:
    return reconcile_payment(
        payment=payment,
        action=ReconciliationLog.Action.CASH_PAID,
        note=note,
        actor=actor,
    )
# === UNIFIED ORDER TRANSACTIONS ===
from datetime import datetime, time, timedelta
from django.apps import apps
from django.db.models import DecimalField as DField, Exists, F, OuterRef, Q, Subquery, Sum, Value, Case, When
from django.db.models.functions import Coalesce
from django.utils.dateparse import parse_date

from dashboard.pos.models import PosCashier, PosSale


def _tx_date_bounds(from_str: str, to_str: str):
    today = timezone.localtime().date()
    start_d = parse_date(from_str) or (today - timedelta(days=7))
    end_d = parse_date(to_str) or today
    if start_d > end_d:
        start_d, end_d = end_d, start_d
    tz = timezone.get_current_timezone()
    return (
        timezone.make_aware(datetime.combine(start_d, time.min), tz),
        timezone.make_aware(datetime.combine(end_d, time.max), tz),
    )


def _map_order_payment_method(payment: Payment | None, pos_sale: PosSale | None, order: Order) -> str:
    if pos_sale and pos_sale.payment_method:
        return pos_sale.payment_method
    if payment:
        if payment.method == Payment.Method.COD:
            return "cash"
        if payment.source == Payment.Source.STK:
            return "mpesa_stk"
        if payment.source == Payment.Source.MANUAL:
            return "mpesa_manual"
        return "mpesa"
    if order.payment_method == Order.PaymentMethod.COD:
        return "cash"
    return "mpesa"


def _map_entry_method(payment: Payment, pos_sale: PosSale | None) -> str:
    if payment.method == Payment.Method.COD:
        return "cash"
    if pos_sale and pos_sale.payment_id == payment.id and pos_sale.payment_method:
        return pos_sale.payment_method
    if payment.source == Payment.Source.STK:
        return "mpesa_stk"
    if payment.source == Payment.Source.MANUAL:
        return "mpesa_manual"
    return "mpesa"


def _map_entry_status(payment: Payment) -> str:
    if payment.status == Payment.Status.SUCCESS:
        return "completed"
    if payment.status in {Payment.Status.PENDING, Payment.Status.PROCESSING}:
        return "pending"
    return "failed"


def _compute_order_payment_status(order: Order, amount_paid: Decimal, has_pending: bool, has_failed: bool) -> str:
    total = order.total or Decimal("0")
    if order.payment_status == Order.PaymentStatus.PAID or (total > 0 and amount_paid >= total):
        return "paid"
    if amount_paid > 0:
        return "partial"
    if has_pending:
        return "pending"
    if order.payment_status == Order.PaymentStatus.FAILED or has_failed:
        return "failed"
    return "unpaid"


def _resolve_cashier_name(order: Order, pos_sale: PosSale | None, payments: list[Payment]) -> str:
    if pos_sale and pos_sale.cashier_name:
        return pos_sale.cashier_name
    meta = order.channel_meta if isinstance(order.channel_meta, dict) else {}
    if meta.get("cashier_name"):
        return str(meta["cashier_name"])
    for p in payments:
        if p.collected_by_id:
            full = f"{p.collected_by.first_name} {p.collected_by.last_name}".strip()
            return full or p.collected_by.email or "Staff"
    labels = {
        Order.Source.IN_STORE: "In-store / Till",
        Order.Source.WEB: "Website Checkout",
        Order.Source.WHATSAPP: "WhatsApp",
        Order.Source.APP: "Mobile App",
        Order.Source.ADMIN: "Admin",
        Order.Source.API: "API",
    }
    return labels.get(order.source, order.source or "System")


def serialize_order_transaction(order: Order) -> dict:
    try:
        pos_sale = order.pos_sale
    except PosSale.DoesNotExist:
        pos_sale = None

    payments = sorted(order.payments.all(), key=lambda p: p.created_at, reverse=True)
    successful = [p for p in payments if p.status == Payment.Status.SUCCESS]

    amount_paid = sum((p.amount or Decimal("0") for p in successful), Decimal("0"))
    total_amount = order.total or Decimal("0")
    if order.payment_status == Order.PaymentStatus.PAID and amount_paid == 0 and total_amount > 0:
        amount_paid = total_amount

    outstanding = max(Decimal("0"), total_amount - amount_paid)
    has_pending = any(p.status in {Payment.Status.PENDING, Payment.Status.PROCESSING} for p in payments)
    has_failed = any(
        p.status in {Payment.Status.FAILED, Payment.Status.CANCELLED, Payment.Status.TIMEOUT}
        for p in payments
    )
    pay_status = _compute_order_payment_status(order, amount_paid, has_pending, has_failed)

    primary_payment = successful[0] if successful else (payments[0] if payments else None)
    meta = order.channel_meta if isinstance(order.channel_meta, dict) else {}

    receipt_number = (
        (pos_sale.receipt_number if pos_sale else "")
        or meta.get("receipt_number")
        or (primary_payment.mpesa_receipt_number if primary_payment else "")
        or order.reference
    )
    payment_ref = (
        (pos_sale.payment_reference if pos_sale else "")
        or (primary_payment.mpesa_receipt_number if primary_payment else "")
        or None
    )

    if pos_sale and pos_sale.mpesa_verified is not None:
        payment_verified = pos_sale.mpesa_verified
    elif primary_payment and primary_payment.method == Payment.Method.MPS:
        payment_verified = primary_payment.status == Payment.Status.SUCCESS
    else:
        payment_verified = None

    customer_name = (pos_sale.customer_name if pos_sale else "") or order.full_name or None
    customer_phone = (pos_sale.customer_phone if pos_sale else "") or order.contact_phone or None

    return {
        "id": str(order.id),
        "posSaleId": str(pos_sale.id) if pos_sale else None,
        "receiptNumber": receipt_number,
        "orderNumber": order.reference,
        "source": order.source,
        "createdAt": order.created_at.isoformat(),
        "customerName": customer_name,
        "customerPhone": customer_phone,
        "totalAmount": float(total_amount),
        "amountPaid": float(amount_paid),
        "outstandingBalance": float(outstanding),
        "paymentMethod": _map_order_payment_method(primary_payment, pos_sale, order),
        "paymentReference": payment_ref,
        "paymentStatus": pay_status,
        "paymentVerified": payment_verified,
        "cashierName": _resolve_cashier_name(order, pos_sale, payments),
        "payments": [
            {
                "id": str(p.id),
                "amount": float(p.amount or 0),
                "method": _map_entry_method(p, pos_sale),
                "reference": p.mpesa_receipt_number or None,
                "paidAt": (p.settled_at or p.created_at).isoformat(),
                "verified": (
                    (p.status == Payment.Status.SUCCESS)
                    if p.method == Payment.Method.MPS
                    else None
                ),
                "status": _map_entry_status(p),
            }
            for p in payments
        ],
    }


def _annotate_orders(qs):
    paid_subq = (
        Payment.objects.filter(order_id=OuterRef("pk"), status=Payment.Status.SUCCESS)
        .order_by()
        .values("order_id")
        .annotate(total_amt=Sum("amount"))
        .values("total_amt")[:1]
    )
    pending_subq = Payment.objects.filter(
        order_id=OuterRef("pk"),
        status__in=[Payment.Status.PENDING, Payment.Status.PROCESSING],
    )
    failed_subq = Payment.objects.filter(
        order_id=OuterRef("pk"),
        status__in=[Payment.Status.FAILED, Payment.Status.CANCELLED, Payment.Status.TIMEOUT],
    )
    return qs.annotate(
        paid_sum=Coalesce(
            Subquery(paid_subq, output_field=DField(max_digits=14, decimal_places=2)),
            Value(Decimal("0.00")),
            output_field=DField(max_digits=14, decimal_places=2),
        ),
        has_pending_pay=Exists(pending_subq),
        has_failed_pay=Exists(failed_subq),
    ).annotate(
        effective_paid=Case(
            When(
                Q(payment_status=Order.PaymentStatus.PAID) & Q(paid_sum=Decimal("0.00")) & Q(total__gt=0),
                then=F("total"),
            ),
            default=F("paid_sum"),
            output_field=DField(max_digits=14, decimal_places=2),
        ),
    )


def list_order_transactions(request, *, default_channel: str = "all") -> dict:
    from_str = (request.query_params.get("from") or "").strip()
    to_str = (request.query_params.get("to") or "").strip()
    search = (request.query_params.get("search") or request.query_params.get("q") or "").strip()
    pm = (request.query_params.get("paymentMethod") or "").strip().lower()
    ps = (request.query_params.get("paymentStatus") or "").strip().lower()
    cashier_id = (request.query_params.get("cashierId") or "").strip()
    channel = (request.query_params.get("channel") or default_channel or "all").strip().lower()
    sort = (request.query_params.get("sort") or "recent").strip().lower()

    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        page_size = max(1, min(100, int(request.query_params.get("pageSize", 20))))
    except (TypeError, ValueError):
        page_size = 20

    qs = (
        Order.objects.select_related("user", "pos_sale", "pos_sale__cashier")
        .prefetch_related("payments", "payments__collected_by")
        .exclude(abandoned_at__isnull=False)
    )

    if channel in {"walk_in", "in_store", "pos"}:
        qs = qs.filter(Q(source=Order.Source.IN_STORE) | Q(pos_sale__isnull=False))
    elif channel in {"web", "website"}:
        qs = qs.filter(source=Order.Source.WEB)
    elif channel == "whatsapp":
        WhatsAppOrder = apps.get_model("whatsapp", "WhatsAppOrder")
        qs = qs.filter(
            Q(source=Order.Source.WHATSAPP)
            | Exists(WhatsAppOrder.objects.filter(checkout_order_id=OuterRef("pk")))
        )

    if from_str or to_str:
        start_dt, end_dt = _tx_date_bounds(from_str, to_str)
        qs = qs.filter(created_at__range=(start_dt, end_dt))

    if search:
        pay_match = Payment.objects.filter(
            order_id=OuterRef("pk"),
            mpesa_receipt_number__icontains=search,
        )
        qs = qs.filter(
            Q(reference__icontains=search)
            | Q(full_name__icontains=search)
            | Q(contact_phone__icontains=search)
            | Q(contact_email__icontains=search)
            | Q(pos_sale__receipt_number__icontains=search)
            | Q(pos_sale__payment_reference__icontains=search)
            | Q(pos_sale__customer_name__icontains=search)
            | Q(pos_sale__customer_phone__icontains=search)
            | Exists(pay_match)
        )

    if pm == "cash":
        qs = qs.filter(
            Q(pos_sale__payment_method=PosSale.PaymentMethod.CASH)
            | (Q(pos_sale__isnull=True) & Q(payment_method=Order.PaymentMethod.COD))
        )
    elif pm == "mpesa":
        qs = qs.filter(
            Q(pos_sale__payment_method__in=[
                PosSale.PaymentMethod.MPESA,
                PosSale.PaymentMethod.MPESA_STK,
                PosSale.PaymentMethod.MPESA_MANUAL,
            ])
            | (Q(pos_sale__isnull=True) & Q(payment_method=Order.PaymentMethod.MPESA))
        )
    elif pm == "mpesa_stk":
        qs = qs.filter(
            Q(pos_sale__payment_method=PosSale.PaymentMethod.MPESA_STK)
            | Exists(Payment.objects.filter(order_id=OuterRef("pk"), source=Payment.Source.STK))
        )
    elif pm == "mpesa_manual":
        qs = qs.filter(
            Q(pos_sale__payment_method=PosSale.PaymentMethod.MPESA_MANUAL)
            | Exists(Payment.objects.filter(order_id=OuterRef("pk"), source=Payment.Source.MANUAL, method=Payment.Method.MPS))
        )

    if cashier_id and cashier_id != "all":
        cashier_user_id = PosCashier.objects.filter(pk=cashier_id).values_list("user_id", flat=True).first()
        if cashier_user_id:
            qs = qs.filter(
                Q(pos_sale__cashier_id=cashier_id)
                | Exists(Payment.objects.filter(order_id=OuterRef("pk"), collected_by_id=cashier_user_id))
            )
        else:
            qs = qs.filter(pos_sale__cashier_id=cashier_id)

    qs = _annotate_orders(qs)

    paid_q = Q(payment_status=Order.PaymentStatus.PAID) | (Q(total__gt=0) & Q(paid_sum__gte=F("total")))
    partial_q = ~paid_q & Q(paid_sum__gt=0)
    pending_q = ~paid_q & Q(paid_sum=0) & Q(has_pending_pay=True)
    failed_q = ~paid_q & Q(paid_sum=0) & Q(has_pending_pay=False) & (Q(payment_status=Order.PaymentStatus.FAILED) | Q(has_failed_pay=True))
    unpaid_q = ~paid_q & Q(paid_sum=0) & Q(has_pending_pay=False) & ~Q(payment_status=Order.PaymentStatus.FAILED) & Q(has_failed_pay=False)

    if ps == "paid":
        qs = qs.filter(paid_q)
    elif ps == "partial":
        qs = qs.filter(partial_q)
    elif ps == "pending":
        qs = qs.filter(pending_q)
    elif ps == "failed":
        qs = qs.filter(failed_q)
    elif ps == "unpaid":
        qs = qs.filter(unpaid_q)

    order_map = {
        "recent": "-created_at",
        "oldest": "created_at",
        "highest": "-total",
        "lowest": "total",
    }
    qs = qs.order_by(order_map.get(sort, "-created_at"))

    total = qs.count()
    agg = qs.aggregate(
        total_billed=Coalesce(Sum("total"), Value(Decimal("0.00"))),
        total_collected=Coalesce(Sum("effective_paid"), Value(Decimal("0.00"))),
    )
    total_collected = float(agg["total_collected"] or 0)
    total_billed = float(agg["total_billed"] or 0)

    stats = {
        "totalCount": total,
        "paidCount": qs.filter(paid_q).count(),
        "partialCount": qs.filter(partial_q).count(),
        "pendingCount": qs.filter(pending_q).count(),
        "failedCount": qs.filter(failed_q).count(),
        "unpaidCount": qs.filter(unpaid_q).count(),
        "totalCollected": total_collected,
        "outstandingBalance": max(0.0, total_billed - total_collected),
    }

    offset = (page - 1) * page_size
    page_orders = list(qs[offset : offset + page_size])
    items = [serialize_order_transaction(o) for o in page_orders]

    cashiers = [
        {"id": str(c.id), "name": c.display_name}
        for c in PosCashier.objects.select_related("user").all()
    ]

    return {
        "items": items,
        "total": total,
        "page": page,
        "pageSize": page_size,
        "stats": stats,
        "cashiers": cashiers,
    }


def get_order_transaction_detail(pk: str) -> dict | None:
    base = (
        Order.objects.select_related("user", "pos_sale", "pos_sale__cashier")
        .prefetch_related("payments", "payments__collected_by")
    )
    order = (
        base.filter(reference__iexact=pk).first()
        or base.filter(pos_sale__receipt_number__iexact=pk).first()
    )
    if not order and str(pk).isdigit():
        order = base.filter(pk=int(pk)).first()
    if not order:
        try:
            order = base.filter(pos_sale__pk=pk).first()
        except Exception:
            order = None
    if not order:
        return None
    return serialize_order_transaction(order)
