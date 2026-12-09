"""API del alta de usuarios, de punta a punta: vista → ServicioUsuarios → repositorio Django → BD de prueba
(docs/USUARIOS_CONTRATO.md). Las reglas una por una se prueban sin BD en test_usuarios.py."""
from datetime import date
from smtplib import SMTPException
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.docentes.models import Adscripcion, CategoriaDocente, Docente
from apps.estructura.models import Campus, Carrera

from ..dominio_usuarios import MSJ_APELLIDO_REQUERIDO, MSJ_CORREO_INVALIDO, MSJ_NOMBRE_REQUERIDO
from ..models import AsignacionRol, Rol, Usuario
from .test_api_acceso import codigo_del_ultimo_correo

BACKEND = "django.contrib.auth.backends.ModelBackend"
ALTA = {
    "numero_empleado": "302",
    "nombres": "Elena",
    "primer_apellido": "Martínez",
    "segundo_apellido": "",
    "correo": "Elena.Martinez@unistmo.example",
    "rol": "DOCENTE",
}


def _alta():
    """ALTA con campus, carrera y categoría de los datos iniciales (migraciones de estructura y docentes)."""
    return {
        **ALTA,
        "campus": Campus.objects.get(nombre="Tehuantepec").pk,
        "carrera": Carrera.objects.get(clave="REF-TEH-04").pk,
        "categoria": CategoriaDocente.objects.get(nombre="Asociado", nivel="A").pk,
    }


