"""Datos iniciales de la estructura que usa Usuarios: la universidad, sus 3 campus y las 13 carreras de la semilla
del módulo de Administración (modulos/administracion/src/core/semilla.js), cada una ligada a su campus.

Solo agrega lo que falta (por nombre o clave); lo que ya existe no se toca. Al revertir no se borra nada.
Las claves «REF-…» son referenciales, las mismas del módulo: no son claves oficiales.
"""
from django.db import migrations

UNIVERSIDAD = "Universidad del Istmo"
CAMPUS = ["Tehuantepec", "Juchitán", "Ixtepec"]
CARRERAS = [
    ("REF-TEH-01", "Ingeniería Química", "Tehuantepec"),
    ("REF-TEH-02", "Ingeniería de Petróleos", "Tehuantepec"),
    ("REF-TEH-03", "Ingeniería en Diseño", "Tehuantepec"),
    ("REF-TEH-04", "Ingeniería en Computación", "Tehuantepec"),
    ("REF-TEH-05", "Ingeniería Industrial", "Tehuantepec"),
    ("REF-TEH-06", "Licenciatura en Matemáticas Aplicadas", "Tehuantepec"),
    ("REF-TEH-07", "Ingeniería en Energías Renovables", "Tehuantepec"),
    ("REF-IXT-08", "Licenciatura en Ciencias Empresariales", "Ixtepec"),
    ("REF-IXT-09", "Licenciatura en Derecho", "Ixtepec"),
    ("REF-IXT-10", "Ingeniería en Desarrollo de Software y Sistemas Inteligentes", "Ixtepec"),
    ("REF-IXT-11", "Licenciatura en Comercio Exterior y Gestión de Aduanas", "Ixtepec"),
    ("REF-JUC-12", "Licenciatura en Nutrición", "Juchitán"),
    ("REF-JUC-13", "Licenciatura en Enfermería", "Juchitán"),
]


def crear(apps, schema_editor):
    Universidad = apps.get_model("estructura", "Universidad")
    Campus = apps.get_model("estructura", "Campus")
    Carrera = apps.get_model("estructura", "Carrera")
    CarreraCampus = apps.get_model("estructura", "CarreraCampus")
    uni = Universidad.objects.filter(nombre=UNIVERSIDAD).first() or Universidad.objects.create(nombre=UNIVERSIDAD)
    campus = {}
    for nombre in CAMPUS:
        campus[nombre] = Campus.objects.filter(nombre=nombre).first() or Campus.objects.create(universidad=uni, nombre=nombre)
    for clave, nombre, sede in CARRERAS:
        carrera, _ = Carrera.objects.get_or_create(clave=clave, defaults={"nombre": nombre})
        CarreraCampus.objects.get_or_create(carrera=carrera, campus=campus[sede])


class Migration(migrations.Migration):
    dependencies = [("estructura", "0002_chen_estructura")]

    operations = [migrations.RunPython(crear, migrations.RunPython.noop)]
