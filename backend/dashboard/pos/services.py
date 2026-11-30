from datetime import datetime, time, timedelta
from decimal import Decimal
import json
import uuid

from django.db import transaction
from django.db.models import Prefetch, Q
from django.utils import timezone
from django.utils.dateparse import parse_date

from catalog.models import Brand, Category, Product, ProductImage
from checkout.models import (
    MpesaCallbackLog,
    Order,
    OrderItem,
    OrderStatusEvent,
    Payment,
)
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
    generate_pos_receipt_number,
)


class PosServiceError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def user_display_name(user) -> str:
    if not user:
        return "System"
    full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
    return full or getattr(user, "email", "") or getattr(user, "username", str(user.pk))


def safe_product_image_url(product: Product, request=None) -> str:
    images = list(product.images.all())
    if not images:
        return ""
    primary = next((img for img in images if img.is_primary), images[0])
    url = ""
    if primary.external_url:
        url = primary.external_url
    elif primary.image:
        raw = primary.image.url
        url = request.build_absolute_uri(raw) if request else raw
    if not url or url.startswith("data:") or len(url) > 500:
        return ""
    return url


def get_or_create_cashier(user) -> PosCashier:
    cashier = PosCashier.objects.filter(user=user).first()
    if cashier:
        return cashier
    return PosCashier.objects.create(
        user=user,
        role=(
            PosCashier.Role.POS_ADMIN
            if getattr(user, "is_superuser", False)
            else PosCashier.Role.CASHIER
        ),
        active=True,
        can_apply_discounts=True,
        can_process_refunds=True,
        can_process_returns=True,
        can_manage_cash_drawer=True,
        can_void_transactions=True,
    )


def log_pos_audit(
    *,
    action: str,
    actor=None,
    actor_label: str = "",
    target: str = "",
    note: str = "",
    sale: PosSale | None = None,
) -> PosAuditLog:
    return PosAuditLog.objects.create(
        sale=sale,
        actor=actor,
        actor_label=actor_label or user_display_name(actor),
        action=action,
        target=target,
        note=note,
    )


def date_bounds(period: str, from_str: str = "", to_str: str = ""):
    now = timezone.localtime()
    today = now.date()

    if period == "custom" and from_str and to_str:
        start_d = parse_date(from_str) or today
        end_d = parse_date(to_str) or today
    elif period == "today":
        start_d = today
        end_d = today
    elif period == "yesterday":
        start_d = today - timedelta(days=1)
        end_d = start_d
    elif period == "30d":
        start_d = today - timedelta(days=29)
        end_d = today
    elif period == "90d":
        start_d = today - timedelta(days=89)
        end_d = today
    else:
        start_d = today - timedelta(days=6)
        end_d = today

    if start_d > end_d:
        start_d, end_d = end_d, start_d

    tz = timezone.get_current_timezone()
    start_dt = timezone.make_aware(datetime.combine(start_d, time.min), tz)
    end_dt = timezone.make_aware(datetime.combine(end_d, time.max), tz)

    span_days = (end_d - start_d).days + 1
    prev_end_d = start_d - timedelta(days=1)
    prev_start_d = prev_end_d - timedelta(days=span_days - 1)
    prev_start_dt = timezone.make_aware(datetime.combine(prev_start_d, time.min), tz)
    prev_end_dt = timezone.make_aware(datetime.combine(prev_end_d, time.max), tz)

    return start_dt, end_dt, prev_start_dt, prev_end_dt


def search_pos_products(*, query: str = "", limit: int = 60):
    qs = (
        Product.objects.filter(is_active=True)
        .select_related("brand", "category")
        .prefetch_related(
            Prefetch("images", queryset=ProductImage.objects.order_by("-is_primary", "sort_order", "id"))
        )
        .order_by("-created_at")
    )
    q = (query or "").strip()
    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(sku__icontains=q)
            | Q(barcode__icontains=q)
            | Q(brand__name__icontains=q)
            | Q(category__name__icontains=q)
        )
    return qs[: max(1, min(200, int(limit)))]


