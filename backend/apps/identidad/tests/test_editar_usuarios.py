"""Editar y dar de baja cuentas: reglas de ServicioUsuarios.editar con el repositorio en memoria, sin base de datos
(docs/USUARIOS_CONTRATO.md, «Editar y dar de baja»)."""
from datetime import date, timedelta
from smtplib import SMTPException
from unittest import mock

from django.core import mail
from django.test import SimpleTestCase

from apps.core.excepciones import NoEncontrado, ReglaNegocio
from apps.docentes.models import Docente

from ..dominio_usuarios import (
    MSJ_ADMINISTRACION_REQUERIDA,
    MSJ_ADMINISTRACION_UNICA,
    MSJ_CORREO_REPETIDO,
    MSJ_NUMERO_REPETIDO,
    MSJ_NUMERO_SOLO_DIGITOS,
    MSJ_ROL_INVALIDO,
)
from ..models import Rol, Usuario
from ..repositorios import RepositorioUsuariosMemoria
from ..servicios import ServicioUsuarios
from .ficha_de_prueba import ficha_de_prueba

HOY = date(2026, 12, 1)
AYER = HOY - timedelta(days=1)


def _cuenta(id, numero, correo, activa=True, pendiente=False):
    u = Usuario(id=id, numero_empleado=numero, correo=correo, nombres="Persona", primer_apellido="Uno", is_active=activa)
    if pendiente:
        u.set_unusable_password()
    else:
        u.set_password("Unistmo#2026")
    return u


