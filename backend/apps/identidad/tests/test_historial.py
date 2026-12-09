"""Lista con estado y ficha, detalle con historial y opciones del diálogo
(docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, secciones 5 y 7)."""
from datetime import date

from django.db import connection
from django.test import SimpleTestCase, TestCase
from django.test.utils import CaptureQueriesContext

from ..models import AsignacionRol, Rol, Usuario
from ..repositorios import RepositorioUsuariosMemoria
from ..servicios import ServicioUsuarios, crear_servicio_usuarios
from .ficha_de_prueba import ficha_de_prueba

NOV1 = date(2026, 11, 1)
NOV14 = date(2026, 11, 14)
QUINCE = date(2026, 11, 15)
HOY = date(2026, 12, 1)
NOMBRES = {"DOCENTE": "Docente", "RECTORIA": "Rectoría", "ADMINISTRADOR": "Administrador general", "VIEJO": "Viejo"}


class HistorialTest(SimpleTestCase):
    def setUp(self):
        self.carlos = Usuario(id="carlos", numero_empleado="001", correo="carlos@unistmo.example", nombres="Carlos")
        self.carlos.set_password("Unistmo#2026")
        roles = [Rol(codigo=c, nombre=n, activo=c != "VIEJO") for c, n in NOMBRES.items()]
        self.usuarios = RepositorioUsuariosMemoria([self.carlos], roles={"carlos": ["ADMINISTRADOR"]}, catalogo_roles=roles)
        self.f = ficha_de_prueba()
        self.dia = NOV1
        self.s = ServicioUsuarios(self.usuarios, self.f.estructura, self.f.docentes, self.f.bitacora, hoy=lambda: self.dia)
        self.elena = self.s.dar_de_alta(
            numero_empleado="302", nombres="Elena", primer_apellido="Martínez", correo="elena@unistmo.example",
            rol="DOCENTE", campus="TEH", carrera="REF-TEH-04", categoria="ASO-A", actor=self.carlos,
        )
        self.dia = HOY

    def editar(self, **cambios):
        return self.s.editar(self.elena.id, actor=self.carlos, **cambios)

    def historial(self, clave):
        return [(m.nombre, m.inicio, m.fin, m.motivo) for m in self.s.detalle(self.elena.id).historial[clave]]

    # ------------------------------------------------------------ lista

    def test_estado_de_las_tres_formas(self):
        rect = self.s.dar_de_alta(numero_empleado="100", nombres="R", primer_apellido="Ruiz", correo="r@unistmo.example", rol="RECTORIA",
                                  actor=self.carlos)
        rect.set_password("Unistmo#2026")  # ya activó su cuenta: solo así se le puede dar de baja
        self.s.editar(rect.id, activo=False, motivo="Fin de periodo", actor=self.carlos)
        estados = {f.usuario.id: f.estado for f in self.s.listar()}
        self.assertEqual(estados, {"carlos": "activo", self.elena.id: "sin_activar", rect.id: "inactivo"})

    def test_la_lista_trae_roles_y_ficha_actual(self):
        fila = next(f for f in self.s.listar() if f.usuario.id == self.elena.id)
        self.assertEqual(
            (fila.roles, fila.campus.nombre, fila.carrera.nombre, fila.categoria.etiqueta()),
            (["DOCENTE"], "Tehuantepec", "Ingeniería en Computación", "Asociado A"),
        )
        carlos = next(f for f in self.s.listar() if f.usuario.id == "carlos")
        self.assertEqual((carlos.campus, carlos.carrera, carlos.categoria), (None, None, None))

    # ------------------------------------------------------------ historial

    def test_historial_de_categorias_desde_la_bitacora(self):
        self.editar(categoria="TIT-B", fecha_efectiva=QUINCE, motivo="Promoción")
        self.assertEqual(self.historial("categorias"), [
            ("Titular B", QUINCE, None, "Promoción"),
            ("Asociado A", NOV1, NOV14, "Alta inicial"),
        ])

    def test_historial_de_roles_con_campus_y_de_carreras(self):
        self.editar(campus="IXT", carrera="REF-IXT-09", fecha_efectiva=QUINCE, motivo="Traslado")
        self.assertEqual(self.historial("roles"), [
            ("Docente · Ixtepec", QUINCE, None, "Traslado"),
            ("Docente · Tehuantepec", NOV1, NOV14, "Alta inicial"),
        ])
        self.assertEqual(self.historial("carreras"), [
            ("Ingeniería Química", QUINCE, None, "Traslado"),
            ("Ingeniería en Computación", NOV1, NOV14, "Alta inicial"),
        ])

    def test_rol_institucional_en_el_historial(self):
        rect = self.s.dar_de_alta(numero_empleado="100", nombres="R", primer_apellido="Ruiz", correo="r@unistmo.example", rol="RECTORIA",
                                  actor=self.carlos)
        [m] = self.s.detalle(rect.id).historial["roles"]
        self.assertEqual((m.nombre, m.motivo), ("Rectoría · Institucional", "Alta inicial"))

    def test_historial_de_estados(self):
        self.elena.set_password("Unistmo#2026")  # ya activó su cuenta: solo así se le puede dar de baja
        self.editar(activo=False, motivo="Renuncia")
        self.assertEqual([(n, m) for n, _, _, m in self.historial("estados")], [("Inactivo", "Renuncia"), ("Activo", "Alta inicial")])

    def test_detalle_de_cuenta_que_no_existe(self):
        from apps.core.excepciones import NoEncontrado

        with self.assertRaises(NoEncontrado):
            self.s.detalle("no-existe")

    # ------------------------------------------------------------ opciones

    def test_opciones_solo_lo_activo(self):
        o = self.s.opciones()
        self.assertEqual([r.codigo for r in o.roles], ["ADMINISTRADOR", "DOCENTE", "RECTORIA"])
        self.assertEqual([c.id for c in o.campus], ["IXT", "TEH"])
        self.assertEqual([c.id for c in o.categorias], ["ASO-A", "TIT-B"])
        self.assertEqual({c.id: sedes for c, sedes in o.carreras}["REF-IXT-09"], ["IXT"])


class ListaConsultasFijasTest(TestCase):
    """La lista no hace una consulta por cuenta (Review Focus del plan)."""

    def _cuentas(self, n, desde=0):
        docente = Rol.objects.get(codigo="DOCENTE")
        for i in range(desde, desde + n):
            u = Usuario.objects.create_user(f"p{i}@unistmo.example", None, numero_empleado=str(500 + i), nombres="P")
            AsignacionRol.objects.create(usuario=u, rol=docente, inicio=date(2026, 1, 1))

    def consultas(self):
        with CaptureQueriesContext(connection) as ctx:
            crear_servicio_usuarios().listar()
        return len(ctx.captured_queries)

    def test_mismas_consultas_con_una_o_cinco_cuentas(self):
        self._cuentas(1)
        una = self.consultas()
        self._cuentas(4, desde=1)
        self.assertEqual(self.consultas(), una)