def lookup_pos_product_by_barcode(code: str) -> Product | None:
    cleaned = (code or "").strip()
    if not cleaned:
        return None
    return (
        Product.objects.filter(is_active=True)
        .select_related("brand", "category")
        .prefetch_related(
            Prefetch("images", queryset=ProductImage.objects.order_by("-is_primary", "sort_order", "id"))
        )
        .filter(Q(barcode__iexact=cleaned) | Q(sku__iexact=cleaned))
        .first()
    )


@transaction.atomic
def create_quick_pos_product(
    *,
    name: str,
    price: Decimal,
    initial_stock: int = 0,
    sku: str = "",
    barcode: str = "",
    description: str = "",
    category_name: str = "",
    brand_name: str = "",
) -> Product:
    cat_label = (category_name or "").strip() or "General"
    brand_label = (brand_name or "").strip() or "Generic"

    category = Category.objects.filter(name__iexact=cat_label).first()
    if not category:
        category = Category.objects.create(name=cat_label)

    brand = Brand.objects.filter(name__iexact=brand_label).first()
    if not brand:
        brand = Brand.objects.create(name=brand_label)

    return Product.objects.create(
        name=name.strip(),
        description=(description or "").strip(),
        category=category,
        brand=brand,
        sku=(sku or "").strip(),
        barcode=(barcode or "").strip(),
        price=price,
        stock_quantity=max(0, int(initial_stock or 0)),
        is_active=True,
    )


def search_pos_customers(query: str = "", limit: int = 25):
    qs = PosCustomer.objects.all()
    q = (query or "").strip()
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q) | Q(email__icontains=q))
    return qs[:limit]


def get_or_create_pos_customer(*, name: str, phone: str, email: str = "") -> tuple[PosCustomer, bool]:
    cleaned_phone = phone.strip()
    cleaned_name = name.strip()
    cleaned_email = (email or "").strip()

    existing = PosCustomer.objects.filter(phone=cleaned_phone).first()
    if existing:
        changed = False
        if not existing.name and cleaned_name:
            existing.name = cleaned_name
            changed = True
        if not existing.email and cleaned_email:
            existing.email = cleaned_email
            changed = True
        if changed:
            existing.save(update_fields=["name", "email", "updated_at"])
        return existing, False

    customer = PosCustomer.objects.create(
        name=cleaned_name,
        phone=cleaned_phone,
        email=cleaned_email,
    )
    return customer, True


def initiate_pos_stk(*, phone: str, amount: Decimal, reference: str = "") -> dict:
    pos_settings = PosSettings.get_solo()
    if not pos_settings.stk_enabled:
        raise PosServiceError("M-Pesa STK Push is disabled in POS settings.")
    checkout_id = f"POSSTK-{uuid.uuid4().hex[:12].upper()}"
    return {
        "checkoutRequestId": checkout_id,
        "message": "STK push initiated. Waiting for customer confirmation.",
    }


def check_pos_stk_status(checkout_request_id: str) -> dict:
    checkout_id = (checkout_request_id or "").strip()
    if not checkout_id:
        raise PosServiceError("Missing checkoutRequestId.")

    payment = Payment.objects.filter(checkout_request_id=checkout_id).first()
    if payment:
        if payment.status == Payment.Status.SUCCESS:
            return {"status": "success", "receipt": payment.mpesa_receipt_number}
        if payment.status in {
            Payment.Status.FAILED,
            Payment.Status.CANCELLED,
            Payment.Status.TIMEOUT,
        }:
            return {
                "status": "failed",
                "error": payment.result_description or "M-Pesa payment failed.",
            }

    cb = MpesaCallbackLog.objects.filter(checkout_request_id=checkout_id).order_by("-created_at").first()
    if cb and isinstance(cb.body, dict):
        stk = cb.body.get("Body", {}).get("stkCallback", {})
        code = stk.get("ResultCode")
        if code == 0:
            items = stk.get("CallbackMetadata", {}).get("Item", [])
            receipt = next(
                (it.get("Value") for it in items if it.get("Name") == "MpesaReceiptNumber"),
                "",
            )
            return {"status": "success", "receipt": receipt or checkout_id}
        if code is not None:
            return {"status": "failed", "error": stk.get("ResultDesc") or "Payment failed."}

    return {"status": "pending"}


