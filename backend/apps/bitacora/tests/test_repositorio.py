"""Repositorio de la bitácora: registra eventos y los devuelve por registro afectado, del más reciente al más antiguo."""
from datetime import datetime, timezone

from django.test import SimpleTestCase, TestCase

from apps.identidad.models import Usuario

from ..models import EventoAuditoria
from ..repositorios import RepositorioBitacoraDjango, RepositorioBitacoraMemoria


def _evento(actor, registro, accion, hora):
    return EventoAuditoria(
        usuario=actor, accion=accion, descripcion=accion, entidad_afectada="usuario", id_registro_afectado=registro,
        fecha_hora=datetime(2026, 12, 1, hora, tzinfo=timezone.utc),
    )


class _Casos:
    def test_de_registro_ordena_del_mas_reciente(self):
        self.repo.registrar(_evento(self.actor, "u9", "ALTA", 8))
        self.repo.registrar(_evento(self.actor, "u9", "EDICION", 10))
        self.repo.registrar(_evento(self.actor, "otra", "ALTA", 9))
        self.assertEqual([e.accion for e in self.repo.de_registro("usuario", "u9")], ["EDICION", "ALTA"])


class BitacoraDjangoTest(_Casos, TestCase):
    def setUp(self):
        self.actor = Usuario.objects.create(numero_empleado="1", correo="a@x.example", nombres="A")
        self.repo = RepositorioBitacoraDjango()


class BitacoraMemoriaTest(_Casos, SimpleTestCase):
    def setUp(self):
        self.actor = Usuario(id="a", numero_empleado="1", correo="a@x.example", nombres="A")
        self.repo = RepositorioBitacoraMemoria()
