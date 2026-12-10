from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from catalog.models import Brand, Category, Product
from checkout.models import Order, Payment
from checkout.services import claim_guest_orders
from dashboard.whatsapp.models import (
    WhatsAppAccount,
    WhatsAppCartSession,
    WhatsAppContact,
    WhatsAppOrder,
    WhatsAppWebhookEvent,
)
from dashboard.whatsapp.tasks import process_whatsapp_event

User = get_user_model()


@override_settings(WHATSAPP_ENABLED=True, WHATSAPP_DRY_RUN=True, FRONTEND_URL="https://sokoelectronshop.vercel.app")
class WhatsAppCheckoutFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.brand = Brand.objects.create(name="TestBrand")
        self.category = Category.objects.create(name="TestCat")
        self.product = Product.objects.create(
            name="Samsung Buds",
            brand=self.brand,
            category=self.category,
            price=Decimal("2500.00"),
            stock_quantity=10,
        )
        acc = WhatsAppAccount.get_solo()
        acc.is_active = True
        acc.connection_state = "connected"
        acc.phone_number_id = "999888777"
        acc.display_phone = "254700112233"
        acc.save()

    def _inbound_event(self, message_payload: dict, wa_id: str = "254711223344"):
        payload = {
            "entry": [
                {
                    "changes": [
                        {
                            "field": "messages",
                            "value": {
                                "contacts": [{"wa_id": wa_id, "profile": {"name": "Jane Buyer"}}],
                                "messages": [message_payload],
                            },
                        }
                    ]
                }
            ]
        }
        return WhatsAppWebhookEvent.objects.create(type="messages", payload=payload)

    def test_whatsapp_cart_pay_now_stk_callback_register_and_claim(self):
        sent_payloads = []

        def fake_meta_post(path, payload):
            sent_payloads.append(payload)
            return {"messages": [{"id": f"wamid.test.{len(sent_payloads)}"}]}

        with (
            patch("dashboard.whatsapp.tasks._meta_post", side_effect=fake_meta_post),
            patch("checkout.mpesa.stk_push", return_value={"merchant_request_id": "mri_1", "checkout_request_id": "ws_CO_TEST_123"}) as mock_stk,
            self.captureOnCommitCallbacks(execute=True),
        ):
            # 1. Customer submits WhatsApp catalog cart
            ev1 = self._inbound_event({
                "id": "wamid.in.1",
                "from": "254711223344",
                "timestamp": "1700000000",
                "type": "order",
                "order": {
                    "product_items": [
                        {"product_retailer_id": "Samsung Buds", "quantity": 1, "item_price": "2500", "currency": "KES"}
                    ]
                },
            })
            process_whatsapp_event(ev1.pk)

            wa_order = WhatsAppOrder.objects.get(contact_wa_id="254711223344")
            self.assertEqual(wa_order.status, "PENDING")
            self.assertTrue(any(p.get("type") == "interactive" for p in sent_payloads))
            buttons = sent_payloads[-1]["interactive"]["action"]["buttons"]
            btn_ids = [b["reply"]["id"] for b in buttons]
            self.assertIn(f"wa_pay_now:{wa_order.order_number}", btn_ids)
            self.assertIn(f"wa_pay_cod:{wa_order.order_number}", btn_ids)

            # 2. Customer clicks Pay Now (M-Pesa)
            ev2 = self._inbound_event({
                "id": "wamid.in.2",
                "from": "254711223344",
                "timestamp": "1700000005",
                "type": "interactive",
                "interactive": {
                    "type": "button_reply",
                    "button_reply": {"id": f"wa_pay_now:{wa_order.order_number}", "title": "Pay Now (M-Pesa)"},
                },
            })
            process_whatsapp_event(ev2.pk)
            self.assertIn("M-Pesa", sent_payloads[-1]["interactive"]["body"]["text"])

            # 3. Customer enters M-Pesa phone number -> triggers checkout STK push
            ev3 = self._inbound_event({
                "id": "wamid.in.3",
                "from": "254711223344",
                "timestamp": "1700000010",
                "type": "text",
                "text": {"body": "0711223344"},
            })
            process_whatsapp_event(ev3.pk)
            mock_stk.assert_called_once()
            self.assertEqual(mock_stk.call_args.kwargs["phone"], "254711223344")
            self.assertEqual(mock_stk.call_args.kwargs["amount"], 2500)

            payment = Payment.objects.get(checkout_request_id="ws_CO_TEST_123")
            self.assertEqual(payment.status, Payment.Status.PROCESSING)

            # 4. Daraja M-Pesa Callback confirms PIN entry -> WhatsApp receives confirmation + register link
            cb_resp = self.client.post(
                "/api/v1/checkout/mpesa/callback/",
                data={
                    "Body": {
                        "stkCallback": {
                            "MerchantRequestID": "mri_1",
                            "CheckoutRequestID": "ws_CO_TEST_123",
                            "ResultCode": 0,
                            "ResultDesc": "The service request is processed successfully.",
                            "CallbackMetadata": {
                                "Item": [
                                    {"Name": "Amount", "Value": 2500},
                                    {"Name": "MpesaReceiptNumber", "Value": "TESTREC99"},
                                    {"Name": "PhoneNumber", "Value": 254711223344},
                                ]
                            },
                        }
                    }
                },
                format="json",
            )
            self.assertEqual(cb_resp.status_code, 200)

        wa_order.refresh_from_db()
        order = Order.objects.get(pk=wa_order.checkout_order_id)
        self.assertEqual(wa_order.status, "PAID")
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)

        last_text = sent_payloads[-1]["text"]["body"]
        self.assertIn("Payment Confirmed", last_text)
        self.assertIn("TESTREC99", last_text)
        self.assertIn("https://sokoelectronshop.vercel.app/auth/register?", last_text)
        self.assertIn("phone=254711223344", last_text)

        # 5. Customer registers on website -> claim_guest_orders links order & WhatsAppContact
        user = User.objects.create_user(
            email="jane@example.com",
            password="StrongPassword123!",
            first_name="Jane",
            last_name="Buyer",
            phone="0711223344",
        )
        claimed = claim_guest_orders(user)
        self.assertGreaterEqual(claimed, 1)
        order.refresh_from_db()
        self.assertEqual(order.user_id, user.id)
        contact = WhatsAppContact.objects.get(wa_id="254711223344")
        self.assertEqual(contact.user_id, user.id)

    def test_whatsapp_pay_on_delivery_stays_unpaid(self):
        sent_payloads = []

        def fake_meta_post(path, payload):
            sent_payloads.append(payload)
            return {"messages": [{"id": f"wamid.test.{len(sent_payloads)}"}]}

        with (
            patch("dashboard.whatsapp.tasks._meta_post", side_effect=fake_meta_post),
            self.captureOnCommitCallbacks(execute=True),
        ):
            ev1 = self._inbound_event({
                "id": "wamid.in.cod.1",
                "from": "254722334455",
                "timestamp": "1700000020",
                "type": "order",
                "order": {
                    "product_items": [
                        {"product_retailer_id": "Samsung Buds", "quantity": 1, "item_price": "2500", "currency": "KES"}
                    ]
                },
            }, wa_id="254722334455")
            process_whatsapp_event(ev1.pk)
            wa_order = WhatsAppOrder.objects.get(contact_wa_id="254722334455")

            ev2 = self._inbound_event({
                "id": "wamid.in.cod.2",
                "from": "254722334455",
                "timestamp": "1700000025",
                "type": "interactive",
                "interactive": {
                    "type": "button_reply",
                    "button_reply": {"id": f"wa_pay_cod:{wa_order.order_number}", "title": "Pay on Delivery"},
                },
            }, wa_id="254722334455")
            process_whatsapp_event(ev2.pk)

        wa_order.refresh_from_db()
        order = Order.objects.get(pk=wa_order.checkout_order_id)
        self.assertEqual(wa_order.status, "CONFIRMED")
        self.assertEqual(wa_order.payment_method, "COD")
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(order.payment_method, Order.PaymentMethod.COD)
        self.assertEqual(order.payment_status, Order.PaymentStatus.UNPAID)
        self.assertIn("Pay on Delivery", sent_payloads[-1]["text"]["body"])

    def test_cart_handoff_and_session_endpoint(self):
        user = User.objects.create_user(
            email="cartuser@example.com",
            password="StrongPassword123!",
            first_name="Cart",
            last_name="User",
            phone="0733445566",
        )
        self.client.force_authenticate(user=user)
        sent_payloads = []

        def fake_meta_post(path, payload):
            sent_payloads.append(payload)
            return {"messages": [{"id": f"wamid.handoff.{len(sent_payloads)}"}]}

        with patch("dashboard.whatsapp.tasks._meta_post", side_effect=fake_meta_post):
            res = self.client.post(
                "/api/v1/whatsapp/cart-handoff/",
                data={
                    "items": [{"productId": self.product.id, "quantity": 2}],
                    "delivery": "standard",
                    "notes": "Call on arrival",
                },
                format="json",
            )
            self.assertEqual(res.status_code, 200)
            body = res.json()
            self.assertEqual(body["status"], "sent")
            token = body["session_token"]
            self.assertTrue(WhatsAppCartSession.objects.filter(token=token).exists())

            sess_res = self.client.get(f"/api/v1/whatsapp/sessions/{token}/")
            self.assertEqual(sess_res.status_code, 200)
            self.assertEqual(sess_res.json()["status"], "SENT")
            self.assertEqual(len(sess_res.json()["cart_snapshot"]["items"]), 1)

    def test_existing_user_gets_login_link_on_pay_now(self):
        User.objects.create_user(
            email="existing@example.com",
            password="StrongPassword123!",
            first_name="Existing",
            last_name="Buyer",
            phone="0744556677",
        )
        sent_payloads = []

        def fake_meta_post(path, payload):
            sent_payloads.append(payload)
            return {"messages": [{"id": f"wamid.ex.{len(sent_payloads)}"}]}

        with (
            patch("dashboard.whatsapp.tasks._meta_post", side_effect=fake_meta_post),
            patch("checkout.mpesa.stk_push", return_value={"merchant_request_id": "mri_ex", "checkout_request_id": "ws_CO_EX_1"}),
            self.captureOnCommitCallbacks(execute=True),
        ):
            ev1 = self._inbound_event({
                "id": "wamid.ex.1",
                "from": "254744556677",
                "timestamp": "1700000100",
                "type": "order",
                "order": {
                    "product_items": [
                        {"product_retailer_id": "Samsung Buds", "quantity": 1, "item_price": "2500", "currency": "KES"}
                    ]
                },
            }, wa_id="254744556677")
            process_whatsapp_event(ev1.pk)
            wa_order = WhatsAppOrder.objects.get(contact_wa_id="254744556677")

            ev2 = self._inbound_event({
                "id": "wamid.ex.2",
                "from": "254744556677",
                "timestamp": "1700000105",
                "type": "interactive",
                "interactive": {
                    "type": "button_reply",
                    "button_reply": {"id": f"wa_pay_now:{wa_order.order_number}", "title": "Pay Now (M-Pesa)"},
                },
            }, wa_id="254744556677")
            process_whatsapp_event(ev2.pk)

            ev3 = self._inbound_event({
                "id": "wamid.ex.3",
                "from": "254744556677",
                "timestamp": "1700000110",
                "type": "text",
                "text": {"body": "0744556677"},
            }, wa_id="254744556677")
            process_whatsapp_event(ev3.pk)

            cb_resp = self.client.post(
                "/api/v1/checkout/mpesa/callback/",
                data={
                    "Body": {
                        "stkCallback": {
                            "MerchantRequestID": "mri_ex",
                            "CheckoutRequestID": "ws_CO_EX_1",
                            "ResultCode": 0,
                            "ResultDesc": "Success",
                            "CallbackMetadata": {
                                "Item": [
                                    {"Name": "Amount", "Value": 2500},
                                    {"Name": "MpesaReceiptNumber", "Value": "EXREC11"},
                                    {"Name": "PhoneNumber", "Value": 254744556677},
                                ]
                            },
                        }
                    }
                },
                format="json",
            )
            self.assertEqual(cb_resp.status_code, 200)

        last_text = sent_payloads[-1]["text"]["body"]
        self.assertIn("https://sokoelectronshop.vercel.app/auth/login?", last_text)
        self.assertIn("next=/pages/account/orders", last_text)