def verify_pos_mpesa_reference(*, reference: str, amount: Decimal, phone: str = "") -> dict:
    ref = (reference or "").strip().upper()
    if not ref:
        return {"verified": False, "error": "M-Pesa reference is required."}

    if PosSale.objects.filter(payment_reference__iexact=ref).exists():
        return {"verified": False, "error": "This M-Pesa reference has already been used."}

    payment = Payment.objects.filter(
        mpesa_receipt_number__iexact=ref,
        status=Payment.Status.SUCCESS,
    ).first()
    if payment:
        if payment.amount < amount:
            return {"verified": False, "error": "M-Pesa payment amount is less than the sale total."}
        return {"verified": True}

    pos_settings = PosSettings.get_solo()
    if pos_settings.verification_mode == PosSettings.VerificationMode.MANUAL:
        return {"verified": True}

    return {"verified": False, "error": "M-Pesa transaction not found or not yet settled."}


@transaction.atomic
def complete_pos_sale(*, actor, data: dict, request=None) -> PosSale:
    pos_settings = PosSettings.get_solo()
    cashier = get_or_create_cashier(actor)
    cashier_name = cashier.display_name

    shift = PosShift.objects.filter(cashier=cashier, status=PosShift.Status.OPEN).first()
    if not shift:
        shift = PosShift.objects.filter(status=PosShift.Status.OPEN).first()
    if pos_settings.require_shift and not shift:
        raise PosServiceError("An open shift is required before completing sales.")

    customer = None
    inline_customer = data.get("customer") or {}
    if data.get("customerId"):
        customer = PosCustomer.objects.filter(pk=data["customerId"]).first()
    elif inline_customer:
        c_phone = (inline_customer.get("phone") or "").strip()
        c_name = (inline_customer.get("name") or "").strip()
        c_email = (inline_customer.get("email") or "").strip()
        if c_phone and c_name:
            customer, _ = get_or_create_pos_customer(name=c_name, phone=c_phone, email=c_email)

    items_data = data.get("items") or []
    if not items_data:
        raise PosServiceError("Cart cannot be empty.")

    product_ids = [item["productId"] for item in items_data]
    products_map = {
        str(p.id): p
        for p in Product.objects.select_for_update()
        .select_related("brand")
        .prefetch_related(
            Prefetch("images", queryset=ProductImage.objects.order_by("-is_primary", "sort_order", "id"))
        )
        .filter(id__in=product_ids)
    }

    computed_subtotal = Decimal("0")
    computed_item_discounts = Decimal("0")
    line_entries = []

    for row in items_data:
        pid = str(row["productId"])
        product = products_map.get(pid)
        if not product or not product.is_active:
            raise PosServiceError(f"Product {pid} is unavailable.")

        qty = int(row["quantity"])
        if qty <= 0:
            raise PosServiceError("Item quantity must be at least 1.")

        if pos_settings.stock_validation and product.stock_quantity < qty:
            raise PosServiceError(
                f"Only {product.stock_quantity} units of {product.name} in stock."
            )

        unit_price = row.get("unitPrice") if row.get("unitPrice") is not None else product.price
        item_discount = row.get("discount") or Decimal("0")
        line_gross = unit_price * qty
        if item_discount > line_gross:
            item_discount = line_gross
        line_net = line_gross - item_discount

        computed_subtotal += line_gross
        computed_item_discounts += item_discount

        line_entries.append(
            {
                "product": product,
                "qty": qty,
                "unit_price": unit_price,
                "item_discount": item_discount,
                "line_net": line_net,
            }
        )

    whole_discount = data.get("wholeDiscount") or Decimal("0")
    discount_base = max(Decimal("0"), computed_subtotal - computed_item_discounts)
    if whole_discount > discount_base:
        whole_discount = discount_base
    final_total = max(Decimal("0"), discount_base - whole_discount)

    method = data["method"]
    if method == "cash":
        amount_received = data.get("amountReceived")
        if amount_received is not None and amount_received < final_total:
            raise PosServiceError("Cash received is less than total.")
        order_pm = Order.PaymentMethod.COD
        pos_pm = PosSale.PaymentMethod.CASH
        payment_src = Payment.Source.MANUAL
        payment_method_enum = Payment.Method.COD
        mpesa_ref = ""
        mpesa_verified = None
    else:
        order_pm = Order.PaymentMethod.MPESA
        pos_pm = PosSale.PaymentMethod.MPESA if method == "mpesa" else method
        payment_src = Payment.Source.STK if method == "mpesa_stk" else Payment.Source.MANUAL
        payment_method_enum = Payment.Method.MPS
        mpesa_ref = (data.get("mpesaReference") or "").strip().upper()
        mpesa_verified = True

    customer_name = customer.name if customer else (inline_customer.get("name") or "")
    customer_phone = customer.phone if customer else (inline_customer.get("phone") or "")
    customer_email = customer.email if customer else (inline_customer.get("email") or "")

    receipt_number = generate_pos_receipt_number(pos_settings.receipt_prefix or "POS-")
    while PosSale.objects.filter(receipt_number=receipt_number).exists():
        receipt_number = generate_pos_receipt_number(pos_settings.receipt_prefix or "POS-")

    order = Order.objects.create(
        user=customer.user if customer and customer.user_id else None,
        status=Order.Status.DELIVERED,
        payment_status=Order.PaymentStatus.PAID,
        payment_method=order_pm,
        source=Order.Source.IN_STORE,
        channel_meta={
            "channel": "walk_in",
            "receipt_number": receipt_number,
            "cashier_id": str(cashier.id),
            "cashier_name": cashier_name,
        },
        contact_email=customer_email,
        contact_phone=customer_phone,
        full_name=customer_name or "Walk-in Customer",
        delivery_method=Order.DeliveryMethod.PICKUP,
        notes=data.get("notes", ""),
        subtotal=computed_subtotal,
        discount=computed_item_discounts + whole_discount,
        shipping=Decimal("0"),
        tax=Decimal("0"),
        total=final_total,
        client_total=final_total,
        confirmed_at=timezone.now(),
    )

    OrderStatusEvent.objects.create(
        order=order,
        from_status="",
        to_status=Order.Status.DELIVERED,
        actor=actor,
        actor_label=cashier_name,
        note=f"POS sale {receipt_number}",
    )

    payment = Payment.objects.create(
        order=order,
        method=payment_method_enum,
        source=payment_src,
        status=Payment.Status.SUCCESS,
        phone_number=data.get("mpesaPhone") or customer_phone,
        amount=final_total,
        idempotency_key=f"pos-{uuid.uuid4().hex}",
        mpesa_receipt_number=mpesa_ref,
        collected_by=actor,
        settled_at=timezone.now(),
    )

    sale = PosSale.objects.create(
        receipt_number=receipt_number,
        order=order,
        payment=payment,
        cashier=cashier,
        cashier_name=cashier_name,
        shift=shift,
        customer=customer,
        customer_name=customer_name,
        customer_phone=customer_phone,
        customer_email=customer_email,
        subtotal=computed_subtotal,
        item_discounts=computed_item_discounts,
        whole_discount=whole_discount,
        total=final_total,
        payment_method=pos_pm,
        payment_status=PosSale.PaymentStatus.COMPLETED,
        sale_status=PosSale.SaleStatus.COMPLETED,
        cash_received=data.get("amountReceived"),
        change_due=data.get("change") or Decimal("0"),
        payment_reference=mpesa_ref,
        mpesa_phone=data.get("mpesaPhone") or "",
        mpesa_verified=mpesa_verified,
        notes=data.get("notes", ""),
    )

    for entry in line_entries:
        product = entry["product"]
        qty = entry["qty"]
        img_url = safe_product_image_url(product, request)

        order_item = OrderItem.objects.create(
            order=order,
            product_id=str(product.id),
            name=product.name,
            brand=product.brand.name if product.brand_id else "",
            image_url=img_url,
            unit_price=entry["unit_price"],
            quantity=qty,
            warranty_months=product.warranty_months,
        )

        PosSaleItem.objects.create(
            sale=sale,
            order_item=order_item,
            product=product,
            name=product.name,
            sku=product.sku,
            barcode=product.barcode,
            image=img_url,
            quantity=qty,
            unit_price=entry["unit_price"],
            cost_price_snapshot=product.cost_price,
            discount=entry["item_discount"],
            subtotal=entry["line_net"],
        )

        product.stock_quantity = max(0, product.stock_quantity - qty)
        product.sales_count = (product.sales_count or 0) + qty
        product.save(update_fields=["stock_quantity", "sales_count", "updated_at"])

    if method == "cash" and shift:
        PosCashMovement.objects.create(
            shift=shift,
            sale=sale,
            cashier=cashier,
            movement_type=PosCashMovement.MovementType.SALE,
            amount=final_total,
            reason=f"Sale {receipt_number}",
            authorized_by=actor,
        )
        shift.recompute_expected_cash()

    cashier.last_active_at = timezone.now()
    cashier.save(update_fields=["last_active_at", "updated_at"])

    log_pos_audit(
        sale=sale,
        actor=actor,
        actor_label=cashier_name,
        action="Sale completed",
        target=receipt_number,
        note=f"{sale.get_payment_method_display()} · KES {final_total}",
    )

    return sale


