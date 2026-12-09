"""Contenido de correo para activar cuentas y recuperar contraseñas.

El envío lo hace Django con el EMAIL_BACKEND de settings. Cada mensaje tiene una versión HTML
con estilos en línea y una alternativa de texto plano para clientes que no muestran HTML.
"""
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

from .dominio_acceso import DURACION_CODIGO, Proposito


def enviar_correo(asunto: str, cuerpo: str, html: str, para: str) -> None:
    """Envía con el EMAIL_BACKEND de settings. Los errores del servidor de correo (OSError) suben a quien llama."""
    correo = EmailMultiAlternatives(asunto, cuerpo, settings.DEFAULT_FROM_EMAIL, [para])
    correo.attach_alternative(html, "text/html")
    correo.send()

ASUNTOS = {
    Proposito.RECUPERACION: "SIGD · Recupera tu contraseña",
    Proposito.ACTIVACION: "SIGD · Activa tu cuenta",
}

_MOTIVO = {
    Proposito.RECUPERACION: "Usa este código para crear una contraseña nueva en el SIGD:",
    Proposito.ACTIVACION: "Usa este código para activar tu cuenta del SIGD y crear tu contraseña:",
}


def redactar_codigo(proposito: str, codigo: str, nombre: str = "") -> tuple[str, str, str]:
    """Asunto, cuerpo de texto y cuerpo HTML para el correo con el código."""
    minutos = int(DURACION_CODIGO.total_seconds() // 60)
    saludo = f"Hola, {nombre}:" if nombre else "Hola:"
    cuerpo = (
        f"{saludo}\n\n"
        f"{_MOTIVO[proposito]}\n\n"
        f"    {codigo}\n\n"
        f"El código vence en {minutos} minutos y solo puede usarse una vez.\n"
        "No lo compartas con nadie: el personal del SIGD nunca te lo pedirá.\n\n"
        "Si no fuiste tú, ignora este mensaje: sin el código nadie puede continuar.\n\n"
        "— SIGD · Universidad del Istmo\n"
    )
    if proposito == Proposito.ACTIVACION:
        titulo = "Activa tu cuenta"
        instruccion = "Usa este código para activar tu cuenta del SIGD y crear tu contraseña."
        preencabezado = "Tu código para activar tu cuenta ya está listo."
    else:
        titulo = "Restablece tu contraseña"
        instruccion = "Usa este código para crear una contraseña nueva en el SIGD."
        preencabezado = "Tu código para restablecer tu contraseña ya está listo."

    html = render_to_string(
        "identidad/codigo_verificacion.html",
        {
            "nombre": nombre,
            "codigo": codigo,
            "minutos": minutos,
            "titulo": titulo,
            "instruccion": instruccion,
            "preencabezado": preencabezado,
        },
    )
    return ASUNTOS[proposito], cuerpo, html


ASUNTO_INVITACION = "SIGD · Tu cuenta está lista"
PASOS_ACTIVACION = (
    "Pulsa «Activar mi cuenta».",
    "Escribe tu correo.",
    "Usa el código que te llegará para crear tu contraseña.",
)


def redactar_invitacion(nombre: str, url_activar: str) -> tuple[str, str, str]:
    """Aviso de cuenta nueva (lo manda el alta de Administración). Sin código: el código se pide en
    «Activar mi cuenta», que siempre crea un desafío nuevo."""
    saludo = f"Hola, {nombre}:" if nombre else "Hola:"
    cuerpo = (
        f"{saludo}\n\n"
        "Administración creó tu cuenta en el Sistema Integral de Gestión Docente (SIGD).\n"
        "Para entrar, actívala y crea tu contraseña:\n\n"
        f"    {url_activar}\n\n"
        "En esa pantalla escribe tu correo: te llegará un código para crear tu contraseña.\n\n"
        "Si no esperabas este mensaje, ignóralo: sin acceso a tu correo nadie puede activar la cuenta.\n\n"
        "— SIGD · Universidad del Istmo\n"
    )
    html = render_to_string(
        "identidad/invitacion.html",
        {
            "nombre": nombre, "url": url_activar, "titulo": "Tu cuenta está lista",
            "pasos": PASOS_ACTIVACION,
        },
    )
    return ASUNTO_INVITACION, cuerpo, html
