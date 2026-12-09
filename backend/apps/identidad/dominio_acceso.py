"""Contrato del acceso por correo, la activación de cuenta y la recuperación con código (ver docs/LOGIN_CONTRATO.md).

Tipos y errores compartidos entre el servicio (Mari) y la API (Mateo). No contiene lógica.
"""
from dataclasses import dataclass
from datetime import datetime, timedelta

from django.db import models

from apps.core.excepciones import ErrorDominio

DURACION_CODIGO = timedelta(minutes=5)
INTENTOS_MAXIMOS = 3
LONGITUD_CODIGO = 6
# Se puede pedir otro código justo cuando vence el anterior: el contador de la pantalla es uno solo.
ESPERA_REENVIO = DURACION_CODIGO
REENVIOS_MAXIMOS = 3


class Proposito(models.TextChoices):
    """Para qué se manda un código. Iniciar sesión ya no lleva código: solo correo + contraseña."""

    RECUPERACION = "RECUPERACION"
    ACTIVACION = "ACTIVACION"


@dataclass(frozen=True)
class DesafioEmitido:
    """Lo que el cliente necesita saber de un desafío. Nunca incluye el código."""

    desafio_id: str
    proposito: str
    correo_enmascarado: str
    expira_en: datetime
    intentos_restantes: int
    reenviar_desde: datetime
    reenvios_restantes: int


class CredencialesInvalidas(ErrorDominio):
    codigo = "credenciales"
    estado_http = 400


class DesafioInvalido(ErrorDominio):
    codigo = "desafio_invalido"
    estado_http = 400


class CodigoIncorrecto(ErrorDominio):
    codigo = "codigo_incorrecto"
    estado_http = 400


class CodigoExpirado(ErrorDominio):
    codigo = "codigo_expirado"
    estado_http = 410


class IntentosAgotados(ErrorDominio):
    codigo = "intentos_agotados"
    estado_http = 429


class ReenvioNoPermitido(ErrorDominio):
    codigo = "reenvio_no_permitido"
    estado_http = 429


class ContrasenaInvalida(ErrorDominio):
    codigo = "contrasena_invalida"
    estado_http = 422


class CorreoNoEnviado(ErrorDominio):
    """El servidor de correo no aceptó el mensaje: la persona no recibiría su código."""

    codigo = "correo_no_enviado"
    estado_http = 503