@transaction.atomic
def create_pos_return(
    *,
    sale_id,
    items_data: list[dict],
    reason: str,
    refund_method: str,
    refund_reference: str = "",
    refund_amount: Decimal | None = None,
    actor=None,
) -> PosReturn:
    sale = (
        PosSale.objects.select_for_update()
        .select_related("order", "shift", "cashier")
        .filter(pk=sale_id)
        .first()
    )
    if not sale:
        raise PosServiceError("Transaction not found.", status_code=404)

    sale_items = {str(it.id): it for it in sale.items.select_for_update().select_related("product")}

    computed_refund = Decimal("0")
    resolved_items = []
    for row in items_data:
        item_id = str(row["itemId"])
        sale_item = sale_items.get(item_id)
        if not sale_item:
            raise PosServiceError(f"Sale item {item_id} not found.")

        qty = int(row["quantity"])
        remaining = sale_item.remaining_returnable_quantity
        if qty > remaining:
            raise PosServiceError(
                f"Only {remaining} units of {sale_item.name} can be returned."
            )

        computed_refund += sale_item.unit_price * qty
        resolved_items.append((sale_item, qty, row["condition"], bool(row["restock"])))

    final_refund = refund_amount if refund_amount is not None else computed_refund
    max_refundable = max(Decimal("0"), sale.total - sale.refunded_amount)
    if final_refund > max_refundable:
        final_refund = max_refundable

    pos_return = PosReturn.objects.create(
        sale=sale,
        reason=reason.strip(),
        refund_amount=final_refund,
        refund_method=refund_method,
        refund_reference=(refund_reference or "").strip(),
        status=PosReturn.Status.PROCESSED,
        authorized_by=actor,
        processed_by=actor,
    )

    for sale_item, qty, condition, restock in resolved_items:
        did_restock = False
        if restock and condition == PosReturnItem.Condition.SELLABLE and sale_item.product_id:
            prod = Product.objects.select_for_update().filter(pk=sale_item.product_id).first()
            if prod:
                prod.stock_quantity += qty
                prod.save(update_fields=["stock_quantity", "updated_at"])
                did_restock = True

        PosReturnItem.objects.create(
            pos_return=pos_return,
            sale_item=sale_item,
            quantity=qty,
            condition=condition,
            restocked=did_restock,
        )

        sale_item.returned_quantity += qty
        sale_item.save(update_fields=["returned_quantity"])

    sale.refunded_amount = (sale.refunded_amount or Decimal("0")) + final_refund
    is_full = sale.refunded_amount >= sale.total
    sale.sale_status = (
        PosSale.SaleStatus.FULLY_REFUNDED
        if is_full
        else PosSale.SaleStatus.PARTIALLY_REFUNDED
    )
    sale.payment_status = (
        PosSale.PaymentStatus.REFUNDED
        if is_full
        else PosSale.PaymentStatus.PARTIAL_REFUND
    )
    sale.refund_status = PosSale.RefundStatus.PROCESSED
    sale.save(
        update_fields=[
            "refunded_amount",
            "sale_status",
            "payment_status",
            "refund_status",
            "updated_at",
        ]
    )

    if is_full and sale.order_id:
        prev_status = sale.order.status
        sale.order.status = Order.Status.RETURNED
        sale.order.payment_status = Order.PaymentStatus.REFUNDED
        sale.order.save(update_fields=["status", "payment_status", "updated_at"])
        OrderStatusEvent.objects.create(
            order=sale.order,
            from_status=prev_status,
            to_status=Order.Status.RETURNED,
            actor=actor,
            actor_label=user_display_name(actor),
            note=f"POS return processed ({reason.strip()})",
        )

    if refund_method == PosReturn.RefundMethod.CASH and sale.shift_id:
        PosCashMovement.objects.create(
            shift=sale.shift,
            sale=sale,
            cashier=sale.cashier,
            movement_type=PosCashMovement.MovementType.REFUND,
            amount=-final_refund,
            reason=f"Refund {sale.receipt_number}: {reason.strip()[:120]}",
            authorized_by=actor,
        )
        sale.shift.recompute_expected_cash()

    log_pos_audit(
        sale=sale,
        actor=actor,
        action="Return processed",
        target=sale.receipt_number,
        note=f"Refund KES {final_refund} ({refund_method}) · {reason.strip()}",
    )

    return pos_return


