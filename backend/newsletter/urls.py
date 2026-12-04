from django.urls import path
from .views_public import BrevoWebhookView, SubscribeView, UnsubscribeLinkView, UnsubscribeView

app_name = "newsletter"
urlpatterns = [
    path("subscribe/", SubscribeView.as_view(), name="subscribe"),
    path("unsubscribe/", UnsubscribeView.as_view(), name="unsubscribe"),
    path("unsubscribe/<uuid:token>/", UnsubscribeLinkView.as_view(), name="unsubscribe-link"),
    path("webhooks/brevo/", BrevoWebhookView.as_view(), name="brevo-webhook"),
]
