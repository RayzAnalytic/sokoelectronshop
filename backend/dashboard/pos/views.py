from collections import defaultdict
from datetime import datetime, time, timedelta
from decimal import Decimal
import json
import uuid

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import F, Prefetch, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Brand, Category, Product, ProductImage
from checkout import constants as checkout_constants
from checkout import mpesa as checkout_mpesa
from checkout.exceptions import InvalidPhone, MpesaError
from checkout.models import (
    MpesaCallbackLog,
    Order,
    OrderItem,
    OrderStatusEvent,
    Payment,
    PaymentEvent,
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
from .serializers import (
    PosApproveReturnSerializer,
    PosAuditEntrySerializer,
    PosCashMovementCreateSerializer,
    PosCashMovementSerializer,
    PosCashierCreateSerializer,
    PosCashierSerializer,
    PosCashierUpdateSerializer,
    PosCloseShiftSerializer,
    PosCompleteSaleSerializer,
    PosCreateReturnSerializer,
    PosCustomerCreateSerializer,
    PosCustomerSerializer,
    PosDeviceSettingsSerializer,
    PosDeviceSettingsUpdateSerializer,
    PosInitiateStkSerializer,
    PosOpenShiftSerializer,
    PosPaymentSettingsSerializer,
    PosPaymentSettingsUpdateSerializer,
    PosPreferencesSerializer,
    PosPreferencesUpdateSerializer,
    PosProcessRefundSerializer,
    PosProductSerializer,
    PosQuickProductCreateSerializer,
    PosReceiptSerializer,
    PosReceiptSettingsSerializer,
    PosReceiptSettingsUpdateSerializer,
    PosShiftSerializer,
    PosTransactionSerializer,
    PosVerifyMpesaRefSerializer,
)

User = get_user_model()


def _user_display(user) -> str:
    if not user:
        return "System"
    full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
    return full or getattr(user, "email", "") or getattr(user, "username", str(user.pk))


def _safe_image_url(product: Product, request=None) -> str:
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


def _get_or_create_cashier(user) -> PosCashier:
    cashier = PosCashier.objects.filter(user=user).first()
    if cashier:
        return cashier
    return PosCashier.objects.create(
        user=user,
        role=PosCashier.Role.POS_ADMIN if getattr(user, "is_superuser", False) else PosCashier.Role.CASHIER,
        active=True,
        can_apply_discounts=True,
        can_process_refunds=True,
        can_process_returns=True,
        can_manage_cash_drawer=True,
        can_void_transactions=True,
    )


def _date_bounds(period: str, from_str: str = "", to_str: str = ""):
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


def _kpi_payload(current, previous):
    return {
        "value": float(current) if current is not None else 0,
        "previous": float(previous) if previous is not None else 0,
        "available": True,
    }


def _apply_cashier_permissions(cashier: PosCashier, perms: dict):
    if not isinstance(perms, dict):
        return
    if "discounts" in perms:
        cashier.can_apply_discounts = bool(perms["discounts"])
    if "refunds" in perms:
        cashier.can_process_refunds = bool(perms["refunds"])
    if "returns" in perms:
        cashier.can_process_returns = bool(perms["returns"])
    if "cashDrawer" in perms:
        cashier.can_manage_cash_drawer = bool(perms["cashDrawer"])
    if "voidTransactions" in perms:
        cashier.can_void_transactions = bool(perms["voidTransactions"])


class PosOverviewView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        period = request.query_params.get("period", "today")
        from_str = request.query_params.get("from", "")
        to_str = request.query_params.get("to", "")
        start_dt, end_dt, prev_start_dt, prev_end_dt = _date_bounds(period, from_str, to_str)

        base_qs = PosSale.objects.select_related("cashier", "cashier__user").prefetch_related("items")
        cur_qs = base_qs.filter(created_at__range=(start_dt, end_dt))
        prev_qs = base_qs.filter(created_at__range=(prev_start_dt, prev_end_dt))

        completed_statuses = [
            PosSale.SaleStatus.COMPLETED,
            PosSale.SaleStatus.PARTIALLY_REFUNDED,
            PosSale.SaleStatus.FULLY_REFUNDED,
        ]

        cur_completed = cur_qs.filter(sale_status__in=completed_statuses)
        prev_completed = prev_qs.filter(sale_status__in=completed_statuses)

        cur_rev = cur_completed.aggregate(v=Sum("total"))["v"] or Decimal("0")
        prev_rev = prev_completed.aggregate(v=Sum("total"))["v"] or Decimal("0")

        cur_cnt = cur_completed.count()
        prev_cnt = prev_completed.count()

        cur_units = PosSaleItem.objects.filter(sale__in=cur_completed).aggregate(v=Sum("quantity"))["v"] or 0
        prev_units = PosSaleItem.objects.filter(sale__in=prev_completed).aggregate(v=Sum("quantity"))["v"] or 0

        cur_avg = (cur_rev / cur_cnt) if cur_cnt else Decimal("0")
        prev_avg = (prev_rev / prev_cnt) if prev_cnt else Decimal("0")

        cur_cash = cur_completed.filter(payment_method=PosSale.PaymentMethod.CASH).aggregate(v=Sum("total"))["v"] or Decimal("0")
        prev_cash = prev_completed.filter(payment_method=PosSale.PaymentMethod.CASH).aggregate(v=Sum("total"))["v"] or Decimal("0")

        mpesa_methods = [
            PosSale.PaymentMethod.MPESA,
            PosSale.PaymentMethod.MPESA_STK,
            PosSale.PaymentMethod.MPESA_MANUAL,
        ]
        cur_mpesa = cur_completed.filter(payment_method__in=mpesa_methods).aggregate(v=Sum("total"))["v"] or Decimal("0")
        prev_mpesa = prev_completed.filter(payment_method__in=mpesa_methods).aggregate(v=Sum("total"))["v"] or Decimal("0")

        cur_pending = cur_qs.filter(payment_status=PosSale.PaymentStatus.PENDING).aggregate(v=Sum("total"))["v"] or Decimal("0")
        prev_pending = prev_qs.filter(payment_status=PosSale.PaymentStatus.PENDING).aggregate(v=Sum("total"))["v"] or Decimal("0")

        cur_refunds = cur_qs.aggregate(v=Sum("refunded_amount"))["v"] or Decimal("0")
        prev_refunds = prev_qs.aggregate(v=Sum("refunded_amount"))["v"] or Decimal("0")

        series_map = defaultdict(lambda: {"revenue": Decimal("0"), "transactions": 0, "cash": Decimal("0"), "mpesa": Decimal("0")})
        for sale in cur_completed:
            day_key = timezone.localtime(sale.created_at).date().isoformat()
            entry = series_map[day_key]
            entry["revenue"] += sale.total or Decimal("0")
            entry["transactions"] += 1
            if sale.payment_method == PosSale.PaymentMethod.CASH:
                entry["cash"] += sale.total or Decimal("0")
            else:
                entry["mpesa"] += sale.total or Decimal("0")

        series = [
            {
                "date": d,
                "revenue": float(v["revenue"]),
                "transactions": v["transactions"],
                "cash": float(v["cash"]),
                "mpesa": float(v["mpesa"]),
            }
            for d, v in sorted(series_map.items())
        ]

        recent_transactions = []
        for s in cur_qs.order_by("-created_at")[:10]:
            recent_transactions.append(
                {
                    "id": str(s.id),
                    "receiptNumber": s.receipt_number,
                    "createdAt": s.created_at.isoformat(),
                    "customerName": s.customer_name or None,
                    "itemsCount": sum(i.quantity for i in s.items.all()),
                    "total": float(s.total or 0),
                    "paymentMethod": s.get_payment_method_display(),
                    "paymentStatus": "completed" if s.payment_status == PosSale.PaymentStatus.COMPLETED else s.payment_status,
                    "cashierName": s.cashier_name or "Cashier",
                }
            )

        best_map = defaultdict(lambda: {"id": "", "name": "", "sku": "", "image": None, "quantitySold": 0, "revenue": Decimal("0")})
        for item in PosSaleItem.objects.filter(sale__in=cur_completed).select_related("product").prefetch_related("product__images"):
            key = str(item.product_id or item.name)
            row = best_map[key]
            row["id"] = key
            row["name"] = item.name
            row["sku"] = item.sku
            if not row["image"] and item.image:
                row["image"] = item.image
            elif not row["image"] and item.product:
                row["image"] = _safe_image_url(item.product, request) or None
            row["quantitySold"] += item.quantity
            row["revenue"] += item.subtotal or Decimal("0")

        best_sellers = [
            {
                "id": v["id"],
                "name": v["name"],
                "sku": v["sku"],
                "image": v["image"],
                "quantitySold": v["quantitySold"],
                "revenue": float(v["revenue"]),
            }
            for v in sorted(best_map.values(), key=lambda x: x["quantitySold"], reverse=True)[:6]
        ]

        open_shifts = {
            str(sh.cashier_id): sh
            for sh in PosShift.objects.filter(status=PosShift.Status.OPEN).select_related("cashier", "cashier__user")
        }
        cashier_cards = []
        for c in PosCashier.objects.select_related("user").filter(active=True):
            c_sales = cur_completed.filter(cashier=c)
            c_rev = c_sales.aggregate(v=Sum("total"))["v"] or Decimal("0")
            c_cnt = c_sales.count()
            sh = open_shifts.get(str(c.id))
            cashier_cards.append(
                {
                    "id": str(c.id),
                    "name": c.display_name,
                    "shiftActive": sh is not None,
                    "shiftStartedAt": sh.opened_at.isoformat() if sh else None,
                    "totalSales": float(c_rev),
                    "transactionCount": c_cnt,
                    "cashDrawerStatus": "open" if sh else "closed",
                }
            )

        active_shift = PosShift.objects.filter(status=PosShift.Status.OPEN).select_related("cashier", "cashier__user").first()
        shift_payload = (
            {
                "active": True,
                "cashierName": active_shift.cashier.display_name,
                "startedAt": active_shift.opened_at.isoformat(),
                "terminal": active_shift.terminal,
            }
            if active_shift
            else {
                "active": False,
                "cashierName": _user_display(request.user),
                "startedAt": None,
                "terminal": "POS Terminal 1",
            }
        )

        return Response(
            {
                "kpis": {
                    "todayRevenue": _kpi_payload(cur_rev, prev_rev),
                    "completedTransactions": _kpi_payload(cur_cnt, prev_cnt),
                    "productsSold": _kpi_payload(cur_units, prev_units),
                    "averageTransactionValue": _kpi_payload(cur_avg, prev_avg),
                    "cashPayments": _kpi_payload(cur_cash, prev_cash),
                    "mpesaPayments": _kpi_payload(cur_mpesa, prev_mpesa),
                    "pendingPayments": _kpi_payload(cur_pending, prev_pending),
                    "refunds": _kpi_payload(cur_refunds, prev_refunds),
                },
                "series": series,
                "recentTransactions": recent_transactions,
                "bestSellers": best_sellers,
                "cashiers": cashier_cards,
                "shift": shift_payload,
            }
        )


class PosProductSearchView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        try:
            limit = max(1, min(200, int(request.query_params.get("limit", 60))))
        except (TypeError, ValueError):
            limit = 60

        qs = (
            Product.objects.filter(is_active=True)
            .select_related("brand", "category")
            .prefetch_related(
                Prefetch("images", queryset=ProductImage.objects.order_by("-is_primary", "sort_order", "id"))
            )
            .order_by("-created_at")
        )

        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(sku__icontains=q)
                | Q(barcode__icontains=q)
                | Q(brand__name__icontains=q)
                | Q(category__name__icontains=q)
            )

        ser = PosProductSerializer(qs[:limit], many=True, context={"request": request})
        return Response({"products": ser.data})