def approve_pos_return(*, sale_id, return_id, note: str = "", actor=None) -> PosReturn:
    pos_return = PosReturn.objects.select_related("sale").filter(pk=return_id, sale_id=sale_id).first()
    if not pos_return:
        raise PosServiceError("Return record not found.", status_code=404)

    pos_return.status = PosReturn.Status.APPROVED
    pos_return.authorized_by = actor
    pos_return.save(update_fields=["status", "authorized_by", "updated_at"])

    pos_return.sale.refund_status = PosSale.RefundStatus.APPROVED
    pos_return.sale.save(update_fields=["refund_status", "updated_at"])

    log_pos_audit(
        sale=pos_return.sale,
        actor=actor,
        action="Return approved",
        target=pos_return.sale.receipt_number,
        note=note,
    )
    return pos_return


def process_pos_refund(
    *,
    sale_id,
    return_id,
    refund_method: str | None = None,
    refund_reference: str = "",
    actor=None,
) -> PosReturn:
    pos_return = PosReturn.objects.select_related("sale").filter(pk=return_id, sale_id=sale_id).first()
    if not pos_return:
        raise PosServiceError("Return record not found.", status_code=404)

    if refund_method:
        pos_return.refund_method = refund_method
    if refund_reference:
        pos_return.refund_reference = refund_reference.strip()
    pos_return.status = PosReturn.Status.PROCESSED
    pos_return.processed_by = actor
    pos_return.save(
        update_fields=[
            "refund_method",
            "refund_reference",
            "status",
            "processed_by",
            "updated_at",
        ]
    )

    pos_return.sale.refund_status = PosSale.RefundStatus.PROCESSED
    pos_return.sale.save(update_fields=["refund_status", "updated_at"])

    log_pos_audit(
        sale=pos_return.sale,
        actor=actor,
        action="Refund processed",
        target=pos_return.sale.receipt_number,
        note=f"KES {pos_return.refund_amount} via {pos_return.refund_method}",
    )
    return pos_return


