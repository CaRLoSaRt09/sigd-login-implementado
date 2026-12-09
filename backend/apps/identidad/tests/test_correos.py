"""Correos del SIGD (propuesta D, 2026-12-07): tarjeta de Material 3 con el ícono del sobre (desde el 2026-12-08,
en lugar del escudo), sin la dirección del enlace a la vista y con «tu correo» en lugar de «correo institucional»."""
from django.core import mail
from django.test import SimpleTestCase, override_settings

from ..correo import enviar_correo, redactar_codigo, redactar_invitacion
from ..dominio_acceso import Proposito

URL = "https://sigd.example/acceso/activar"


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class CorreosTest(SimpleTestCase):
    def enviar(self, asunto, cuerpo, html):
        enviar_correo(asunto, cuerpo, html, "elena@unistmo.example")
        [m] = mail.outbox
        return m, m.message()

    def test_el_encabezado_lleva_el_icono_del_sobre_sin_imagenes_adjuntas(self):
        """Decisión del 2026-12-08: vuelve el ícono del sobre (✉) en lugar del escudo."""
        m, msg = self.enviar(*redactar_invitacion("Elena", URL))
        self.assertEqual(m.to, ["elena@unistmo.example"])
        html = msg.get_body(("html",)).get_content()
        self.assertIn("✉", html)
        self.assertNotIn("cid:", html)
        self.assertEqual([p for p in msg.walk() if p.get_content_maintype() == "image"], [])
        self.assertIn("Universidad del Istmo", html)
        self.assertIsNotNone(msg.get_body(("plain",)))

    def test_invitacion_sin_la_direccion_a_la_vista_y_con_tu_correo(self):
        asunto, cuerpo, html = redactar_invitacion("Elena", URL)
        self.assertIn(f'href="{URL}"', html, "el botón lleva el enlace")
        self.assertEqual(html.count(URL), 1, "la dirección no se muestra como texto")
        self.assertIn(URL, cuerpo, "el texto simple sí la trae: es la única forma de llegar sin HTML")
        for texto in (html, cuerpo):
            self.assertNotIn("institucional", texto)
        self.assertIn("Escribe tu correo", html)

    def test_codigo_en_seis_casillas_con_su_vigencia(self):
        _, cuerpo, html = redactar_codigo(Proposito.ACTIVACION, "819717", "Gamaliel")
        for d in "819717":
            self.assertIn(f">{d}</td>", html)
        self.assertIn("Vence en 5 minutos", html)
        self.assertIn("819717", cuerpo)
        self.assertIn("Gamaliel", html)
