"""Roles de las dos secretarías del módulo de Administración (Secretaría de Rectoría y Secretaría de Vicerrectoría).

Igual que 0007: la lista se copia aquí, solo se agregan los que falten y al revertir no se borra nada.
"""
from django.db import migrations

ROLES = [
    ("SECRETARIA_RECTORIA", "Secretaría de Rectoría"),
    ("SECRETARIA_VICERRECTORIA", "Secretaría de Vicerrectoría"),
]


def crear_roles(apps, schema_editor):
    Rol = apps.get_model("identidad", "Rol")
    for codigo, nombre in ROLES:
        Rol.objects.get_or_create(codigo=codigo, defaults={"nombre": nombre})


class Migration(migrations.Migration):
    dependencies = [("identidad", "0008_asignacion_campus_carrera_fk")]

    operations = [migrations.RunPython(crear_roles, migrations.RunPython.noop)]
