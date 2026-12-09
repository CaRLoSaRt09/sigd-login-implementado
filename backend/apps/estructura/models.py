"""Estructura académica. Implementado: Periodo (tabla periods) y, para Usuarios, Universidad, Campus, Carrera y
CarreraCampus con los nombres y columnas del modelo Chen V2 de sigd-postgres (migrations/chen/001_chen_v2.sql).

Pendiente: study_plans, curriculum_semesters, subjects, curriculum_subjects, capture_windows, groups,
course_offerings, teaching_assignments (las crea sigd-postgres).
"""
from django.db import models

from apps.core.enums import EstadoRegistro
from apps.core.models import ModeloBase


class Periodo(ModeloBase):
    """Periodo académico compartido por todos los módulos (p. ej. «2026-2027 A»)."""

    clave = models.CharField(max_length=20, unique=True)
    inicio = models.DateField()
    fin = models.DateField()
    semanas_efectivas = models.PositiveSmallIntegerField(default=14)
    minutos_nominales_semana = models.PositiveIntegerField(default=2400)  # 40 h
    minutos_maximos_semana = models.PositiveIntegerField(null=True, blank=True)
    aplicar_maximo = models.BooleanField(default=False)
    umbral_reprobacion = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    estado = models.CharField(max_length=20, choices=EstadoRegistro.choices, default=EstadoRegistro.ACTIVO)

    class Meta:
        db_table = "periods"
        ordering = ["-inicio"]
        constraints = [
            models.CheckConstraint(condition=models.Q(fin__gt=models.F("inicio")), name="periodo_fin_despues_de_inicio"),
        ]

    def __str__(self):
        return self.clave


class Universidad(ModeloBase):
    nombre = models.CharField(max_length=200)

    class Meta:
        db_table = "universities"

    def __str__(self):
        return self.nombre


class Campus(ModeloBase):
    universidad = models.ForeignKey(Universidad, on_delete=models.PROTECT, related_name="campus")
    nombre = models.CharField(max_length=200)
    estado = models.CharField(max_length=20, choices=EstadoRegistro.choices, default=EstadoRegistro.ACTIVO)

    class Meta:
        db_table = "campuses"
        ordering = ["nombre"]

    def __str__(self):
        return self.nombre


class Carrera(ModeloBase):
    """Una carrera puede ofrecerse en varios campus (Chen V2: Carrera-Campus M:N, tabla career_campuses)."""

    anterior = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT, related_name="sucesoras")
    clave = models.CharField(max_length=40, unique=True)
    nombre = models.CharField(max_length=200)
    estado = models.CharField(max_length=20, choices=EstadoRegistro.choices, default=EstadoRegistro.ACTIVO)

    class Meta:
        db_table = "careers"
        ordering = ["nombre"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(anterior__isnull=True) | ~models.Q(anterior=models.F("id")),
                name="carrera_no_se_sucede_a_si_misma",
            ),
        ]

    def __str__(self):
        return self.nombre


class CarreraCampus(ModeloBase):
    carrera = models.ForeignKey(Carrera, on_delete=models.PROTECT, related_name="ofertas")
    campus = models.ForeignKey(Campus, on_delete=models.PROTECT, related_name="ofertas")

    class Meta:
        db_table = "career_campuses"
        constraints = [models.UniqueConstraint(fields=["carrera", "campus"], name="carrera_campus_uniq")]
