"""Edición con movimientos (rol, campus, carrera, categoría con fecha efectiva y motivo) y estados (baja y
reactivación con motivo) (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, secciones 5 y 6)."""
from datetime import date

from django.test import SimpleTestCase

from apps.core.excepciones import ReglaNegocio
from apps.docentes.models import Docente

from ..dominio_usuarios import (
    MSJ_BAJA_PROPIA,
    MSJ_APELLIDO_REQUERIDO,
    MSJ_CAMPUS_INVALIDO,
    MSJ_ESTADO_SIN_ACTIVAR,
    MSJ_FECHA_ANTERIOR,
    MSJ_FECHA_FUTURA,
    MSJ_JEFE_UNICO,
    MSJ_MOTIVO_ESTADO,
    MSJ_MOVIMIENTO_INCOMPLETO,
    MSJ_NOMBRE_INVALIDO,
)
from ..models import Rol, Usuario
from ..repositorios import RepositorioUsuariosMemoria
from ..servicios import ServicioUsuarios
from .ficha_de_prueba import ficha_de_prueba

HOY = date(2026, 12, 1)
QUINCE = date(2026, 11, 15)


def _cuenta(id, numero, nombre):
    u = Usuario(id=id, numero_empleado=numero, correo=f"{id}@unistmo.example", nombres=nombre)
    u.set_password("Unistmo#2026")
    return u


