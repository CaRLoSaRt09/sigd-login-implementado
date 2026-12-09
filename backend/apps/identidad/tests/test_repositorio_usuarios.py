"""RepositorioUsuariosDjango: lo que necesita el alta de usuarios (docs/USUARIOS_CONTRATO.md).

Las reglas del alta se prueban en el servicio con el repositorio en memoria; aquí solo lo que depende de la
base de datos: búsquedas sin distinguir mayúsculas, vigencia de roles y que el guardado sea atómico.
"""
from datetime import date
from unittest import mock

from django.test import TestCase

from apps.core.excepciones import ReglaNegocio

from ..models import AsignacionRol, Rol, Usuario
from ..repositorios import RepositorioUsuariosDjango

HOY = date(2026, 12, 1)


def _usuario(numero, correo, **extra):
    u = Usuario(numero_empleado=numero, correo=correo, nombres="Persona", **extra)
    u.set_unusable_password()
    return u


class BusquedasTest(TestCase):
    def setUp(self):
        self.repo = RepositorioUsuariosDjango()
        self.baja = Usuario.objects.create_user(
            "baja@unistmo.example", None, numero_empleado="500", nombres="Baja", is_active=False
        )

    def test_buscar_por_correo_sin_distinguir_mayusculas_ni_espacios(self):
        self.assertEqual(self.repo.buscar_por_correo("  BAJA@Unistmo.Example "), self.baja)

    def test_buscar_por_correo_incluye_cuentas_dadas_de_baja(self):
        self.assertIsNone(self.repo.buscar_por_correo_activo("baja@unistmo.example"))
        self.assertIsNotNone(self.repo.buscar_por_correo("baja@unistmo.example"))

    def test_buscar_por_numero(self):
        self.assertEqual(self.repo.buscar_por_numero(" 500 "), self.baja)
        self.assertIsNone(self.repo.buscar_por_numero("501"))

    def test_rol_activo(self):
        docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        Rol.objects.create(codigo="VIEJO", nombre="Viejo", activo=False)
        self.assertEqual(self.repo.rol_activo("DOCENTE"), docente)
        self.assertIsNone(self.repo.rol_activo("VIEJO"))
        self.assertIsNone(self.repo.rol_activo("NO_EXISTE"))


class CuentaActivaConRolTest(TestCase):
    def setUp(self):
        self.repo = RepositorioUsuariosDjango()
        self.admin = Rol.objects.get(codigo="ADMINISTRADOR")  # lo crea la migración 0007
        self.u = Usuario.objects.create_user("a@unistmo.example", None, numero_empleado="1", nombres="A")

    def _asignar(self, inicio, fin=None):
        return AsignacionRol.objects.create(usuario=self.u, rol=self.admin, inicio=inicio, fin=fin)

    def test_sin_asignaciones(self):
        self.assertFalse(self.repo.hay_cuenta_activa_con_rol("ADMINISTRADOR", HOY))

    def test_asignacion_vigente_sin_fin(self):
        self._asignar(date(2026, 1, 1))
        self.assertTrue(self.repo.hay_cuenta_activa_con_rol("ADMINISTRADOR", HOY))

    def test_asignacion_terminada_o_futura_no_cuenta(self):
        self._asignar(date(2026, 1, 1), fin=date(2026, 6, 30))
        self._asignar(date(2027, 1, 1))
        self.assertFalse(self.repo.hay_cuenta_activa_con_rol("ADMINISTRADOR", HOY))

    def test_cuenta_dada_de_baja_no_cuenta(self):
        self._asignar(date(2026, 1, 1))
        self.u.is_active = False
        self.u.save()
        self.assertFalse(self.repo.hay_cuenta_activa_con_rol("ADMINISTRADOR", HOY))

    def test_rol_inactivo_no_cuenta(self):
        self._asignar(date(2026, 1, 1))
        self.admin.activo = False
        self.admin.save()
        self.assertFalse(self.repo.hay_cuenta_activa_con_rol("ADMINISTRADOR", HOY))


