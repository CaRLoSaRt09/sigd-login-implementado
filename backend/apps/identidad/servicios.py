"""Sesión del usuario, módulos a los que tiene acceso, acceso por correo, códigos de activación y recuperación,
y alta de usuarios."""
import logging
import math
import re
import secrets
from contextlib import nullcontext
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Callable, Optional

from django.conf import settings
from django.core.validators import validate_email
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac

from apps.bitacora.models import EventoAuditoria
from apps.bitacora.repositorios import RepositorioBitacora, RepositorioBitacoraDjango
from apps.core.excepciones import NoEncontrado, ReglaNegocio
from apps.core.repositorios import atomico as atomico_django
from apps.docentes.models import Docente
from apps.docentes.repositorios import RepositorioDocentes, RepositorioDocentesDjango
from apps.estructura.repositorios import RepositorioEstructura, RepositorioEstructuraDjango

from . import ficha
from .correo import enviar_correo, redactar_codigo, redactar_invitacion
from .dominio_acceso import (
    DURACION_CODIGO,
    ESPERA_REENVIO,
    INTENTOS_MAXIMOS,
    LONGITUD_CODIGO,
    REENVIOS_MAXIMOS,
    CodigoExpirado,
    CodigoIncorrecto,
    ContrasenaInvalida,
    CorreoNoEnviado,
    CredencialesInvalidas,
    DesafioEmitido,
    DesafioInvalido,
    IntentosAgotados,
    Proposito,
    ReenvioNoPermitido,
)
from .dominio_usuarios import (
    DESCRIPCION_ALTA,
    MSJ_ADMINISTRACION_REQUERIDA,
    MSJ_APELLIDO_REQUERIDO,
    MSJ_ADMINISTRACION_UNICA,
    MSJ_BAJA_PROPIA,
    MSJ_CORREO_INVALIDO,
    MSJ_CORREO_REPETIDO,
    MSJ_ESTADO_SIN_ACTIVAR,
    MSJ_JEFE_UNICO,
    ROLES_INCLUIDOS,
    MSJ_FECHA_ANTERIOR,
    MSJ_FECHA_FUTURA,
    MSJ_MOTIVO_ESTADO,
    MSJ_MOVIMIENTO_INCOMPLETO,
    MSJ_NOMBRE_INVALIDO,
    MSJ_NOMBRE_REQUERIDO,
    MSJ_NUMERO_REPETIDO,
    MSJ_NUMERO_SOLO_DIGITOS,
    MSJ_ROL_INVALIDO,
    ROL_ADMINISTRADOR,
    ROLES_ACADEMICOS,
)
from .models import DesafioVerificacion, Usuario
from .repositorios import (
    RepositorioDesafios,
    RepositorioDesafiosDjango,
    RepositorioUsuarios,
    RepositorioUsuariosDjango,
)

# Qué módulos ve cada rol. Tomado de las cuentas del prototipo v17 (USERS/mods).
# PENDIENTE: confirmar códigos de rol con el cliente (enum AccionPermiso «por definir»).
MODULOS_POR_ROL = {
    "DOCENTE": ["plan", "informe"],
    # Vicerrectoría/Reportes (Panel de Control General) es de Vicerrectoría y áreas centrales, no del Jefe de carrera.
    "JEFE_CARRERA": ["plan", "informe"],
    "VICERRECTORIA": ["reportes"],
    "RECTORIA": ["reportes"],
    "SECRETARIA_ACADEMICA": ["reportes"],
    "REPRESENTANTE_INSTITUCIONAL": ["reportes"],
    "SECRETARIA_RECTORIA": ["reportes"],
    "SECRETARIA_VICERRECTORIA": ["reportes"],
    "ADMINISTRADOR": ["admin"],
}
ORDEN_MODULOS = ["admin", "plan", "informe", "reportes"]


@dataclass
class PerfilSesion:
    id: str
    nombre: str
    correo: str
    numero_empleado: str
    roles: list[str]
    modulos: list[str]


class ServicioSesion:
    def __init__(self, usuarios: RepositorioUsuarios):
        self.usuarios = usuarios

    def perfil(self, usuario, hoy: date | None = None) -> PerfilSesion:
        roles = list(self.usuarios.codigos_de_rol_vigentes(usuario.id, hoy or date.today()))
        roles += [i for r in list(roles) for i in ROLES_INCLUIDOS.get(r, ()) if i not in roles]
        modulos = {m for r in roles for m in MODULOS_POR_ROL.get(r, [])}
        return PerfilSesion(
            id=usuario.id,
            nombre=usuario.nombre_completo(),
            correo=usuario.correo,
            numero_empleado=usuario.numero_empleado,
            roles=roles,
            modulos=[m for m in ORDEN_MODULOS if m in modulos],
        )


# ---------------------------------------------------------------- acceso por correo con código


def generar_codigo_seguro() -> str:
    """Código numérico de 6 dígitos con ``secrets`` (no ``random``)."""
    return f"{secrets.randbelow(10**LONGITUD_CODIGO):0{LONGITUD_CODIGO}d}"


def enmascarar_correo(correo: str) -> str:
    """``ana.ramirez@unistmo.example`` → ``an***@unistmo.example``."""
    local, arroba, dominio = correo.partition("@")
    if not arroba:
        return "***"
    return f"{local[:2] if len(local) > 2 else local[:1]}***@{dominio}"


def hash_codigo(desafio_id: str, codigo: str) -> str:
    """HMAC-SHA256 con SECRET_KEY, «salado» con el id del desafío (mismo código ≠ mismo hash)."""
    return salted_hmac(_SAL_CODIGO, f"{desafio_id}:{codigo}", algorithm="sha256").hexdigest()


