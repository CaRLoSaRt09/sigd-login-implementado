"""Campus, carreras y categorías en memoria para probar ServicioUsuarios sin base de datos.

Lo comparten las pruebas del alta, de la edición y de la lista (docs/superpowers/plans/2026-12-06-usuarios-completo.md).
"""
from dataclasses import dataclass

from apps.bitacora.repositorios import RepositorioBitacoraMemoria
from apps.docentes.models import CategoriaDocente
from apps.docentes.repositorios import RepositorioDocentesMemoria
from apps.estructura.models import Campus, Carrera, Universidad
from apps.estructura.repositorios import RepositorioEstructuraMemoria


@dataclass
class FichaDePrueba:
    estructura: RepositorioEstructuraMemoria
    docentes: RepositorioDocentesMemoria
    bitacora: RepositorioBitacoraMemoria


def ficha_de_prueba(docentes=()) -> FichaDePrueba:
    """Tehuantepec (TEH) ofrece Computación (REF-TEH-04) e Industrial (REF-TEH-05); Ixtepec (IXT) ofrece Química
    (REF-IXT-09). Juchitán (JUC) está cerrado y Derecho viejo (REF-VIEJA) también. Categorías: Asociado A (ASO-A),
    Titular B (TIT-B) y Visitante (VIS, retirada)."""
    uni = Universidad(id="uni", nombre="Universidad del Istmo")
    teh = Campus(id="TEH", universidad=uni, nombre="Tehuantepec")
    ixt = Campus(id="IXT", universidad=uni, nombre="Ixtepec")
    juc = Campus(id="JUC", universidad=uni, nombre="Juchitán", estado="INACTIVO")
    carreras = [
        (Carrera(id="REF-TEH-04", clave="REF-TEH-04", nombre="Ingeniería en Computación"), ["TEH"]),
        (Carrera(id="REF-TEH-05", clave="REF-TEH-05", nombre="Ingeniería Industrial"), ["TEH"]),
        (Carrera(id="REF-IXT-09", clave="REF-IXT-09", nombre="Ingeniería Química"), ["IXT"]),
        (Carrera(id="REF-VIEJA", clave="REF-VIEJA", nombre="Derecho viejo", estado="INACTIVO"), ["TEH"]),
    ]
    categorias = [
        CategoriaDocente(id="ASO-A", nombre="Asociado", nivel="A"),
        CategoriaDocente(id="TIT-B", nombre="Titular", nivel="B"),
        CategoriaDocente(id="VIS", nombre="Visitante", nivel="", estado="INACTIVO"),
    ]
    return FichaDePrueba(
        estructura=RepositorioEstructuraMemoria(campus=[teh, ixt, juc], carreras=carreras),
        docentes=RepositorioDocentesMemoria(categorias=categorias, docentes=docentes),
        bitacora=RepositorioBitacoraMemoria(),
    )
