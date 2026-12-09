"""Vistas DRF delgadas: leen la petición, llaman al servicio, devuelven la respuesta."""
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.identidad.permisos import acceso_a_modulo

from ..servicios import crear_servicio_reportes
from .serializers import padron


class PadronView(APIView):
    """GET: padrón académico real (docentes con su campus, carrera y categoría), campus con sus carreras y
    periodos. Solo con sesión y acceso al módulo ``reportes``."""

    permission_classes = [IsAuthenticated, acceso_a_modulo("reportes")]
    http_method_names = ["get", "options"]

    def get(self, request):
        return Response(padron(crear_servicio_reportes().obtener_padron()))