class MovimientosTest(SimpleTestCase):
    def setUp(self):
        self.ana = _cuenta("ana", "209", "Ana")
        self.luis = _cuenta("luis", "118", "Luis")
        self.carlos = _cuenta("carlos", "001", "Carlos")
        self.rectoria = _cuenta("rect", "100", "Rectoría")
        self.sin_ficha = _cuenta("sinficha", "300", "Sin ficha")
        roles = [Rol(codigo=c, nombre=c) for c in ("DOCENTE", "JEFE_CARRERA", "RECTORIA", "ADMINISTRADOR")]
        self.usuarios = RepositorioUsuariosMemoria(
            [self.ana, self.luis, self.carlos, self.rectoria, self.sin_ficha],
            roles={"ana": ["DOCENTE"], "luis": ["DOCENTE", "JEFE_CARRERA"], "carlos": ["ADMINISTRADOR"],
                   "rect": ["RECTORIA"], "sinficha": ["DOCENTE"]},
            catalogo_roles=roles,
            alcances={("ana", "DOCENTE"): ("TEH", None), ("luis", "DOCENTE"): ("TEH", None),
                      ("luis", "JEFE_CARRERA"): ("TEH", "REF-TEH-05")},
        )
        self.f = ficha_de_prueba()
        d = self.f.docentes
        self.d_ana = d.guardar_docente(Docente(id="d-ana", usuario=self.ana, categoria=d.categoria("ASO-A"),
                                               fecha_ingreso=date(2026, 1, 1)))
        d.abrir_adscripcion(self.d_ana, self.f.estructura.carrera("REF-TEH-04"), date(2026, 11, 1))
        self.d_luis = d.guardar_docente(Docente(id="d-luis", usuario=self.luis, categoria=d.categoria("TIT-B"),
                                                fecha_ingreso=date(2026, 1, 1)))
        d.abrir_adscripcion(self.d_luis, self.f.estructura.carrera("REF-TEH-05"), date(2026, 1, 1))
        self.s = ServicioUsuarios(self.usuarios, self.f.estructura, self.f.docentes, self.f.bitacora, hoy=lambda: HOY)

    def editar(self, id, **cambios):
        cambios.setdefault("actor", self.carlos)
        return self.s.editar(id, **cambios)

    def assertRechaza(self, mensaje, campo, id="ana", **cambios):
        nombre = self.usuarios.buscar(id).nombres
        asignaciones = list(self.usuarios.asignaciones)
        with self.assertRaises(ReglaNegocio) as ctx:
            self.editar(id, nombres="Cambiado", **cambios)
        self.assertEqual((ctx.exception.mensaje, ctx.exception.detalle), (mensaje, {"campo": campo}))
        self.assertEqual(self.usuarios.buscar(id).nombres, nombre, "no debe cambiar la cuenta")
        self.assertEqual(self.usuarios.asignaciones, asignaciones, "no debe cambiar los roles")
        self.assertEqual(self.f.bitacora.eventos, [], "no debe escribir en la bitácora")

    def alcances_vigentes(self, id):
        return sorted((v.codigo, v.inicio, v.campus_id, v.carrera_id) for v in self.usuarios.vigentes(id, HOY))

    def eventos(self, accion=None):
        return [e for e in self.f.bitacora.eventos if accion is None or e.accion == accion]

    # ------------------------------------------------------------ movimientos: fecha y motivo

    def test_cambio_de_categoria_sin_fecha_o_sin_motivo(self):
        self.assertRechaza(MSJ_MOVIMIENTO_INCOMPLETO, "motivo", categoria="TIT-B")
        self.assertRechaza(MSJ_MOVIMIENTO_INCOMPLETO, "motivo", categoria="TIT-B", fecha_efectiva=HOY)
        self.assertRechaza(MSJ_MOVIMIENTO_INCOMPLETO, "motivo", categoria="TIT-B", motivo="Promoción")

    def test_fecha_futura(self):
        self.assertRechaza(MSJ_FECHA_FUTURA, "fecha_efectiva", categoria="TIT-B", fecha_efectiva=date(2026, 12, 2),
                           motivo="Promoción")

    def test_fecha_anterior_al_inicio_de_lo_que_reemplaza(self):
        self.assertRechaza(MSJ_FECHA_ANTERIOR, "fecha_efectiva", carrera="REF-TEH-05", fecha_efectiva=date(2026, 10, 1),
                           motivo="Cambio de carrera")

    def test_cambio_de_campus_mueve_todas_las_asignaciones_y_conserva_los_roles(self):
        r = self.editar("luis", campus="IXT", carrera="REF-IXT-09", fecha_efectiva=QUINCE, motivo="Traslado")
        self.assertEqual(self.alcances_vigentes("luis"), [
            ("DOCENTE", QUINCE, "IXT", None), ("JEFE_CARRERA", QUINCE, "IXT", "REF-IXT-09"),
        ])
        cerradas = [a for a in self.usuarios.asignaciones if a[0] == "luis" and a[3] is not None]
        self.assertEqual({a[3] for a in cerradas}, {date(2026, 11, 14)})
        self.assertEqual(sorted(r.movimientos), ["campus", "carrera"])

    def test_cambio_de_carrera_cierra_la_adscripcion_y_abre_otra(self):
        self.editar("ana", carrera="REF-TEH-05", fecha_efectiva=QUINCE, motivo="Cambio de carrera")
        nueva, vieja = self.f.docentes.adscripciones("d-ana")
        self.assertEqual((nueva.carrera_id, nueva.fecha_inicio, nueva.fecha_fin), ("REF-TEH-05", QUINCE, None))
        self.assertEqual((vieja.carrera_id, vieja.fecha_fin), ("REF-TEH-04", date(2026, 11, 14)))

    def test_cambio_de_categoria_queda_en_la_ficha_y_en_la_bitacora(self):
        self.editar("ana", categoria="TIT-B", fecha_efectiva=QUINCE, motivo="Promoción")
        self.assertEqual(self.f.docentes.docente_de("ana").categoria_id, "TIT-B")
        [e] = self.eventos("MOVIMIENTO")
        self.assertEqual((e.campo_afectado, e.descripcion, e.usuario_id), ("categoria", "Promoción", "carlos"))
        self.assertEqual(e.valor_anterior, {"id": "ASO-A", "nombre": "Asociado A"})
        self.assertEqual(e.valor_nuevo, {"id": "TIT-B", "nombre": "Titular B", "fecha_efectiva": "2026-11-15"})

    def test_academico_que_pasa_a_rectoria_cierra_su_carrera_y_conserva_su_ficha_docente(self):
        self.editar("ana", rol="RECTORIA", campus=None, fecha_efectiva=QUINCE, motivo="Nombramiento")
        self.assertEqual(self.alcances_vigentes("ana"), [("RECTORIA", QUINCE, None, None)])
        self.assertIsNone(self.f.docentes.adscripcion_abierta("d-ana"))
        self.assertEqual(self.f.docentes.docente_de("ana").categoria_id, "ASO-A")

    def test_reenviar_los_mismos_valores_no_es_movimiento(self):
        r = self.editar("luis", rol="DOCENTE", campus="TEH", carrera="REF-TEH-05", categoria="TIT-B", nombres="Luis")
        self.assertEqual(r.movimientos, [])
        self.assertEqual(self.eventos(), [])

    def test_cuenta_sin_ficha_no_academica_cambia_su_nombre(self):
        self.editar("rect", nombres="Rectoría General")
        self.assertEqual(self.usuarios.buscar("rect").nombres, "Rectoría General")

    def test_academico_sin_ficha_debe_completarla(self):
        self.assertRechaza(MSJ_CAMPUS_INVALIDO, "campus", id="sinficha")

    def test_academico_sin_ficha_la_completa_con_un_movimiento(self):
        self.editar("sinficha", campus="TEH", carrera="REF-TEH-04", categoria="ASO-A", fecha_efectiva=HOY,
                    motivo="Ficha inicial")
        docente = self.f.docentes.docente_de("sinficha")
        self.assertEqual((docente.categoria_id, docente.fecha_ingreso), ("ASO-A", HOY))
        self.assertEqual(self.f.docentes.adscripcion_abierta(docente.id).carrera_id, "REF-TEH-04")

    # ------------------------------------------------------------ estados

    def test_baja_sin_motivo(self):
        self.assertRechaza(MSJ_MOTIVO_ESTADO, "motivo", activo=False)

    def test_baja_de_la_propia_cuenta(self):
        self.assertRechaza(MSJ_BAJA_PROPIA, "activo", activo=False, motivo="x", actor=self.ana)

    def test_editar_revisa_nombre_y_apellido(self):
        self.ana.primer_apellido = "Ramírez"
        self.assertRechaza(MSJ_NOMBRE_INVALIDO, "segundo_apellido", segundo_apellido="R2")
        self.assertRechaza(MSJ_APELLIDO_REQUERIDO, "primer_apellido", primer_apellido="")

    def test_cuenta_antigua_sin_apellido_se_puede_editar_igual(self):
        """Las cuentas institucionales (p. ej. «Vicerrectoría») no tienen apellido: se aceptan como ya estaban."""
        self.editar("rect", primer_apellido="", correo="rectoria@unistmo.example")
        self.assertEqual(self.usuarios.buscar("rect").correo, "rectoria@unistmo.example")

    def test_cuenta_sin_activar_no_cambia_de_estado(self):
        """Sin contraseña todavía, la cuenta está «sin activar»: pasa a Activo sola, al activarla la persona."""
        self.ana.set_unusable_password()
        self.assertRechaza(MSJ_ESTADO_SIN_ACTIVAR, "activo", activo=False, motivo="Renuncia")
        self.editar("ana", nombres="Ana María", activo=True)  # mandar el mismo estado no es un cambio
        self.assertEqual(self.usuarios.buscar("ana").nombres, "Ana María")

    def test_academico_sin_ficha_se_puede_dar_de_baja_y_reactivar(self):
        self.editar("sinficha", activo=False, motivo="Renuncia")
        self.assertFalse(self.usuarios.buscar("sinficha").is_active)
        self.editar("sinficha", activo=True, motivo="Reingreso")
        self.assertTrue(self.usuarios.buscar("sinficha").is_active)

    def test_baja_y_reactivacion_con_motivo(self):
        self.editar("ana", activo=False, motivo="Renuncia")
        self.assertFalse(self.usuarios.buscar("ana").is_active)
        self.editar("ana", activo=True, motivo="Reingreso")
        self.assertTrue(self.usuarios.buscar("ana").is_active)
        self.assertEqual(
            [(e.accion, e.campo_afectado, e.descripcion, e.valor_anterior, e.valor_nuevo) for e in self.eventos()],
            [("BAJA", "activo", "Renuncia", True, False),
             ("REACTIVACION", "activo", "Reingreso", False, True)],
        )
        self.assertEqual(self.alcances_vigentes("ana"), [("DOCENTE", date.min, "TEH", None)], "la baja no cierra nada")

    def test_datos_personales_quedan_en_la_bitacora_sin_pedir_motivo(self):
        r = self.editar("ana", nombres="Ana María", correo="ana.luna@unistmo.example")
        self.assertEqual(r.movimientos, [])
        [e] = self.eventos()
        self.assertEqual((e.accion, e.campo_afectado), ("EDICION", "nombres,correo"))
        self.assertEqual(e.valor_anterior, {"nombres": "Ana", "correo": "ana@unistmo.example"})
        self.assertEqual(e.valor_nuevo, {"nombres": "Ana María", "correo": "ana.luna@unistmo.example"})

    # ------------------------------------------------------------ un jefe por carrera

    def test_no_se_puede_nombrar_jefe_de_una_carrera_que_ya_tiene(self):
        # Luis ya es Jefe de Industrial (REF-TEH-05).
        self.assertRechaza(MSJ_JEFE_UNICO, "carrera", rol="JEFE_CARRERA", carrera="REF-TEH-05",
                           fecha_efectiva=QUINCE, motivo="Nombramiento")

    def test_si_se_puede_nombrar_jefe_de_una_carrera_sin_jefe(self):
        self.editar("ana", rol="JEFE_CARRERA", fecha_efectiva=QUINCE, motivo="Nombramiento")
        self.assertEqual(self.alcances_vigentes("ana"), [("JEFE_CARRERA", QUINCE, "TEH", "REF-TEH-04")])

    def test_el_jefe_actual_puede_editar_sus_datos(self):
        self.editar("luis", nombres="Luis Alberto")
        self.assertEqual(self.usuarios.buscar("luis").nombres, "Luis Alberto")

    def test_reactivar_a_un_jefe_si_su_carrera_ya_tiene_otro(self):
        self.editar("luis", activo=False, motivo="Licencia")
        self.editar("ana", rol="JEFE_CARRERA", carrera="REF-TEH-05", fecha_efectiva=QUINCE, motivo="Suplencia")
        self.f.bitacora.eventos.clear()
        self.assertRechaza(MSJ_JEFE_UNICO, "activo", id="luis", activo=True, motivo="Regresa")