_SAL_CODIGO = "sigd.identidad.codigo_verificacion"
_FORMATO_CODIGO = re.compile(rf"^\d{{{LONGITUD_CODIGO}}}$")

MSJ_CREDENCIALES = "Correo o contraseña incorrectos."
MSJ_DESAFIO_INVALIDO = "La verificación ya no es válida. Vuelve a empezar."
MSJ_EXPIRADO = "El código venció. Pide uno nuevo."
MSJ_AGOTADOS = f"Agotaste los {INTENTOS_MAXIMOS} intentos. Vuelve a empezar para recibir un código nuevo."
MSJ_CORREO_NO_ENVIADO = "No pudimos enviar el correo con tu código. Intenta de nuevo en unos minutos."

logger = logging.getLogger(__name__)


class ServicioAcceso:
    """Acceso por correo + contraseña, y códigos por correo para activar la cuenta y para
    recuperar la contraseña.

    Reglas: docs/LOGIN_CONTRATO.md. Lo externo llega por constructor para poder probarlo:
    repositorios, reloj (``datetime`` con zona) y generador de códigos. El correo sale con
    ``enviar_correo`` (en pruebas queda en ``django.core.mail.outbox``).
    """

    def __init__(
        self,
        usuarios: RepositorioUsuarios,
        desafios: RepositorioDesafios,
        reloj: Callable[[], datetime] = timezone.now,
        generar_codigo: Callable[[], str] = generar_codigo_seguro,
    ):
        self.usuarios = usuarios
        self.desafios = desafios
        self.reloj = reloj
        self.generar_codigo = generar_codigo

    # ------------------------------------------------------------ casos de uso

    def iniciar_acceso(self, correo: str, password: str) -> Usuario:
        """Correo + contraseña correctos → el usuario (la API inicia la sesión). Sin código.

        Una cuenta sin activar no tiene contraseña utilizable: aquí responde como credenciales
        incorrectas (se activa en «Activar mi cuenta»).
        """
        correo = _normalizar(correo)
        usuario = self.usuarios.buscar_por_correo_activo(correo) if correo else None
        if usuario is None:
            make_password(password)  # mismo tiempo de respuesta exista o no la cuenta
            raise CredencialesInvalidas(MSJ_CREDENCIALES)
        if not check_password(password, usuario.password):
            raise CredencialesInvalidas(MSJ_CREDENCIALES)
        return usuario

    def reenviar_codigo(self, desafio_id: str) -> DesafioEmitido:
        ahora = self.reloj()
        desafio = self._abierto(desafio_id)
        if desafio.bloqueado or desafio.intentos_restantes <= 0:
            raise IntentosAgotados(MSJ_AGOTADOS)
        if desafio.reenvios_restantes <= 0:
            raise ReenvioNoPermitido(
                "Ya no puedes pedir más códigos para esta solicitud. Vuelve a empezar.", segundos=0
            )
        disponible = desafio.enviado_en + ESPERA_REENVIO
        if ahora < disponible:
            segundos = math.ceil((disponible - ahora).total_seconds())
            raise ReenvioNoPermitido(f"Espera {segundos} segundos para pedir otro código.", segundos=segundos)

        usuario = self.usuarios.buscar(desafio.usuario_id) if desafio.usuario_id else None
        desafio.reenvios_restantes -= 1
        codigo = self._preparar(desafio, ahora, usuario)
        self.desafios.guardar(desafio)
        self._enviar(desafio, usuario, codigo, ahora)
        return self._emitido(desafio)

    def solicitar_recuperacion(self, correo: str) -> DesafioEmitido:
        correo = _normalizar(correo)
        usuario = self.usuarios.buscar_por_correo_activo(correo) if correo else None
        # Sin cuenta: desafío «vacío» con la misma respuesta y sin correo (no revela qué cuentas existen).
        return self._emitir(Proposito.RECUPERACION, correo, usuario)

    def solicitar_activacion(self, correo: str) -> DesafioEmitido:
        """Activar cuenta, paso 1: la persona escribe su correo y, si la cuenta fue dada de alta y
        todavía no tiene contraseña, le llega un código.

        Responde igual si la cuenta no existe, si ya está activada o si está dada de baja (desafío
        «vacío», sin correo): no revela qué cuentas existen ni cuáles faltan por activar.

        Cada solicitud crea un desafío nuevo y deja sin efecto el anterior. Nunca se devuelve un
        desafío que ya existía: su id es lo único que separa a un extraño de los intentos del código
        que le llegó a la persona.
        """
        correo = _normalizar(correo)
        usuario = self.usuarios.buscar_por_correo_activo(correo) if correo else None
        if usuario is not None and usuario.has_usable_password():
            usuario = None  # ya activada: para entrar se usa el acceso o «¿Olvidaste tu contraseña?»
        return self._emitir(Proposito.ACTIVACION, correo, usuario)

    def activar_cuenta(self, desafio_id: str, codigo: str, password: str) -> None:
        """Activar cuenta, paso 2: código del correo + contraseña nueva. No inicia sesión: después
        la persona entra con su correo y la contraseña que creó."""
        self._cambiar_contrasena(desafio_id, codigo, password, Proposito.ACTIVACION)

    def restablecer_contrasena(self, desafio_id: str, codigo: str, password_nueva: str) -> None:
        self._cambiar_contrasena(desafio_id, codigo, password_nueva, Proposito.RECUPERACION)

    # ------------------------------------------------------------ internos

    def _cambiar_contrasena(self, desafio_id: str, codigo: str, password_nueva: str, proposito: str) -> None:
        """Código correcto + contraseña válida → guarda la contraseña (activación o recuperación)."""
        desafio = self._comprobar_codigo(desafio_id, codigo, proposito)
        usuario = self.usuarios.buscar(desafio.usuario_id)
        if usuario is None or not usuario.is_active:
            raise DesafioInvalido(MSJ_DESAFIO_INVALIDO)
        if proposito == Proposito.ACTIVACION and usuario.has_usable_password():
            raise DesafioInvalido(MSJ_DESAFIO_INVALIDO)  # alguien la activó (o recuperó) mientras tanto
        # Se valida antes de gastar el desafío: con una contraseña débil el código sigue sirviendo.
        try:
            validate_password(password_nueva, user=usuario)
        except ValidationError as e:
            raise ContrasenaInvalida("La contraseña nueva no cumple los requisitos.", mensajes=list(e.messages))
        ahora = self.reloj()
        if not self.desafios.marcar_usado(desafio.id, ahora):
            raise DesafioInvalido(MSJ_DESAFIO_INVALIDO)
        self.usuarios.guardar_contrasena(usuario, password_nueva)
        # Cualquier otro código pendiente (activación o recuperación) deja de servir.
        self.desafios.invalidar_abiertos(usuario.id, ahora)

    def _emitir(self, proposito: str, correo: str, usuario: Usuario | None) -> DesafioEmitido:
        ahora = self.reloj()
        if usuario is not None:
            self.desafios.invalidar_abiertos(usuario.id, ahora, proposito)
        desafio = DesafioVerificacion(
            usuario_id=usuario.id if usuario else None,
            proposito=proposito,
            correo=correo,
            creado_en=ahora,
            reenvios_restantes=REENVIOS_MAXIMOS,
        )
        codigo = self._preparar(desafio, ahora, usuario)
        self.desafios.guardar(desafio)
        self._enviar(desafio, usuario, codigo, ahora)
        return self._emitido(desafio)

    def _preparar(self, desafio: DesafioVerificacion, ahora: datetime, usuario: Usuario | None) -> str:
        """Código nuevo: reinicia vencimiento e intentos. Devuelve el código en claro (solo para el correo)."""
        codigo = self.generar_codigo()
        # Un desafío sin usuario guarda un hash vacío: ninguna comparación puede coincidir.
        desafio.codigo_hash = hash_codigo(desafio.id, codigo) if usuario is not None else ""
        desafio.enviado_en = ahora
        desafio.expira_en = ahora + DURACION_CODIGO
        desafio.intentos_restantes = INTENTOS_MAXIMOS
        desafio.bloqueado = False
        return codigo

    def _enviar(self, desafio: DesafioVerificacion, usuario: Usuario | None, codigo: str, ahora: datetime) -> None:
        """Manda el código. Si el servidor de correo falla, el desafío se cierra (un código que no llegó
        no debe quedar vigente) y se responde ``CorreoNoEnviado``: la persona vuelve a empezar."""
        if usuario is None:
            return
        asunto, cuerpo, cuerpo_html = redactar_codigo(desafio.proposito, codigo, usuario.nombres)
        try:
            enviar_correo(asunto, cuerpo, cuerpo_html, usuario.correo)
        except OSError as e:  # smtplib.SMTPException y los errores de conexión heredan de OSError
            logger.exception("No se pudo enviar el código (%s) del desafío %s", desafio.proposito, desafio.id)
            desafio.usado_en = ahora
            self.desafios.guardar(desafio)
            raise CorreoNoEnviado(MSJ_CORREO_NO_ENVIADO) from e

    def _abierto(self, desafio_id: str, proposito: str | None = None) -> DesafioVerificacion:
        desafio = self.desafios.buscar(str(desafio_id or ""))
        if desafio is None or desafio.usado_en is not None or (proposito and desafio.proposito != proposito):
            raise DesafioInvalido(MSJ_DESAFIO_INVALIDO)
        return desafio

    def _comprobar_codigo(self, desafio_id: str, codigo: str, proposito: str) -> DesafioVerificacion:
        desafio = self._abierto(desafio_id, proposito)
        if desafio.bloqueado or desafio.intentos_restantes <= 0:
            raise IntentosAgotados(MSJ_AGOTADOS)
        if self.reloj() >= desafio.expira_en:
            raise CodigoExpirado(MSJ_EXPIRADO)
        codigo = (codigo or "").strip()
        correcto = (
            bool(desafio.codigo_hash)
            and _FORMATO_CODIGO.match(codigo) is not None
            and constant_time_compare(hash_codigo(desafio.id, codigo), desafio.codigo_hash)
        )
        if not correcto:
            restantes = self.desafios.consumir_intento(desafio.id)
            if restantes <= 0:
                raise IntentosAgotados(MSJ_AGOTADOS)
            raise CodigoIncorrecto(
                f"El código no es correcto. Te {'queda' if restantes == 1 else 'quedan'} "
                f"{restantes} {'intento' if restantes == 1 else 'intentos'}.",
                intentos_restantes=restantes,
            )
        return desafio

    @staticmethod
    def _emitido(desafio: DesafioVerificacion) -> DesafioEmitido:
        return DesafioEmitido(
            desafio_id=desafio.id,
            proposito=str(desafio.proposito),
            correo_enmascarado=enmascarar_correo(desafio.correo),
            expira_en=desafio.expira_en,
            intentos_restantes=desafio.intentos_restantes,
            reenviar_desde=desafio.enviado_en + ESPERA_REENVIO,
            reenvios_restantes=desafio.reenvios_restantes,
        )


