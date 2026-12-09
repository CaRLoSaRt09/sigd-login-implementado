from django.urls import path

from .views import PadronView

urlpatterns = [
    path("padron/", PadronView.as_view(), name="reportes-padron"),
]