class AltaUsuarioApiTest(TestCase):
    def setUp(self):
        cache.clear()  # el límite por IP de activacion/ vive en la caché
        mail.outbox = []
        self.docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        administrador = Rol.objects.get(codigo="ADMINISTRADOR")  # lo crea la migración 0007
        self.admin = self._cuenta("001", "administracion@unistmo.example", administrador)
        self.profe = self._cuenta("209", "ana.ramirez@unistmo.example", self.docente)
        self.c = APIClient()

    @staticmethod
    def _cuenta(numero, correo, rol):
        u = Usuario.objects.create_user(correo, "Unistmo#2026", numero_empleado=numero, nombres="Persona")
        AsignacionRol.objects.create(usuario=u, rol=rol, inicio=date(2026, 1, 1))
        return u

    def alta(self, cliente=None, **cambios):
        return (cliente or self.c).post(reverse("usuarios"), {**_alta(), **cambios}, format="json")

    def como_admin(self):
        self.c.force_login(self.admin, backend=BACKEND)

    # ------------------------------------------------------------ alta correcta

    def test_el_alta_guarda_ficha_carrera_y_bitacora_en_la_base(self):
        from apps.bitacora.models import EventoAuditoria
        from apps.docentes.models import Adscripcion, Docente

        self.como_admin()
        datos = _alta()
        r = self.alta()
        self.assertEqual(r.status_code, 201)
        nueva = Usuario.objects.get(pk=r.json()["id"])
        asignacion = AsignacionRol.objects.get(usuario=nueva)
        self.assertEqual((asignacion.campus_id, asignacion.carrera_id), (datos["campus"], None))
        docente = Docente.objects.get(usuario=nueva)
        self.assertEqual(docente.categoria_id, datos["categoria"])
        adscripcion = Adscripcion.objects.get(docente=docente)
        self.assertEqual((adscripcion.carrera_id, adscripcion.fecha_fin), (datos["carrera"], None))
        evento = EventoAuditoria.objects.get(id_registro_afectado=str(nueva.pk))
        self.assertEqual((evento.accion, evento.descripcion, evento.usuario_id), ("ALTA", "Alta inicial", self.admin.pk))

    def test_carrera_de_otro_campus_responde_422_y_no_guarda_nada(self):
        self.como_admin()
        r = self.alta(carrera=Carrera.objects.get(clave="REF-IXT-09").pk)
        self.assertEqual((r.status_code, r.json()["detalle"]), (422, {"campo": "carrera"}))
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())

    def test_administracion_da_de_alta_y_responde_201(self):
        self.como_admin()
        r = self.alta()
        self.assertEqual(r.status_code, 201, r.content)
        cuerpo = r.json()
        self.assertTrue(cuerpo.pop("id"))
        datos = _alta()
        self.assertEqual(
            (cuerpo.pop("estado"), cuerpo.pop("campus"), cuerpo.pop("carrera")["id"], cuerpo.pop("categoria")),
            ("sin_activar", {"id": datos["campus"], "nombre": "Tehuantepec"}, datos["carrera"],
             {"id": datos["categoria"], "nombre": "Asociado A"}),
        )
        self.assertEqual(
            cuerpo,
            {
                "numero_empleado": "302",
                "nombres": "Elena",
                "primer_apellido": "Martínez",
                "segundo_apellido": "",
                "nombre_completo": "Elena Martínez",
                "correo": "elena.martinez@unistmo.example",
                "activo": True,
                "pendiente_activacion": True,
                "roles": ["DOCENTE"],
                "invitacion_enviada": True,
            },
        )
        nuevo = Usuario.objects.get(numero_empleado="302")
        self.assertFalse(nuevo.has_usable_password())
        self.assertEqual(AsignacionRol.objects.get(usuario=nuevo).rol, self.docente)

    def test_el_alta_manda_la_invitacion_a_la_persona(self):
        self.como_admin()
        self.alta()
        [m] = mail.outbox
        self.assertEqual(m.to, ["elena.martinez@unistmo.example"])
        self.assertEqual(m.subject, "SIGD · Tu cuenta está lista")

    def test_si_la_invitacion_no_sale_la_cuenta_se_crea_igual(self):
        self.como_admin()
        with mock.patch("apps.identidad.servicios.enviar_correo", side_effect=SMTPException("sin servidor")):
            with self.assertLogs("apps.identidad.servicios", level="ERROR"):
                r = self.alta()
        self.assertEqual(r.status_code, 201, r.content)
        self.assertIs(r.json()["invitacion_enviada"], False)
        self.assertTrue(Usuario.objects.filter(numero_empleado="302").exists())

    def test_la_respuesta_nunca_incluye_la_contrasena(self):
        self.como_admin()
        r = self.alta()
        self.assertNotIn("password", r.json())
        self.assertNotIn("pbkdf2", r.content.decode())

    def test_el_segundo_apellido_se_puede_omitir_pero_el_primero_no(self):
        self.como_admin()
        datos = {k: v for k, v in _alta().items() if k != "segundo_apellido"}
        r = self.c.post(reverse("usuarios"), datos, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["nombre_completo"], "Elena Martínez")
        r = self.alta(numero_empleado="303", correo="otra@unistmo.example", primer_apellido="")
        self.assertEqual(r.status_code, 422)
        self.assertEqual((r.json()["mensaje"], r.json()["detalle"]), (MSJ_APELLIDO_REQUERIDO, {"campo": "primer_apellido"}))

    def test_la_cuenta_nueva_se_activa_y_entra(self):
        """El alta encaja con «Activar mi cuenta»: código por correo, contraseña nueva y acceso."""
        self.como_admin()
        self.assertEqual(self.alta().status_code, 201)
        anonimo = APIClient()
        d = anonimo.post(reverse("activacion"), {"correo": "elena.martinez@unistmo.example"}, format="json").json()
        r = anonimo.post(
            reverse("activacion-activar"),
            {"desafio_id": d["desafio_id"], "codigo": codigo_del_ultimo_correo(), "password": "MiClaveSegura#2027"},
            format="json",
        )
        self.assertEqual(r.status_code, 204, r.content)
        r = anonimo.post(reverse("acceso"), {"correo": "elena.martinez@unistmo.example", "password": "MiClaveSegura#2027"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["modulos"], ["plan", "informe"])

    # ------------------------------------------------------------ permisos

    def test_sin_sesion_responde_403_y_no_guarda(self):
        self.assertEqual(self.alta().status_code, 403)
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())

    def test_sin_acceso_al_modulo_admin_responde_403_y_no_guarda(self):
        self.c.force_login(self.profe, backend=BACKEND)
        self.assertEqual(self.alta().status_code, 403)
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())

    def test_sin_token_csrf_responde_403(self):
        c = APIClient(enforce_csrf_checks=True)
        c.force_login(self.admin, backend=BACKEND)
        self.assertEqual(self.alta(c).status_code, 403)
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())

    def test_con_cookie_y_cabecera_csrf(self):
        c = APIClient(enforce_csrf_checks=True)
        c.force_login(self.admin, backend=BACKEND)
        token = c.get(reverse("sesion")).cookies["csrftoken"].value
        r = c.post(reverse("usuarios"), _alta(), format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code, 201, r.content)

    def test_solo_acepta_get_y_post(self):
        self.como_admin()
        url = reverse("usuarios")
        for metodo in (self.c.put, self.c.patch, self.c.delete):
            self.assertEqual(metodo(url, {}, format="json").status_code, 405)

    # ------------------------------------------------------------ errores

    def test_forma_incorrecta_responde_400_con_los_campos(self):
        self.como_admin()
        r = self.alta(numero_empleado="1" * 21, nombres="x" * 121)
        self.assertEqual(r.status_code, 400)
        cuerpo = r.json()
        self.assertEqual((cuerpo["codigo"], cuerpo["mensaje"]), ("datos_invalidos", "Revisa los datos enviados."))
        self.assertEqual(set(cuerpo["detalle"]["campos"]), {"numero_empleado", "nombres"})

    def test_nombre_vacio_o_correo_mal_escrito_responden_422_con_su_mensaje(self):
        self.como_admin()
        r = self.alta(nombres=" ")
        self.assertEqual((r.status_code, r.json()["mensaje"]), (422, MSJ_NOMBRE_REQUERIDO))
        r = self.alta(correo="no-es-correo")
        self.assertEqual((r.status_code, r.json()["mensaje"], r.json()["detalle"]), (422, MSJ_CORREO_INVALIDO, {"campo": "correo"}))

    def test_falta_un_campo_obligatorio(self):
        self.como_admin()
        datos = {k: v for k, v in _alta().items() if k != "rol"}
        r = self.c.post(reverse("usuarios"), datos, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("rol", r.json()["detalle"]["campos"])

    def test_correo_repetido_responde_422(self):
        self.como_admin()
        r = self.alta(correo="ANA.Ramirez@unistmo.example")
        self.assertEqual(r.status_code, 422)
        self.assertEqual(
            r.json(),
            {"codigo": "regla_negocio", "mensaje": "El correo institucional ya está registrado.", "detalle": {"campo": "correo"}},
        )

    def test_segunda_administracion_responde_422(self):
        self.como_admin()
        r = self.alta(rol="ADMINISTRADOR")
        self.assertEqual(r.status_code, 422)
        self.assertEqual(r.json()["detalle"], {"campo": "rol"})
        self.assertFalse(Usuario.objects.filter(numero_empleado="302").exists())


class ListaUsuariosApiTest(TestCase):
    """GET /api/identidad/usuarios/: la lista para la tabla de la pantalla de usuarios."""

    def setUp(self):
        docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        administrador = Rol.objects.get(codigo="ADMINISTRADOR")  # lo crea la migración 0007
        self.admin = AltaUsuarioApiTest._cuenta("001", "administracion@unistmo.example", administrador)
        self.admin.primer_apellido = "Mendoza"
        self.admin.save()
        self.profe = AltaUsuarioApiTest._cuenta("209", "ana.ramirez@unistmo.example", docente)
        self.profe.primer_apellido = "Ramírez"
        self.profe.save()
        self.baja = Usuario.objects.create_user(
            "baja@unistmo.example", None, numero_empleado="500", nombres="Baja", primer_apellido="Zapata",
            is_active=False,
        )
        self.c = APIClient()

    def test_administracion_recibe_200_con_todas_las_cuentas_y_sus_roles(self):
        self.c.force_login(self.admin, backend=BACKEND)
        r = self.c.get(reverse("usuarios"))
        self.assertEqual(r.status_code, 200, r.content)
        resumen = [(u["numero_empleado"], u["activo"], u["pendiente_activacion"], u["roles"]) for u in r.json()]
        self.assertEqual(
            resumen,
            [("001", True, False, ["ADMINISTRADOR"]), ("209", True, False, ["DOCENTE"]), ("500", False, True, [])],
        )

    def test_cada_cuenta_tiene_la_forma_de_usuario_y_nunca_la_contrasena(self):
        self.c.force_login(self.admin, backend=BACKEND)
        r = self.c.get(reverse("usuarios"))
        self.assertEqual(
            set(r.json()[0]),
            {"id", "numero_empleado", "nombres", "primer_apellido", "segundo_apellido", "nombre_completo", "correo",
             "activo", "pendiente_activacion", "roles", "estado", "campus", "carrera", "categoria"},
        )
        self.assertNotIn("pbkdf2", r.content.decode())

    def test_sin_sesion_o_sin_modulo_admin_responde_403(self):
        self.assertEqual(self.c.get(reverse("usuarios")).status_code, 403)
        self.c.force_login(self.profe, backend=BACKEND)
        self.assertEqual(self.c.get(reverse("usuarios")).status_code, 403)


class EditarUsuarioApiTest(TestCase):
    """PATCH /api/identidad/usuarios/<id>/: editar y dar de baja (docs/USUARIOS_CONTRATO.md)."""

    def setUp(self):
        mail.outbox = []
        self.docente = Rol.objects.get(codigo="DOCENTE")  # lo crea la migración 0007
        self.jefe = Rol.objects.get(codigo="JEFE_CARRERA")
        administrador = Rol.objects.get(codigo="ADMINISTRADOR")
        self.admin = AltaUsuarioApiTest._cuenta("001", "administracion@unistmo.example", administrador)
        self.profe = AltaUsuarioApiTest._cuenta("209", "ana.ramirez@unistmo.example", self.docente)
        # Ficha completa de la docente: campus en su asignación, categoría y carrera.
        datos = _alta()
        AsignacionRol.objects.filter(usuario=self.profe).update(campus_id=datos["campus"])
        ficha = Docente.objects.create(usuario=self.profe, categoria_id=datos["categoria"], fecha_ingreso=date(2026, 1, 1))
        Adscripcion.objects.create(docente=ficha, carrera_id=datos["carrera"], fecha_inicio=date(2026, 1, 1))
        self.c = APIClient()

    def url(self, usuario):
        return reverse("usuario", args=[usuario.pk])

    def editar(self, usuario, **datos):
        return self.c.patch(self.url(usuario), datos, format="json")

    def como_admin(self):
        self.c.force_login(self.admin, backend=BACKEND)

    def test_edita_y_responde_200_con_la_cuenta(self):
        self.como_admin()
        r = self.editar(self.profe, nombres="Ana María", primer_apellido="Ramírez", correo="Ana.Luna@unistmo.example")
        self.assertEqual(r.status_code, 200, r.content)
        cuerpo = r.json()
        self.assertEqual(
            (cuerpo["id"], cuerpo["nombre_completo"], cuerpo["correo"], cuerpo["roles"], cuerpo["activo"]),
            (str(self.profe.pk), "Ana María Ramírez", "ana.luna@unistmo.example", ["DOCENTE"], True),
        )
        self.assertNotIn("invitacion_enviada", cuerpo)
        self.profe.refresh_from_db()
        self.assertEqual(self.profe.correo, "ana.luna@unistmo.example")
        self.assertTrue(self.profe.check_password("Unistmo#2026"), "editar no toca la contraseña")

    def test_cambio_de_rol_cierra_la_asignacion_anterior(self):
        self.como_admin()
        r = self.editar(self.profe, rol="JEFE_CARRERA", fecha_efectiva=date.today().isoformat(), motivo="Nombramiento")
        self.assertEqual(r.json()["roles"], ["JEFE_CARRERA"], r.content)
        anterior = AsignacionRol.objects.get(usuario=self.profe, rol=self.docente)
        self.assertIsNotNone(anterior.fin)
        self.assertTrue(AsignacionRol.objects.filter(usuario=self.profe, rol=self.jefe, fin__isnull=True).exists())

    def test_dar_de_baja_impide_entrar_y_reactivar_lo_permite(self):
        self.como_admin()
        self.assertEqual(self.editar(self.profe, activo=False, motivo="Renuncia").json()["activo"], False)
        entrar = {"correo": "ana.ramirez@unistmo.example", "password": "Unistmo#2026"}
        cache.clear()
        self.assertEqual(APIClient().post(reverse("acceso"), entrar, format="json").status_code, 400)
        self.editar(self.profe, activo=True, motivo="Reingreso")
        self.assertEqual(APIClient().post(reverse("acceso"), entrar, format="json").status_code, 200)

    def test_corregir_correo_de_cuenta_sin_activar_reenvia_el_aviso(self):
        self.como_admin()
        nueva = self.c.post(reverse("usuarios"), _alta(), format="json").json()
        mail.outbox = []
        r = self.c.patch(reverse("usuario", args=[nueva["id"]]), {"correo": "elena.m@unistmo.example"}, format="json")
        self.assertEqual(r.json()["invitacion_enviada"], True)
        self.assertEqual(mail.outbox[0].to, ["elena.m@unistmo.example"])

    def test_regla_rota_responde_422_con_el_campo(self):
        self.como_admin()
        r = self.editar(self.admin, activo=False)
        self.assertEqual(r.status_code, 422)
        self.assertEqual(
            r.json(),
            {"codigo": "regla_negocio", "mensaje": "Debe mantenerse una cuenta de administración general activa.",
             "detalle": {"campo": "activo"}},
        )

    def test_forma_incorrecta_responde_400(self):
        self.como_admin()
        r = self.editar(self.profe, nombres="x" * 121, activo="tal vez")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(set(r.json()["detalle"]["campos"]), {"nombres", "activo"})

    def test_cuenta_que_no_existe_responde_404(self):
        self.como_admin()
        r = self.c.patch(reverse("usuario", args=["0193b2c4-0000-7000-8000-000000000000"]), {"nombres": "X"}, format="json")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.json()["codigo"], "no_encontrado")

    def test_sin_sesion_o_sin_modulo_admin_responde_403_y_no_cambia(self):
        self.assertEqual(self.editar(self.profe, nombres="X").status_code, 403)
        self.c.force_login(self.profe, backend=BACKEND)
        self.assertEqual(self.editar(self.profe, nombres="X").status_code, 403)
        self.profe.refresh_from_db()
        self.assertEqual(self.profe.nombres, "Persona")

    def test_solo_acepta_get_y_patch(self):
        self.como_admin()
        for metodo in (self.c.put, self.c.post, self.c.delete):
            self.assertEqual(metodo(self.url(self.profe), {}, format="json").status_code, 405)