@transaction.atomic
def open_pos_shift(
    *,
    cashier_id,
    opening_balance: Decimal,
    terminal: str = "POS Terminal 1",
    actor=None,
) -> PosShift:
    cashier = PosCashier.objects.select_related("user").filter(pk=cashier_id, active=True).first()
    if not cashier:
        raise PosServiceError("Active cashier not found.", status_code=404)

    if PosShift.objects.filter(cashier=cashier, status=PosShift.Status.OPEN).exists():
        raise PosServiceError("This cashier already has an open shift.")

    shift = PosShift.objects.create(
        cashier=cashier,
        terminal=terminal or "POS Terminal 1",
        status=PosShift.Status.OPEN,
        opening_balance=opening_balance,
        expected_cash=opening_balance,
        opened_by=actor,
    )
    PosCashMovement.objects.create(
        shift=shift,
        cashier=cashier,
        movement_type=PosCashMovement.MovementType.OPENING,
        amount=Decimal("0"),
        reason=f"Opening float KES {opening_balance}",
        authorized_by=actor,
    )
    log_pos_audit(
        actor=actor,
        action="Shift opened",
        target=cashier.display_name,
        note=f"Opening float KES {opening_balance}",
    )
    return shift


@transaction.atomic
def close_pos_shift(
    *,
    shift_id,
    closing_balance: Decimal,
    notes: str = "",
    actor=None,
) -> PosShift:
    shift = (
        PosShift.objects.select_for_update()
        .select_related("cashier", "cashier__user")
        .filter(pk=shift_id)
        .first()
    )
    if not shift:
        raise PosServiceError("Shift not found.", status_code=404)
    if shift.status == PosShift.Status.CLOSED:
        raise PosServiceError("Shift is already closed.")

    expected = shift.recompute_expected_cash(save=False)
    shift.expected_cash = expected
    shift.closing_balance = closing_balance
    shift.difference = closing_balance - expected
    shift.notes = (notes or "").strip()
    shift.status = PosShift.Status.CLOSED
    shift.closed_at = timezone.now()
    shift.closed_by = actor
    shift.save()

    log_pos_audit(
        actor=actor,
        action="Shift closed",
        target=shift.cashier.display_name,
        note=f"Expected KES {expected}, counted KES {closing_balance}, diff KES {shift.difference}",
    )
    return shift