def _normalizar(correo: str) -> str:
    return (correo or "").strip().lower()


def crear_servicio_acceso() -> ServicioAcceso:
    """Fábrica con los repositorios Django."""
    return ServicioAcceso(RepositorioUsuariosDjango(), RepositorioDesafiosDjango())


# ---------------------------------------------------------------- alta de usuarios


# Solo 0-9: str.isdigit() también aceptaría «²» o dígitos de otros alfabetos.
_SOLO_DIGITOS = re.compile(r"[0-9]+")

# Nombre y apellidos: palabras de letras (con acentos y ñ) separadas por un espacio, guion o apóstrofo.
_PALABRA = r"[^\W\d_]+"
_NOMBRE_VALIDO = re.compile(rf"{_PALABRA}(?:[ '’-]{_PALABRA})*")


def _nombre(valor: Optional[str], campo: str, mensaje_vacio: Optional[str]) -> str:
    """El nombre o apellido sin espacios de más. Vacío: error si ``mensaje_vacio`` (obligatorio), si no ``""``."""
    limpio = " ".join((valor or "").split())
    if not limpio:
        if mensaje_vacio:
            raise ReglaNegocio(mensaje_vacio, campo=campo)
        return ""
    if not _NOMBRE_VALIDO.fullmatch(limpio):
        raise ReglaNegocio(MSJ_NOMBRE_INVALIDO, campo=campo)
    return limpio


