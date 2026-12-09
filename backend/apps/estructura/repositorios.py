"""Ejemplo de referencia del patrón repositorio. Copiar esta forma en los demás módulos."""
from dataclasses import dataclass, replace
from datetime import date
from typing import Optional, Protocol

from apps.core.repositorios import RepositorioDjango, RepositorioMemoria

from apps.core.enums import EstadoRegistro

from .models import Campus, Carrera, CarreraCampus, Periodo


class RepositorioPeriodos(Protocol):
    """Interfaz: lo que el servicio necesita, con nombres de negocio."""

    def listar(self) -> list[Periodo]: ...
    def obtener(self, id: str) -> Periodo: ...
    def buscar_por_clave(self, clave: str) -> Optional[Periodo]: ...
    def vigente_en(self, fecha: date) -> Optional[Periodo]: ...
    def traslapados(self, inicio: date, fin: date, excluir_id: str | None = None) -> list[Periodo]: ...
    def guardar(self, periodo: Periodo) -> Periodo: ...


class RepositorioPeriodosDjango(RepositorioDjango[Periodo]):
    modelo = Periodo

    def buscar_por_clave(self, clave):
        return self._qs().filter(clave=clave).first()

    def vigente_en(self, fecha):
        return self._qs().filter(inicio__lte=fecha, fin__gte=fecha).first()

    def traslapados(self, inicio, fin, excluir_id=None):
        qs = self._qs().filter(inicio__lte=fin, fin__gte=inicio)
        if excluir_id:
            qs = qs.exclude(pk=excluir_id)
        return list(qs)


class RepositorioPeriodosMemoria(RepositorioMemoria[Periodo]):
    """Para pruebas de servicio sin base de datos."""

    def buscar_por_clave(self, clave):
        return next((p for p in self._datos.values() if p.clave == clave), None)

    def vigente_en(self, fecha):
        return next((p for p in self._datos.values() if p.inicio <= fecha <= p.fin), None)

    def traslapados(self, inicio, fin, excluir_id=None):
        return [p for p in self._datos.values() if p.inicio <= fin and inicio <= p.fin and p.id != excluir_id]


# ───────────────────────────── Campus y carreras (los usa Usuarios para la adscripción)

@dataclass
class Opciones:
    """Lo que se ofrece en el diálogo de usuario: campus activos y carreras activas con los ids de sus campus."""

    campus: list[Campus]
    carreras: list[tuple[Carrera, list[str]]]


class RepositorioEstructura(Protocol):
    def campus(self, id: str) -> Optional[Campus]: ...
    def carrera(self, id: str) -> Optional[Carrera]: ...
    def se_ofrece_en(self, carrera_id: str, campus_id: str) -> bool: ...
    def opciones(self) -> Opciones: ...
    def todos_los_campus(self) -> dict[str, Campus]:
        """Todos los campus por id, también los cerrados (para mostrar historiales y fichas viejas)."""
        ...


class RepositorioEstructuraDjango:
    def campus(self, id):
        return Campus.objects.filter(pk=id).first()

    def carrera(self, id):
        return Carrera.objects.filter(pk=id).first()

    def se_ofrece_en(self, carrera_id, campus_id):
        return CarreraCampus.objects.filter(carrera_id=carrera_id, campus_id=campus_id).exists()

    def todos_los_campus(self):
        return {str(c.pk): c for c in Campus.objects.all()}

    def opciones(self):
        """Tres consultas, sin importar cuántas carreras haya."""
        activo = EstadoRegistro.ACTIVO
        campus = list(Campus.objects.filter(estado=activo))
        carreras = list(Carrera.objects.filter(estado=activo))
        sedes: dict[str, list[str]] = {}
        for carrera_id, campus_id in CarreraCampus.objects.filter(
            carrera__estado=activo, campus__estado=activo
        ).order_by("campus__nombre").values_list("carrera_id", "campus_id"):
            sedes.setdefault(carrera_id, []).append(campus_id)
        return Opciones(campus, [(c, sedes.get(c.id, [])) for c in carreras])


class RepositorioEstructuraMemoria:
    def __init__(self, campus=(), carreras=()):
        self._campus = {c.id: c for c in campus}
        self._carreras = {c.id: c for c, _ in carreras}
        self._sedes = {c.id: list(sedes) for c, sedes in carreras}

    def campus(self, id):
        return self._campus.get(id)

    def carrera(self, id):
        return self._carreras.get(id)

    def se_ofrece_en(self, carrera_id, campus_id):
        return campus_id in self._sedes.get(carrera_id, [])

    def todos_los_campus(self):
        return dict(self._campus)

    def opciones(self):
        activos = {i for i, c in self._campus.items() if c.estado == EstadoRegistro.ACTIVO}
        campus = sorted((self._campus[i] for i in activos), key=lambda c: c.nombre)
        carreras = sorted((c for c in self._carreras.values() if c.estado == EstadoRegistro.ACTIVO), key=lambda c: c.nombre)
        return Opciones(campus, [(c, [s for s in self._sedes[c.id] if s in activos]) for c in carreras])
