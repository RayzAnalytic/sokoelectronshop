from __future__ import annotations

import logging
import uuid
from decimal import Decimal
from urllib.parse import quote

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from checkout import mpesa
from checkout.exceptions import InvalidPhone, MpesaError
from checkout.models import Order, Payment
from checkout.services import transition_payment

from .models import (
    WhatsAppContact,
    WhatsAppConversation,
    WhatsAppNotification,
    WhatsAppOrder,
)

logger = logging.getLogger("whatsapp")


def frontend_register_url(phone_digits: str = "", email: str = "") -> str:
    base = (getattr(settings, "FRONTEND_URL", "") or "http://localhost:3000").rstrip("/")
    params = ["next=/pages/account/orders"]
    if phone_digits:
        params.append(f"phone={quote(phone_digits)}")
    if email:
        params.append(f"email={quote(email)}")
    return f"{base}/auth/register?{'&'.join(params)}"


def frontend_login_url(phone_digits: str = "", email: str = "") -> str:
    base = (getattr(settings, "FRONTEND_URL", "") or "http://localhost:3000").rstrip("/")
    params = ["next=/pages/account/orders"]
    if phone_digits:
        params.append(f"phone={quote(phone_digits)}")
    if email:
        params.append(f"email={quote(email)}")
    return f"{base}/auth/login?{'&'.join(params)}"


def frontend_orders_url() -> str:
    base = (getattr(settings, "FRONTEND_URL", "") or "http://localhost:3000").rstrip("/")
    return f"{base}/pages/account/orders"


def resolve_user_for_contact(contact: WhatsAppContact | None, order: Order | None = None):
    if order and order.user_id:
        return order.user
    if contact and contact.user_id:
        return contact.user

    from django.contrib.auth import get_user_model
    User = get_user_model()

    raw_phone = (
        (contact.wa_id if contact else "")
        or (getattr(order, "contact_phone", "") if order else "")
    )
    digits = "".join(c for c in str(raw_phone) if c.isdigit())
    user = None
    if len(digits) >= 9:
        user = User.objects.filter(phone__endswith=digits[-9:]).order_by("id").first()
    if user is None and contact and contact.email:
        user = User.objects.filter(email__iexact=contact.email).order_by("id").first()
    if user is None and order and getattr(order, "contact_email", ""):
        user = User.objects.filter(email__iexact=order.contact_email).order_by("id").first()

    if user is not None:
        if contact and not contact.user_id:
            contact.user = user
            contact.is_verified = True
            contact.save(update_fields=["user", "is_verified", "updated_at"])
        if order and not order.user_id:
            order.user = user
            order.save(update_fields=["user"])
    return user


def _send_bot_message(
    conv: WhatsAppConversation,
    *,
    msg_type: str = "text",
    body: str = "",
    interactive_buttons: list[dict] | None = None,
) -> None:
    from .tasks import _send_via_meta

    _send_via_meta(
        contact=conv.contact,
        conv=conv,
        msg_type=msg_type,
        body=body,
        interactive_buttons=interactive_buttons,
    )


def format_order_summary(wa_order: WhatsAppOrder) -> str:
    lines = []
    for it in (wa_order.items or [])[:8]:
        name = it.get("name") or "Item"
        qty = int(it.get("qty") or 1)
        price = Decimal(str(it.get("price") or "0"))
        lines.append(f"• {name} x{qty} — KES {price * qty:,.0f}")
    items_block = "\n".join(lines) if lines else "• Cart items"
    return (
        f"🛒 *Order {wa_order.order_number}*\n"
        f"{items_block}\n\n"
        f"*Total:* KES {Decimal(str(wa_order.total or 0)):,.0f}\n\n"
        "How would you like to pay?"
    )


def start_whatsapp_checkout(conv: WhatsAppConversation, wa_order: WhatsAppOrder) -> None:
    conv.notes = f"wa_checkout:choose_payment:{wa_order.order_number}"
    conv.save(update_fields=["notes", "updated_at"])

    _send_bot_message(
        conv,
        msg_type="interactive",
        body=format_order_summary(wa_order),
        interactive_buttons=[
            {"id": f"wa_pay_now:{wa_order.order_number}", "label": "Pay Now (M-Pesa)"},
            {"id": f"wa_pay_cod:{wa_order.order_number}", "label": "Pay on Delivery"},
        ],
    )