@transaction.atomic
def record_pos_cash_movement(
    *,
    movement_type: str,
    amount: Decimal,
    reason: str,
    actor=None,
) -> PosCashMovement:
    shift = PosShift.objects.select_for_update().filter(status=PosShift.Status.OPEN).first()
    cashier = get_or_create_cashier(actor) if actor else None
    signed_amount = -amount if movement_type == PosCashMovement.MovementType.WITHDRAWAL else amount

    movement = PosCashMovement.objects.create(
        shift=shift,
        cashier=cashier,
        movement_type=movement_type,
        amount=signed_amount,
        reason=reason.strip(),
        authorized_by=actor,
    )
    if shift:
        shift.recompute_expected_cash()

    log_pos_audit(
        actor=actor,
        action=f"Cash {movement_type}",
        target=cashier.display_name if cashier else "System",
        note=f"KES {signed_amount} · {reason.strip()}",
    )
    return movement


def lookup_pos_sale_by_qr(raw_code: str) -> PosSale | None:
    raw = (raw_code or "").strip()
    if not raw:
        return None

    token = raw
    if raw.startswith("{"):
        try:
            parsed = json.loads(raw)
            token = str(parsed.get("saleId") or parsed.get("ref") or parsed.get("token") or raw)
        except Exception:
            pass
    elif "receipt=" in raw:
        token = raw.split("receipt=")[-1].split("&")[0]

    sale = PosSale.objects.filter(
        Q(receipt_number__iexact=token)
        | Q(order__reference__iexact=token)
        | Q(order__verify_token__iexact=token)
    ).first()
    if not sale:
        try:
            sale = PosSale.objects.filter(pk=token).first()
        except Exception:
            sale = None
    return sale