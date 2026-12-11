from django.urls import path
from . import views

app_name = "support"

urlpatterns = [
    path("enquiries/", views.SupportEnquiryView.as_view(), name="enquiries"),
]
