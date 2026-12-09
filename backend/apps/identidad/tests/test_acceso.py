"""Acceso por correo + contraseña (sin código), reglas del código por correo y recuperación (docs/LOGIN_CONTRATO.md).

Las reglas del código (15 min, 3 intentos, reenvío) se prueban con la recuperación; la activación usa
el mismo mecanismo y tiene sus pruebas en test_activacion.py.
"""
from datetime import datetime, timedelta, timezone as tz

from django.contrib.auth.hashers import make_password
from django.core import mail
from django.test import SimpleTestCase, TestCase, override_settings

from ..dominio_acceso import (
    CodigoExpirado,
    CodigoIncorrecto,
    ContrasenaInvalida,
    CredencialesInvalidas,
    DesafioInvalido,
    IntentosAgotados,
    Proposito,
    ReenvioNoPermitido,
)
from ..models import DesafioVerificacion, Usuario
from ..repositorios import (
    RepositorioDesafiosDjango,
    RepositorioDesafiosMemoria,
    RepositorioUsuariosDjango,
    RepositorioUsuariosMemoria,
)
from ..servicios import ServicioAcceso, enmascarar_correo

CLAVE = "Unistmo#2026"
VALIDADORES = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


class Reloj:
    """Reloj controlable: ``avanzar(segundos=…)``."""

    def __init__(self):
        self.ahora = datetime(2026, 11, 30, 18, 0, tzinfo=tz.utc)

    def __call__(self):
        return self.ahora

    def avanzar(self, **delta):
        self.ahora += timedelta(**delta)


class Codigos:
    """Generador predecible: 111111, 222222, …"""

    def __init__(self):
        self.n = 0

    def __call__(self):
        self.n += 1
        return str(self.n % 10) * 6

    @property
    def ultimo(self):
        return str(self.n % 10) * 6


NUEVA = "OtraClave#2027larga"


