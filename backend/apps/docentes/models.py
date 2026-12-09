"""Personal docente. Implementado para Usuarios, con los nombres y columnas del modelo Chen V2 de sigd-postgres
(migrations/chen/001_chen_v2.sql): teacher_categories, teachers y affiliations.

Pendiente: degrees y distinctions (las crea sigd-postgres).
"""
from django.conf import settings
from django.db import models

from apps.core.enums import EstadoRegistro
from apps.core.models import ModeloBase


class CategoriaDocente(ModeloBase):
    """Categoría del personal académico: nombre «Titular» o «Asociado» y nivel «A», «B» o «C»."""

    nombre = models.CharField(max_length=120)
    nivel = models.CharField(max_length=80)
    descripcion = models.TextField(default="", blank=True)
    estado = models.CharField(max_length=20, choices=EstadoRegistro.choices, default=EstadoRegistro.ACTIVO)
    es_investigador = models.BooleanField(default=False)

    class Meta:
        db_table = "teacher_categories"

    def etiqueta(self) -> str:
        return f"{self.nombre} {self.nivel}".strip()

    def __str__(self):
        return self.etiqueta()


class Docente(ModeloBase):
    """La cuenta como docente: su categoría actual (el historial de categorías queda en la bitácora)."""

    usuario = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="docente")
    categoria = models.ForeignKey(CategoriaDocente, on_delete=models.PROTECT, related_name="docentes")
    fecha_ingreso = models.DateField()

    class Meta:
        db_table = "teachers"


class Adscripcion(ModeloBase):
    """Adscripción del docente a una carrera. Una sola abierta (fecha_fin vacía); las cerradas son su historial."""

    docente = models.ForeignKey(Docente, on_delete=models.PROTECT, related_name="adscripciones")
    carrera = models.ForeignKey("estructura.Carrera", on_delete=models.PROTECT, related_name="adscripciones")
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "affiliations"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fecha_fin__isnull=True) | models.Q(fecha_fin__gte=models.F("fecha_inicio")),
                name="adscripcion_fin_despues_de_inicio",
            ),
            models.UniqueConstraint(
                fields=["docente"], condition=models.Q(fecha_fin__isnull=True), name="adscripcion_una_abierta"
            ),
        ]