class EditarUsuarioTest(SimpleTestCase):
    def setUp(self):
        mail.outbox = []
        self.ana = _cuenta("u1", "209", "ana.ramirez@unistmo.example")
        self.admin = _cuenta("u2", "001", "administracion@unistmo.example")
        self.coord = _cuenta("u3", "000", "coordinacion@unistmo.example", activa=False)
        self.nueva = _cuenta("u4", "302", "elena@unistmo.example", pendiente=True)
        catalogo = [
            Rol(codigo=c, nombre=c) for c in ("DOCENTE", "JEFE_CARRERA", "ADMINISTRADOR")
        ] + [Rol(codigo="VIEJO", nombre="Rol retirado", activo=False)]
        self.usuarios = RepositorioUsuariosMemoria(
            [self.ana, self.admin, self.coord, self.nueva],
            roles={"u1": ["DOCENTE"], "u2": ["ADMINISTRADOR"], "u3": ["ADMINISTRADOR", "JEFE_CARRERA"], "u4": ["DOCENTE"]},
            catalogo_roles=catalogo,
            alcances={("u1", "DOCENTE"): ("TEH", None), ("u4", "DOCENTE"): ("TEH", None),
                      ("u3", "JEFE_CARRERA"): ("TEH", "REF-TEH-05")},
        )
        f = ficha_de_prueba()
        # Ficha completa de las cuentas académicas (docentes y jefatura): categoría y carrera abierta.
        for cuenta, carrera in ((self.ana, "REF-TEH-04"), (self.coord, "REF-TEH-05"), (self.nueva, "REF-TEH-04")):
            d = f.docentes.guardar_docente(Docente(usuario=cuenta, categoria=f.docentes.categoria("ASO-A"),
                                                   fecha_ingreso=date(2026, 1, 1)))
            f.docentes.abrir_adscripcion(d, f.estructura.carrera(carrera), date(2026, 1, 1))
        self.s = ServicioUsuarios(self.usuarios, f.estructura, f.docentes, f.bitacora, hoy=lambda: HOY)

    def roles(self, id):
        return self.usuarios.codigos_de_rol_vigentes(id, HOY)

    def assertRechaza(self, mensaje, campo, id="u1", **cambios):
        with self.assertRaises(ReglaNegocio) as ctx:
            self.s.editar(id, **cambios)
        self.assertEqual(ctx.exception.mensaje, mensaje)
        self.assertEqual(ctx.exception.detalle, {"campo": campo})

    # ------------------------------------------------------------ datos de la cuenta

    def test_cambia_nombre_numero_y_correo_normalizados(self):
        r = self.s.editar(
            "u1", numero_empleado=" 210 ", nombres=" Ana María ", primer_apellido="Ramírez",
            segundo_apellido="Luna", correo="  Ana.Luna@Unistmo.Example ",
        )
        u = self.usuarios.buscar("u1")
        self.assertIs(r.usuario, u)
        self.assertEqual(
            (u.numero_empleado, u.nombres, u.primer_apellido, u.segundo_apellido, u.correo),
            ("210", "Ana María", "Ramírez", "Luna", "ana.luna@unistmo.example"),
        )

    def test_solo_cambia_lo_que_se_envia(self):
        self.s.editar("u1", nombres="Ana")
        u = self.usuarios.buscar("u1")
        self.assertEqual((u.nombres, u.primer_apellido, u.numero_empleado, u.correo),
                         ("Ana", "Uno", "209", "ana.ramirez@unistmo.example"))
        self.assertEqual(self.roles("u1"), ["DOCENTE"])

    def test_puede_conservar_su_propio_numero_y_correo(self):
        self.s.editar("u1", numero_empleado="209", correo="ANA.RAMIREZ@unistmo.example")
        self.assertEqual(self.usuarios.buscar("u1").correo, "ana.ramirez@unistmo.example")

    def test_cuenta_que_no_existe(self):
        with self.assertRaises(NoEncontrado):
            self.s.editar("no-existe", nombres="X")

    # ------------------------------------------------------------ reglas, en el orden del contrato

    def test_numero_solo_digitos(self):
        self.assertRechaza(MSJ_NUMERO_SOLO_DIGITOS, "numero_empleado", numero_empleado="20A")

    def test_numero_de_otra_cuenta(self):
        self.assertRechaza(MSJ_NUMERO_REPETIDO, "numero_empleado", numero_empleado="001")

    def test_correo_de_otra_cuenta_aunque_este_de_baja(self):
        self.assertRechaza(MSJ_CORREO_REPETIDO, "correo", correo="COORDINACION@unistmo.example")

    def test_rol_que_no_existe_o_retirado(self):
        self.assertRechaza(MSJ_ROL_INVALIDO, "rol", rol="NO_EXISTE")
        self.assertRechaza(MSJ_ROL_INVALIDO, "rol", rol="VIEJO")

    def test_una_regla_rota_no_cambia_nada(self):
        self.assertRechaza(MSJ_CORREO_REPETIDO, "correo", nombres="Otro", correo="administracion@unistmo.example")
        u = self.usuarios.buscar("u1")
        self.assertEqual((u.nombres, u.correo), ("Persona", "ana.ramirez@unistmo.example"))

    # ------------------------------------------------------------ cambio de rol

    def test_cambiar_rol_cierra_el_anterior_ayer_y_el_nuevo_empieza_hoy(self):
        self.s.editar("u1", rol="JEFE_CARRERA", fecha_efectiva=HOY, motivo="Nombramiento")
        self.assertEqual(self.roles("u1"), ["JEFE_CARRERA"])
        self.assertEqual(self.usuarios.codigos_de_rol_vigentes("u1", AYER), ["DOCENTE"], "el historial se conserva")
        self.assertIn(("u1", "JEFE_CARRERA", HOY, None), self.usuarios.asignaciones)

    def test_un_rol_que_empezo_hoy_se_reemplaza_sin_dejar_historial_invertido(self):
        self.s.editar("u1", rol="JEFE_CARRERA", fecha_efectiva=HOY, motivo="Nombramiento")
        self.s.editar("u1", rol="DOCENTE", fecha_efectiva=HOY, motivo="Corrección")
        self.assertEqual(self.roles("u1"), ["DOCENTE"])
        self.assertNotIn(("u1", "JEFE_CARRERA", HOY, None), self.usuarios.asignaciones)
        self.assertTrue(all(fin is None or fin >= inicio for _, _, inicio, fin in self.usuarios.asignaciones))

    def test_enviar_un_rol_que_ya_tiene_no_toca_sus_otros_roles(self):
        self.s.editar("u3", rol="ADMINISTRADOR", nombres="Coordinación")
        self.assertEqual(self.roles("u3"), ["ADMINISTRADOR", "JEFE_CARRERA"])

    # ------------------------------------------------------------ administración general

    def test_no_se_da_administracion_si_ya_hay_otra_activa(self):
        self.assertRechaza(MSJ_ADMINISTRACION_UNICA, "rol", rol="ADMINISTRADOR")

    def test_no_se_reactiva_otra_administracion(self):
        self.assertRechaza(MSJ_ADMINISTRACION_UNICA, "activo", id="u3", activo=True)

    def test_la_unica_administracion_activa_no_se_da_de_baja(self):
        self.assertRechaza(MSJ_ADMINISTRACION_REQUERIDA, "activo", id="u2", activo=False)
        self.assertTrue(self.usuarios.buscar("u2").is_active)

    def test_la_unica_administracion_activa_no_cambia_de_rol(self):
        self.assertRechaza(MSJ_ADMINISTRACION_REQUERIDA, "rol", id="u2", rol="DOCENTE", campus="TEH",
                           carrera="REF-TEH-04", categoria="ASO-A", fecha_efectiva=HOY, motivo="x")
        self.assertEqual(self.roles("u2"), ["ADMINISTRADOR"])

    # ------------------------------------------------------------ baja y reactivación

    def test_dar_de_baja_y_reactivar_conserva_sus_roles(self):
        self.s.editar("u1", activo=False, motivo="Renuncia")
        self.assertFalse(self.usuarios.buscar("u1").is_active)
        self.assertIsNone(self.usuarios.buscar_por_correo_activo("ana.ramirez@unistmo.example"), "ya no puede entrar")
        self.assertEqual(self.roles("u1"), ["DOCENTE"])
        self.s.editar("u1", activo=True, motivo="Reingreso")
        self.assertTrue(self.usuarios.buscar("u1").is_active)

    # ------------------------------------------------------------ aviso al corregir el correo de una cuenta nueva

    def test_corregir_el_correo_de_una_cuenta_sin_activar_le_manda_el_aviso(self):
        r = self.s.editar("u4", correo="elena.martinez@unistmo.example")
        self.assertIs(r.invitacion_enviada, True)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["elena.martinez@unistmo.example"])

    def test_sin_cambio_de_correo_o_con_cuenta_activada_no_hay_aviso(self):
        self.assertIsNone(self.s.editar("u4", nombres="Elena").invitacion_enviada)
        self.assertIsNone(self.s.editar("u1", correo="ana.luna@unistmo.example").invitacion_enviada)
        self.assertEqual(mail.outbox, [])

    def test_si_el_aviso_no_sale_el_cambio_se_queda(self):
        with mock.patch("apps.identidad.servicios.enviar_correo", side_effect=SMTPException("caído")):
            r = self.s.editar("u4", correo="elena.martinez@unistmo.example")
        self.assertIs(r.invitacion_enviada, False)
        self.assertEqual(self.usuarios.buscar("u4").correo, "elena.martinez@unistmo.example")
