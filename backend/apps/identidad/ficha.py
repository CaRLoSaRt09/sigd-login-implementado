"""Revisión de la ficha institucional (campus, carrera y categoría) de una cuenta.

La comparten el alta, la edición y, más adelante, la importación (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md,
sección 6). Solo revisa: no guarda nada. El orden es campus → carrera → categoría; la primera que falla lanza
``ReglaNegocio`` con su ``campo``.
"""
from dataclasses import dataclass
from typing import Any, Optional

from apps.core.enums import EstadoRegistro
from apps.core.excepciones import ReglaNegocio

from .dominio_usuarios import MSJ_CAMPUS_INVALIDO, MSJ_CARRERA_INVALIDA, MSJ_CATEGORIA_INVALIDA, ROLES_ACADEMICOS


@dataclass(frozen=True)
class Ficha:
    """Campus, carrera y categoría (objetos del modelo o ``None``)."""

    campus: Any = None
    carrera: Any = None
    categoria: Any = None


FichaValida = Ficha


def id_de(objeto) -> Optional[str]:
    return None if objeto is None else str(objeto.pk)


def _vigente_o_actual(objeto, actual) -> bool:
    """Un registro cerrado se acepta solo si es el que la cuenta ya tenía (no se le obliga a cambiarlo)."""
    return objeto.estado == EstadoRegistro.ACTIVO or id_de(objeto) == id_de(actual)


def revisar(rol_codigo, campus_id, carrera_id, categoria_id, estructura, docentes, actuales: Optional[Ficha] = None) -> FichaValida:
    """Valida la ficha para ``rol_codigo``. Un rol académico pide las tres; los demás solo un campus opcional e
    ignoran carrera y categoría."""
    actuales = actuales or Ficha()
    academico = rol_codigo in ROLES_ACADEMICOS

    campus = None
    if campus_id:
        campus = estructura.campus(campus_id)
        if campus is None or not _vigente_o_actual(campus, actuales.campus):
            raise ReglaNegocio(MSJ_CAMPUS_INVALIDO, campo="campus")
    elif academico:
        raise ReglaNegocio(MSJ_CAMPUS_INVALIDO, campo="campus")
    if not academico:
        return FichaValida(campus=campus)

    carrera = estructura.carrera(carrera_id) if carrera_id else None
    misma = carrera is not None and id_de(carrera) == id_de(actuales.carrera) and id_de(campus) == id_de(actuales.campus)
    if carrera is None or not (misma or (
        carrera.estado == EstadoRegistro.ACTIVO and estructura.se_ofrece_en(carrera.pk, campus.pk)
    )):
        raise ReglaNegocio(MSJ_CARRERA_INVALIDA, campo="carrera")

    categoria = docentes.categoria(categoria_id) if categoria_id else None
    if categoria is None or not _vigente_o_actual(categoria, actuales.categoria):
        raise ReglaNegocio(MSJ_CATEGORIA_INVALIDA, campo="categoria")
    return FichaValida(campus=campus, carrera=carrera, categoria=categoria)
