"""Roles iniciales: crea en la tabla «roles» los de MODULOS_POR_ROL que falten (docs/USUARIOS_CONTRATO.md).

Antes solo existían si se corría ``sembrar_demo``, así que en una base nueva el alta de usuarios respondía
«Selecciona un rol institucional válido.» para cualquier rol.

La lista se copia aquí en lugar de importarla de ``servicios``: una migración debe dar siempre el mismo resultado,
aunque el código cambie después. ``test_roles_iniciales`` revisa que no se separen.
Los roles que ya existen no se tocan (ni nombre, ni estado, ni id). Al revertirla no se borra nada: puede haber
cuentas que ya los usan.
"""
from django.db import migrations

ROLES = [
    ("ADMINISTRADOR", "Administrador general"),
    ("RECTORIA", "Rectoría"),
    ("VICERRECTORIA", "Vicerrectoría"),
    ("JEFE_CARRERA", "Jefe de carrera"),
    ("DOCENTE", "Docente"),
    ("SECRETARIA_ACADEMICA", "Secretaría académica"),
    ("REPRESENTANTE_INSTITUCIONAL", "Representante institucional"),
]


def crear_roles(apps, schema_editor):
    Rol = apps.get_model("identidad", "Rol")
    for codigo, nombre in ROLES:
        Rol.objects.get_or_create(codigo=codigo, defaults={"nombre": nombre})


class Migration(migrations.Migration):
    dependencies = [("identidad", "0006_correo_sin_mayusculas")]

    operations = [migrations.RunPython(crear_roles, migrations.RunPython.noop)]
