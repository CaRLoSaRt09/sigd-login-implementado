"""Repositorio de la bitácora: solo agrega eventos y los lee; nunca los cambia ni los borra."""
from typing import Protocol

from .models import EventoAuditoria


class RepositorioBitacora(Protocol):
    def registrar(self, evento: EventoAuditoria) -> None: ...
    def de_registro(self, entidad: str, id_registro: str) -> list[EventoAuditoria]:
        """Eventos de un registro, del más reciente al más antiguo."""


class RepositorioBitacoraDjango:
    def registrar(self, evento):
        evento.save(force_insert=True)

    def de_registro(self, entidad, id_registro):
        return list(
            EventoAuditoria.objects.filter(entidad_afectada=entidad, id_registro_afectado=id_registro).order_by("-fecha_hora")
        )


class RepositorioBitacoraMemoria:
    def __init__(self):
        self.eventos: list[EventoAuditoria] = []

    def registrar(self, evento):
        if not evento.id:
            from apps.core.ids import nuevo_id

            evento.id = nuevo_id()
        self.eventos.append(evento)

    def de_registro(self, entidad, id_registro):
        return sorted(
            (e for e in self.eventos if e.entidad_afectada == entidad and e.id_registro_afectado == id_registro),
            key=lambda e: e.fecha_hora, reverse=True,
        )
