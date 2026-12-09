from .base import *  # noqa: F401,F403

DEBUG = True

# Sin Docker el código de verificación sale en la terminal de runserver.
# Con docker compose, EMAIL_BACKEND=smtp y EMAIL_HOST=mailpit (ver docker-compose.yml).
EMAIL_BACKEND = env("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")  # noqa: F405

# Cuenta demo para probar «Activar mi cuenta» (diana.cruz@unistmo.example): vuelve a quedar sin activar
# cuando lleva este tiempo activada. 0 = nunca. Solo en desarrollo (apps/identidad/demo.py).
SIGD_DEMO_REINICIO_MINUTOS = int(env("SIGD_DEMO_REINICIO_MINUTOS", "10"))  # noqa: F405
MIDDLEWARE = [*MIDDLEWARE, "apps.identidad.demo.ReiniciarCuentaDemoMiddleware"]  # noqa: F405
