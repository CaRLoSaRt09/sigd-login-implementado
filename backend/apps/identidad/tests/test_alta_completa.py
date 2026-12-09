"""Alta completa: además de la cuenta y su rol, el campus, la carrera, la categoría y la bitácora
(docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, secciones 4 y 6). Repositorios en memoria."""
from datetime import date

from django.test import SimpleTestCase

from apps.core.excepciones import ReglaNegocio

from ..dominio_usuarios import (
    MSJ_APELLIDO_REQUERIDO,
    MSJ_CAMPUS_INVALIDO,
    MSJ_CARRERA_INVALIDA,
    MSJ_CATEGORIA_INVALIDA,
    MSJ_CORREO_INVALIDO,
    MSJ_JEFE_UNICO,
    MSJ_NOMBRE_INVALIDO,
    MSJ_NOMBRE_REQUERIDO,
    MSJ_NUMERO_REPETIDO,
)
from ..models import Rol, Usuario
from ..repositorios import RepositorioUsuariosMemoria
from ..servicios import ServicioUsuarios
from .ficha_de_prueba import ficha_de_prueba

HOY = date(2026, 12, 1)
ROLES = ("DOCENTE", "JEFE_CARRERA", "RECTORIA", "ADMINISTRADOR")


class AltaCompletaTest(SimpleTestCase):
    def setUp(self):
        self.admin = Usuario(id="adm", numero_empleado="001", correo="administracion@unistmo.example", nombres="Carlos")
        self.usuarios = RepositorioUsuariosMemoria(
            [self.admin], roles={"adm": ["ADMINISTRADOR"]}, catalogo_roles=[Rol(codigo=c, nombre=c) for c in ROLES]
        )
        self.f = ficha_de_prueba()
        self.s = ServicioUsuarios(self.usuarios, self.f.estructura, self.f.docentes, self.f.bitacora, hoy=lambda: HOY)

    def alta(self, **cambios):
        datos = dict(
            numero_empleado="302", nombres="Elena", primer_apellido="Martínez", correo="elena@unistmo.example",
            rol="DOCENTE", campus="TEH", carrera="REF-TEH-04", categoria="ASO-A", actor=self.admin,
        )
        datos.update(cambios)
        return self.s.dar_de_alta(**datos)

    def assertRechaza(self, mensaje, campo, **cambios):
        with self.assertRaises(ReglaNegocio) as ctx:
            self.alta(**cambios)
        self.assertEqual((ctx.exception.mensaje, ctx.exception.detalle), (mensaje, {"campo": campo}))
        self.assertEqual(len(self.usuarios.listar()), 1, "no debe guardar la cuenta")
        self.assertEqual(self.f.docentes.adscripciones_guardadas, [], "no debe guardar la carrera")
        self.assertEqual(self.f.bitacora.eventos, [], "no debe escribir en la bitácora")

    # ------------------------------------------------------------ lo que guarda

    def test_docente_guarda_campus_categoria_carrera_y_bitacora(self):
        u = self.alta()
        self.assertEqual(self.usuarios.alcances[(u.id, "DOCENTE", HOY)], ("TEH", None))
        docente = self.f.docentes.docente_de(u.id)
        self.assertEqual((docente.categoria_id, docente.fecha_ingreso), ("ASO-A", HOY))
        abierta = self.f.docentes.adscripcion_abierta(docente.id)
        self.assertEqual((abierta.carrera_id, abierta.fecha_inicio, abierta.fecha_fin), ("REF-TEH-04", HOY, None))
        [evento] = self.f.bitacora.eventos
        self.assertEqual(
            (evento.accion, evento.descripcion, evento.entidad_afectada, evento.id_registro_afectado, evento.usuario_id),
            ("ALTA", "Alta inicial", "usuario", str(u.id), "adm"),
        )

    def test_jefe_de_carrera_lleva_su_carrera_en_la_asignacion(self):
        u = self.alta(rol="JEFE_CARRERA", carrera="REF-TEH-05", categoria="TIT-B")
        self.assertEqual(self.usuarios.alcances[(u.id, "JEFE_CARRERA", HOY)], ("TEH", "REF-TEH-05"))
        self.assertEqual(self.f.docentes.docente_de(u.id).categoria_id, "TIT-B")

    def test_rectoria_sin_campus_es_institucional_y_no_es_docente(self):
        u = self.alta(rol="RECTORIA", campus=None, carrera=None, categoria=None)
        self.assertEqual(self.usuarios.alcances[(u.id, "RECTORIA", HOY)], (None, None))
        self.assertIsNone(self.f.docentes.docente_de(u.id))
        self.assertEqual([e.accion for e in self.f.bitacora.eventos], ["ALTA"])

    def test_no_academico_ignora_carrera_y_categoria(self):
        u = self.alta(rol="RECTORIA", campus="IXT", carrera="REF-TEH-04", categoria="VIS")
        self.assertEqual(self.usuarios.alcances[(u.id, "RECTORIA", HOY)], ("IXT", None))
        self.assertIsNone(self.f.docentes.docente_de(u.id))
        self.assertEqual(self.f.docentes.adscripciones_guardadas, [])

    # ------------------------------------------------------------ reglas

    def test_academico_sin_campus(self):
        self.assertRechaza(MSJ_CAMPUS_INVALIDO, "campus", campus=None)

    def test_campus_cerrado_o_que_no_existe(self):
        self.assertRechaza(MSJ_CAMPUS_INVALIDO, "campus", campus="JUC")
        self.assertRechaza(MSJ_CAMPUS_INVALIDO, "campus", rol="RECTORIA", campus="NO-EXISTE")

    def test_carrera_de_otro_campus(self):
        self.assertRechaza(MSJ_CARRERA_INVALIDA, "carrera", carrera="REF-IXT-09")

    def test_carrera_faltante_o_cerrada(self):
        self.assertRechaza(MSJ_CARRERA_INVALIDA, "carrera", carrera=None)
        self.assertRechaza(MSJ_CARRERA_INVALIDA, "carrera", carrera="REF-VIEJA")

    def test_sin_categoria_o_retirada(self):
        self.assertRechaza(MSJ_CATEGORIA_INVALIDA, "categoria", categoria=None)
        self.assertRechaza(MSJ_CATEGORIA_INVALIDA, "categoria", categoria="VIS")

    def test_orden_numero_antes_que_carrera(self):
        self.assertRechaza(MSJ_NUMERO_REPETIDO, "numero_empleado", numero_empleado="001", carrera="REF-IXT-09")

    def test_orden_campus_antes_que_carrera_y_carrera_antes_que_categoria(self):
        self.assertRechaza(MSJ_CAMPUS_INVALIDO, "campus", campus=None, carrera=None, categoria=None)
        self.assertRechaza(MSJ_CARRERA_INVALIDA, "carrera", carrera=None, categoria=None)

    # ------------------------------------------------------------ nombre, apellidos y correo

    def test_nombre_obligatorio_aunque_sean_espacios(self):
        self.assertRechaza(MSJ_NOMBRE_REQUERIDO, "nombres", nombres="   ")

    def test_primer_apellido_obligatorio_y_segundo_opcional(self):
        self.assertRechaza(MSJ_APELLIDO_REQUERIDO, "primer_apellido", primer_apellido=" ")
        u = self.alta(segundo_apellido="")
        self.assertEqual((u.primer_apellido, u.segundo_apellido), ("Martínez", ""))

    def test_nombre_y_apellidos_solo_letras(self):
        self.assertRechaza(MSJ_NOMBRE_INVALIDO, "nombres", nombres="Elena2")
        self.assertRechaza(MSJ_NOMBRE_INVALIDO, "primer_apellido", primer_apellido="Martínez!")
        self.assertRechaza(MSJ_NOMBRE_INVALIDO, "segundo_apellido", segundo_apellido="@")

    def test_acentos_enie_guion_apostrofo_y_espacios_extra(self):
        u = self.alta(nombres="  María   José ", primer_apellido="Núñez-O'Connor", segundo_apellido="de la Peña")
        self.assertEqual((u.nombres, u.primer_apellido, u.segundo_apellido), ("María José", "Núñez-O'Connor", "de la Peña"))

    def test_correo_con_formato_invalido(self):
        self.assertRechaza(MSJ_CORREO_INVALIDO, "correo", correo="elena@")
        self.assertRechaza(MSJ_CORREO_INVALIDO, "correo", correo="")

    def test_orden_numero_nombre_apellido_correo(self):
        self.assertRechaza(MSJ_NUMERO_REPETIDO, "numero_empleado", numero_empleado="001", nombres="")
        self.assertRechaza(MSJ_NOMBRE_REQUERIDO, "nombres", nombres="", primer_apellido="", correo="x")
        self.assertRechaza(MSJ_APELLIDO_REQUERIDO, "primer_apellido", primer_apellido="", correo="x")