class FichaApiTest(TestCase):
    """Opciones, lista con ficha y estado, detalle con historial, movimientos y corte de sesión tras la baja
    (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, sección 7)."""

    def setUp(self):
        mail.outbox = []
        cache.clear()
        administrador = Rol.objects.get(codigo="ADMINISTRADOR")
        self.admin = AltaUsuarioApiTest._cuenta("001", "administracion@unistmo.example", administrador)
        self.c = APIClient()
        self.c.force_login(self.admin, backend=BACKEND)
        self.nueva = self.c.post(reverse("usuarios"), _alta(), format="json").json()

    def test_opciones(self):
        r = self.c.get(reverse("usuarios-opciones"))
        self.assertEqual(r.status_code, 200)
        o = r.json()
        self.assertIn({"codigo": "SECRETARIA_RECTORIA", "nombre": "Secretaría de Rectoría"}, o["roles"])
        self.assertEqual(sorted(c["nombre"] for c in o["campus"]), ["Ixtepec", "Juchitán", "Tehuantepec"])
        ixtepec = next(c["id"] for c in o["campus"] if c["nombre"] == "Ixtepec")
        quimica = next(c for c in o["carreras"] if c["clave"] == "REF-IXT-09")
        self.assertEqual(quimica["campus"], [ixtepec])
        self.assertIn("Titular A", [c["nombre"] for c in o["categorias"]])

    def test_la_lista_trae_estado_y_ficha(self):
        fila = next(f for f in self.c.get(reverse("usuarios")).json() if f["id"] == self.nueva["id"])
        datos = _alta()
        self.assertEqual(fila["estado"], "sin_activar")
        self.assertEqual(fila["campus"], {"id": datos["campus"], "nombre": "Tehuantepec"})
        self.assertEqual(fila["carrera"]["id"], datos["carrera"])
        self.assertEqual(fila["categoria"], {"id": datos["categoria"], "nombre": "Asociado A"})
        self.assertEqual((self.nueva["estado"], self.nueva["campus"]["nombre"]), ("sin_activar", "Tehuantepec"))

    def test_detalle_con_historial(self):
        r = self.c.get(reverse("usuario", args=[self.nueva["id"]]))
        self.assertEqual(r.status_code, 200)
        historial = r.json()["historial"]
        self.assertEqual(set(historial), {"roles", "carreras", "categorias", "estados"})
        [rol] = historial["roles"]
        self.assertEqual((rol["nombre"], rol["inicio"], rol["fin"], rol["motivo"]),
                         ("Docente · Tehuantepec", date.today().isoformat(), None, "Alta inicial"))

    def test_detalle_que_no_existe_y_sin_permiso(self):
        r = self.c.get(reverse("usuario", args=["0193b2c4-0000-7000-8000-000000000000"]))
        self.assertEqual(r.status_code, 404)
        profe = Usuario.objects.get(pk=self.nueva["id"])
        otro = APIClient()
        otro.force_login(profe, backend=BACKEND)
        self.assertEqual(otro.get(reverse("usuario", args=[self.nueva["id"]])).status_code, 403)
        self.assertEqual(otro.get(reverse("usuarios-opciones")).status_code, 403)

    def test_motivo_de_181_es_forma_incorrecta(self):
        r = self.c.patch(reverse("usuario", args=[self.nueva["id"]]), {"activo": False, "motivo": "x" * 181}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("motivo", r.json()["detalle"]["campos"])

    def test_movimiento_de_categoria_queda_con_el_administrador_como_actor(self):
        from apps.bitacora.models import EventoAuditoria

        titular = CategoriaDocente.objects.get(nombre="Titular", nivel="B")
        r = self.c.patch(reverse("usuario", args=[self.nueva["id"]]), {
            "categoria": titular.pk, "fecha_efectiva": date.today().isoformat(), "motivo": "Promoción",
        }, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["categoria"]["nombre"], "Titular B")
        evento = EventoAuditoria.objects.get(accion="MOVIMIENTO", id_registro_afectado=self.nueva["id"])
        self.assertEqual((evento.usuario_id, evento.campo_afectado, evento.descripcion),
                         (self.admin.pk, "categoria", "Promoción"))

    def test_la_sesion_abierta_de_una_cuenta_dada_de_baja_deja_de_valer(self):
        docente = Rol.objects.get(codigo="DOCENTE")
        luis = AltaUsuarioApiTest._cuenta("118", "luis.lopez@unistmo.example", docente)
        de_luis = APIClient()
        de_luis.force_login(luis, backend=BACKEND)
        self.assertEqual(de_luis.get(reverse("sesion")).status_code, 200)
        r = self.c.patch(reverse("usuario", args=[luis.pk]), {"activo": False, "motivo": "Renuncia"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(de_luis.get(reverse("sesion")).status_code, 204, "ya no hay sesión para Luis")