class CrearConRolTest(TestCase):
    def setUp(self):
        self.repo = RepositorioUsuariosDjango()
        self.docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        Usuario.objects.create_user("ana@unistmo.example", None, numero_empleado="209", nombres="Ana")

    def test_guarda_cuenta_y_rol_vigente_desde_inicio(self):
        nuevo = self.repo.crear_con_rol(_usuario("302", "elena@unistmo.example"), self.docente, HOY)
        guardado = Usuario.objects.get(pk=nuevo.pk)
        self.assertFalse(guardado.has_usable_password())
        self.assertEqual(self.repo.codigos_de_rol_vigentes(nuevo.pk, HOY), ["DOCENTE"])
        asignacion = AsignacionRol.objects.get(usuario=nuevo)
        self.assertEqual((asignacion.inicio, asignacion.fin), (HOY, None))

    def test_numero_repetido_lanza_regla_de_negocio_y_no_guarda(self):
        with self.assertRaises(ReglaNegocio) as ctx:
            self.repo.crear_con_rol(_usuario("209", "otra@unistmo.example"), self.docente, HOY)
        self.assertEqual(ctx.exception.detalle, {"campo": "numero_empleado"})
        self.assertEqual(Usuario.objects.count(), 1)
        self.assertEqual(AsignacionRol.objects.count(), 0)

    def test_correo_repetido_lanza_regla_de_negocio_y_no_guarda(self):
        with self.assertRaises(ReglaNegocio) as ctx:
            self.repo.crear_con_rol(_usuario("303", "ana@unistmo.example"), self.docente, HOY)
        self.assertEqual(ctx.exception.detalle, {"campo": "correo"})
        self.assertEqual(Usuario.objects.count(), 1)

    def test_correo_repetido_con_otras_mayusculas_tambien_lo_rechaza_la_base(self):
        """La red de seguridad (restricción UNIQUE) no debe distinguir mayúsculas.

        ``create_user`` solo pasa a minúsculas el dominio: una cuenta creada desde el admin o ``sembrar_demo``
        puede guardar «Luis.Lopez@…». Llamando al repositorio directamente (sin las revisiones del servicio),
        como pasaría con dos altas al mismo tiempo, la base de datos tiene que rechazar «luis.lopez@…».
        """
        Usuario.objects.create_user("Luis.Lopez@unistmo.example", None, numero_empleado="118", nombres="Luis")
        with self.assertRaises(ReglaNegocio) as ctx:
            self.repo.crear_con_rol(_usuario("304", "luis.lopez@unistmo.example"), self.docente, HOY)
        self.assertEqual(ctx.exception.detalle, {"campo": "correo"})
        self.assertFalse(Usuario.objects.filter(numero_empleado="304").exists())

    def test_si_falla_la_asignacion_no_queda_la_cuenta(self):
        with mock.patch.object(AsignacionRol.objects, "create", side_effect=RuntimeError("falla simulada")):
            with self.assertRaises(RuntimeError):
                self.repo.crear_con_rol(_usuario("302", "elena@unistmo.example"), self.docente, HOY)
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())


class ListarConRolesTest(TestCase):
    def setUp(self):
        self.repo = RepositorioUsuariosDjango()
        self.docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        self.jefe = Rol.objects.get(codigo="JEFE_CARRERA")  # lo crea la migración 0007

    def _cuenta(self, numero, nombres, primer="", segundo="", activa=True):
        return Usuario.objects.create_user(
            f"{numero}@unistmo.example", None, numero_empleado=numero, nombres=nombres,
            primer_apellido=primer, segundo_apellido=segundo, is_active=activa,
        )

    def test_orden_por_apellidos_y_nombres_incluye_bajas(self):
        self._cuenta("1", "Luis", "López")
        self._cuenta("2", "Ana", "Ramírez", "Cruz")
        self._cuenta("3", "Ana", "López", activa=False)
        self._cuenta("4", "Vicerrectoría")
        numeros = [u.numero_empleado for u, _ in self.repo.listar_con_vigentes(HOY)]
        self.assertEqual(numeros, ["4", "3", "1", "2"])

    def test_cada_cuenta_con_sus_roles_vigentes_ordenados(self):
        luis = self._cuenta("1", "Luis", "López")
        ana = self._cuenta("2", "Ana", "Ramírez")
        AsignacionRol.objects.create(usuario=luis, rol=self.jefe, inicio=date(2026, 1, 1))
        AsignacionRol.objects.create(usuario=luis, rol=self.docente, inicio=date(2026, 1, 1))
        AsignacionRol.objects.create(usuario=ana, rol=self.docente, inicio=date(2025, 1, 1), fin=date(2025, 12, 31))
        self.assertEqual(
            [(u.numero_empleado, [v.codigo for v in vs]) for u, vs in self.repo.listar_con_vigentes(HOY)],
            [("1", ["DOCENTE", "JEFE_CARRERA"]), ("2", [])],
        )

    def test_dos_consultas_sin_importar_cuantas_cuentas(self):
        for n in range(5):
            u = self._cuenta(str(n), "Persona")
            AsignacionRol.objects.create(usuario=u, rol=self.docente, inicio=date(2026, 1, 1))
        with self.assertNumQueries(2):
            self.repo.listar_con_vigentes(HOY)