class ServicioAccesoTest(SimpleTestCase):
    """Reglas del servicio con repositorios en memoria y correo locmem: sin base de datos."""

    def setUp(self):
        self.ana = Usuario(id="u1", correo="ana.ramirez@unistmo.example", nombres="Ana", numero_empleado="209")
        self.ana.password = make_password(CLAVE)
        inactivo = Usuario(id="u2", correo="baja@unistmo.example", nombres="Baja", numero_empleado="300", is_active=False)
        inactivo.password = make_password(CLAVE)
        self.usuarios = RepositorioUsuariosMemoria([self.ana, inactivo])
        self.desafios = RepositorioDesafiosMemoria()
        self.reloj = Reloj()
        self.codigos = Codigos()
        self.s = ServicioAcceso(self.usuarios, self.desafios, reloj=self.reloj, generar_codigo=self.codigos)

    def _recuperar(self):
        return self.s.solicitar_recuperacion("Ana.Ramirez@unistmo.example ")

    def _usar(self, desafio_id, codigo):
        """Usa el código (recuperación): si es correcto, la contraseña de Ana pasa a ser NUEVA."""
        self.s.restablecer_contrasena(desafio_id, codigo, NUEVA)

    # ---- iniciar sesión (sin código)

    def test_iniciar_acceso_devuelve_el_usuario_sin_mandar_codigo(self):
        self.assertEqual(self.s.iniciar_acceso("Ana.Ramirez@unistmo.example ", CLAVE).id, "u1")
        self.assertEqual(mail.outbox, [])
        self.assertEqual(self.desafios.listar(), [])

    def test_credenciales_invalidas_con_mensaje_unico(self):
        sin_activar = Usuario(id="u3", correo="pendiente@unistmo.example", nombres="P", numero_empleado="301")
        sin_activar.set_unusable_password()
        self.usuarios.guardar(sin_activar)
        mensajes = set()
        for correo, clave in [
            ("nadie@unistmo.example", CLAVE),  # no existe
            ("baja@unistmo.example", CLAVE),  # inactiva
            ("ana.ramirez@unistmo.example", "otra"),  # contraseña incorrecta
            ("pendiente@unistmo.example", ""),  # todavía sin activar
        ]:
            with self.assertRaises(CredencialesInvalidas) as e:
                self.s.iniciar_acceso(correo, clave)
            mensajes.add(e.exception.mensaje)
        self.assertEqual(len(mensajes), 1)
        self.assertEqual(mail.outbox, [])

    # ---- el código por correo

    def test_solicitar_envia_codigo_y_devuelve_desafio(self):
        d = self._recuperar()
        self.assertEqual(d.proposito, "RECUPERACION")
        self.assertEqual(d.correo_enmascarado, "an***@unistmo.example")
        self.assertEqual(d.intentos_restantes, 3)
        self.assertEqual(d.reenvios_restantes, 3)
        self.assertEqual(d.expira_en, self.reloj.ahora + timedelta(minutes=5))
        self.assertEqual(d.reenviar_desde, d.expira_en)  # se puede pedir otro justo cuando vence
        [m] = mail.outbox
        self.assertEqual(m.to, ["ana.ramirez@unistmo.example"])
        self.assertEqual(m.subject, "SIGD · Recupera tu contraseña")
        self.assertIn("111111", m.body)
        self.assertIn("5 minutos", m.body)
        self.assertIn("Si no fuiste tú, ignora este mensaje", m.body)

    def test_codigo_no_se_guarda_en_claro(self):
        d = self._recuperar()
        guardado = self.desafios.obtener(d.desafio_id)
        self.assertNotIn("111111", guardado.codigo_hash)
        self.assertEqual(len(guardado.codigo_hash), 64)  # HMAC-SHA256 en hexadecimal

    def test_pedir_otro_invalida_el_anterior(self):
        viejo = self._recuperar()
        self._recuperar()
        with self.assertRaises(DesafioInvalido):
            self._usar(viejo.desafio_id, "111111")

    def test_codigo_correcto_cambia_la_contrasena_y_gasta_el_desafio(self):
        d = self._recuperar()
        self._usar(d.desafio_id, "111111")
        self.assertTrue(self.ana.check_password(NUEVA))
        with self.assertRaises(DesafioInvalido):
            self._usar(d.desafio_id, "111111")

    def test_codigo_incorrecto_baja_intentos(self):
        d = self._recuperar()
        with self.assertRaises(CodigoIncorrecto) as e:
            self._usar(d.desafio_id, "000000")
        self.assertEqual(e.exception.detalle, {"intentos_restantes": 2})
        with self.assertRaises(CodigoIncorrecto) as e:
            self._usar(d.desafio_id, "12")  # formato inválido también cuenta
        self.assertEqual(e.exception.detalle["intentos_restantes"], 1)
        self._usar(d.desafio_id, "111111")
        self.assertTrue(self.ana.check_password(NUEVA))

    def test_tres_errores_bloquean(self):
        d = self._recuperar()
        for _ in range(2):
            with self.assertRaises(CodigoIncorrecto):
                self._usar(d.desafio_id, "000000")
        with self.assertRaises(IntentosAgotados):
            self._usar(d.desafio_id, "000000")
        with self.assertRaises(IntentosAgotados):  # ni con el correcto
            self._usar(d.desafio_id, "111111")
        with self.assertRaises(IntentosAgotados):  # ni reenviando
            self.reloj.avanzar(minutes=5)
            self.s.reenviar_codigo(d.desafio_id)
        self.assertTrue(self.ana.check_password(CLAVE))

    def test_expira_a_los_5_minutos(self):
        d = self._recuperar()
        self.reloj.avanzar(minutes=5)
        with self.assertRaises(CodigoExpirado):
            self._usar(d.desafio_id, "111111")
        d = self._recuperar()
        self.reloj.avanzar(minutes=4, seconds=59)
        self._usar(d.desafio_id, self.codigos.ultimo)
        self.assertTrue(self.ana.check_password(NUEVA))

    def test_desafio_inexistente_o_de_otro_proposito(self):
        with self.assertRaises(DesafioInvalido):
            self._usar("no-existe", "111111")
        r = self._recuperar()
        with self.assertRaises(DesafioInvalido):
            self.s.activar_cuenta(r.desafio_id, "111111", NUEVA)

    # ---- reenviar

    def test_reenvio_solo_cuando_vence_el_codigo(self):
        d = self._recuperar()
        self.reloj.avanzar(minutes=2)
        with self.assertRaises(ReenvioNoPermitido) as e:
            self.s.reenviar_codigo(d.desafio_id)
        self.assertEqual(e.exception.detalle, {"segundos": 180})
        self.reloj.avanzar(minutes=3)
        r = self.s.reenviar_codigo(d.desafio_id)
        self.assertEqual(r.reenvios_restantes, 2)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("222222", mail.outbox[-1].body)

    def test_reenvio_cambia_codigo_y_reinicia_intentos_y_vencimiento(self):
        d = self._recuperar()
        with self.assertRaises(CodigoIncorrecto):
            self._usar(d.desafio_id, "000000")
        self.reloj.avanzar(minutes=5)
        r = self.s.reenviar_codigo(d.desafio_id)
        self.assertEqual(r.intentos_restantes, 3)
        self.assertEqual(r.expira_en, self.reloj.ahora + timedelta(minutes=5))
        self.assertEqual(r.reenviar_desde, r.expira_en)
        self.reloj.avanzar(minutes=4)
        with self.assertRaises(CodigoIncorrecto):
            self._usar(d.desafio_id, "111111")  # el código anterior ya no sirve
        self._usar(d.desafio_id, "222222")
        self.assertTrue(self.ana.check_password(NUEVA))

    def test_maximo_tres_reenvios(self):
        d = self._recuperar()
        for _ in range(3):
            self.reloj.avanzar(minutes=5)
            self.s.reenviar_codigo(d.desafio_id)
        self.reloj.avanzar(minutes=5)
        with self.assertRaises(ReenvioNoPermitido) as e:
            self.s.reenviar_codigo(d.desafio_id)
        self.assertEqual(e.exception.detalle, {"segundos": 0})

    # ---- recuperación

    def test_recuperacion_misma_respuesta_exista_o_no(self):
        si = self.s.solicitar_recuperacion("ana.ramirez@unistmo.example")
        no = self.s.solicitar_recuperacion("nadie@unistmo.example")
        self.assertEqual(si.proposito, no.proposito)
        self.assertEqual((si.intentos_restantes, si.reenvios_restantes), (no.intentos_restantes, no.reenvios_restantes))
        self.assertEqual((si.expira_en, si.reenviar_desde), (no.expira_en, no.reenviar_desde))
        self.assertEqual(no.correo_enmascarado, "na***@unistmo.example")
        [m] = mail.outbox  # solo al correo que existe
        self.assertEqual(m.subject, "SIGD · Recupera tu contraseña")
        # El desafío vacío nunca acepta un código, ni el que «se habría» generado.
        for codigo in ("111111", "222222"):
            with self.assertRaises(CodigoIncorrecto):
                self.s.restablecer_contrasena(no.desafio_id, codigo, NUEVA)
        # Y se puede «reenviar» igual que uno real, sin enviar nada.
        self.reloj.avanzar(minutes=5)
        self.assertEqual(self.s.reenviar_codigo(no.desafio_id).reenvios_restantes, 2)
        self.assertEqual(len(mail.outbox), 1)

    @override_settings(AUTH_PASSWORD_VALIDATORS=VALIDADORES)
    def test_restablecer_con_contrasena_debil(self):
        r = self._recuperar()
        with self.assertRaises(ContrasenaInvalida) as e:
            self.s.restablecer_contrasena(r.desafio_id, "111111", "12345")
        self.assertTrue(e.exception.detalle["mensajes"])
        # El código sigue sirviendo y la contraseña no cambió.
        self.assertTrue(self.ana.check_password(CLAVE))
        self._usar(r.desafio_id, "111111")

    def test_restablecer_correcto_y_entrar_con_la_nueva(self):
        r = self._recuperar()
        self._usar(r.desafio_id, self.codigos.ultimo)
        ana = self.usuarios.obtener("u1")
        self.assertTrue(ana.check_password(NUEVA))
        self.assertFalse(ana.check_password(CLAVE))
        with self.assertRaises(CredencialesInvalidas):
            self.s.iniciar_acceso("ana.ramirez@unistmo.example", CLAVE)
        self.assertEqual(self.s.iniciar_acceso("ana.ramirez@unistmo.example", NUEVA).id, "u1")

    def test_enmascarar(self):
        self.assertEqual(enmascarar_correo("ana@unistmo.example"), "an***@unistmo.example")
        self.assertEqual(enmascarar_correo("al@x.mx"), "a***@x.mx")
        self.assertEqual(enmascarar_correo("sin-arroba"), "***")


