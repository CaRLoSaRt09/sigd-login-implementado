from .base import *  # noqa: F401,F403

from django.core.exceptions import ImproperlyConfigured

# Tomado de main (ADR-010): en producción no se arranca con la clave de desarrollo ni con una corta.
if SECRET_KEY == "solo-para-desarrollo-cambiar" or len(SECRET_KEY) < 32:  # noqa: F405
    raise ImproperlyConfigured("Configura DJANGO_SECRET_KEY con al menos 32 caracteres.")

DEBUG = False
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Correo por SMTP real: EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD, EMAIL_USE_TLS
# y DEFAULT_FROM_EMAIL llegan por entorno (base.py). En producción TLS va activado salvo que se diga lo contrario.
EMAIL_BACKEND = env("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")  # noqa: F405
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)  # noqa: F405
