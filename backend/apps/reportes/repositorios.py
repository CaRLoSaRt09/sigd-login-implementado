"""Repositorios de Reportes / Vicerrectoría: única capa que usa el ORM.

Patrón: una interfaz (Protocol) + RepositorioDjango + RepositorioMemoria para pruebas.
Ejemplo completo en apps/estructura/repositorios.py.

Por ahora Reportes solo **lee** lo que otros módulos ya guardan (cuentas, ficha docente, campus, carreras y
periodos). Las métricas de plan de trabajo, informe, reprobación y SNII llegarán cuando esos módulos tengan
tablas; mientras tanto el frontend las simula (ver docs/REPORTES_CONTRATO.md).
"""
from dataclasses import dataclass, field
from datetime import date
from typing import Optional, Protocol

from apps.core.enums import EstadoRegistro


@dataclass(frozen=True)
class DocentePadron:
    """Una persona del padrón académico, con su ficha de hoy."""

    id: str
    numero_empleado: str
    nombre: str
    correo: str
    estado: str  # sin_activar | activo (las cuentas dadas de baja no entran al padrón)
    roles: tuple[str, ...]
    campus: Optional[str] = None
    carrera: Optional[str] = None
    categoria: Optional[str] = None
    es_investigador: bool = False
    fecha_ingreso: Optional[date] = None


@dataclass(frozen=True)
class CampusOferta:
    """Un campus activo con las carreras activas que ofrece."""

    nombre: str
    carreras: tuple[str, ...] = field(default_factory=tuple)


class RepositorioPadron(Protocol):
    """Lo que el servicio de reportes necesita, con nombres de negocio."""

    def docentes(self) -> list[DocentePadron]: ...
    def campus(self) -> list[CampusOferta]: ...
    def periodos(self) -> list[str]: ...


class RepositorioPadronDjango:
    """Lee el padrón de las tablas de Identidad, Docentes y Estructura.

    Reutiliza ``ServicioUsuarios.listar()``: ahí ya vive la regla de qué rol, campus, carrera y categoría
    están vigentes hoy, y así Reportes no la duplica.
    """

    def docentes(self):
        from apps.docentes.models import Docente
        from apps.identidad.dominio_usuarios import ROLES_ACADEMICOS
        from apps.identidad.servicios import crear_servicio_usuarios

        fichas = [f for f in crear_servicio_usuarios().listar() if ROLES_ACADEMICOS & set(f.roles) and f.estado != "inactivo"]
        ingresos = dict(
            Docente.objects.filter(usuario_id__in=[f.usuario.pk for f in fichas]).values_list("usuario_id", "fecha_ingreso")
        )
        return [
            DocentePadron(
                id=str(f.usuario.pk),
                numero_empleado=f.usuario.numero_empleado,
                nombre=f.usuario.nombre_completo(),
                correo=f.usuario.correo,
                estado=f.estado,
                roles=tuple(f.roles),
                campus=f.campus.nombre if f.campus is not None else None,
                carrera=f.carrera.nombre if f.carrera is not None else None,
                categoria=f.categoria.etiqueta() if f.categoria is not None else None,
                es_investigador=bool(f.categoria is not None and f.categoria.es_investigador),
                fecha_ingreso=ingresos.get(f.usuario.pk),
            )
            for f in fichas
        ]

    def campus(self):
        from apps.estructura.models import Campus, CarreraCampus

        activo = EstadoRegistro.ACTIVO
        ofertas: dict[str, list[str]] = {}
        for campus_id, carrera in CarreraCampus.objects.filter(
            campus__estado=activo, carrera__estado=activo
        ).values_list("campus_id", "carrera__nombre"):
            ofertas.setdefault(str(campus_id), []).append(carrera)
        return [
            CampusOferta(c.nombre, tuple(ofertas.get(str(c.pk), [])))
            for c in Campus.objects.filter(estado=activo)
        ]

    def periodos(self):
        from apps.estructura.models import Periodo

        return list(Periodo.objects.filter(estado=EstadoRegistro.ACTIVO).order_by("-inicio").values_list("clave", flat=True))


class RepositorioPadronMemoria:
    """Para pruebas del servicio: sin base de datos."""

    def __init__(self, docentes=None, campus=None, periodos=None):
        self._docentes = list(docentes or [])
        self._campus = list(campus or [])
        self._periodos = list(periodos or [])

    def docentes(self):
        return list(self._docentes)

    def campus(self):
        return list(self._campus)

    def periodos(self):
        return list(self._periodos)
