"""Repositorios de docentes y de estructura: la versión Django y la de memoria se comportan igual
(docs/superpowers/plans/2026-12-06-usuarios-completo.md, Task 2)."""
from datetime import date

from django.test import SimpleTestCase, TestCase

from apps.estructura.models import Campus, Carrera, Universidad
from apps.estructura.repositorios import RepositorioEstructuraDjango, RepositorioEstructuraMemoria
from apps.identidad.models import Usuario

from ..models import CategoriaDocente, Docente
from ..repositorios import RepositorioDocentesDjango, RepositorioDocentesMemoria

HOY = date(2026, 12, 1)


class _Casos:
    """Casos comunes; cada clase concreta arma sus repositorios y datos."""

    def test_cerrar_una_adscripcion_le_pone_fin_ayer(self):
        a = self.docentes.abrir_adscripcion(self.docente, self.computacion, date(2026, 1, 1))
        self.docentes.cerrar_o_quitar_adscripcion(a, HOY)
        self.assertIsNone(self.docentes.adscripcion_abierta(self.docente.id))
        [cerrada] = self.docentes.adscripciones(self.docente.id)
        self.assertEqual((cerrada.fecha_inicio, cerrada.fecha_fin), (date(2026, 1, 1), date(2026, 11, 30)))

    def test_la_que_empieza_ese_dia_se_quita(self):
        a = self.docentes.abrir_adscripcion(self.docente, self.computacion, HOY)
        self.docentes.cerrar_o_quitar_adscripcion(a, HOY)
        self.assertEqual(self.docentes.adscripciones(self.docente.id), [])

    def test_abierta_y_orden_del_historial(self):
        vieja = self.docentes.abrir_adscripcion(self.docente, self.computacion, date(2025, 1, 1))
        self.docentes.cerrar_o_quitar_adscripcion(vieja, date(2026, 1, 1))
        nueva = self.docentes.abrir_adscripcion(self.docente, self.derecho, date(2026, 1, 1))
        self.assertEqual(self.docentes.adscripcion_abierta(self.docente.id).carrera_id, self.derecho.id)
        self.assertEqual([a.id for a in self.docentes.adscripciones(self.docente.id)], [nueva.id, vieja.id])

    def test_docente_de_y_categorias_activas(self):
        self.assertEqual(self.docentes.docente_de(self.usuario.id).id, self.docente.id)
        self.assertIsNone(self.docentes.docente_de("otro"))
        self.assertNotIn(self.retirada.id, [c.id for c in self.docentes.categorias_activas()])
        self.assertEqual(self.docentes.categoria(self.retirada.id).id, self.retirada.id)

    def test_opciones_y_oferta_por_campus(self):
        opciones = self.estructura.opciones()
        self.assertNotIn(self.cerrado.id, [c.id for c in opciones.campus])
        carreras = {c.id: campus for c, campus in opciones.carreras}
        self.assertEqual(carreras[self.computacion.id], [self.teh.id])
        self.assertNotIn(self.vieja.id, carreras)
        self.assertTrue(self.estructura.se_ofrece_en(self.computacion.id, self.teh.id))
        self.assertFalse(self.estructura.se_ofrece_en(self.computacion.id, self.ixt.id))
        self.assertEqual(self.estructura.campus(self.ixt.id).nombre, "Ixtepec")
        self.assertIsNone(self.estructura.carrera("no-existe"))


class RepositoriosDjangoTest(_Casos, TestCase):
    def setUp(self):
        uni = Universidad.objects.create(nombre="U")
        self.teh = Campus.objects.create(universidad=uni, nombre="Teh")
        self.ixt = Campus.objects.create(universidad=uni, nombre="Ixtepec")
        self.cerrado = Campus.objects.create(universidad=uni, nombre="Cerrado", estado="INACTIVO")
        self.computacion = Carrera.objects.create(clave="X-1", nombre="Computación")
        self.derecho = Carrera.objects.create(clave="X-2", nombre="Derecho")
        self.vieja = Carrera.objects.create(clave="X-3", nombre="Vieja", estado="INACTIVO")
        self.computacion.ofertas.create(campus=self.teh)
        self.derecho.ofertas.create(campus=self.ixt)
        self.retirada = CategoriaDocente.objects.create(nombre="Visitante", nivel="", estado="INACTIVO")
        self.usuario = Usuario.objects.create(numero_empleado="9", correo="d@x.example", nombres="D")
        self.docente = Docente.objects.create(
            usuario=self.usuario, categoria=CategoriaDocente.objects.get(nombre="Titular", nivel="A"), fecha_ingreso=HOY
        )
        self.docentes = RepositorioDocentesDjango()
        self.estructura = RepositorioEstructuraDjango()


class RepositoriosMemoriaTest(_Casos, SimpleTestCase):
    def setUp(self):
        uni = Universidad(id="uni", nombre="U")
        self.teh = Campus(id="teh", universidad=uni, nombre="Teh")
        self.ixt = Campus(id="ixt", universidad=uni, nombre="Ixtepec")
        self.cerrado = Campus(id="cer", universidad=uni, nombre="Cerrado", estado="INACTIVO")
        self.computacion = Carrera(id="c1", clave="X-1", nombre="Computación")
        self.derecho = Carrera(id="c2", clave="X-2", nombre="Derecho")
        self.vieja = Carrera(id="c3", clave="X-3", nombre="Vieja", estado="INACTIVO")
        titular = CategoriaDocente(id="ta", nombre="Titular", nivel="A")
        self.retirada = CategoriaDocente(id="vis", nombre="Visitante", nivel="", estado="INACTIVO")
        self.usuario = Usuario(id="u1", numero_empleado="9", correo="d@x.example", nombres="D")
        self.docente = Docente(id="d1", usuario=self.usuario, categoria=titular, fecha_ingreso=HOY)
        self.docentes = RepositorioDocentesMemoria(categorias=[titular, self.retirada], docentes=[self.docente])
        self.estructura = RepositorioEstructuraMemoria(
            campus=[self.teh, self.ixt, self.cerrado],
            carreras=[(self.computacion, ["teh"]), (self.derecho, ["ixt"]), (self.vieja, ["teh"])],
        )