class JefaturaUnicaEnAltaTest(SimpleTestCase):
    """Una carrera tiene un solo Jefe de carrera activo (decisión del 2026-12-07)."""

    setUp = AltaCompletaTest.setUp
    alta = AltaCompletaTest.alta

    def jefe(self, numero, correo, carrera="REF-TEH-04"):
        return self.alta(numero_empleado=numero, correo=correo, rol="JEFE_CARRERA", carrera=carrera)

    def test_segundo_jefe_de_la_misma_carrera_se_rechaza(self):
        self.jefe("310", "jefe1@unistmo.example")
        with self.assertRaises(ReglaNegocio) as ctx:
            self.jefe("311", "jefe2@unistmo.example")
        self.assertEqual((ctx.exception.mensaje, ctx.exception.detalle), (MSJ_JEFE_UNICO, {"campo": "carrera"}))
        self.assertIsNone(self.usuarios.buscar_por_numero("311"), "no debe guardar la cuenta")

    def test_jefe_de_otra_carrera_si_se_puede(self):
        self.jefe("310", "jefe1@unistmo.example")
        self.assertIsNotNone(self.jefe("311", "jefe2@unistmo.example", carrera="REF-TEH-05"))

    def test_un_docente_de_esa_carrera_no_cuenta_como_jefe(self):
        self.alta()  # Docente de REF-TEH-04
        self.assertIsNotNone(self.jefe("310", "jefe1@unistmo.example"))

    def test_un_jefe_dado_de_baja_libera_la_carrera(self):
        viejo = self.jefe("310", "jefe1@unistmo.example")
        viejo.is_active = False
        self.assertIsNotNone(self.jefe("311", "jefe2@unistmo.example"))
