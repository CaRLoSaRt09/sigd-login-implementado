"""Reglas de composición de contraseñas del SIGD (se suman a las de Django en AUTH_PASSWORD_VALIDATORS).

Son las mismas que muestra la lista de requisitos de la pantalla (features/acceso/comun/reglas-contrasena.ts):
mínimo 8 caracteres, una mayúscula, una minúscula, un número, un carácter especial y que no sea común.
La longitud y «no común» las revisan los validadores de Django; aquí van las otras cuatro.
"""
import re

from django.core.exceptions import ValidationError

REGLAS = [
    (re.compile(r"[A-ZÁÉÍÓÚÜÑ]"), "falta_mayuscula", "Falta una mayúscula."),
    (re.compile(r"[a-záéíóúüñ]"), "falta_minuscula", "Falta una minúscula."),
    (re.compile(r"\d"), "falta_numero", "Falta un número."),
    (re.compile(r"[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\s]"), "falta_especial", "Falta un carácter especial (por ejemplo # $ % & * ! ?)."),
]


class ComposicionValidator:
    """Exige mayúscula, minúscula, número y carácter especial. Devuelve todos los que falten a la vez."""

    def validate(self, password, user=None):
        errores = [ValidationError(texto, code=codigo) for patron, codigo, texto in REGLAS if not patron.search(password or "")]
        if errores:
            raise ValidationError(errores)

    def get_help_text(self):
        return "Tu contraseña debe tener al menos una mayúscula, una minúscula, un número y un carácter especial."