class PosBarcodeLookupView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        code = (request.query_params.get("barcode") or request.query_params.get("code") or "").strip()
        if not code:
            return Response({"detail": "Barcode is required."}, status=status.HTTP_400_BAD_REQUEST)

        qs = (
            Product.objects.filter(is_active=True)
            .select_related("brand", "category")
            .prefetch_related(
                Prefetch("images", queryset=ProductImage.objects.order_by("-is_primary", "sort_order", "id"))
            )
        )
        product = qs.filter(Q(barcode__iexact=code) | Q(sku__iexact=code)).first()
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        ser = PosProductSerializer(product, context={"request": request})
        return Response({"product": ser.data})


class PosQuickProductCreateView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request):
        ser = PosQuickProductCreateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"errors": ser.errors, "detail": "Invalid product data."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        cat_name = (v.get("category") or "").strip() or "General"
        brand_name = (v.get("brand") or "").strip() or "Generic"

        category = Category.objects.filter(name__iexact=cat_name).first()
        if not category:
            category = Category.objects.create(name=cat_name)

        brand = Brand.objects.filter(name__iexact=brand_name).first()
        if not brand:
            brand = Brand.objects.create(name=brand_name)

        product = Product.objects.create(
            name=v["name"],
            description=v.get("description", ""),
            category=category,
            brand=brand,
            sku=v.get("sku", ""),
            barcode=v.get("barcode", ""),
            price=v["price"],
            stock_quantity=v.get("initialStock", 0),
            is_active=True,
        )

        out = PosProductSerializer(product, context={"request": request})
        return Response({"product": out.data}, status=status.HTTP_201_CREATED)


class PosCustomerSearchView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        qs = PosCustomer.objects.all()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q) | Q(email__icontains=q))
        ser = PosCustomerSerializer(qs[:25], many=True)
        return Response({"customers": ser.data})


class PosCustomerCreateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosCustomerCreateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"errors": ser.errors, "detail": "Invalid customer data."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        existing = PosCustomer.objects.filter(phone=v["phone"]).first()
        if existing:
            if not existing.name and v["name"]:
                existing.name = v["name"]
            if not existing.email and v.get("email"):
                existing.email = v["email"]
            existing.save(update_fields=["name", "email", "updated_at"])
            return Response({"customer": PosCustomerSerializer(existing).data}, status=status.HTTP_200_OK)

        customer = PosCustomer.objects.create(
            name=v["name"],
            phone=v["phone"],
            email=v.get("email", ""),
        )
        return Response({"customer": PosCustomerSerializer(customer).data}, status=status.HTTP_201_CREATED)