def _revisar_correo(correo: str) -> None:
    try:
        validate_email(correo)
    except ValidationError:
        raise ReglaNegocio(MSJ_CORREO_INVALIDO, campo="correo") from None


# «No se envió»: distinto de ``None``, que en campus significa Institucional.
SIN_CAMBIO = object()


class ServicioUsuarios:
    """Alta de cuentas desde Administración (docs/USUARIOS_CONTRATO.md).

    La cuenta nace activa y sin contraseña: la persona la activa en «Activar mi cuenta» (ServicioAcceso).
    ``hoy`` llega por constructor para poder probar con una fecha fija. ``atomico`` es la unidad de trabajo: lo que
    se escribe en varios repositorios queda junto o no queda (Django: ``transaction.atomic``).
    """

    def __init__(
        self,
        usuarios: RepositorioUsuarios,
        estructura: RepositorioEstructura,
        docentes: RepositorioDocentes,
        bitacora: RepositorioBitacora,
        hoy: Callable[[], date] = date.today,
        atomico: Callable = nullcontext,
    ):
        self.usuarios = usuarios
        self.estructura = estructura
        self.docentes = docentes
        self.bitacora = bitacora
        self.hoy = hoy
        self.atomico = atomico

    def dar_de_alta(
        self,
        *,
        numero_empleado: str,
        nombres: str,
        correo: str,
        rol: str,
        primer_apellido: str = "",
        segundo_apellido: str = "",
        campus: Optional[str] = None,
        carrera: Optional[str] = None,
        categoria: Optional[str] = None,
        actor: Optional[Usuario] = None,
    ) -> Usuario:
        """Crea la cuenta con su rol, campus y, si es académica, su categoría y carrera, todo desde hoy.

        Revisa todo antes de escribir (número → correo → rol → campus → carrera → categoría → administración) y
        escribe todo junto: cuenta, asignación de rol, ficha docente, carrera y el evento «Alta inicial» de la
        bitácora con ``actor`` (quien da el alta; sin él, la cuenta misma).
        """
        numero = (numero_empleado or "").strip()
        correo = _normalizar(correo)
        codigo_rol = (rol or "").strip()

        # Revisiones en el orden del contrato: la primera que falla es la que se responde.
        if not _SOLO_DIGITOS.fullmatch(numero):
            raise ReglaNegocio(MSJ_NUMERO_SOLO_DIGITOS, campo="numero_empleado")
        if self.usuarios.buscar_por_numero(numero) is not None:
            raise ReglaNegocio(MSJ_NUMERO_REPETIDO, campo="numero_empleado")
        nombres = _nombre(nombres, "nombres", MSJ_NOMBRE_REQUERIDO)
        primer_apellido = _nombre(primer_apellido, "primer_apellido", MSJ_APELLIDO_REQUERIDO)
        segundo_apellido = _nombre(segundo_apellido, "segundo_apellido", None)
        _revisar_correo(correo)
        if self.usuarios.buscar_por_correo(correo) is not None:
            raise ReglaNegocio(MSJ_CORREO_REPETIDO, campo="correo")
        rol_elegido = self.usuarios.rol_activo(codigo_rol)
        if rol_elegido is None:
            raise ReglaNegocio(MSJ_ROL_INVALIDO, campo="rol")
        valida = ficha.revisar(codigo_rol, campus, carrera, categoria, self.estructura, self.docentes)
        hoy = self.hoy()
        if codigo_rol == ROL_ADMINISTRADOR and self.usuarios.hay_cuenta_activa_con_rol(ROL_ADMINISTRADOR, hoy):
            raise ReglaNegocio(MSJ_ADMINISTRACION_UNICA, campo="rol")
        if codigo_rol == "JEFE_CARRERA" and self.usuarios.hay_jefe_activo_en_carrera(ficha.id_de(valida.carrera), hoy):
            raise ReglaNegocio(MSJ_JEFE_UNICO, campo="carrera")

        usuario = Usuario(
            numero_empleado=numero,
            nombres=nombres,
            primer_apellido=primer_apellido,
            segundo_apellido=segundo_apellido,
            correo=correo,
            is_active=True,
        )
        usuario.set_unusable_password()  # se activa en «Activar mi cuenta»
        carrera_del_rol = valida.carrera if codigo_rol == "JEFE_CARRERA" else None
        with self.atomico():
            self.usuarios.crear_con_rol(usuario, rol_elegido, hoy, campus=valida.campus, carrera=carrera_del_rol)
            if codigo_rol in ROLES_ACADEMICOS:
                docente = self.docentes.guardar_docente(
                    Docente(usuario=usuario, categoria=valida.categoria, fecha_ingreso=hoy)
                )
                self.docentes.abrir_adscripcion(docente, valida.carrera, hoy)
            self.bitacora.registrar(EventoAuditoria(
                usuario=actor or usuario,
                accion="ALTA",
                descripcion=DESCRIPCION_ALTA,
                entidad_afectada="usuario",
                id_registro_afectado=str(usuario.pk),
                valor_nuevo={
                    "numero_empleado": usuario.numero_empleado,
                    "correo": usuario.correo,
                    "rol": codigo_rol,
                    "campus": ficha.id_de(valida.campus),
                    "carrera": ficha.id_de(valida.carrera),
                    "categoria": ficha.id_de(valida.categoria),
                },
            ))
        return usuario

    def invitar(self, usuario: Usuario) -> bool:
        """Avisa a la persona que su cuenta existe y cómo activarla. Devuelve si el correo salió.

        El aviso no trae código: el código se pide en «Activar mi cuenta», que siempre crea un desafío
        nuevo (ver ``ServicioAcceso.solicitar_activacion``). Si el correo falla, la cuenta ya quedó
        guardada; la persona puede activarla igual desde esa pantalla.
        """
        url = f"{settings.SIGD_URL_FRONTEND.rstrip('/')}/acceso/activar"
        asunto, cuerpo, cuerpo_html = redactar_invitacion(usuario.nombres, url)
        try:
            enviar_correo(asunto, cuerpo, cuerpo_html, usuario.correo)
        except OSError:
            logger.exception("No se pudo enviar la invitación de la cuenta %s", usuario.id)
            return False
        return True

    def listar(self) -> list["FichaListada"]:
        """Todas las cuentas (activas o no) con sus roles, su estado y su ficha de hoy, en número fijo de consultas."""
        fichas = self.docentes.fichas()
        campus = self.estructura.todos_los_campus()
        filas = []
        for usuario, vigentes in self.usuarios.listar_con_vigentes(self.hoy()):
            codigos = sorted({v.codigo for v in vigentes})
            campus_id = next((v.campus_id for v in vigentes if v.campus_id), None)
            docente, abierta = fichas.get(str(usuario.pk), (None, None))
            academico = bool(ROLES_ACADEMICOS & set(codigos))
            filas.append(FichaListada(
                usuario, codigos, _estado(usuario), campus.get(str(campus_id)) if campus_id else None,
                abierta.carrera if abierta is not None else None,
                docente.categoria if docente is not None and academico else None,
            ))
        return filas

    def editar(
        self,
        id: str,
        *,
        numero_empleado: Optional[str] = None,
        nombres: Optional[str] = None,
        primer_apellido: Optional[str] = None,
        segundo_apellido: Optional[str] = None,
        correo: Optional[str] = None,
        rol: Optional[str] = None,
        activo: Optional[bool] = None,
        campus=SIN_CAMBIO,
        carrera=SIN_CAMBIO,
        categoria=SIN_CAMBIO,
        fecha_efectiva: Optional[date] = None,
        motivo: str = "",
        actor: Optional[Usuario] = None,
    ) -> "Edicion":
        """Cambia solo lo que llega (``None`` o ``SIN_CAMBIO`` = no se toca). ``activo=False`` es dar de baja; ``True``,
        reactivar; las dos piden ``motivo``.

        Cambiar rol, campus, carrera o categoría es un **movimiento**: pide ``fecha_efectiva`` (no futura, no anterior
        al inicio de lo que reemplaza) y ``motivo``; lo anterior se cierra el día antes y lo nuevo empieza en la fecha.
        Reenviar los valores que ya tiene no es movimiento. Revisa todo antes de escribir, en el orden del contrato:
        número → correo → rol → campus → carrera → categoría → administración → propia cuenta → movimiento.
        Todo cambio queda en la bitácora con ``actor``. Si se corrige el correo de una cuenta que aún no se activa,
        se le manda otra vez el aviso: el primero pudo llegar a un correo mal escrito.
        """
        usuario = self.usuarios.buscar(id)
        if usuario is None:
            raise NoEncontrado("La cuenta no existe.")
        hoy = self.hoy()
        antes = {c: getattr(usuario, c) for c in _DATOS_PERSONALES}

        numero = usuario.numero_empleado if numero_empleado is None else numero_empleado.strip()
        if numero_empleado is not None:
            if not _SOLO_DIGITOS.fullmatch(numero):
                raise ReglaNegocio(MSJ_NUMERO_SOLO_DIGITOS, campo="numero_empleado")
            otra = self.usuarios.buscar_por_numero(numero)
            if otra is not None and str(otra.pk) != str(usuario.pk):
                raise ReglaNegocio(MSJ_NUMERO_REPETIDO, campo="numero_empleado")

        # Nombre y apellidos: el primer apellido es obligatorio, salvo en una cuenta que ya no lo tenía (las cuentas
        # institucionales antiguas, como «Vicerrectoría»): esa se puede seguir editando como estaba.
        if nombres is not None:
            nombres = _nombre(nombres, "nombres", MSJ_NOMBRE_REQUERIDO)
        if primer_apellido is not None:
            primer_apellido = _nombre(primer_apellido, "primer_apellido",
                                      MSJ_APELLIDO_REQUERIDO if usuario.primer_apellido.strip() else None)
        if segundo_apellido is not None:
            segundo_apellido = _nombre(segundo_apellido, "segundo_apellido", None)

        nuevo_correo = usuario.correo if correo is None else _normalizar(correo)
        if correo is not None:
            _revisar_correo(nuevo_correo)
            otra = self.usuarios.buscar_por_correo(nuevo_correo)
            if otra is not None and str(otra.pk) != str(usuario.pk):
                raise ReglaNegocio(MSJ_CORREO_REPETIDO, campo="correo")

        vigentes = self.usuarios.vigentes(usuario.pk, hoy)
        codigos = sorted({v.codigo for v in vigentes})
        rol_nuevo = None
        if rol is not None:
            rol_elegido = self.usuarios.rol_activo(rol.strip())
            if rol_elegido is None:
                raise ReglaNegocio(MSJ_ROL_INVALIDO, campo="rol")
            if rol_elegido.codigo not in codigos:
                rol_nuevo = rol_elegido
        codigos_despues = [rol_nuevo.codigo] if rol_nuevo is not None else codigos

        # Ficha institucional: lo no enviado conserva lo que ya tiene.
        actual, docente, abierta = self._ficha_actual(usuario.pk, vigentes)
        rol_ficha = next((c for c in codigos_despues if c in ROLES_ACADEMICOS), codigos_despues[0] if codigos_despues else "")
        academico = rol_ficha in ROLES_ACADEMICOS

        def pedido(valor, objeto_actual):
            return ficha.id_de(objeto_actual) if valor is SIN_CAMBIO else valor

        # Solo dar de baja o reactivar no revisa la ficha: una cuenta incompleta también debe poder darse de baja.
        solo_estado = all(v is None for v in (numero_empleado, nombres, primer_apellido, segundo_apellido, correo, rol))             and all(v is SIN_CAMBIO for v in (campus, carrera, categoria))
        valida = actual if solo_estado else ficha.revisar(
            rol_ficha, pedido(campus, actual.campus), pedido(carrera, actual.carrera), pedido(categoria, actual.categoria),
            self.estructura, self.docentes, actual,
        )
        cambia = {
            "rol": rol_nuevo is not None,
            "campus": ficha.id_de(valida.campus) != ficha.id_de(actual.campus),
            "carrera": ficha.id_de(valida.carrera) != ficha.id_de(actual.carrera),
            "categoria": academico and ficha.id_de(valida.categoria) != ficha.id_de(actual.categoria),
        }
        movimientos = [campo for campo, si in cambia.items() if si]
        jefe_cambia_carrera = cambia["carrera"] and "JEFE_CARRERA" in codigos_despues
        reemplaza_roles = cambia["rol"] or cambia["campus"] or jefe_cambia_carrera

        # Administración general: una sola activa, y siempre al menos una.
        activa_despues = usuario.is_active if activo is None else activo
        admin_antes = usuario.is_active and ROL_ADMINISTRADOR in codigos
        admin_despues = activa_despues and ROL_ADMINISTRADOR in codigos_despues
        otra_admin = self.usuarios.hay_cuenta_activa_con_rol(ROL_ADMINISTRADOR, hoy, excluir=usuario.pk)
        if admin_despues and not admin_antes and otra_admin:
            raise ReglaNegocio(MSJ_ADMINISTRACION_UNICA, campo="rol" if rol_nuevo is not None else "activo")
        if admin_antes and not admin_despues and not otra_admin:
            raise ReglaNegocio(MSJ_ADMINISTRACION_REQUERIDA, campo="activo" if not activa_despues else "rol")

        # Jefe de carrera: uno activo por carrera. Se revisa solo si la cuenta pasa a ser jefe activo de una carrera
        # (nombramiento, cambio de carrera o reactivación): así una jefatura antigua puede seguir editando sus datos.
        era_jefe = usuario.is_active and "JEFE_CARRERA" in codigos
        sera_jefe = activa_despues and "JEFE_CARRERA" in codigos_despues
        if sera_jefe and (not era_jefe or jefe_cambia_carrera) and self.usuarios.hay_jefe_activo_en_carrera(
            ficha.id_de(valida.carrera), hoy, excluir=usuario.pk
        ):
            raise ReglaNegocio(MSJ_JEFE_UNICO, campo="activo" if not usuario.is_active else "carrera")

        # Baja y reactivación.
        cambia_estado = activa_despues != usuario.is_active
        # Sin activar (activa y sin contraseña): pasa a «Activo» sola, cuando la persona activa su cuenta.
        if cambia_estado and usuario.is_active and not usuario.has_usable_password():
            raise ReglaNegocio(MSJ_ESTADO_SIN_ACTIVAR, campo="activo")
        if cambia_estado and not activa_despues and actor is not None and str(actor.pk) == str(usuario.pk):
            raise ReglaNegocio(MSJ_BAJA_PROPIA, campo="activo")
        motivo = (motivo or "").strip()
        if cambia_estado and not motivo:
            raise ReglaNegocio(MSJ_MOTIVO_ESTADO, campo="motivo")

        # Movimiento: fecha efectiva y motivo.
        if movimientos:
            if fecha_efectiva is None or not motivo:
                raise ReglaNegocio(MSJ_MOVIMIENTO_INCOMPLETO, campo="motivo")
            if fecha_efectiva > hoy:
                raise ReglaNegocio(MSJ_FECHA_FUTURA, campo="fecha_efectiva")
            inicios = [v.inicio for v in vigentes] if reemplaza_roles else []
            if cambia["carrera"] and abierta is not None:
                inicios.append(abierta.fecha_inicio)
            if cambia["categoria"] and docente is not None:
                inicios.append(self._inicio_de_categoria(usuario.pk, docente))
            if inicios and fecha_efectiva < max(inicios):
                raise ReglaNegocio(MSJ_FECHA_ANTERIOR, campo="fecha_efectiva")

        # Todo revisado: se escribe junto.
        usuario.numero_empleado = numero
        usuario.correo = nuevo_correo
        for campo, valor in (("nombres", nombres), ("primer_apellido", primer_apellido), ("segundo_apellido", segundo_apellido)):
            if valor is not None:
                setattr(usuario, campo, valor.strip())
        usuario.is_active = activa_despues
        despues = {c: getattr(usuario, c) for c in _DATOS_PERSONALES}
        quien = actor or usuario

        with self.atomico():
            reemplazo = None
            if reemplaza_roles:
                roles = [rol_nuevo] if rol_nuevo is not None else [self.usuarios.rol_activo(c) for c in codigos]
                reemplazo = [
                    (r, valida.campus, valida.carrera if r.codigo == "JEFE_CARRERA" else None) for r in roles
                ]
            self.usuarios.actualizar(usuario, fecha_efectiva or hoy, reemplazo)

            if academico and docente is None and valida.categoria is not None:
                docente = self.docentes.guardar_docente(
                    Docente(usuario=usuario, categoria=valida.categoria, fecha_ingreso=fecha_efectiva or hoy)
                )
            elif cambia["categoria"]:
                docente.categoria = valida.categoria
                self.docentes.guardar_docente(docente)
            if cambia["carrera"]:
                if abierta is not None:
                    self.docentes.cerrar_o_quitar_adscripcion(abierta, fecha_efectiva)
                if valida.carrera is not None:
                    self.docentes.abrir_adscripcion(docente, valida.carrera, fecha_efectiva)

            cambiados = [c for c in _DATOS_PERSONALES if antes[c] != despues[c]]
            if cambiados:
                self._registrar(quien, usuario, "EDICION", "Edición de datos de la cuenta", ",".join(cambiados),
                                {c: antes[c] for c in cambiados}, {c: despues[c] for c in cambiados})
            for campo in movimientos:
                anterior, nuevo = self._valores_de_movimiento(campo, codigos, codigos_despues, actual, valida)
                self._registrar(quien, usuario, "MOVIMIENTO", motivo, campo, anterior,
                                {**nuevo, "fecha_efectiva": fecha_efectiva.isoformat()})
            if cambia_estado:
                self._registrar(quien, usuario, "REACTIVACION" if activa_despues else "BAJA", motivo, "activo",
                                not activa_despues, activa_despues)

        invitacion = None
        if antes["correo"] != usuario.correo and usuario.is_active and not usuario.has_usable_password():
            invitacion = self.invitar(usuario)
        return Edicion(usuario, invitacion, movimientos)

    # ------------------------------------------------------------ lista, detalle y opciones

    def detalle(self, id: str) -> "Detalle":
        """La cuenta con su ficha de hoy y su historial: roles (con campus), carreras, categorías y estados, cada uno
        del más reciente al más antiguo, con el motivo que quedó en la bitácora."""
        usuario = self.usuarios.buscar(id)
        if usuario is None:
            raise NoEncontrado("La cuenta no existe.")
        hoy = self.hoy()
        vigentes = self.usuarios.vigentes(usuario.pk, hoy)
        actual, docente, _ = self._ficha_actual(usuario.pk, vigentes)
        codigos = sorted({v.codigo for v in vigentes})
        fila = FichaListada(
            usuario, codigos, _estado(usuario), actual.campus, actual.carrera,
            actual.categoria if ROLES_ACADEMICOS & set(codigos) else None,
        )
        eventos = self.bitacora.de_registro("usuario", str(usuario.pk))
        hubo_alta = any(e.accion == "ALTA" for e in eventos)
        campus = self.estructura.todos_los_campus()

        def motivo(campos, inicio, es_el_primero):
            for e in eventos:
                if (e.accion == "MOVIMIENTO" and e.campo_afectado in campos
                        and (e.valor_nuevo or {}).get("fecha_efectiva") == inicio.isoformat()):
                    return e.descripcion
            return DESCRIPCION_ALTA if hubo_alta and es_el_primero else ""

        asignaciones = self.usuarios.asignaciones_de(usuario.pk)
        roles = [
            Movimiento(
                f"{a.rol_nombre} · {campus[a.campus_id].nombre if a.campus_id in campus else 'Institucional'}",
                a.inicio, a.fin, motivo({"rol", "campus", "carrera"}, a.inicio, i == len(asignaciones) - 1),
            )
            for i, a in enumerate(asignaciones)
        ]
        adscripciones = self.docentes.adscripciones(docente.pk) if docente is not None else []
        carreras = [
            Movimiento(a.carrera.nombre, a.fecha_inicio, a.fecha_fin, motivo({"carrera"}, a.fecha_inicio, i == len(adscripciones) - 1))
            for i, a in enumerate(adscripciones)
        ]
        historial = {
            "roles": roles,
            "carreras": carreras,
            "categorias": self._historial_de_categorias(docente, eventos, hubo_alta),
            "estados": _historial_de_estados(eventos, hubo_alta),
        }
        return Detalle(fila, historial)

    @staticmethod
    def _historial_de_categorias(docente, eventos, hubo_alta) -> list["Movimiento"]:
        if docente is None:
            return []
        cambios = sorted(
            (e for e in eventos if e.accion == "MOVIMIENTO" and e.campo_afectado == "categoria"),
            key=lambda e: e.valor_nuevo["fecha_efectiva"], reverse=True,
        )
        tramos = [Movimiento(e.valor_nuevo["nombre"], date.fromisoformat(e.valor_nuevo["fecha_efectiva"]), None, e.descripcion)
                  for e in cambios]
        primera = cambios[-1].valor_anterior["nombre"] if cambios else docente.categoria.etiqueta()
        tramos.append(Movimiento(primera, docente.fecha_ingreso, None, DESCRIPCION_ALTA if hubo_alta else ""))
        return _con_fines(tramos)

    def opciones(self) -> "OpcionesUsuario":
        """Lo que ofrece el diálogo de usuario: roles, campus, carreras (con sus campus) y categorías activos."""
        estructura = self.estructura.opciones()
        return OpcionesUsuario(
            self.usuarios.roles_activos(), estructura.campus, estructura.carreras, self.docentes.categorias_activas()
        )

    # ------------------------------------------------------------ apoyo de la edición

    def _ficha_actual(self, usuario_id, vigentes):
        """La ficha de hoy: campus de sus asignaciones, carrera abierta y categoría de su ficha docente."""
        campus_id = next((v.campus_id for v in vigentes if v.campus_id), None)
        campus = self.estructura.campus(campus_id) if campus_id else None
        docente = self.docentes.docente_de(usuario_id)
        abierta = self.docentes.adscripcion_abierta(docente.pk) if docente is not None else None
        actual = ficha.Ficha(
            campus=campus,
            carrera=abierta.carrera if abierta is not None else None,
            categoria=docente.categoria if docente is not None else None,
        )
        return actual, docente, abierta

    def _inicio_de_categoria(self, usuario_id, docente) -> date:
        """Desde cuándo vale la categoría actual: su último movimiento de categoría o, si no hubo, el ingreso."""
        for evento in self.bitacora.de_registro("usuario", str(usuario_id)):
            if evento.accion == "MOVIMIENTO" and evento.campo_afectado == "categoria":
                return date.fromisoformat(evento.valor_nuevo["fecha_efectiva"])
        return docente.fecha_ingreso

    @staticmethod
    def _valores_de_movimiento(campo, codigos, codigos_despues, actual, valida):
        if campo == "rol":
            return {"roles": codigos}, {"roles": codigos_despues}

        def valor(objeto):
            if objeto is None:
                return {"id": None, "nombre": "Institucional" if campo == "campus" else None}
            nombre = objeto.etiqueta() if campo == "categoria" else objeto.nombre
            return {"id": ficha.id_de(objeto), "nombre": nombre}

        return valor(getattr(actual, campo)), valor(getattr(valida, campo))

    def _registrar(self, actor, usuario, accion, descripcion, campo, anterior, nuevo):
        self.bitacora.registrar(EventoAuditoria(
            usuario=actor, accion=accion, descripcion=descripcion, entidad_afectada="usuario",
            campo_afectado=campo, id_registro_afectado=str(usuario.pk), valor_anterior=anterior, valor_nuevo=nuevo,
        ))