class ActualizarTest(TestCase):
    """Editar y dar de baja: guardar la cuenta y, si cambia, el rol, en una sola transacción."""

    def setUp(self):
        self.repo = RepositorioUsuariosDjango()
        self.docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        self.jefe = Rol.objects.get(codigo="JEFE_CARRERA")
        self.ana = Usuario.objects.create_user("ana@unistmo.example", None, numero_empleado="209", nombres="Ana")
        AsignacionRol.objects.create(usuario=self.ana, rol=self.docente, inicio=date(2026, 1, 1))
        Usuario.objects.create_user("luis@unistmo.example", None, numero_empleado="118", nombres="Luis")

    def test_guarda_los_datos_sin_tocar_el_rol(self):
        self.ana.nombres = "Ana María"
        self.repo.actualizar(self.ana, HOY)
        self.assertEqual(Usuario.objects.get(pk=self.ana.pk).nombres, "Ana María")
        self.assertEqual(AsignacionRol.objects.filter(usuario=self.ana).count(), 1)

    def test_cambio_de_rol_cierra_el_anterior_ayer_y_abre_el_nuevo_hoy(self):
        self.repo.actualizar(self.ana, HOY, [(self.jefe, None, None)])
        anterior = AsignacionRol.objects.get(usuario=self.ana, rol=self.docente)
        self.assertEqual(anterior.fin, date(2026, 11, 30))
        nueva = AsignacionRol.objects.get(usuario=self.ana, rol=self.jefe)
        self.assertEqual((nueva.inicio, nueva.fin), (HOY, None))
        self.assertEqual(self.repo.codigos_de_rol_vigentes(self.ana.pk, HOY), ["JEFE_CARRERA"])

    def test_un_rol_que_empieza_hoy_se_borra_en_lugar_de_cerrarse(self):
        self.repo.actualizar(self.ana, HOY, [(self.jefe, None, None)])
        self.repo.actualizar(self.ana, HOY, [(self.docente, None, None)])
        self.assertFalse(AsignacionRol.objects.filter(usuario=self.ana, rol=self.jefe).exists())
        self.assertEqual(self.repo.codigos_de_rol_vigentes(self.ana.pk, HOY), ["DOCENTE"])

    def test_correo_de_otra_cuenta_lanza_regla_y_no_cambia_nada(self):
        self.ana.correo = "LUIS@unistmo.example"
        with self.assertRaises(ReglaNegocio) as ctx:
            self.repo.actualizar(self.ana, HOY, [(self.jefe, None, None)])
        self.assertEqual(ctx.exception.detalle, {"campo": "correo"})
        self.assertEqual(Usuario.objects.get(pk=self.ana.pk).correo, "ana@unistmo.example")
        self.assertEqual(self.repo.codigos_de_rol_vigentes(self.ana.pk, HOY), ["DOCENTE"], "el rol tampoco cambia")

    def test_reemplazo_con_campus_y_carrera_y_vigentes_los_devuelve(self):
        from apps.estructura.models import Campus, Carrera

        teh = Campus.objects.get(nombre="Tehuantepec")
        industrial = Carrera.objects.get(clave="REF-TEH-05")
        self.repo.actualizar(self.ana, date(2026, 11, 15), [(self.docente, teh, None), (self.jefe, teh, industrial)])
        self.assertEqual(
            [(v.codigo, v.inicio, v.campus_id, v.carrera_id) for v in self.repo.vigentes(self.ana.pk, HOY)],
            [("DOCENTE", date(2026, 11, 15), teh.pk, None), ("JEFE_CARRERA", date(2026, 11, 15), teh.pk, industrial.pk)],
        )
        self.assertEqual(AsignacionRol.objects.get(usuario=self.ana, inicio=date(2026, 1, 1)).fin, date(2026, 11, 14))

    def test_hay_cuenta_activa_con_rol_puede_excluir_una_cuenta(self):
        self.assertTrue(self.repo.hay_cuenta_activa_con_rol("DOCENTE", HOY))
        self.assertFalse(self.repo.hay_cuenta_activa_con_rol("DOCENTE", HOY, excluir=self.ana.pk))


class JefaturaPorCarreraTest(TestCase):
    """``hay_jefe_activo_en_carrera``: cuentas activas con Jefe de carrera vigente en esa carrera."""

    def setUp(self):
        from apps.estructura.models import Carrera

        self.repo = RepositorioUsuariosDjango()
        self.jefe = Rol.objects.get(codigo="JEFE_CARRERA")
        self.comp, self.ind = Carrera.objects.order_by("clave")[:2]
        self.u = Usuario.objects.create_user("jefe@unistmo.example", None, numero_empleado="140", nombres="Jefa")
        AsignacionRol.objects.create(usuario=self.u, rol=self.jefe, inicio=date(2026, 1, 1), carrera=self.comp)

    def test_encuentra_al_jefe_de_esa_carrera_y_no_al_de_otra(self):
        self.assertTrue(self.repo.hay_jefe_activo_en_carrera(self.comp.pk, HOY))
        self.assertFalse(self.repo.hay_jefe_activo_en_carrera(self.ind.pk, HOY))

    def test_excluye_a_la_propia_cuenta_y_a_las_dadas_de_baja(self):
        self.assertFalse(self.repo.hay_jefe_activo_en_carrera(self.comp.pk, HOY, excluir=self.u.pk))
        self.u.is_active = False
        self.u.save()
        self.assertFalse(self.repo.hay_jefe_activo_en_carrera(self.comp.pk, HOY))

    def test_una_jefatura_cerrada_no_cuenta(self):
        AsignacionRol.objects.filter(usuario=self.u).update(fin=date(2026, 11, 30))
        self.assertFalse(self.repo.hay_jefe_activo_en_carrera(self.comp.pk, HOY))
