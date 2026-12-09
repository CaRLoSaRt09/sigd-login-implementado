"""Bitácora, con los nombres y columnas del modelo Chen V2 de sigd-postgres (tabla audit_events).

Solo se agregan renglones: nunca se cambian ni se borran (sigd-postgres lo exige con un trigger).
"""
from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import ModeloBase


class EventoAuditoria(ModeloBase):
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="eventos")  # quién
    fecha_hora = models.DateTimeField(default=timezone.now)
    accion = models.CharField(max_length=80)
    descripcion = models.TextField()
    entidad_afectada = models.CharField(max_length=120)
    campo_afectado = models.CharField(max_length=120, null=True, blank=True)
    id_registro_afectado = models.CharField(max_length=128)
    valor_anterior = models.JSONField(null=True, blank=True)
    valor_nuevo = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = "audit_events"
        ordering = ["-fecha_hora"]
        indexes = [models.Index(fields=["entidad_afectada", "id_registro_afectado"], name="audit_entidad_registro_idx")]