def _estado(usuario: Usuario) -> str:
    """«inactivo» (dada de baja), «sin_activar» (activa, aún sin contraseña) o «activo»."""
    if not usuario.is_active:
        return "inactivo"
    return "activo" if usuario.has_usable_password() else "sin_activar"


def _con_fines(tramos: list["Movimiento"]) -> list["Movimiento"]:
    """Tramos del más reciente al más antiguo: cada uno termina el día antes de que empiece el siguiente."""
    for i in range(1, len(tramos)):
        siguiente = tramos[i - 1].inicio
        if tramos[i].inicio is not None and siguiente is not None:
            tramos[i].fin = max(tramos[i].inicio, siguiente - timedelta(days=1))
    return tramos


def _historial_de_estados(eventos, hubo_alta) -> list["Movimiento"]:
    """Activo desde el alta; después, cada baja (Inactivo) y reactivación (Activo) con su motivo."""
    alta = next((e for e in eventos if e.accion == "ALTA"), None)
    tramos = [Movimiento("Activo", timezone.localdate(alta.fecha_hora) if alta else None, None,
                         DESCRIPCION_ALTA if hubo_alta else "")]
    for e in sorted((e for e in eventos if e.accion in ("BAJA", "REACTIVACION")), key=lambda e: e.fecha_hora):
        tramos.append(Movimiento("Activo" if e.accion == "REACTIVACION" else "Inactivo",
                                 timezone.localdate(e.fecha_hora), None, e.descripcion))
    return _con_fines(list(reversed(tramos)))


