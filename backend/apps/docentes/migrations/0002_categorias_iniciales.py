"""Categorías del personal académico de la universidad: Titular A, B, C y Asociado A, B, C.

Solo agrega las que falten (por nombre y nivel); al revertir no se borra nada.
"""
from django.db import migrations

CATEGORIAS = [(nombre, nivel) for nombre in ("Titular", "Asociado") for nivel in ("A", "B", "C")]


def crear(apps, schema_editor):
    CategoriaDocente = apps.get_model("docentes", "CategoriaDocente")
    for nombre, nivel in CATEGORIAS:
        CategoriaDocente.objects.get_or_create(nombre=nombre, nivel=nivel)


class Migration(migrations.Migration):
    dependencies = [("docentes", "0001_initial")]

    operations = [migrations.RunPython(crear, migrations.RunPython.noop)]