def _prompt_for_mpesa_phone(conv: WhatsAppConversation, wa_order: WhatsAppOrder) -> None:
    conv.notes = f"wa_checkout:ask_phone:{wa_order.order_number}"
    conv.save(update_fields=["notes", "updated_at"])
    wa_digits = "".join(c for c in (conv.contact.wa_id or "") if c.isdigit())
    _send_bot_message(
        conv,
        msg_type="interactive",
        body=(
            f"📱 *M-Pesa Payment for {wa_order.order_number}*\n"
            f"Amount: *KES {Decimal(str(wa_order.total or 0)):,.0f}*\n\n"
            "Reply with the M-Pesa phone number to receive the STK Push "
            "(e.g. `0712345678`), or tap below to use your WhatsApp number."
        ),
        interactive_buttons=[
            {"id": f"wa_use_my_num:{wa_order.order_number}", "label": f"Use {wa_digits[-9:]}"[:20]},
            {"id": f"wa_pay_cod:{wa_order.order_number}", "label": "Pay on Delivery"},
        ],
    )


def _complete_pay_on_delivery(conv: WhatsAppConversation, wa_order: WhatsAppOrder) -> None:
    from .signals import _mirror_whatsapp_to_checkout

    with transaction.atomic():
        wa_order.payment_method = "COD"
        wa_order.status = "CONFIRMED"
        wa_order.save(update_fields=["payment_method", "status", "updated_at"])
        _mirror_whatsapp_to_checkout(wa_order)

        if wa_order.checkout_order_id:
            Order.objects.filter(pk=wa_order.checkout_order_id).update(
                payment_method=Order.PaymentMethod.COD,
                status=Order.Status.CONFIRMED,
                payment_status=Order.PaymentStatus.UNPAID,
            )

    conv.notes = ""
    conv.save(update_fields=["notes", "updated_at"])

    existing_user = resolve_user_for_contact(conv.contact, wa_order.checkout_order)
    if existing_user:
        account_link = frontend_login_url(conv.contact.wa_id, existing_user.email or conv.contact.email)
        link_label = "Log in to your account to view and track this order:"
    else:
        account_link = frontend_register_url(conv.contact.wa_id, conv.contact.email)
        link_label = "Create your website account to view and track this order:"

    _send_bot_message(
        conv,
        msg_type="text",
        body=(
            f"✅ *Order {wa_order.order_number} Confirmed!*\n"
            f"Payment Method: *Pay on Delivery* (Payment Pending)\n"
            f"Total: *KES {Decimal(str(wa_order.total or 0)):,.0f}*\n\n"
            f"{link_label}\n{account_link}"
        ),
    )


def _trigger_stk_for_whatsapp_order(
    conv: WhatsAppConversation, wa_order: WhatsAppOrder, raw_phone: str
) -> bool:
    from .signals import _mirror_whatsapp_to_checkout

    try:
        normalized_phone = mpesa.normalize_phone(raw_phone)
    except InvalidPhone:
        _send_bot_message(
            conv,
            msg_type="interactive",
            body=(
                "That phone number doesn't look like a valid Kenyan M-Pesa number.\n"
                "Please reply with a valid Safaricom/M-Pesa number (e.g. `0712345678` or `254712345678`), "
                "or switch to Pay on Delivery."
            ),
            interactive_buttons=[
                {"id": f"wa_use_my_num:{wa_order.order_number}", "label": "Use WhatsApp Number"},
                {"id": f"wa_pay_cod:{wa_order.order_number}", "label": "Pay on Delivery"},
            ],
        )
        return True

    _mirror_whatsapp_to_checkout(wa_order)
    wa_order.refresh_from_db()
    order = wa_order.checkout_order
    if order is None:
        order = Order.objects.filter(reference=wa_order.order_number).first()

    if order is None:
        _send_bot_message(
            conv,
            msg_type="text",
            body="Sorry, we couldn't initialize checkout for this order. A support agent will assist you shortly.",
        )
        return True

    if order.contact_phone != normalized_phone and not order.contact_phone:
        order.contact_phone = normalized_phone
        order.save(update_fields=["contact_phone"])

    amount = max(1, int(Decimal(str(order.total or wa_order.total or 0))))
    idem = f"wa-stk-{wa_order.order_number}-{uuid.uuid4().hex[:8]}"

    payment = Payment.objects.create(
        order=order,
        method=Payment.Method.MPS,
        source=Payment.Source.STK,
        status=Payment.Status.PENDING,
        amount=Decimal(str(amount)),
        phone_number=normalized_phone,
        idempotency_key=idem,
    )

    try:
        result = mpesa.stk_push(
            phone=normalized_phone,
            amount=amount,
            reference=order.reference,
        )
    except MpesaError as exc:
        transition_payment(
            payment,
            Payment.Status.FAILED,
            result_description=str(exc),
        )
        _send_bot_message(
            conv,
            msg_type="interactive",
            body=(
                f"⚠️ Could not send M-Pesa prompt to {normalized_phone}: {exc}\n\n"
                "Reply with another M-Pesa number to try again, or choose Pay on Delivery."
            ),
            interactive_buttons=[
                {"id": f"wa_pay_now:{wa_order.order_number}", "label": "Retry M-Pesa"},
                {"id": f"wa_pay_cod:{wa_order.order_number}", "label": "Pay on Delivery"},
            ],
        )
        return True

    transition_payment(
        payment,
        Payment.Status.PROCESSING,
        merchant_request_id=result.get("merchant_request_id", ""),
        checkout_request_id=result.get("checkout_request_id", ""),
    )

    wa_order.payment_method = "MPESA"
    wa_order.save(update_fields=["payment_method", "updated_at"])

    conv.notes = ""
    conv.save(update_fields=["notes", "updated_at"])

    _send_bot_message(
        conv,
        msg_type="text",
        body=(
            f"📲 *M-Pesa STK Push sent to {normalized_phone}*\n"
            f"Order: *{wa_order.order_number}*\n"
            f"Amount: *KES {amount:,}*\n\n"
            "Please enter your M-Pesa PIN on your phone. "
            "You'll receive your confirmation and website link as soon as payment completes."
        ),
    )
    return True