class PosInitiateStkView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosInitiateStkSerializer(data=request.data)
        if not ser.is_valid():
            return Response(
                {"errors": ser.errors, "detail": "Invalid STK request."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pos_settings = PosSettings.get_solo()
        if not pos_settings.stk_enabled:
            return Response(
                {"detail": "M-Pesa STK Push is disabled in POS settings."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_phone = ser.validated_data["phone"]
        amount = int(round(ser.validated_data["amount"]))
        reference = (ser.validated_data.get("reference") or "").strip() or f"POS-{uuid.uuid4().hex[:8].upper()}"

        try:
            normalized_phone = checkout_mpesa.normalize_phone(raw_phone)
            result = checkout_mpesa.stk_push(
                phone=normalized_phone,
                amount=amount,
                reference=reference,
            )
        except InvalidPhone as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except MpesaError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "checkoutRequestId": result["checkout_request_id"],
                "merchantRequestId": result["merchant_request_id"],
                "message": "STK push initiated. Waiting for customer confirmation.",
            }
        )


class PosCheckStkView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        checkout_id = (request.query_params.get("checkoutRequestId") or "").strip()
        if not checkout_id:
            return Response(
                {"status": "failed", "error": "Missing checkoutRequestId."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = Payment.objects.filter(checkout_request_id=checkout_id).first()
        if payment:
            if payment.status == Payment.Status.SUCCESS:
                return Response({"status": "success", "receipt": payment.mpesa_receipt_number or checkout_id})
            if payment.status in {Payment.Status.FAILED, Payment.Status.CANCELLED, Payment.Status.TIMEOUT}:
                return Response({"status": "failed", "error": payment.result_description or "M-Pesa payment failed."})

        cb = MpesaCallbackLog.objects.filter(checkout_request_id=checkout_id).order_by("-created_at").first()
        if cb and isinstance(cb.body, dict):
            stk = cb.body.get("Body", {}).get("stkCallback", {})
            code = stk.get("ResultCode")
            if code == 0:
                items = stk.get("CallbackMetadata", {}).get("Item", [])
                receipt = next((it.get("Value") for it in items if it.get("Name") == "MpesaReceiptNumber"), "")
                return Response({"status": "success", "receipt": receipt or checkout_id})
            if code is not None:
                return Response({"status": "failed", "error": stk.get("ResultDesc") or "Payment failed."})

        if request.query_params.get("fallback") == "1":
            try:
                qres = checkout_mpesa.query_status(checkout_id)
                parsed = checkout_mpesa.parse_query_result(qres)
                if parsed["result_code"] == 0:
                    return Response({"status": "success", "receipt": checkout_id})
                if parsed["result_code"] > 0:
                    return Response(
                        {"status": "failed", "error": parsed["result_description"] or "Payment failed."}
                    )
            except MpesaError:
                pass

        return Response({"status": "pending"})


class PosVerifyMpesaRefView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosVerifyMpesaRefSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"verified": False, "error": "Invalid M-Pesa reference."}, status=status.HTTP_400_BAD_REQUEST)

        ref = ser.validated_data["reference"].strip().upper()
        amount = ser.validated_data["amount"]

        if PosSale.objects.filter(payment_reference__iexact=ref).exists():
            return Response({"verified": False, "error": "This M-Pesa reference has already been used."})

        payment = Payment.objects.filter(mpesa_receipt_number__iexact=ref, status=Payment.Status.SUCCESS).first()
        if payment:
            if payment.amount < amount:
                return Response({"verified": False, "error": "M-Pesa payment amount is less than the sale total."})
            return Response({"verified": True})

        pos_settings = PosSettings.get_solo()
        if pos_settings.verification_mode == PosSettings.VerificationMode.MANUAL:
            return Response({"verified": True})

        return Response({"verified": False, "error": "M-Pesa transaction not found or not yet settled."})


class PosCompleteSaleView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request):
        ser = PosCompleteSaleSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"errors": ser.errors, "detail": "Invalid sale payload."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        pos_settings = PosSettings.get_solo()
        cashier = _get_or_create_cashier(request.user)
        cashier_name = cashier.display_name

        shift = PosShift.objects.filter(cashier=cashier, status=PosShift.Status.OPEN).first()
        if not shift:
            shift = PosShift.objects.filter(status=PosShift.Status.OPEN).first()
        if pos_settings.require_shift and not shift:
            return Response({"detail": "An open shift is required before completing sales."}, status=status.HTTP_400_BAD_REQUEST)

        customer = None
        if v.get("customerId"):
            customer = PosCustomer.objects.filter(pk=v["customerId"]).first()
        elif v.get("customer"):
            c_data = v["customer"]
            c_phone = (c_data.get("phone") or "").strip()
            c_name = (c_data.get("name") or "").strip()
            c_email = (c_data.get("email") or "").strip()
            if c_phone:
                customer = PosCustomer.objects.filter(phone=c_phone).first()
                if not customer and c_name:
                    customer = PosCustomer.objects.create(name=c_name, phone=c_phone, email=c_email)

        product_ids = [item["productId"] for item in v["items"]]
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

        for row in v["items"]:
            pid = str(row["productId"])
            product = products_map.get(pid)
            if not product or not product.is_active:
                return Response({"detail": f"Product {pid} is unavailable."}, status=status.HTTP_400_BAD_REQUEST)

            qty = row["quantity"]
            if pos_settings.stock_validation and product.stock_quantity < qty:
                return Response(
                    {"detail": f"Only {product.stock_quantity} units of {product.name} in stock."},
                    status=status.HTTP_400_BAD_REQUEST,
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

        whole_discount = v.get("wholeDiscount") or Decimal("0")
        discount_base = max(Decimal("0"), computed_subtotal - computed_item_discounts)
        if whole_discount > discount_base:
            whole_discount = discount_base
        final_total = max(Decimal("0"), discount_base - whole_discount)

        method = v["method"]
        if method == "cash":
            amount_received = v.get("amountReceived")
            if amount_received is not None and amount_received < final_total:
                return Response({"detail": "Cash received is less than total."}, status=status.HTTP_400_BAD_REQUEST)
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
            mpesa_ref = (v.get("mpesaReference") or "").strip().upper()
            mpesa_verified = True

        customer_name = customer.name if customer else ((v.get("customer") or {}).get("name") or "")
        customer_phone = customer.phone if customer else ((v.get("customer") or {}).get("phone") or "")
        customer_email = customer.email if customer else ((v.get("customer") or {}).get("email") or "")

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
            notes=v.get("notes", ""),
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
            actor=request.user,
            actor_label=cashier_name,
            note=f"POS sale {receipt_number}",
        )

        checkout_req_id = (v.get("checkoutRequestId") or "").strip()
        merchant_req_id = (v.get("merchantRequestId") or "").strip()
        raw_cb = {}
        if checkout_req_id:
            cb_log = MpesaCallbackLog.objects.filter(checkout_request_id=checkout_req_id).order_by("-created_at").first()
            if cb_log and isinstance(cb_log.body, dict):
                raw_cb = cb_log.body

        payment_fee = (
            Decimal(str(checkout_constants.mpesa_fee_for(int(final_total))))
            if payment_method_enum == Payment.Method.MPS
            else Decimal("0")
        )

        payment = Payment.objects.create(
            order=order,
            method=payment_method_enum,
            source=payment_src,
            status=Payment.Status.SUCCESS,
            phone_number=v.get("mpesaPhone") or customer_phone,
            amount=final_total,
            fee=payment_fee,
            idempotency_key=f"pos-{uuid.uuid4().hex}",
            merchant_request_id=merchant_req_id,
            checkout_request_id=checkout_req_id,
            mpesa_receipt_number=mpesa_ref,
            raw_callback=raw_cb,
            collected_by=request.user,
            settled_at=timezone.now(),
        )
        PaymentEvent.log(
            payment,
            "POS payment settled",
            detail=f"Receipt {mpesa_ref}" if mpesa_ref else f"{pos_pm} · {receipt_number}",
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
            cash_received=v.get("amountReceived"),
            change_due=v.get("change") or Decimal("0"),
            payment_reference=mpesa_ref,
            mpesa_phone=v.get("mpesaPhone") or "",
            mpesa_verified=mpesa_verified,
            notes=v.get("notes", ""),
        )

        for entry in line_entries:
            product = entry["product"]
            qty = entry["qty"]
            img_url = _safe_image_url(product, request)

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
                authorized_by=request.user,
            )
            shift.recompute_expected_cash()

        cashier.last_active_at = timezone.now()
        cashier.save(update_fields=["last_active_at", "updated_at"])

        PosAuditLog.objects.create(
            sale=sale,
            actor=request.user,
            actor_label=cashier_name,
            action="Sale completed",
            target=receipt_number,
            note=f"{sale.get_payment_method_display()} · KES {final_total}",
        )

        return Response(
            {
                "saleId": str(sale.id),
                "receipt": PosReceiptSerializer(sale).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PosTransactionsListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        from_str = request.query_params.get("from", "")
        to_str = request.query_params.get("to", "")
        search = (request.query_params.get("search") or "").strip()
        pm = request.query_params.get("paymentMethod", "")
        ps = request.query_params.get("paymentStatus", "")
        ss = request.query_params.get("saleStatus", "")
        cashier_id = request.query_params.get("cashierId", "")
        refund_status = request.query_params.get("refundStatus", "")
        sort = request.query_params.get("sort", "recent")

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = max(1, min(100, int(request.query_params.get("pageSize", 20))))
        except (TypeError, ValueError):
            page_size = 20

        qs = (
            PosSale.objects.select_related("cashier", "cashier__user", "customer", "order")
            .prefetch_related("items", "returns__items__sale_item", "audit_logs")
        )

        if from_str and to_str:
            start_dt, end_dt, _, _ = _date_bounds("custom", from_str, to_str)
            qs = qs.filter(created_at__range=(start_dt, end_dt))

        if search:
            qs = qs.filter(
                Q(receipt_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_phone__icontains=search)
                | Q(payment_reference__icontains=search)
                | Q(items__name__icontains=search)
                | Q(items__sku__icontains=search)
                | Q(items__barcode__icontains=search)
            ).distinct()

        if pm == "cash":
            qs = qs.filter(payment_method=PosSale.PaymentMethod.CASH)
        elif pm == "mpesa":
            qs = qs.filter(
                payment_method__in=[
                    PosSale.PaymentMethod.MPESA,
                    PosSale.PaymentMethod.MPESA_STK,
                    PosSale.PaymentMethod.MPESA_MANUAL,
                ]
            )
        elif pm:
            qs = qs.filter(payment_method=pm)

        if ps:
            qs = qs.filter(payment_status=ps)
        if ss:
            qs = qs.filter(sale_status=ss)
        if cashier_id:
            qs = qs.filter(cashier_id=cashier_id)
        if refund_status:
            qs = qs.filter(refund_status=refund_status)

        order_map = {
            "recent": "-created_at",
            "oldest": "created_at",
            "highest": "-total",
            "lowest": "total",
        }
        qs = qs.order_by(order_map.get(sort, "-created_at"))

        completed_statuses = [
            PosSale.SaleStatus.COMPLETED,
            PosSale.SaleStatus.PARTIALLY_REFUNDED,
            PosSale.SaleStatus.FULLY_REFUNDED,
        ]
        completed_qs = qs.filter(sale_status__in=completed_statuses)
        pending_qs = qs.filter(payment_status=PosSale.PaymentStatus.PENDING)
        failed_qs = qs.filter(sale_status__in=[PosSale.SaleStatus.FAILED, PosSale.SaleStatus.CANCELLED])
        refunded_qs = qs.filter(refunded_amount__gt=0)

        mpesa_methods = [
            PosSale.PaymentMethod.MPESA,
            PosSale.PaymentMethod.MPESA_STK,
            PosSale.PaymentMethod.MPESA_MANUAL,
        ]

        stats = {
            "completedCount": completed_qs.count(),
            "totalRevenue": float(completed_qs.aggregate(v=Sum("total"))["v"] or 0),
            "pendingAmount": float(pending_qs.aggregate(v=Sum("total"))["v"] or 0),
            "pendingCount": pending_qs.count(),
            "failedCount": failed_qs.count(),
            "refundedCount": refunded_qs.count(),
            "refundedAmount": float(refunded_qs.aggregate(v=Sum("refunded_amount"))["v"] or 0),
            "cashRevenue": float(completed_qs.filter(payment_method=PosSale.PaymentMethod.CASH).aggregate(v=Sum("total"))["v"] or 0),
            "mpesaRevenue": float(completed_qs.filter(payment_method__in=mpesa_methods).aggregate(v=Sum("total"))["v"] or 0),
        }

        series_map = defaultdict(lambda: {"revenue": Decimal("0"), "transactions": 0, "refunds": Decimal("0")})
        for s in qs:
            d = timezone.localtime(s.created_at).date().isoformat()
            if s.sale_status in completed_statuses:
                series_map[d]["revenue"] += s.total or Decimal("0")
                series_map[d]["transactions"] += 1
            if s.refunded_amount:
                series_map[d]["refunds"] += s.refunded_amount or Decimal("0")

        series = [
            {
                "date": d,
                "revenue": float(v["revenue"]),
                "transactions": v["transactions"],
                "refunds": float(v["refunds"]),
            }
            for d, v in sorted(series_map.items())
        ]

        total = qs.count()
        offset = (page - 1) * page_size
        page_items = qs[offset : offset + page_size]

        cashiers = [
            {"id": str(c.id), "name": c.display_name}
            for c in PosCashier.objects.select_related("user").all()
        ]

        return Response(
            {
                "items": PosTransactionSerializer(page_items, many=True).data,
                "total": total,
                "page": page,
                "pageSize": page_size,
                "stats": stats,
                "series": series,
                "cashiers": cashiers,
            }
        )


class PosTransactionDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, pk):
        qs = PosSale.objects.select_related("cashier", "cashier__user", "customer", "order").prefetch_related(
            "items", "returns__items__sale_item", "audit_logs"
        )
        sale = qs.filter(receipt_number__iexact=pk).first()
        if not sale:
            try:
                sale = qs.filter(pk=pk).first()
            except Exception:
                sale = None
        if not sale:
            return Response({"detail": "Transaction not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(PosTransactionSerializer(sale).data)


class PosQrLookupView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        raw = (request.query_params.get("code") or "").strip()
        if not raw:
            return Response({"detail": "Code is required."}, status=status.HTTP_400_BAD_REQUEST)

        token = raw
        if raw.startswith("{"):
            try:
                parsed = json.loads(raw)
                token = str(parsed.get("saleId") or parsed.get("ref") or parsed.get("token") or raw)
            except Exception:
                pass
        elif "receipt=" in raw:
            token = raw.split("receipt=")[-1].split("&")[0]

        sale = (
            PosSale.objects.filter(
                Q(receipt_number__iexact=token)
                | Q(order__reference__iexact=token)
                | Q(order__verify_token__iexact=token)
            ).first()
        )
        if not sale:
            try:
                sale = PosSale.objects.filter(pk=token).first()
            except Exception:
                sale = None

        if not sale:
            return Response({"detail": "Transaction not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"transactionId": str(sale.id)})


class PosReprintView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        sale = PosSale.objects.filter(receipt_number__iexact=pk).first()
        if not sale:
            try:
                sale = PosSale.objects.filter(pk=pk).first()
            except Exception:
                sale = None
        if not sale:
            return Response({"detail": "Transaction not found."}, status=status.HTTP_404_NOT_FOUND)

        PosAuditLog.objects.create(
            sale=sale,
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Receipt reprinted",
            target=sale.receipt_number,
        )
        return Response(
            {
                "receipt": sale.receipt_number,
                "url": f"/admin/pos/transactions?receipt={sale.receipt_number}",
            }
        )


class PosReturnCreateView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request, pk):
        sale = PosSale.objects.select_for_update().select_related("order", "shift", "cashier").filter(pk=pk).first()
        if not sale:
            return Response({"ok": False, "error": "Transaction not found."}, status=status.HTTP_404_NOT_FOUND)

        ser = PosCreateReturnSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid return request.", "errors": ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        sale_items = {str(it.id): it for it in sale.items.select_for_update().select_related("product")}

        computed_refund = Decimal("0")
        resolved_items = []
        for row in v["items"]:
            item_id = str(row["itemId"])
            sale_item = sale_items.get(item_id)
            if not sale_item:
                return Response({"ok": False, "error": f"Sale item {item_id} not found."}, status=status.HTTP_400_BAD_REQUEST)

            qty = row["quantity"]
            remaining = sale_item.remaining_returnable_quantity
            if qty > remaining:
                return Response(
                    {"ok": False, "error": f"Only {remaining} units of {sale_item.name} can be returned."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            computed_refund += sale_item.unit_price * qty
            resolved_items.append((sale_item, qty, row["condition"], row["restock"]))

        refund_amount = v.get("refundAmount") or computed_refund
        max_refundable = max(Decimal("0"), sale.total - sale.refunded_amount)
        if refund_amount > max_refundable:
            refund_amount = max_refundable

        pos_return = PosReturn.objects.create(
            sale=sale,
            reason=v["reason"],
            refund_amount=refund_amount,
            refund_method=v["refundMethod"],
            refund_reference=v.get("refundReference") or "",
            status=PosReturn.Status.PROCESSED,
            authorized_by=request.user,
            processed_by=request.user,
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

        sale.refunded_amount = (sale.refunded_amount or Decimal("0")) + refund_amount
        is_full = sale.refunded_amount >= sale.total
        sale.sale_status = PosSale.SaleStatus.FULLY_REFUNDED if is_full else PosSale.SaleStatus.PARTIALLY_REFUNDED
        sale.payment_status = PosSale.PaymentStatus.REFUNDED if is_full else PosSale.PaymentStatus.PARTIAL_REFUND
        sale.refund_status = PosSale.RefundStatus.PROCESSED
        sale.save(update_fields=["refunded_amount", "sale_status", "payment_status", "refund_status", "updated_at"])

        if is_full and sale.order_id:
            prev_status = sale.order.status
            sale.order.status = Order.Status.RETURNED
            sale.order.payment_status = Order.PaymentStatus.REFUNDED
            sale.order.save(update_fields=["status", "payment_status", "updated_at"])
            OrderStatusEvent.objects.create(
                order=sale.order,
                from_status=prev_status,
                to_status=Order.Status.RETURNED,
                actor=request.user,
                actor_label=_user_display(request.user),
                note=f"POS return processed ({v['reason']})",
            )

        if v["refundMethod"] == PosReturn.RefundMethod.CASH and sale.shift_id:
            PosCashMovement.objects.create(
                shift=sale.shift,
                sale=sale,
                cashier=sale.cashier,
                movement_type=PosCashMovement.MovementType.REFUND,
                amount=-refund_amount,
                reason=f"Refund {sale.receipt_number}: {v['reason'][:120]}",
                authorized_by=request.user,
            )
            sale.shift.recompute_expected_cash()

        PosAuditLog.objects.create(
            sale=sale,
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Return processed",
            target=sale.receipt_number,
            note=f"Refund KES {refund_amount} ({v['refundMethod']}) · {v['reason']}",
        )

        return Response({"ok": True})


class PosReturnApproveView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk, return_id):
        pos_return = PosReturn.objects.select_related("sale").filter(pk=return_id, sale_id=pk).first()
        if not pos_return:
            return Response({"ok": False, "error": "Return record not found."}, status=status.HTTP_404_NOT_FOUND)

        ser = PosApproveReturnSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        pos_return.status = PosReturn.Status.APPROVED
        pos_return.authorized_by = request.user
        pos_return.save(update_fields=["status", "authorized_by", "updated_at"])

        pos_return.sale.refund_status = PosSale.RefundStatus.APPROVED
        pos_return.sale.save(update_fields=["refund_status", "updated_at"])

        PosAuditLog.objects.create(
            sale=pos_return.sale,
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Return approved",
            target=pos_return.sale.receipt_number,
            note=ser.validated_data.get("note", ""),
        )
        return Response({"ok": True})


class PosRefundProcessView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk, return_id):
        pos_return = PosReturn.objects.select_related("sale").filter(pk=return_id, sale_id=pk).first()
        if not pos_return:
            return Response({"ok": False, "error": "Return record not found."}, status=status.HTTP_404_NOT_FOUND)

        ser = PosProcessRefundSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        if ser.validated_data.get("refundMethod"):
            pos_return.refund_method = ser.validated_data["refundMethod"]
        if ser.validated_data.get("refundReference"):
            pos_return.refund_reference = ser.validated_data["refundReference"]
        pos_return.status = PosReturn.Status.PROCESSED
        pos_return.processed_by = request.user
        pos_return.save(update_fields=["refund_method", "refund_reference", "status", "processed_by", "updated_at"])

        pos_return.sale.refund_status = PosSale.RefundStatus.PROCESSED
        pos_return.sale.save(update_fields=["refund_status", "updated_at"])

        PosAuditLog.objects.create(
            sale=pos_return.sale,
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Refund processed",
            target=pos_return.sale.receipt_number,
            note=f"KES {pos_return.refund_amount} via {pos_return.refund_method}",
        )
        return Response({"ok": True, "reference": pos_return.refund_reference or None})


class PosAnalyticsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        from_str = request.query_params.get("from", "")
        to_str = request.query_params.get("to", "")
        cashier_id = request.query_params.get("cashierId", "")
        pm = request.query_params.get("paymentMethod", "")
        product_id = request.query_params.get("productId", "")
        category_id = request.query_params.get("categoryId", "")

        if from_str and to_str:
            start_dt, end_dt, _, _ = _date_bounds("custom", from_str, to_str)
        else:
            start_dt, end_dt, _, _ = _date_bounds("7d")

        mpesa_methods = [
            PosSale.PaymentMethod.MPESA,
            PosSale.PaymentMethod.MPESA_STK,
            PosSale.PaymentMethod.MPESA_MANUAL,
        ]

        sales_qs = PosSale.objects.filter(created_at__range=(start_dt, end_dt)).select_related("cashier", "cashier__user")
        if cashier_id:
            sales_qs = sales_qs.filter(cashier_id=cashier_id)
        if pm == "cash":
            sales_qs = sales_qs.filter(payment_method=PosSale.PaymentMethod.CASH)
        elif pm == "mpesa":
            sales_qs = sales_qs.filter(payment_method__in=mpesa_methods)
        if product_id:
            sales_qs = sales_qs.filter(items__product_id=product_id).distinct()
        if category_id:
            sales_qs = sales_qs.filter(items__product__category_id=category_id).distinct()

        completed_statuses = [
            PosSale.SaleStatus.COMPLETED,
            PosSale.SaleStatus.PARTIALLY_REFUNDED,
            PosSale.SaleStatus.FULLY_REFUNDED,
        ]
        completed_qs = sales_qs.filter(sale_status__in=completed_statuses)

        gross_rev = completed_qs.aggregate(v=Sum("total"))["v"] or Decimal("0")
        completed_count = completed_qs.count()
        total_discounts = (
            (completed_qs.aggregate(v=Sum("item_discounts"))["v"] or Decimal("0"))
            + (completed_qs.aggregate(v=Sum("whole_discount"))["v"] or Decimal("0"))
        )
        total_refunds = sales_qs.aggregate(v=Sum("refunded_amount"))["v"] or Decimal("0")
        net_sales = max(Decimal("0"), gross_rev - total_refunds)

        items_qs = (
            PosSaleItem.objects.filter(sale__in=completed_qs)
            .select_related("sale", "product", "product__category")
            .prefetch_related("product__images")
        )
        if product_id:
            items_qs = items_qs.filter(product_id=product_id)
        if category_id:
            items_qs = items_qs.filter(product__category_id=category_id)

        total_units = items_qs.aggregate(v=Sum("quantity"))["v"] or 0
        avg_tx_val = (gross_rev / completed_count) if completed_count else Decimal("0")
        avg_items_tx = (total_units / completed_count) if completed_count else 0

        pending_qs = sales_qs.filter(payment_status=PosSale.PaymentStatus.PENDING)
        failed_qs = sales_qs.filter(sale_status=PosSale.SaleStatus.FAILED)
        cancelled_qs = sales_qs.filter(sale_status=PosSale.SaleStatus.CANCELLED)

        cash_completed = completed_qs.filter(payment_method=PosSale.PaymentMethod.CASH)
        mpesa_completed = completed_qs.filter(payment_method__in=mpesa_methods)

        cash_refunds = PosReturn.objects.filter(
            sale__in=sales_qs, status=PosReturn.Status.PROCESSED, refund_method=PosReturn.RefundMethod.CASH
        ).aggregate(v=Sum("refund_amount"))["v"] or Decimal("0")
        mpesa_refunds = PosReturn.objects.filter(
            sale__in=sales_qs, status=PosReturn.Status.PROCESSED, refund_method=PosReturn.RefundMethod.MPESA
        ).aggregate(v=Sum("refund_amount"))["v"] or Decimal("0")

        daily_rows = (
            completed_qs.annotate(period=TruncDate("created_at"))
            .values("period")
            .annotate(revenue=Sum("total"), transactions=Sum(1))
            .order_by("period")
        )
        weekly_rows = (
            completed_qs.annotate(period=TruncWeek("created_at"))
            .values("period")
            .annotate(revenue=Sum("total"), transactions=Sum(1))
            .order_by("period")
        )
        monthly_rows = (
            completed_qs.annotate(period=TruncMonth("created_at"))
            .values("period")
            .annotate(revenue=Sum("total"), transactions=Sum(1))
            .order_by("period")
        )

        def _format_trends(rows, fmt):
            out = []
            for r in rows:
                rev = r["revenue"] or Decimal("0")
                tx = int(r["transactions"] or 0)
                lbl = r["period"].strftime(fmt) if r["period"] else ""
                out.append(
                    {
                        "label": lbl,
                        "revenue": float(rev),
                        "transactions": tx,
                        "avgValue": float(rev / tx) if tx else 0,
                    }
                )
            return out

        prod_perf = defaultdict(
            lambda: {
                "productId": "",
                "name": "",
                "sku": "",
                "image": None,
                "units": 0,
                "revenue": Decimal("0"),
                "categoryId": None,
                "categoryName": None,
                "stock": None,
                "cogs": Decimal("0"),
                "hasCost": True,
            }
        )
        cat_perf = defaultdict(lambda: {"categoryId": "", "name": "Uncategorized", "units": 0, "revenue": Decimal("0"), "cogs": Decimal("0")})

        all_have_cost = True
        total_cogs = Decimal("0")
        total_item_rev = Decimal("0")

        for it in items_qs:
            pid_key = str(it.product_id or it.name)
            row = prod_perf[pid_key]
            row["productId"] = pid_key
            row["name"] = it.name
            row["sku"] = it.sku
            if not row["image"]:
                row["image"] = it.image or (_safe_image_url(it.product, request) if it.product else None) or None
            row["units"] += it.quantity
            row["revenue"] += it.subtotal or Decimal("0")
            if it.product:
                row["categoryId"] = str(it.product.category_id)
                row["categoryName"] = it.product.category.name if it.product.category_id else None
                row["stock"] = it.product.stock_quantity

            cost_unit = it.cost_price_snapshot if it.cost_price_snapshot is not None else (it.product.cost_price if it.product else None)
            if cost_unit is None:
                all_have_cost = False
                row["hasCost"] = False
            else:
                line_cogs = cost_unit * it.quantity
                row["cogs"] += line_cogs
                total_cogs += line_cogs
            total_item_rev += it.subtotal or Decimal("0")

            ckey = str(it.product.category_id) if it.product and it.product.category_id else "none"
            crow = cat_perf[ckey]
            crow["categoryId"] = ckey
            crow["name"] = it.product.category.name if it.product and it.product.category_id else "Uncategorized"
            crow["units"] += it.quantity
            crow["revenue"] += it.subtotal or Decimal("0")
            if cost_unit is not None:
                crow["cogs"] += cost_unit * it.quantity

        prod_list = [
            {
                "productId": v["productId"],
                "name": v["name"],
                "sku": v["sku"],
                "image": v["image"],
                "units": v["units"],
                "revenue": float(v["revenue"]),
                "categoryId": v["categoryId"],
                "categoryName": v["categoryName"],
                "stock": v["stock"],
            }
            for v in prod_perf.values()
        ]

        best_by_qty = sorted(prod_list, key=lambda x: x["units"], reverse=True)[:15]
        best_by_rev = sorted(prod_list, key=lambda x: x["revenue"], reverse=True)[:15]
        slow_moving = sorted(prod_list, key=lambda x: x["units"])[:15]

        low_stock_products = Product.objects.filter(
            is_active=True,
            stock_quantity__lte=F("low_stock_threshold"),
        ).select_related("category").prefetch_related("images")[:15]
        low_stock = [
            {
                "productId": str(p.id),
                "name": p.name,
                "sku": p.sku,
                "image": _safe_image_url(p, request) or None,
                "units": prod_perf.get(str(p.id), {}).get("units", 0),
                "revenue": float(prod_perf.get(str(p.id), {}).get("revenue", 0)),
                "categoryId": str(p.category_id),
                "categoryName": p.category.name if p.category_id else None,
                "stock": p.stock_quantity,
            }
            for p in low_stock_products
        ]

        categories_list = [
            {
                "categoryId": v["categoryId"],
                "name": v["name"],
                "units": v["units"],
                "revenue": float(v["revenue"]),
            }
            for v in sorted(cat_perf.values(), key=lambda x: x["revenue"], reverse=True)
        ]

        cashier_perf_map = defaultdict(
            lambda: {
                "id": "",
                "name": "",
                "revenue": Decimal("0"),
                "transactions": 0,
                "productsSold": 0,
                "discounts": Decimal("0"),
                "refunds": Decimal("0"),
            }
        )
        for s in completed_qs.prefetch_related("items"):
            ck = str(s.cashier_id or s.cashier_name or "unknown")
            row = cashier_perf_map[ck]
            row["id"] = ck
            row["name"] = s.cashier_name or "Cashier"
            row["revenue"] += s.total or Decimal("0")
            row["transactions"] += 1
            row["productsSold"] += sum(i.quantity for i in s.items.all())
            row["discounts"] += (s.item_discounts or Decimal("0")) + (s.whole_discount or Decimal("0"))
            row["refunds"] += s.refunded_amount or Decimal("0")

        cashiers_perf = [
            {
                "id": v["id"],
                "name": v["name"],
                "revenue": float(v["revenue"]),
                "transactions": v["transactions"],
                "avgValue": float(v["revenue"] / v["transactions"]) if v["transactions"] else 0,
                "productsSold": v["productsSold"],
                "discounts": float(v["discounts"]),
                "refunds": float(v["refunds"]),
            }
            for v in sorted(cashier_perf_map.values(), key=lambda x: x["revenue"], reverse=True)
        ]

        by_hour_map = defaultdict(lambda: {"revenue": Decimal("0"), "transactions": 0})
        by_day_map = defaultdict(lambda: {"revenue": Decimal("0"), "transactions": 0})
        day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

        for s in completed_qs:
            lt = timezone.localtime(s.created_at)
            by_hour_map[lt.hour]["revenue"] += s.total or Decimal("0")
            by_hour_map[lt.hour]["transactions"] += 1
            wd = lt.weekday()
            by_day_map[wd]["revenue"] += s.total or Decimal("0")
            by_day_map[wd]["transactions"] += 1

        by_hour = [
            {
                "key": h,
                "label": f"{h:02d}:00",
                "revenue": float(by_hour_map[h]["revenue"]),
                "transactions": by_hour_map[h]["transactions"],
            }
            for h in range(24)
            if by_hour_map[h]["transactions"] > 0 or (8 <= h <= 20)
        ] if completed_count else []

        by_day = [
            {
                "key": d,
                "label": day_names[d],
                "revenue": float(by_day_map[d]["revenue"]),
                "transactions": by_day_map[d]["transactions"],
            }
            for d in range(7)
        ] if completed_count else []

        profit_available = bool(completed_count > 0 and all_have_cost)
        if profit_available:
            gross_profit = total_item_rev - total_cogs
            gross_margin = float(gross_profit / total_item_rev) if total_item_rev > 0 else 0.0
            profit_by_product = [
                {
                    "productId": v["productId"],
                    "name": v["name"],
                    "revenue": float(v["revenue"]),
                    "cogs": float(v["cogs"]),
                    "profit": float(v["revenue"] - v["cogs"]),
                    "margin": float((v["revenue"] - v["cogs"]) / v["revenue"]) if v["revenue"] > 0 else 0.0,
                }
                for v in sorted(prod_perf.values(), key=lambda x: x["revenue"] - x["cogs"], reverse=True)[:15]
            ]
            profit_by_category = [
                {
                    "categoryId": v["categoryId"],
                    "name": v["name"],
                    "revenue": float(v["revenue"]),
                    "cogs": float(v["cogs"]),
                    "profit": float(v["revenue"] - v["cogs"]),
                    "margin": float((v["revenue"] - v["cogs"]) / v["revenue"]) if v["revenue"] > 0 else 0.0,
                }
                for v in sorted(cat_perf.values(), key=lambda x: x["revenue"] - x["cogs"], reverse=True)
            ]
            profitability = {
                "available": True,
                "cogs": float(total_cogs),
                "grossProfit": float(gross_profit),
                "grossMargin": gross_margin,
                "byProduct": profit_by_product,
                "byCategory": profit_by_category,
                "note": None,
            }
        else:
            profitability = {
                "available": False,
                "cogs": None,
                "grossProfit": None,
                "grossMargin": None,
                "byProduct": [],
                "byCategory": [],
                "note": "Set cost_price on catalog products to unlock POS gross profit and margin analytics.",
            }

        return Response(
            {
                "overview": {
                    "grossRevenue": float(gross_rev),
                    "completedCount": completed_count,
                    "totalProductsSold": total_units,
                    "avgTransactionValue": float(avg_tx_val),
                    "avgItemsPerTransaction": float(avg_items_tx),
                    "totalDiscounts": float(total_discounts),
                    "totalRefunds": float(total_refunds),
                    "netSales": float(net_sales),
                    "pendingAmount": float(pending_qs.aggregate(v=Sum("total"))["v"] or 0),
                    "pendingCount": pending_qs.count(),
                    "failedCount": failed_qs.count(),
                    "failedAmount": float(failed_qs.aggregate(v=Sum("total"))["v"] or 0),
                    "cancelledCount": cancelled_qs.count(),
                },
                "series": {
                    "daily": _format_trends(daily_rows, "%b %d"),
                    "weekly": _format_trends(weekly_rows, "%b %d"),
                    "monthly": _format_trends(monthly_rows, "%b %Y"),
                },
                "payment": {
                    "cash": {
                        "revenue": float(cash_completed.aggregate(v=Sum("total"))["v"] or 0),
                        "count": cash_completed.count(),
                    },
                    "mpesa": {
                        "revenue": float(mpesa_completed.aggregate(v=Sum("total"))["v"] or 0),
                        "count": mpesa_completed.count(),
                    },
                    "pending": {
                        "amount": float(pending_qs.aggregate(v=Sum("total"))["v"] or 0),
                        "count": pending_qs.count(),
                    },
                    "failed": {
                        "amount": float(failed_qs.aggregate(v=Sum("total"))["v"] or 0),
                        "count": failed_qs.count(),
                    },
                    "refunds": {
                        "cash": float(cash_refunds),
                        "mpesa": float(mpesa_refunds),
                        "total": float(cash_refunds + mpesa_refunds),
                    },
                },
                "products": {
                    "bestByQuantity": best_by_qty,
                    "bestByRevenue": best_by_rev,
                    "slowMoving": slow_moving,
                    "lowStock": low_stock,
                },
                "categories": categories_list,
                "cashiers": cashiers_perf,
                "patterns": {
                    "byHour": by_hour,
                    "byDayOfWeek": by_day,
                },
                "profitability": profitability,
                "options": {
                    "cashiers": [
                        {"id": str(c.id), "name": c.display_name}
                        for c in PosCashier.objects.select_related("user").all()
                    ],
                    "products": [
                        {"id": str(p.id), "name": p.name, "sku": p.sku}
                        for p in Product.objects.filter(is_active=True).order_by("name")[:100]
                    ],
                    "categories": [
                        {"id": str(cat.id), "name": cat.name}
                        for cat in Category.objects.filter(is_active=True).order_by("name")
                    ],
                },
            }
        )


class PosManagementView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        pos_settings = PosSettings.get_solo()
        today_start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)

        completed_statuses = [
            PosSale.SaleStatus.COMPLETED,
            PosSale.SaleStatus.PARTIALLY_REFUNDED,
            PosSale.SaleStatus.FULLY_REFUNDED,
        ]
        today_sales = PosSale.objects.filter(created_at__gte=today_start, sale_status__in=completed_statuses)
        mpesa_methods = [
            PosSale.PaymentMethod.MPESA,
            PosSale.PaymentMethod.MPESA_STK,
            PosSale.PaymentMethod.MPESA_MANUAL,
        ]

        today_stats = defaultdict(lambda: {"revenue": Decimal("0"), "count": 0})
        for s in today_sales:
            if s.cashier_id:
                today_stats[str(s.cashier_id)]["revenue"] += s.total or Decimal("0")
                today_stats[str(s.cashier_id)]["count"] += 1

        cashiers = PosCashier.objects.select_related("user").all()
        shifts = PosShift.objects.select_related("cashier", "cashier__user", "closed_by").all()[:50]
        active_shift = PosShift.objects.filter(status=PosShift.Status.OPEN).select_related("cashier", "cashier__user").first()

        if active_shift:
            movements = PosCashMovement.objects.filter(shift=active_shift).select_related("cashier", "cashier__user", "authorized_by")[:100]
            drawer_expected = active_shift.recompute_expected_cash(save=False)
            drawer_status = "open"
        else:
            movements = PosCashMovement.objects.select_related("cashier", "cashier__user", "authorized_by").all()[:50]
            drawer_expected = Decimal("0")
            drawer_status = "closed"

        pending_count = PosSale.objects.filter(payment_status=PosSale.PaymentStatus.PENDING).count()
        failed_count = PosSale.objects.filter(payment_status=PosSale.PaymentStatus.FAILED).count()

        scanners = pos_settings.scanners if isinstance(pos_settings.scanners, list) else []
        devices_total = len(scanners) + 1
        devices_online = sum(1 for sc in scanners if sc.get("connected")) + (1 if pos_settings.printer_name else 0)

        existing_cashier_user_ids = list(PosCashier.objects.values_list("user_id", flat=True))
        available_users = [
            {
                "id": str(u.pk),
                "name": _user_display(u),
                "email": getattr(u, "email", "") or "",
            }
            for u in User.objects.filter(is_active=True, is_staff=True).exclude(pk__in=existing_cashier_user_ids)[:100]
        ]

        audit_rows = PosAuditLog.objects.select_related("actor").all()[:50]

        return Response(
            {
                "overview": {
                    "activeCashiers": PosCashier.objects.filter(active=True).count(),
                    "openShifts": PosShift.objects.filter(status=PosShift.Status.OPEN).count(),
                    "drawerExpected": float(drawer_expected),
                    "drawerStatus": drawer_status,
                    "cashToday": float(today_sales.filter(payment_method=PosSale.PaymentMethod.CASH).aggregate(v=Sum("total"))["v"] or 0),
                    "mpesaToday": float(today_sales.filter(payment_method__in=mpesa_methods).aggregate(v=Sum("total"))["v"] or 0),
                    "pendingPayments": pending_count,
                    "devicesOnline": devices_online,
                    "devicesTotal": devices_total,
                    "printerStatus": "ok" if pos_settings.printer_name else "unknown",
                },
                "cashiers": PosCashierSerializer(cashiers, many=True, context={"today_stats": today_stats}).data,
                "shifts": PosShiftSerializer(shifts, many=True).data,
                "activeShift": PosShiftSerializer(active_shift).data if active_shift else None,
                "movements": PosCashMovementSerializer(movements, many=True).data,
                "device": PosDeviceSettingsSerializer(pos_settings).data,
                "payment": PosPaymentSettingsSerializer(
                    pos_settings,
                    context={"pending_count": pending_count, "failed_count": failed_count},
                ).data,
                "receipt": PosReceiptSettingsSerializer(pos_settings).data,
                "preferences": PosPreferencesSerializer(pos_settings).data,
                "audit": PosAuditEntrySerializer(audit_rows, many=True).data,
                "options": {
                    "availableUsers": available_users,
                },
            }
        )


class PosCashierCreateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosCashierCreateSerializer(data=request.data)
        if not ser.is_valid():
            msg = next(iter(ser.errors.values()))[0] if ser.errors else "Invalid cashier data."
            return Response({"ok": False, "error": str(msg)}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        perms = v.get("permissions") or {}
        cashier = PosCashier.objects.create(
            user=v["userId"],
            role=v["role"],
            discount_limit=v.get("discountLimit"),
            can_apply_discounts=bool(perms.get("discounts", False)),
            can_process_refunds=bool(perms.get("refunds", False)),
            can_process_returns=bool(perms.get("returns", False)),
            can_manage_cash_drawer=bool(perms.get("cashDrawer", False)),
            can_void_transactions=bool(perms.get("voidTransactions", False)),
        )
        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Cashier added",
            target=cashier.display_name,
            note=cashier.get_role_display(),
        )
        return Response({"ok": True, "cashier": PosCashierSerializer(cashier).data}, status=status.HTTP_201_CREATED)


class PosCashierUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        cashier = PosCashier.objects.select_related("user").filter(pk=pk).first()
        if not cashier:
            return Response({"ok": False, "error": "Cashier not found."}, status=status.HTTP_404_NOT_FOUND)

        ser = PosCashierUpdateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid update payload."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        if "role" in v:
            cashier.role = v["role"]
        if "active" in v:
            cashier.active = v["active"]
        if "discountLimit" in v:
            cashier.discount_limit = v["discountLimit"]
        if "permissions" in v:
            _apply_cashier_permissions(cashier, v["permissions"])
        cashier.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Cashier updated",
            target=cashier.display_name,
        )
        return Response({"ok": True})


class PosShiftOpenView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request):
        ser = PosOpenShiftSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid shift payload."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        cashier = PosCashier.objects.select_related("user").filter(pk=v["cashierId"], active=True).first()
        if not cashier:
            return Response({"ok": False, "error": "Active cashier not found."}, status=status.HTTP_404_NOT_FOUND)

        if PosShift.objects.filter(cashier=cashier, status=PosShift.Status.OPEN).exists():
            return Response({"ok": False, "error": "This cashier already has an open shift."}, status=status.HTTP_400_BAD_REQUEST)

        opening_bal = v["openingBalance"]
        shift = PosShift.objects.create(
            cashier=cashier,
            terminal=v.get("terminal") or "POS Terminal 1",
            status=PosShift.Status.OPEN,
            opening_balance=opening_bal,
            expected_cash=opening_bal,
            opened_by=request.user,
        )
        PosCashMovement.objects.create(
            shift=shift,
            cashier=cashier,
            movement_type=PosCashMovement.MovementType.OPENING,
            amount=Decimal("0"),
            reason=f"Opening float KES {opening_bal}",
            authorized_by=request.user,
        )
        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Shift opened",
            target=cashier.display_name,
            note=f"Opening float KES {opening_bal}",
        )
        return Response({"ok": True, "shift": PosShiftSerializer(shift).data}, status=status.HTTP_201_CREATED)


class PosShiftCloseView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request, pk):
        shift = PosShift.objects.select_for_update().select_related("cashier", "cashier__user").filter(pk=pk).first()
        if not shift:
            return Response({"ok": False, "error": "Shift not found."}, status=status.HTTP_404_NOT_FOUND)
        if shift.status == PosShift.Status.CLOSED:
            return Response({"ok": False, "error": "Shift is already closed."}, status=status.HTTP_400_BAD_REQUEST)

        ser = PosCloseShiftSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid closing balance."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        expected = shift.recompute_expected_cash(save=False)
        counted = v["closingBalance"]

        shift.expected_cash = expected
        shift.closing_balance = counted
        shift.difference = counted - expected
        shift.notes = (v.get("notes") or "").strip()
        shift.status = PosShift.Status.CLOSED
        shift.closed_at = timezone.now()
        shift.closed_by = request.user
        shift.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Shift closed",
            target=shift.cashier.display_name,
            note=f"Expected KES {expected}, counted KES {counted}, diff KES {shift.difference}",
        )
        return Response({"ok": True})


