"""Ayudas SOLO para desarrollo: la cuenta de demostración para probar «Activar mi cuenta».

``diana.cruz@unistmo.example`` se crea sin contraseña (``sembrar_demo``). Para que la activación se pueda
probar una y otra vez, ``ReiniciarCuentaDemoMiddleware`` la regresa a «sin activar» cuando lleva más de
``SIGD_DEMO_REINICIO_MINUTOS`` minutos activada. El middleware solo está en ``config/settings/dev.py``:
en producción no existe.
"""
import logging
from datetime import timedelta

from django.conf import settings
from django.db.models import Max
from django.utils import timezone

from .models import DesafioVerificacion, Usuario

log = logging.getLogger(__name__)

# (número de empleado, correo, nombres, apellido, roles) · la usa también sembrar_demo.
CUENTA_PENDIENTE = ("301", "diana.cruz@unistmo.example", "Diana", "Cruz", ["DOCENTE"])
RUTAS = ("/api/identidad/acceso/", "/api/identidad/activacion/")


def reiniciar_cuenta_demo_si_toca(ahora=None) -> bool:
    """Si la cuenta demo está activada desde hace más de N minutos, la deja otra vez sin contraseña.

    «Desde cuándo» se toma del último código que usó (activación o recuperación). Devuelve ``True``
    si la reinició.
    """
    minutos = getattr(settings, "SIGD_DEMO_REINICIO_MINUTOS", 0)
    if minutos <= 0:
        return False
    usuario = Usuario.objects.filter(correo__iexact=CUENTA_PENDIENTE[1]).first()
    if usuario is None or not usuario.has_usable_password():
        return False
    ahora = ahora or timezone.now()
    activada_en = DesafioVerificacion.objects.filter(usuario=usuario, usado_en__isnull=False).aggregate(m=Max("usado_en"))["m"]
    if activada_en is not None and ahora - activada_en < timedelta(minutes=minutos):
        return False
    usuario.set_unusable_password()
    usuario.save(update_fields=["password"])
    log.warning("[demo] %s vuelve a estar sin activar (pasaron %s min).", usuario.correo, minutos)
    return True


class ReiniciarCuentaDemoMiddleware:
    """Antes de iniciar sesión o pedir una activación, revisa si toca reiniciar la cuenta demo."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method == "POST" and request.path.startswith(RUTAS):
            reiniciar_cuenta_demo_si_toca()
        return self.get_response(request)
