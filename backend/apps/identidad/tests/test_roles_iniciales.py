"""Migración 0007: la tabla «roles» trae los roles de MODULOS_POR_ROL sin depender de sembrar_demo
(docs/USUARIOS_CONTRATO.md, «Roles: etiqueta ↔ código»)."""
from importlib import import_module

from django.apps import apps
from django.test import TestCase

from ..models import Rol
from ..servicios import MODULOS_POR_ROL

migracion = import_module("apps.identidad.migrations.0007_roles_iniciales")


class RolesInicialesTest(TestCase):
    def test_cada_rol_de_modulos_por_rol_existe_y_esta_activo(self):
        activos = set(Rol.objects.filter(activo=True).values_list("codigo", flat=True))
        self.assertLessEqual(set(MODULOS_POR_ROL), activos)

    def test_los_nombres_son_legibles(self):
        self.assertEqual(Rol.objects.get(codigo="JEFE_CARRERA").nombre, "Jefe de carrera")
        self.assertEqual(Rol.objects.get(codigo="RECTORIA").nombre, "Rectoría")

    def test_no_toca_los_roles_que_ya_existen(self):
        """Una base que ya tenía roles (p. ej. de sembrar_demo) conserva su nombre, su estado y su id."""
        docente = Rol.objects.get(codigo="DOCENTE")
        Rol.objects.filter(pk=docente.pk).update(nombre="Profesorado", activo=False)
        Rol.objects.filter(codigo="RECTORIA").delete()

        migracion.crear_roles(apps, None)

        docente_despues = Rol.objects.get(codigo="DOCENTE")
        self.assertEqual((docente_despues.pk, docente_despues.nombre, docente_despues.activo), (docente.pk, "Profesorado", False))
        self.assertTrue(Rol.objects.filter(codigo="RECTORIA").exists())
        self.assertEqual(Rol.objects.filter(codigo="DOCENTE").count(), 1)