class PosCashMovementCreateView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request):
        ser = PosCashMovementCreateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid cash movement."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        shift = PosShift.objects.select_for_update().filter(status=PosShift.Status.OPEN).first()
        cashier = _get_or_create_cashier(request.user)
        signed_amount = -v["amount"] if v["type"] == "withdrawal" else v["amount"]

        PosCashMovement.objects.create(
            shift=shift,
            cashier=cashier,
            movement_type=v["type"],
            amount=signed_amount,
            reason=v["reason"],
            authorized_by=request.user,
        )
        if shift:
            shift.recompute_expected_cash()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action=f"Cash {v['type']}",
            target=cashier.display_name,
            note=f"KES {signed_amount} · {v['reason']}",
        )
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class PosDeviceUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosDeviceSettingsUpdateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid device settings."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        pos_settings = PosSettings.get_solo()
        if "printerName" in v:
            pos_settings.printer_name = v["printerName"] or ""
        if "paperSize" in v:
            pos_settings.paper_size = v["paperSize"]
        if "labelWidth" in v:
            pos_settings.label_width = v["labelWidth"]
        if "labelHeight" in v:
            pos_settings.label_height = v["labelHeight"]
        if "printReceipts" in v:
            pos_settings.print_receipts = v["printReceipts"]
        if "printQrOnReceipt" in v:
            pos_settings.print_qr_on_receipt = v["printQrOnReceipt"]
        if "autoPrint" in v:
            pos_settings.auto_print = v["autoPrint"]
        if "scanners" in v:
            pos_settings.scanners = v["scanners"]
        pos_settings.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Device settings updated",
        )
        return Response({"ok": True})


