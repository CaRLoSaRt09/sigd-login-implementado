"""Las tablas que necesita Usuarios tienen los mismos nombres y columnas que el modelo Chen V2 de sigd-postgres
(migrations/chen/001_chen_v2.sql) y traen sus datos iniciales (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md)."""
from django.db import connection
from django.test import TestCase

from apps.docentes.models import CategoriaDocente
from apps.estructura.models import Campus, Carrera, CarreraCampus
from apps.identidad.models import Rol
from apps.identidad.servicios import MODULOS_POR_ROL

COLUMNAS_CHEN = {
    "universities": {"id", "nombre"},
    "campuses": {"id", "universidad_id", "nombre", "estado"},
    "careers": {"id", "anterior_id", "clave", "nombre", "estado"},
    "career_campuses": {"id", "carrera_id", "campus_id"},
    "teacher_categories": {"id", "nombre", "nivel", "descripcion", "estado", "es_investigador"},
    "teachers": {"id", "usuario_id", "categoria_id", "fecha_ingreso"},
    "affiliations": {"id", "docente_id", "carrera_id", "fecha_inicio", "fecha_fin"},
    "audit_events": {
        "id", "usuario_id", "fecha_hora", "accion", "descripcion", "entidad_afectada", "campo_afectado",
        "id_registro_afectado", "valor_anterior", "valor_nuevo",
    },
}


class TablasChenTest(TestCase):
    def test_columnas_iguales_a_chen(self):
        with connection.cursor() as c:
            for tabla, esperadas in COLUMNAS_CHEN.items():
                columnas = {col.name for col in connection.introspection.get_table_description(c, tabla)}
                self.assertEqual(columnas, esperadas, tabla)

    def test_campus_de_la_universidad(self):
        self.assertEqual(
            sorted(Campus.objects.values_list("nombre", flat=True)), ["Ixtepec", "Juchitán", "Tehuantepec"]
        )
        self.assertEqual({c.universidad.nombre for c in Campus.objects.all()}, {"Universidad del Istmo"})

    def test_carreras_y_su_campus(self):
        self.assertEqual(Carrera.objects.count(), 13)
        self.assertTrue(CarreraCampus.objects.filter(carrera__clave="REF-TEH-04", campus__nombre="Tehuantepec").exists())
        self.assertTrue(CarreraCampus.objects.filter(carrera__clave="REF-IXT-09", campus__nombre="Ixtepec").exists())
        self.assertEqual(CarreraCampus.objects.count(), 13)

    def test_categorias(self):
        self.assertEqual(
            [c.etiqueta() for c in CategoriaDocente.objects.order_by("nombre", "nivel")],
            ["Asociado A", "Asociado B", "Asociado C", "Titular A", "Titular B", "Titular C"],
        )

    def test_roles_de_secretarias(self):
        for codigo in ("SECRETARIA_RECTORIA", "SECRETARIA_VICERRECTORIA"):
            self.assertTrue(Rol.objects.filter(codigo=codigo, activo=True).exists(), codigo)
            self.assertEqual(MODULOS_POR_ROL[codigo], ["reportes"])