def handle_whatsapp_checkout_reply(
    conv: WhatsAppConversation, inbound_body: str, button_id: str = ""
) -> bool:
    """
    Handles WhatsApp interactive checkout replies (`Pay Now`, `Pay on Delivery`,
    `Use My Number`, or phone number entry). Returns True if handled.
    """
    btn = (button_id or "").strip()
    text = (inbound_body or "").strip()
    text_lower = text.lower()
    notes = (conv.notes or "").strip()

    # 1. Direct interactive button clicks
    if btn.startswith("wa_pay_now:"):
        order_num = btn.split(":", 1)[1].strip()
        wa_order = WhatsAppOrder.objects.filter(order_number=order_num, contact=conv.contact).first()
        if wa_order:
            _prompt_for_mpesa_phone(conv, wa_order)
            return True

    if btn.startswith("wa_pay_cod:"):
        order_num = btn.split(":", 1)[1].strip()
        wa_order = WhatsAppOrder.objects.filter(order_number=order_num, contact=conv.contact).first()
        if wa_order:
            _complete_pay_on_delivery(conv, wa_order)
            return True

    if btn.startswith("wa_use_my_num:"):
        order_num = btn.split(":", 1)[1].strip()
        wa_order = WhatsAppOrder.objects.filter(order_number=order_num, contact=conv.contact).first()
        if wa_order:
            return _trigger_stk_for_whatsapp_order(conv, wa_order, conv.contact.wa_id)

    # 2. Conversation state-based replies
    if notes.startswith("wa_checkout:choose_payment:"):
        order_num = notes.split(":", 2)[2].strip()
        wa_order = WhatsAppOrder.objects.filter(order_number=order_num, contact=conv.contact).first()
        if not wa_order:
            conv.notes = ""
            conv.save(update_fields=["notes", "updated_at"])
            return False

        if any(k in text_lower for k in ("pay now", "mpesa", "m-pesa", "1")):
            _prompt_for_mpesa_phone(conv, wa_order)
            return True
        if any(k in text_lower for k in ("delivery", "cod", "cash", "later", "2")):
            _complete_pay_on_delivery(conv, wa_order)
            return True
        return False

    if notes.startswith("wa_checkout:ask_phone:"):
        order_num = notes.split(":", 2)[2].strip()
        wa_order = WhatsAppOrder.objects.filter(order_number=order_num, contact=conv.contact).first()
        if not wa_order:
            conv.notes = ""
            conv.save(update_fields=["notes", "updated_at"])
            return False

        if any(k in text_lower for k in ("delivery", "cod", "cancel")):
            _complete_pay_on_delivery(conv, wa_order)
            return True

        digits = "".join(c for c in text if c.isdigit())
        if len(digits) >= 9:
            return _trigger_stk_for_whatsapp_order(conv, wa_order, text)

        _send_bot_message(
            conv,
            msg_type="interactive",
            body="Please enter a valid M-Pesa phone number (e.g. `0712345678`), or tap below:",
            interactive_buttons=[
                {"id": f"wa_use_my_num:{wa_order.order_number}", "label": "Use WhatsApp Number"},
                {"id": f"wa_pay_cod:{wa_order.order_number}", "label": "Pay on Delivery"},
            ],
        )
        return True

    return False
