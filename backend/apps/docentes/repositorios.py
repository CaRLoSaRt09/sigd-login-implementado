"""Repositorios de Personal docente: única capa que usa el ORM.

Patrón: una interfaz (Protocol) + versión Django + versión en memoria para pruebas de servicio.
"""
from datetime import date, timedelta
from typing import Optional, Protocol

from apps.core.enums import EstadoRegistro
from apps.core.ids import nuevo_id

from .models import Adscripcion, CategoriaDocente, Docente


class RepositorioDocentes(Protocol):
    def categoria(self, id: str) -> Optional[CategoriaDocente]: ...
    def categorias_activas(self) -> list[CategoriaDocente]: ...
    def docente_de(self, usuario_id: str) -> Optional[Docente]: ...
    def guardar_docente(self, docente: Docente) -> Docente: ...
    def adscripcion_abierta(self, docente_id: str) -> Optional[Adscripcion]: ...
    def abrir_adscripcion(self, docente: Docente, carrera, inicio: date) -> Adscripcion: ...
    def cerrar_o_quitar_adscripcion(self, adscripcion: Adscripcion, fecha: date) -> None:
        """Le pone fin el día anterior a ``fecha``; si empezaba ese día o después, nunca tuvo efecto y se quita."""

    def fichas(self) -> dict[str, tuple[Docente, Optional[Adscripcion]]]:
        """Por id de usuario: su ficha docente (con categoría) y su adscripción abierta (con carrera), o ``None``.
        En número fijo de consultas, para la lista de usuarios."""
        ...

    def adscripciones(self, docente_id: str) -> list[Adscripcion]:
        """Historial de carreras del docente, de la más reciente a la más antigua."""


def _orden_categorias(c: CategoriaDocente):
    return (c.nombre, c.nivel)


class RepositorioDocentesDjango:
    def categoria(self, id):
        return CategoriaDocente.objects.filter(pk=id).first()

    def categorias_activas(self):
        return sorted(CategoriaDocente.objects.filter(estado=EstadoRegistro.ACTIVO), key=_orden_categorias)

    def docente_de(self, usuario_id):
        return Docente.objects.select_related("categoria").filter(usuario_id=usuario_id).first()

    def guardar_docente(self, docente):
        docente.save()
        return docente

    def adscripcion_abierta(self, docente_id):
        return Adscripcion.objects.select_related("carrera").filter(docente_id=docente_id, fecha_fin__isnull=True).first()

    def abrir_adscripcion(self, docente, carrera, inicio):
        return Adscripcion.objects.create(docente=docente, carrera=carrera, fecha_inicio=inicio)

    def cerrar_o_quitar_adscripcion(self, adscripcion, fecha):
        if adscripcion.fecha_inicio >= fecha:
            adscripcion.delete()
        else:
            adscripcion.fecha_fin = fecha - timedelta(days=1)
            adscripcion.save(update_fields=["fecha_fin"])

    def fichas(self):
        abiertas = {a.docente_id: a for a in Adscripcion.objects.select_related("carrera").filter(fecha_fin__isnull=True)}
        return {str(d.usuario_id): (d, abiertas.get(d.pk)) for d in Docente.objects.select_related("categoria")}

    def adscripciones(self, docente_id):
        return list(Adscripcion.objects.select_related("carrera").filter(docente_id=docente_id).order_by("-fecha_inicio"))


class RepositorioDocentesMemoria:
    def __init__(self, categorias=(), docentes=()):
        self._categorias = {c.id: c for c in categorias}
        self._docentes = {d.usuario_id: d for d in docentes}
        self.adscripciones_guardadas: list[Adscripcion] = []

    def categoria(self, id):
        return self._categorias.get(id)

    def categorias_activas(self):
        return sorted((c for c in self._categorias.values() if c.estado == EstadoRegistro.ACTIVO), key=_orden_categorias)

    def docente_de(self, usuario_id):
        return self._docentes.get(usuario_id)

    def guardar_docente(self, docente):
        self._docentes[docente.usuario_id] = docente
        return docente

    def adscripcion_abierta(self, docente_id):
        return next((a for a in self.adscripciones_guardadas if a.docente_id == docente_id and a.fecha_fin is None), None)

    def abrir_adscripcion(self, docente, carrera, inicio):
        a = Adscripcion(id=nuevo_id(), docente=docente, carrera=carrera, fecha_inicio=inicio)
        self.adscripciones_guardadas.append(a)
        return a

    def cerrar_o_quitar_adscripcion(self, adscripcion, fecha):
        if adscripcion.fecha_inicio >= fecha:
            self.adscripciones_guardadas.remove(adscripcion)
        else:
            adscripcion.fecha_fin = fecha - timedelta(days=1)

    def fichas(self):
        return {str(uid): (d, self.adscripcion_abierta(d.pk)) for uid, d in self._docentes.items()}

    def adscripciones(self, docente_id):
        return sorted((a for a in self.adscripciones_guardadas if a.docente_id == docente_id),
                      key=lambda a: a.fecha_inicio, reverse=True)
