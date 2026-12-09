"""Pruebas automáticas, contra PostgreSQL: la misma base que usa el sistema.

Django crea una base aparte (``test_<POSTGRES_DB>``) y la borra al terminar: no toca los datos de desarrollo.
Con Docker (el contenedor ``db`` encendido):

    docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test

En GitHub Actions, el CI levanta su propio PostgreSQL (``.github/workflows/ci.yml``).
"""
from .base import *  # noqa: F401,F403
from .base import env

# Siempre PostgreSQL, aunque el entorno diga DB_ENGINE=sqlite: otra base puede esconder errores
# (p. ej. la restricción del correo sin mayúsculas solo se notaba en PostgreSQL).
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB", "sigd"),
        "USER": env("POSTGRES_USER", "sigd"),
        "PASSWORD": env("POSTGRES_PASSWORD", "sigd"),
        "HOST": env("POSTGRES_HOST", "db"),
        "PORT": env("POSTGRES_PORT", "5432"),
    }
}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "sigd-test"}}
