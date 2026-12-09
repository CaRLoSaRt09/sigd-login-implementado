from datetime import date
from io import StringIO

from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.identidad.models import Usuario

from ..repositorios import CampusOferta, DocentePadron, RepositorioPadronMemoria
from ..servicios import ServicioReportes


def _docente(num, nombre, **extra):
    return DocentePadron(id=num, numero_empleado=num, nombre=nombre, correo=f"{num}@x.mx", estado="activo", roles=("DOCENTE",), **extra)


class ServicioReportesTest(SimpleTestCase):
    """Reglas del padrón con repositorio en memoria: sin base de datos."""

    def setUp(self):
        repo = RepositorioPadronMemoria(
            docentes=[_docente("2", "zoila Ruiz"), _docente("1", "Ana López", campus="Tehuantepec")],
            campus=[CampusOferta("Juchitán", ("Enfermería", "Nutrición", "Enfermería")), CampusOferta("Vacío", ()), CampusOferta("Ixtepec", ("Derecho",))],
            periodos=["2026-2027 A", "2025-2026 B"],
        )
        self.padron = ServicioReportes(repo).obtener_padron()

    def test_docentes_por_nombre_sin_importar_mayusculas(self):
        self.assertEqual([d.nombre for d in self.padron.docentes], ["Ana López", "zoila Ruiz"])

    def test_campus_sin_carreras_no_entran_y_carreras_sin_repetir(self):
        self.assertEqual([c.nombre for c in self.padron.campus], ["Ixtepec", "Juchitán"])
        self.assertEqual(self.padron.campus[1].carreras, ("Enfermería", "Nutrición"))

    def test_periodos_en_el_orden_del_repositorio(self):
        self.assertEqual(self.padron.periodos, ["2026-2027 A", "2025-2026 B"])


class PadronApiTest(TestCase):
    """Contra la base real con las cuentas demo (sembrar_demo)."""

    @classmethod
    def setUpTestData(cls):
        with override_settings(DEBUG=True):  # sembrar_demo solo corre en desarrollo
            call_command("sembrar_demo", stdout=StringIO())

    def setUp(self):
        self.cliente = APIClient()

    def _como(self, correo):
        self.cliente.force_authenticate(Usuario.objects.get(correo=correo))
        return self.cliente.get(reverse("reportes-padron"))

    def test_sin_sesion_403(self):
        self.assertIn(self.cliente.get(reverse("reportes-padron")).status_code, (401, 403))

    def test_docente_sin_acceso_a_reportes(self):
        self.assertEqual(self._como("ana.ramirez@unistmo.example").status_code, 403)

    def test_jefe_de_carrera_sin_acceso_a_reportes(self):
        self.assertEqual(self._como("luis.lopez@unistmo.example").status_code, 403)

    def test_vicerrectoria_ve_el_padron_academico(self):
        r = self._como("vicerrectoria@unistmo.example")
        self.assertEqual(r.status_code, 200, r.content)
        datos = r.json()
        nums = {d["numero_empleado"]: d for d in datos["docentes"]}
        # Ana (docente) y Luis (jefe) sí; Vicerrectoría y el administrador no son personal académico.
        self.assertIn("209", nums)
        self.assertIn("118", nums)
        self.assertNotIn("100", nums)
        self.assertNotIn("001", nums)
        ana = nums["209"]
        self.assertEqual(ana["campus"], "Tehuantepec")
        self.assertEqual(ana["carrera"], "Ingeniería en Computación")
        self.assertEqual(ana["categoria"], "Asociado A")
        self.assertEqual(ana["fecha_ingreso"], date(2026, 1, 1).isoformat())
        self.assertEqual(ana["estado"], "activo")
        campus = {c["nombre"]: c["carreras"] for c in datos["campus"]}
        self.assertIn("Ingeniería en Computación", campus["Tehuantepec"])
        self.assertIn("Licenciatura en Enfermería", campus["Juchitán"])

    def test_cuenta_dada_de_baja_no_entra(self):
        Usuario.objects.filter(numero_empleado="209").update(is_active=False)
        nums = {d["numero_empleado"] for d in self._como("vicerrectoria@unistmo.example").json()["docentes"]}
        self.assertNotIn("209", nums)
