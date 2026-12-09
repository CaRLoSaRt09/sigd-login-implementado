"""Cuenta demo de activación: vuelve sola a «sin activar» (apps/identidad/demo.py, solo desarrollo)."""
from datetime import timedelta

from django.conf import settings
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from ..demo import CUENTA_PENDIENTE, reiniciar_cuenta_demo_si_toca
from ..dominio_acceso import Proposito
from ..models import DesafioVerificacion, Usuario

CORREO = CUENTA_PENDIENTE[1]


@override_settings(SIGD_DEMO_REINICIO_MINUTOS=10)
class ReinicioCuentaDemoTest(TestCase):
    def setUp(self):
        self.diana = Usuario.objects.create_user(CORREO, "MiClaveSegura#2027", numero_empleado="301", nombres="Diana")
        self.ahora = timezone.now()

    def activada_hace(self, minutos):
        t = self.ahora - timedelta(minutes=minutos)
        DesafioVerificacion.objects.create(
            usuario=self.diana, proposito=Proposito.ACTIVACION, correo=CORREO, creado_en=t, enviado_en=t,
            expira_en=t + timedelta(minutes=15), intentos_restantes=3, reenvios_restantes=3, usado_en=t,
        )

    def test_antes_del_tiempo_no_se_toca(self):
        self.activada_hace(9)
        self.assertFalse(reiniciar_cuenta_demo_si_toca(self.ahora))
        self.diana.refresh_from_db()
        self.assertTrue(self.diana.has_usable_password())

    def test_pasado_el_tiempo_vuelve_a_estar_sin_activar(self):
        self.activada_hace(11)
        self.assertTrue(reiniciar_cuenta_demo_si_toca(self.ahora))
        self.diana.refresh_from_db()
        self.assertFalse(self.diana.has_usable_password())
        self.assertFalse(reiniciar_cuenta_demo_si_toca(self.ahora))  # ya estaba pendiente

    @override_settings(SIGD_DEMO_REINICIO_MINUTOS=0)
    def test_con_cero_minutos_esta_apagado(self):
        self.activada_hace(60)
        self.assertFalse(reiniciar_cuenta_demo_si_toca(self.ahora))

    def test_no_toca_otras_cuentas(self):
        otra = Usuario.objects.create_user("ana@unistmo.example", "Unistmo#2026", numero_empleado="209", nombres="Ana")
        self.activada_hace(60)
        reiniciar_cuenta_demo_si_toca(self.ahora)
        otra.refresh_from_db()
        self.assertTrue(otra.check_password("Unistmo#2026"))

    def test_el_middleware_actua_al_iniciar_sesion(self):
        self.activada_hace(30)
        with self.settings(MIDDLEWARE=[*settings.MIDDLEWARE, "apps.identidad.demo.ReiniciarCuentaDemoMiddleware"]):
            r = APIClient().post(reverse("acceso"), {"correo": CORREO, "password": "MiClaveSegura#2027"}, format="json")
        self.assertEqual(r.status_code, 400)  # ya no entra: hay que activarla otra vez
        self.assertEqual(r.json()["codigo"], "credenciales")


@override_settings(DEBUG=True)
class SembrarDemoFichaTest(TestCase):
    """``sembrar_demo`` da a las cuentas académicas una ficha completa y coherente; las demás quedan institucionales."""

    def correr(self):
        from io import StringIO

        from django.core.management import call_command

        call_command("sembrar_demo", stdout=StringIO())

    def ficha(self, numero):
        from apps.docentes.models import Adscripcion, Docente

        from ..models import AsignacionRol

        u = Usuario.objects.get(numero_empleado=numero)
        asignaciones = {a.rol.codigo: (a.campus.nombre if a.campus else None, a.carrera.clave if a.carrera else None)
                        for a in AsignacionRol.objects.filter(usuario=u, fin__isnull=True).select_related("rol", "campus", "carrera")}
        docente = Docente.objects.filter(usuario=u).select_related("categoria").first()
        abierta = Adscripcion.objects.filter(docente=docente, fecha_fin__isnull=True).select_related("carrera").first() if docente else None
        return asignaciones, docente.categoria.etiqueta() if docente else None, abierta.carrera.clave if abierta else None

    def test_fichas_de_las_cuentas_demo(self):
        self.correr()
        self.assertEqual(self.ficha("209"), ({"DOCENTE": ("Tehuantepec", None)}, "Asociado A", "REF-TEH-04"))
        self.assertEqual(self.ficha("118"), (
            {"DOCENTE": ("Tehuantepec", None), "JEFE_CARRERA": ("Tehuantepec", "REF-TEH-05")}, "Titular B", "REF-TEH-05",
        ))
        self.assertEqual(self.ficha("301"), ({"DOCENTE": ("Ixtepec", None)}, "Asociado B", "REF-IXT-09"))
        self.assertEqual(self.ficha("001"), ({"ADMINISTRADOR": (None, None)}, None, None))
        self.assertEqual(self.ficha("100"), ({"VICERRECTORIA": (None, None)}, None, None))

    def test_correr_dos_veces_no_duplica(self):
        from apps.docentes.models import Adscripcion, Docente

        from ..models import AsignacionRol

        self.correr()
        antes = (Usuario.objects.count(), AsignacionRol.objects.count(), Docente.objects.count(), Adscripcion.objects.count())
        self.correr()
        despues = (Usuario.objects.count(), AsignacionRol.objects.count(), Docente.objects.count(), Adscripcion.objects.count())
        self.assertEqual(antes, despues)
