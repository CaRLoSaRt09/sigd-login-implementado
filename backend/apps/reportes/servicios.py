"""Casos de uso y reglas de Reportes / Vicerrectoría. Reciben repositorios por constructor; no importan modelos."""
from dataclasses import dataclass

from .repositorios import CampusOferta, DocentePadron, RepositorioPadron


@dataclass(frozen=True)
class Padron:
    """Lo que el tablero de Vicerrectoría necesita de los datos reales del SIGD."""

    docentes: list[DocentePadron]
    campus: list[CampusOferta]
    periodos: list[str]


class ServicioReportes:
    def __init__(self, padron: RepositorioPadron):
        self.padron = padron

    def obtener_padron(self) -> Padron:
        """Padrón académico ordenado por nombre; campus y carreras en orden alfabético.

        Solo entran los campus que ofrecen alguna carrera, para que los filtros del tablero no muestren
        opciones vacías.
        """
        docentes = sorted(self.padron.docentes(), key=lambda d: (d.nombre.casefold(), d.numero_empleado))
        campus = sorted(
            (CampusOferta(c.nombre, tuple(sorted(set(c.carreras), key=str.casefold))) for c in self.padron.campus() if c.carreras),
            key=lambda c: c.nombre.casefold(),
        )
        return Padron(docentes, campus, list(self.padron.periodos()))


def crear_servicio_reportes() -> ServicioReportes:
    from .repositorios import RepositorioPadronDjango

    return ServicioReportes(RepositorioPadronDjango())
