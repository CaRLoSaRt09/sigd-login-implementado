"""Activar cuenta: correo → código por correo → código + contraseña nueva (docs/LOGIN_CONTRATO.md)."""
from datetime import date
from smtplib import SMTPException
from unittest import mock

from django.contrib.auth.hashers import make_password
from django.core import mail
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from ..dominio_acceso import (
    CodigoExpirado,
    CodigoIncorrecto,
    ContrasenaInvalida,
    CorreoNoEnviado,
    CredencialesInvalidas,
    DesafioInvalido,
    IntentosAgotados,
    Proposito,
)
from ..models import AsignacionRol, Rol, Usuario
from ..repositorios import RepositorioDesafiosMemoria, RepositorioUsuariosMemoria
from ..servicios import ServicioAcceso
from ..validadores import ComposicionValidator
from .test_acceso import CLAVE, Codigos, Reloj
from .test_api_acceso import codigo_del_ultimo_correo

NUEVA = "MiClaveSegura#2027"


class ServicioActivacionTest(SimpleTestCase):
    """Reglas de la activación con repositorios en memoria y correo locmem: sin base de datos."""

    def setUp(self):
        self.diana = Usuario(id="u1", correo="diana.cruz@unistmo.example", nombres="Diana", numero_empleado="301")
        self.diana.set_unusable_password()  # dada de alta por Administración, sin contraseña
        self.ana = Usuario(id="u2", correo="ana.ramirez@unistmo.example", nombres="Ana", numero_empleado="209")
        self.ana.password = make_password(CLAVE)  # ya activada
        baja = Usuario(id="u3", correo="baja@unistmo.example", nombres="Baja", numero_empleado="300", is_active=False)
        baja.set_unusable_password()
        self.usuarios = RepositorioUsuariosMemoria([self.diana, self.ana, baja])
        self.desafios = RepositorioDesafiosMemoria()
        self.codigos = Codigos()
        self.reloj = Reloj()
        self.s = ServicioAcceso(self.usuarios, self.desafios, reloj=self.reloj, generar_codigo=self.codigos)

    def test_correo_codigo_y_contrasena_activan_la_cuenta(self):
        d = self.s.solicitar_activacion(" Diana.Cruz@unistmo.example")
        self.assertEqual(d.proposito, Proposito.ACTIVACION)
        self.assertEqual(d.correo_enmascarado, "di***@unistmo.example")
        [m] = mail.outbox
        self.assertEqual(m.subject, "SIGD · Activa tu cuenta")
        self.assertIn("111111", m.body)
        self.assertFalse(self.diana.has_usable_password())

        self.assertIsNone(self.s.activar_cuenta(d.desafio_id, "111111", NUEVA))
        self.assertTrue(self.diana.check_password(NUEVA))
        self.assertIsNotNone(self.desafios.buscar(d.desafio_id).usado_en)
        # Desde ahora entra como cualquiera: correo + contraseña.
        self.assertEqual(self.s.iniciar_acceso("diana.cruz@unistmo.example", NUEVA).id, "u1")

    def test_el_codigo_solo_sirve_una_vez(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)
        with self.assertRaises(DesafioInvalido):
            self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)

    def test_misma_respuesta_si_no_existe_ya_esta_activada_o_dada_de_baja(self):
        real = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        for correo in ("nadie@unistmo.example", "ana.ramirez@unistmo.example", "baja@unistmo.example"):
            otro = self.s.solicitar_activacion(correo)
            self.assertEqual(
                (otro.proposito, otro.intentos_restantes, otro.reenvios_restantes, otro.expira_en),
                (real.proposito, real.intentos_restantes, real.reenvios_restantes, real.expira_en),
            )
            with self.assertRaises(CodigoIncorrecto):  # ningún código abre esos desafíos
                self.s.activar_cuenta(otro.desafio_id, self.codigos.ultimo, NUEVA)
        self.assertEqual(len(mail.outbox), 1)  # solo el de Diana
        self.assertTrue(self.ana.check_password(CLAVE))  # la cuenta activada no cambió

    def test_contrasena_debil_no_gasta_el_codigo(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        with self.assertRaises(ContrasenaInvalida) as e:
            self.s.activar_cuenta(d.desafio_id, "111111", "diana2027")
        self.assertIn("Falta una mayúscula.", e.exception.detalle["mensajes"])
        self.assertFalse(self.diana.has_usable_password())
        self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)  # el código sigue sirviendo
        self.assertTrue(self.diana.check_password(NUEVA))

    def test_tres_codigos_incorrectos_bloquean(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        for _ in range(2):
            with self.assertRaises(CodigoIncorrecto):
                self.s.activar_cuenta(d.desafio_id, "999999", NUEVA)
        with self.assertRaises(IntentosAgotados):
            self.s.activar_cuenta(d.desafio_id, "999999", NUEVA)
        with self.assertRaises(IntentosAgotados):
            self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)
        self.assertFalse(self.diana.has_usable_password())

    def test_el_codigo_de_activacion_no_sirve_para_recuperar(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        with self.assertRaises(DesafioInvalido):
            self.s.restablecer_contrasena(d.desafio_id, "111111", NUEVA)

    def test_si_se_activo_por_otro_camino_el_desafio_ya_no_sirve(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.usuarios.guardar_contrasena(self.diana, "OtraClave#2027larga")  # p. ej. por «¿Olvidaste…?»
        with self.assertRaises(DesafioInvalido):
            self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)
        self.assertTrue(self.diana.check_password("OtraClave#2027larga"))

    def test_al_terminar_el_tiempo_el_codigo_ya_no_sirve(self):
        """El contador de la pantalla es la vigencia del código: al llegar a cero vence y solo queda pedir otro."""
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.reloj.avanzar(minutes=5)
        with self.assertRaises(CodigoExpirado):
            self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)
        self.assertFalse(self.diana.has_usable_password())
        self.s.reenviar_codigo(d.desafio_id)
        self.s.activar_cuenta(d.desafio_id, "222222", NUEVA)
        self.assertTrue(self.diana.check_password(NUEVA))

    def test_reenviar_manda_otro_codigo(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.reloj.avanzar(minutes=5)
        self.s.reenviar_codigo(d.desafio_id)
        self.assertEqual(len(mail.outbox), 2)
        with self.assertRaises(CodigoIncorrecto):
            self.s.activar_cuenta(d.desafio_id, "111111", NUEVA)  # el anterior ya no sirve
        self.s.activar_cuenta(d.desafio_id, "222222", NUEVA)
        self.assertTrue(self.diana.check_password(NUEVA))

    def test_cuenta_sin_activar_no_puede_entrar(self):
        with self.assertRaises(CredencialesInvalidas):
            self.s.iniciar_acceso("diana.cruz@unistmo.example", "")
        self.assertEqual(mail.outbox, [])

    # ------------------------------------------------------------ no revelar cuentas pendientes

    def test_cada_solicitud_crea_un_desafio_nuevo_y_el_anterior_deja_de_servir(self):
        """Si se reutilizara el desafío abierto, cualquiera que escriba el correo obtendría el id del código
        que le llegó a la persona y podría gastarle los 3 intentos."""
        primero = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        segundo = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.assertNotEqual(primero.desafio_id, segundo.desafio_id)
        with self.assertRaises(DesafioInvalido):
            self.s.activar_cuenta(primero.desafio_id, "111111", NUEVA)
        self.s.activar_cuenta(segundo.desafio_id, "222222", NUEVA)
        self.assertTrue(self.diana.check_password(NUEVA))

    def test_con_un_codigo_pendiente_responde_igual_que_si_la_cuenta_no_existiera(self):
        self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.reloj.avanzar(minutes=5)
        pendiente = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        nadie = self.s.solicitar_activacion("nadie@unistmo.example")
        for campo in ("expira_en", "intentos_restantes", "reenviar_desde", "reenvios_restantes"):
            self.assertEqual(getattr(pendiente, campo), getattr(nadie, campo), campo)

    # ------------------------------------------------------------ el correo no sale

    def test_si_el_correo_no_sale_avisa_y_el_desafio_no_queda_vigente(self):
        with mock.patch("apps.identidad.servicios.enviar_correo", side_effect=SMTPException("sin servidor")):
            with self.assertRaises(CorreoNoEnviado) as ctx:
                self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.assertEqual(ctx.exception.estado_http, 503)
        [desafio] = self.desafios.listar()
        self.assertIsNotNone(desafio.usado_en)
        # La siguiente solicitud funciona normal.
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.s.activar_cuenta(d.desafio_id, "222222", NUEVA)

    def test_si_el_reenvio_no_sale_avisa_y_hay_que_volver_a_empezar(self):
        d = self.s.solicitar_activacion("diana.cruz@unistmo.example")
        self.reloj.avanzar(minutes=5)
        with mock.patch("apps.identidad.servicios.enviar_correo", side_effect=SMTPException("sin servidor")):
            with self.assertRaises(CorreoNoEnviado):
                self.s.reenviar_codigo(d.desafio_id)
        with self.assertRaises(DesafioInvalido):
            self.s.activar_cuenta(d.desafio_id, "222222", NUEVA)

    def test_el_correo_trae_version_html_con_el_codigo(self):
        self.s.solicitar_activacion("diana.cruz@unistmo.example")
        [m] = mail.outbox
        [(html, tipo)] = m.alternatives
        self.assertEqual(tipo, "text/html")
        self.assertIn("111111", html)
        self.assertIn("Diana", html)


class ComposicionTest(SimpleTestCase):
    def test_dice_todo_lo_que_falta(self):
        v = ComposicionValidator()
        v.validate("Unistmo#2026")
        with self.assertRaises(ValidationError) as e:
            v.validate("abcdefgh")
        self.assertEqual(
            sorted(x.code for x in e.exception.error_list), ["falta_especial", "falta_mayuscula", "falta_numero"]
        )
        v.validate("Ñandú#2027")  # acentos y ñ cuentan como letras


class ActivacionApiTest(TestCase):
    """De punta a punta: vistas → servicio real → BD de prueba → correo locmem."""

    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.u = Usuario.objects.create_user(
            "diana.cruz@unistmo.example", None, numero_empleado="301", nombres="Diana", primer_apellido="Cruz"
        )
        AsignacionRol.objects.create(usuario=self.u, rol=Rol.objects.get(codigo="DOCENTE"), inicio=date(2026, 1, 1))
        self.c = APIClient()

    def post(self, nombre, datos):
        return self.c.post(reverse(nombre), datos, format="json")

    def test_flujo_completo_y_despues_entra(self):
        self.assertFalse(self.u.has_usable_password())  # create_user sin contraseña = pendiente de activar
        r = self.post("activacion", {"correo": "diana.cruz@unistmo.example"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["proposito"], "ACTIVACION")
        r = self.post("activacion-activar", {"desafio_id": r.json()["desafio_id"], "codigo": codigo_del_ultimo_correo(), "password": NUEVA})
        self.assertEqual(r.status_code, 204, r.content)
        self.assertEqual(self.c.get(reverse("sesion")).status_code, 204)  # activar no inicia sesión
        r = self.post("acceso", {"correo": "diana.cruz@unistmo.example", "password": NUEVA})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["modulos"], ["plan", "informe"])

    def test_codigo_incorrecto_responde_intentos(self):
        r = self.post("activacion", {"correo": "diana.cruz@unistmo.example"})
        r = self.post("activacion-activar", {"desafio_id": r.json()["desafio_id"], "codigo": "000000", "password": NUEVA})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["codigo"], "codigo_incorrecto")
        self.assertEqual(r.json()["detalle"]["intentos_restantes"], 2)

    def test_contrasena_debil_responde_422_con_motivos(self):
        r = self.post("activacion", {"correo": "diana.cruz@unistmo.example"})
        r = self.post("activacion-activar", {"desafio_id": r.json()["desafio_id"], "codigo": codigo_del_ultimo_correo(), "password": "123"})
        self.assertEqual(r.status_code, 422)
        self.assertEqual(r.json()["codigo"], "contrasena_invalida")
        self.assertTrue(r.json()["detalle"]["mensajes"])

    def test_correo_desconocido_responde_igual_sin_enviar(self):
        r = self.post("activacion", {"correo": "nadie@unistmo.example"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["proposito"], "ACTIVACION")
        self.assertEqual(mail.outbox, [])

    def test_si_el_correo_no_sale_responde_503(self):
        with mock.patch("apps.identidad.servicios.enviar_correo", side_effect=SMTPException("sin servidor")):
            r = self.post("activacion", {"correo": "diana.cruz@unistmo.example"})
        self.assertEqual(r.status_code, 503, r.content)
        self.assertEqual(r.json()["codigo"], "correo_no_enviado")
        self.assertTrue(r.json()["mensaje"])

    def test_reenvio_por_su_ruta(self):
        r = self.post("activacion", {"correo": "diana.cruz@unistmo.example"})
        r = self.post("activacion-reenviar", {"desafio_id": r.json()["desafio_id"]})
        self.assertEqual(r.status_code, 429)  # hay que esperar 60 s
        self.assertEqual(r.json()["codigo"], "reenvio_no_permitido")