@dataclass
class FichaListada:
    """Una cuenta en la lista: roles de hoy, estado y ficha actual (objetos o ``None``)."""

    usuario: Usuario
    roles: list[str]
    estado: str
    campus: object = None
    carrera: object = None
    categoria: object = None


@dataclass
class Movimiento:
    """Un tramo de historial: qué, desde y hasta cuándo (``None`` = sigue), y por qué."""

    nombre: str
    inicio: Optional[date]
    fin: Optional[date]
    motivo: str = ""


@dataclass
class Detalle:
    ficha: FichaListada
    historial: dict[str, list[Movimiento]]


@dataclass
class OpcionesUsuario:
    roles: list
    campus: list
    carreras: list
    categorias: list


# Lo que no pide fecha ni motivo al cambiar; queda en la bitácora como «EDICION».
_DATOS_PERSONALES = ("numero_empleado", "nombres", "primer_apellido", "segundo_apellido", "correo")


@dataclass
class Edicion:
    """Resultado de ``ServicioUsuarios.editar``. ``invitacion_enviada`` es ``None`` si no hacía falta el aviso;
    ``movimientos``, los campos institucionales que cambiaron (rol, campus, carrera, categoría)."""

    usuario: Usuario
    invitacion_enviada: Optional[bool] = None
    movimientos: list[str] = field(default_factory=list)


def crear_servicio_usuarios() -> ServicioUsuarios:
    """Fábrica con los repositorios Django y la transacción de Django como unidad de trabajo."""
    return ServicioUsuarios(
        RepositorioUsuariosDjango(),
        RepositorioEstructuraDjango(),
        RepositorioDocentesDjango(),
        RepositorioBitacoraDjango(),
        atomico=atomico_django,
    )