class ServicioAccesoDjangoTest(TestCase):
    """El mismo mecanismo contra la base de datos (repositorios Django)."""

    def setUp(self):
        self.ana = Usuario.objects.create_user(
            "ana.ramirez@unistmo.example", CLAVE, numero_empleado="209", nombres="Ana", primer_apellido="Ramírez"
        )
        self.reloj = Reloj()
        self.codigos = Codigos()
        self.s = ServicioAcceso(
            RepositorioUsuariosDjango(), RepositorioDesafiosDjango(), reloj=self.reloj, generar_codigo=self.codigos
        )

    def test_acceso_directo(self):
        self.assertEqual(self.s.iniciar_acceso("ANA.RAMIREZ@unistmo.example", CLAVE), self.ana)
        self.assertEqual(DesafioVerificacion.objects.count(), 0)

    def test_bloqueo_tras_tres_errores(self):
        d = self.s.solicitar_recuperacion("ANA.RAMIREZ@unistmo.example")
        fila = DesafioVerificacion.objects.get(pk=d.desafio_id)
        self.assertEqual((fila.usuario_id, fila.proposito), (self.ana.id, Proposito.RECUPERACION))
        self.assertNotEqual(fila.codigo_hash, "111111")
        for esperados in (2, 1):
            with self.assertRaises(CodigoIncorrecto) as e:
                self.s.restablecer_contrasena(d.desafio_id, "000000", NUEVA)
            self.assertEqual(e.exception.detalle["intentos_restantes"], esperados)
        with self.assertRaises(IntentosAgotados):
            self.s.restablecer_contrasena(d.desafio_id, "000000", NUEVA)
        self.assertTrue(DesafioVerificacion.objects.get(pk=d.desafio_id).bloqueado)

    def test_recuperacion_y_reenvio(self):
        vacio = self.s.solicitar_recuperacion("nadie@unistmo.example")
        self.assertIsNone(DesafioVerificacion.objects.get(pk=vacio.desafio_id).usuario_id)
        r = self.s.solicitar_recuperacion("ana.ramirez@unistmo.example")
        self.reloj.avanzar(minutes=5)
        r = self.s.reenviar_codigo(r.desafio_id)
        self.assertEqual(r.reenvios_restantes, 2)
        self.s.restablecer_contrasena(r.desafio_id, self.codigos.ultimo, NUEVA)
        self.ana.refresh_from_db()
        self.assertTrue(self.ana.check_password(NUEVA))
        self.assertIsNotNone(DesafioVerificacion.objects.get(pk=r.desafio_id).usado_en)
        self.assertEqual(len(mail.outbox), 2)