class PosTestPrintView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        printer = (request.data.get("printerName") or "").strip() or "Default printer"
        paper = (request.data.get("paperSize") or "80mm").strip()
        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Test print triggered",
            target=printer,
            note=f"Paper {paper}",
        )
        return Response({"ok": True, "message": f"Test print queued for {printer} ({paper})."})


class PosPaymentUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosPaymentSettingsUpdateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid payment settings."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        pos_settings = PosSettings.get_solo()
        if "cashEnabled" in v:
            pos_settings.cash_enabled = v["cashEnabled"]
        if "stkEnabled" in v:
            pos_settings.stk_enabled = v["stkEnabled"]
        if "tillEnabled" in v:
            pos_settings.till_enabled = v["tillEnabled"]
        if "paybillEnabled" in v:
            pos_settings.paybill_enabled = v["paybillEnabled"]
        if "tillNumber" in v:
            pos_settings.till_number = v["tillNumber"] or ""
        if "paybillNumber" in v:
            pos_settings.paybill_number = v["paybillNumber"] or ""
        if "paybillAccount" in v:
            pos_settings.paybill_account = v["paybillAccount"] or ""
        if "verificationMode" in v:
            pos_settings.verification_mode = v["verificationMode"]
        pos_settings.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Payment settings updated",
        )
        return Response({"ok": True})


class PosReceiptUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosReceiptSettingsUpdateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid receipt settings."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        pos_settings = PosSettings.get_solo()
        if "header" in v:
            pos_settings.receipt_header = v["header"]
        if "footer" in v:
            pos_settings.receipt_footer = v["footer"]
        if "showQr" in v:
            pos_settings.show_qr = v["showQr"]
        if "showCustomer" in v:
            pos_settings.show_customer = v["showCustomer"]
        if "showCashier" in v:
            pos_settings.show_cashier = v["showCashier"]
        if "whatsappShare" in v:
            pos_settings.whatsapp_share = v["whatsappShare"]
        if "shopName" in v:
            pos_settings.shop_name = v["shopName"]
        if "shopPhone" in v:
            pos_settings.shop_phone = v["shopPhone"]
        if "shopAddress" in v:
            pos_settings.shop_address = v["shopAddress"]
        if "shopEmail" in v:
            pos_settings.shop_email = v["shopEmail"]
        pos_settings.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="Receipt settings updated",
        )
        return Response({"ok": True})


class PosPreferencesUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        ser = PosPreferencesUpdateSerializer(data=request.data)
        if not ser.is_valid():
            return Response({"ok": False, "error": "Invalid preferences."}, status=status.HTTP_400_BAD_REQUEST)

        v = ser.validated_data
        pos_settings = PosSettings.get_solo()
        if "currency" in v:
            pos_settings.currency = v["currency"]
        if "defaultPaymentMethod" in v:
            pos_settings.default_payment_method = v["defaultPaymentMethod"]
        if "discountLimit" in v:
            pos_settings.discount_limit = v["discountLimit"]
        if "stockValidation" in v:
            pos_settings.stock_validation = v["stockValidation"]
        if "lowStockWarnings" in v:
            pos_settings.low_stock_warnings = v["lowStockWarnings"]
        if "requireShift" in v:
            pos_settings.require_shift = v["requireShift"]
        if "receiptPrefix" in v:
            pos_settings.receipt_prefix = v["receiptPrefix"]
        if "pendingTimeout" in v:
            pos_settings.pending_timeout_minutes = v["pendingTimeout"]
        pos_settings.save()

        PosAuditLog.objects.create(
            actor=request.user,
            actor_label=_user_display(request.user),
            action="POS preferences updated",
        )
        return Response({"ok": True})