from django.urls import path

from .views import (
    WhatsAppConfigView,
    WhatsAppOrderLinkView,
    WhatsAppProductLinkView,
)

app_name = 'whatsapfloat'

urlpatterns = [
    path('whatsapp/config/', WhatsAppConfigView.as_view(), name='config'),
    path('whatsapp/product/<str:product_id>/', WhatsAppProductLinkView.as_view(), name='product-link'),
    path('whatsapp/order/<str:reference>/', WhatsAppOrderLinkView.as_view(), name='order-link'),
]
