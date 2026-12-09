from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Iterable, Optional, Protocol

from django.db import IntegrityError, transaction
from django.db.models import Case, F, Q, Value, When

from apps.core.excepciones import ReglaNegocio
from apps.core.repositorios import RepositorioDjango, RepositorioMemoria

from .dominio_usuarios import MSJ_CORREO_REPETIDO, MSJ_NUMERO_REPETIDO
from .models import AsignacionRol, DesafioVerificacion, Rol, Usuario


# ---------------------------------------------------------------- usuarios


@dataclass(frozen=True)
class Vigente:
    """Una asignación de rol vigente con su alcance (``campus_id`` vacío = Institucional)."""

    codigo: str
    inicio: date
    campus_id: Optional[str] = None
    carrera_id: Optional[str] = None


@dataclass(frozen=True)
class Asignacion:
    """Una asignación de rol del historial (vigente o cerrada), con el nombre del rol."""

    codigo: str
    rol_nombre: str
    inicio: date
    fin: Optional[date]
    campus_id: Optional[str] = None
    carrera_id: Optional[str] = None


class RepositorioUsuarios(Protocol):
    def buscar(self, id: str) -> Optional[Usuario]: ...
    def buscar_por_correo_activo(self, correo: str) -> Optional[Usuario]: ...
    def codigos_de_rol_vigentes(self, usuario_id: str, fecha: date) -> list[str]: ...
    def guardar_contrasena(self, usuario: Usuario, password: str) -> None: ...

    # Alta de usuarios (docs/USUARIOS_CONTRATO.md)
    def buscar_por_correo(self, correo: str) -> Optional[Usuario]:
        """Cuenta con ese correo, activa o no (una cuenta dada de baja también ocupa su correo)."""
        ...

    def buscar_por_numero(self, numero: str) -> Optional[Usuario]: ...

    def rol_activo(self, codigo: str) -> Optional[Rol]:
        """El rol con ese código si existe y está activo; ``None`` si no."""
        ...

    def hay_cuenta_activa_con_rol(self, codigo: str, fecha: date, excluir: str | None = None) -> bool:
        """¿Alguna cuenta activa (salvo ``excluir``) tiene ese rol vigente en la fecha?"""
        ...

    def hay_jefe_activo_en_carrera(self, carrera_id, fecha: date, excluir: str | None = None) -> bool:
        """¿Alguna cuenta activa (salvo ``excluir``) es Jefe de carrera vigente de esa carrera en la fecha?"""
        ...

    def crear_con_rol(self, usuario: Usuario, rol: Rol, inicio: date, campus=None, carrera=None) -> Usuario:
        """Guarda la cuenta nueva y su asignación de rol (sin fin) en una sola transacción.

        ``campus`` vacío = asignación institucional; ``carrera`` solo la lleva el Jefe de carrera.

        Si el número o el correo ya existen (p. ej. dos altas al mismo tiempo), lanza ``ReglaNegocio``
        con ``campo`` y no guarda nada.
        """
        ...

    def listar_con_vigentes(self, fecha: date) -> list[tuple[Usuario, list[Vigente]]]:
        """Todas las cuentas (activas o no), por apellidos y nombres, cada una con sus asignaciones vigentes en la
        fecha (por código). En número fijo de consultas."""
        ...

    def asignaciones_de(self, usuario_id: str) -> list[Asignacion]:
        """Todas las asignaciones de la cuenta, de la más reciente a la más antigua."""
        ...

    def roles_activos(self) -> list[Rol]:
        """Los roles que se pueden asignar, por código."""
        ...

    def vigentes(self, usuario_id: str, fecha: date) -> list[Vigente]:
        """Asignaciones de roles activos vigentes en la fecha, con su campus y carrera, por código."""
        ...

    # Editar y dar de baja (docs/USUARIOS_CONTRATO.md)
    def actualizar(self, usuario: Usuario, fecha: date, reemplazo: Optional[list] = None) -> Usuario:
        """Guarda los datos de la cuenta y, si llega ``reemplazo`` (lista de ``(rol, campus, carrera)``), cambia
        sus asignaciones, en una sola transacción.

        El reemplazo cierra las asignaciones vigentes el día anterior a ``fecha`` (las que empiezan en ``fecha`` o
        después se borran: nunca tuvieron efecto) y abre las nuevas desde ``fecha``, sin fin.
        Si el número o el correo ya son de otra cuenta, lanza ``ReglaNegocio`` con ``campo`` y no guarda nada.
        """
        ...


# Orden de la lista: por apellidos y nombres; el número desempata.
_ORDEN_LISTA = ("primer_apellido", "segundo_apellido", "nombres", "numero_empleado")


def _error_de_duplicado(repo: "RepositorioUsuarios", usuario: Usuario) -> ReglaNegocio | None:
    """Qué dato repetido (de OTRA cuenta) impide guardar la cuenta, o ``None`` si no es un duplicado."""
    def de_otra(encontrada: Optional[Usuario]) -> bool:
        return encontrada is not None and str(encontrada.pk) != str(usuario.pk)

    if de_otra(repo.buscar_por_numero(usuario.numero_empleado)):
        return ReglaNegocio(MSJ_NUMERO_REPETIDO, campo="numero_empleado")
    if de_otra(repo.buscar_por_correo(usuario.correo)):
        return ReglaNegocio(MSJ_CORREO_REPETIDO, campo="correo")
    return None


class RepositorioUsuariosDjango(RepositorioDjango[Usuario]):
    modelo = Usuario

    def buscar_por_correo_activo(self, correo: str) -> Optional[Usuario]:
        """Solo por correo (sin distinguir mayúsculas) y solo cuentas activas."""
        return self._qs().filter(correo__iexact=correo.strip(), is_active=True).first()

    def codigos_de_rol_vigentes(self, usuario_id: str, fecha: date) -> list[str]:
        qs = AsignacionRol.objects.filter(usuario_id=usuario_id, inicio__lte=fecha, rol__activo=True)
        qs = qs.filter(Q(fin__isnull=True) | Q(fin__gte=fecha))
        return sorted(set(qs.values_list("rol__codigo", flat=True)))

    def guardar_contrasena(self, usuario: Usuario, password: str) -> None:
        usuario.set_password(password)
        usuario.save(update_fields=["password"])

    def buscar_por_correo(self, correo: str) -> Optional[Usuario]:
        return self._qs().filter(correo__iexact=correo.strip()).first()

    def buscar_por_numero(self, numero: str) -> Optional[Usuario]:
        return self._qs().filter(numero_empleado=numero.strip()).first()

    def rol_activo(self, codigo: str) -> Optional[Rol]:
        return Rol.objects.filter(codigo=codigo, activo=True).first()

    def hay_cuenta_activa_con_rol(self, codigo: str, fecha: date, excluir: str | None = None) -> bool:
        qs = AsignacionRol.objects.filter(
            rol__codigo=codigo, rol__activo=True, usuario__is_active=True, inicio__lte=fecha
        )
        if excluir is not None:
            qs = qs.exclude(usuario_id=excluir)
        return qs.filter(Q(fin__isnull=True) | Q(fin__gte=fecha)).exists()

    def hay_jefe_activo_en_carrera(self, carrera_id, fecha: date, excluir: str | None = None) -> bool:
        qs = AsignacionRol.objects.filter(
            rol__codigo="JEFE_CARRERA", carrera_id=carrera_id, usuario__is_active=True, inicio__lte=fecha
        )
        if excluir is not None:
            qs = qs.exclude(usuario_id=excluir)
        return qs.filter(Q(fin__isnull=True) | Q(fin__gte=fecha)).exists()

    def crear_con_rol(self, usuario: Usuario, rol: Rol, inicio: date, campus=None, carrera=None) -> Usuario:
        # Sin full_clean(): la forma de los datos ya la revisó la API y las reglas el servicio.
        # La base de datos es la última red: sus restricciones UNIQUE atrapan las altas simultáneas.
        try:
            with transaction.atomic():
                usuario.save(force_insert=True)
                AsignacionRol.objects.create(usuario=usuario, rol=rol, inicio=inicio, campus=campus, carrera=carrera)
        except IntegrityError:
            error = _error_de_duplicado(self, usuario)
            if error is None:
                raise
            raise error from None
        return usuario

    def listar_con_vigentes(self, fecha: date) -> list[tuple[Usuario, list[Vigente]]]:
        # Dos consultas en total: las cuentas y todas las asignaciones vigentes (no una consulta por cuenta).
        cuentas = list(self._qs().order_by(*_ORDEN_LISTA))
        vigentes = AsignacionRol.objects.filter(inicio__lte=fecha, rol__activo=True)
        vigentes = vigentes.filter(Q(fin__isnull=True) | Q(fin__gte=fecha)).order_by("rol__codigo")
        por_cuenta: dict[str, list[Vigente]] = {}
        for usuario_id, *fila in vigentes.values_list("usuario_id", "rol__codigo", "inicio", "campus_id", "carrera_id"):
            por_cuenta.setdefault(str(usuario_id), []).append(Vigente(*fila))
        return [(u, por_cuenta.get(str(u.pk), [])) for u in cuentas]

    def asignaciones_de(self, usuario_id: str) -> list[Asignacion]:
        qs = AsignacionRol.objects.filter(usuario_id=usuario_id).order_by("-inicio", "rol__codigo")
        campos = ("rol__codigo", "rol__nombre", "inicio", "fin", "campus_id", "carrera_id")
        return [Asignacion(*fila) for fila in qs.values_list(*campos)]

    def roles_activos(self) -> list[Rol]:
        return list(Rol.objects.filter(activo=True).order_by("codigo"))

    def vigentes(self, usuario_id: str, fecha: date) -> list[Vigente]:
        qs = AsignacionRol.objects.filter(usuario_id=usuario_id, inicio__lte=fecha, rol__activo=True)
        qs = qs.filter(Q(fin__isnull=True) | Q(fin__gte=fecha)).order_by("rol__codigo")
        return [Vigente(*fila) for fila in qs.values_list("rol__codigo", "inicio", "campus_id", "carrera_id")]

    def actualizar(self, usuario: Usuario, fecha: date, reemplazo: Optional[list] = None) -> Usuario:
        try:
            with transaction.atomic():
                usuario.save()
                if reemplazo is not None:
                    vigentes = AsignacionRol.objects.filter(usuario=usuario).filter(Q(fin__isnull=True) | Q(fin__gte=fecha))
                    vigentes.filter(inicio__gte=fecha).delete()  # nunca tuvieron efecto
                    vigentes.update(fin=fecha - timedelta(days=1))
                    for rol, campus, carrera in reemplazo:
                        AsignacionRol.objects.create(usuario=usuario, rol=rol, inicio=fecha, campus=campus, carrera=carrera)
        except IntegrityError:
            error = _error_de_duplicado(self, usuario)
            if error is None:
                raise
            raise error from None
        return usuario


class RepositorioUsuariosMemoria(RepositorioMemoria[Usuario]):
    """Para pruebas de servicio sin base de datos.

    ``roles``: {usuario_id: [códigos]} ya asignados (vigentes desde siempre).
    ``catalogo_roles``: los ``Rol`` que existen (para ``rol_activo``).
    ``asignaciones``: lista de (usuario_id, código, inicio, fin); se puede revisar desde las pruebas.
    ``alcances``: {(usuario_id, código, inicio): (campus_id, carrera_id)} de cada asignación. Al construir se pasa
    como {(usuario_id, código): (campus_id, carrera_id)} para los roles iniciales.
    """

    def __init__(
        self,
        iniciales: Iterable[Usuario] = (),
        roles: dict[str, list[str]] | None = None,
        catalogo_roles: Iterable[Rol] = (),
        alcances: dict[tuple[str, str], tuple[Optional[str], Optional[str]]] | None = None,
    ):
        super().__init__(iniciales)
        self.asignaciones: list[tuple[str, str, date, Optional[date]]] = [
            (usuario_id, codigo, date.min, None) for usuario_id, codigos in (roles or {}).items() for codigo in codigos
        ]
        self._catalogo = {r.codigo: r for r in catalogo_roles}
        self.alcances: dict[tuple[str, str, date], tuple[Optional[str], Optional[str]]] = {
            (uid, codigo, date.min): alcance for (uid, codigo), alcance in (alcances or {}).items()
        }

    def buscar_por_correo_activo(self, correo):
        c = correo.strip().lower()
        return next((u for u in self._datos.values() if u.correo.lower() == c and u.is_active), None)

    @staticmethod
    def _vigente(inicio, fin, fecha):
        return inicio <= fecha and (fin is None or fecha <= fin)

    def codigos_de_rol_vigentes(self, usuario_id, fecha):
        return sorted({c for uid, c, ini, fin in self.asignaciones if uid == usuario_id and self._vigente(ini, fin, fecha)})

    def guardar_contrasena(self, usuario, password):
        usuario.set_password(password)
        self._datos[usuario.id] = usuario

    def buscar_por_correo(self, correo):
        c = correo.strip().lower()
        return next((u for u in self._datos.values() if u.correo.lower() == c), None)

    def buscar_por_numero(self, numero):
        n = numero.strip()
        return next((u for u in self._datos.values() if u.numero_empleado == n), None)

    def rol_activo(self, codigo):
        rol = self._catalogo.get(codigo)
        return rol if rol is not None and rol.activo else None

    def hay_cuenta_activa_con_rol(self, codigo, fecha, excluir=None):
        return any(
            c == codigo and uid != excluir and self._vigente(ini, fin, fecha)
            and (u := self._datos.get(uid)) is not None and u.is_active
            for uid, c, ini, fin in self.asignaciones
        )

    def hay_jefe_activo_en_carrera(self, carrera_id, fecha, excluir=None):
        return any(
            c == "JEFE_CARRERA" and uid != excluir and self._vigente(ini, fin, fecha)
            and self.alcances.get((uid, c, ini), (None, None))[1] == carrera_id
            and (u := self._datos.get(uid)) is not None and u.is_active
            for uid, c, ini, fin in self.asignaciones
        )

    def crear_con_rol(self, usuario, rol, inicio, campus=None, carrera=None):
        # Imita las restricciones UNIQUE de la base de datos.
        error = _error_de_duplicado(self, usuario)
        if error is not None:
            raise error
        self._datos[usuario.id] = usuario
        self.asignaciones.append((usuario.id, rol.codigo, inicio, None))
        self.alcances[(usuario.id, rol.codigo, inicio)] = (
            None if campus is None else campus.pk, None if carrera is None else carrera.pk
        )
        return usuario

    def listar_con_vigentes(self, fecha):
        cuentas = sorted(self._datos.values(), key=lambda u: tuple(getattr(u, c) for c in _ORDEN_LISTA))
        return [(u, self.vigentes(u.id, fecha)) for u in cuentas]

    def asignaciones_de(self, usuario_id):
        filas = [
            Asignacion(c, self._catalogo[c].nombre if c in self._catalogo else c, ini, fin,
                       *self.alcances.get((uid, c, ini), (None, None)))
            for uid, c, ini, fin in self.asignaciones if uid == usuario_id
        ]
        return sorted(sorted(filas, key=lambda a: a.codigo), key=lambda a: a.inicio, reverse=True)

    def roles_activos(self):
        return sorted((r for r in self._catalogo.values() if r.activo), key=lambda r: r.codigo)

    def vigentes(self, usuario_id, fecha):
        return sorted(
            (Vigente(c, ini, *self.alcances.get((uid, c, ini), (None, None)))
             for uid, c, ini, fin in self.asignaciones if uid == usuario_id and self._vigente(ini, fin, fecha)),
            key=lambda v: v.codigo,
        )

    def actualizar(self, usuario, fecha, reemplazo=None):
        # Imita las restricciones UNIQUE y la transacción: si hay duplicado, no cambia nada.
        error = _error_de_duplicado(self, usuario)
        if error is not None:
            raise error
        self._datos[usuario.id] = usuario
        if reemplazo is not None:
            nuevas = []
            for uid, c, ini, fin in self.asignaciones:
                if uid == usuario.id and (fin is None or fin >= fecha):
                    if ini >= fecha:
                        continue  # nunca tuvo efecto
                    fin = fecha - timedelta(days=1)
                nuevas.append((uid, c, ini, fin))
            for rol, campus, carrera in reemplazo:
                nuevas.append((usuario.id, rol.codigo, fecha, None))
                self.alcances[(usuario.id, rol.codigo, fecha)] = (
                    None if campus is None else campus.pk, None if carrera is None else carrera.pk
                )
            self.asignaciones = nuevas
        return usuario


# ---------------------------------------------------------------- desafíos de verificación


class RepositorioDesafios(Protocol):
    def buscar(self, id: str) -> Optional[DesafioVerificacion]: ...
    def guardar(self, desafio: DesafioVerificacion) -> DesafioVerificacion: ...

    def consumir_intento(self, id: str) -> int:
        """Resta un intento de forma atómica y bloquea el desafío si llega a 0.
        Devuelve los intentos que quedan (0 si ya no quedaba ninguno)."""
        ...

    def marcar_usado(self, id: str, cuando: datetime) -> bool:
        """Marca el desafío como usado solo si sigue abierto. ``False`` si alguien lo usó antes."""
        ...

    def invalidar_abiertos(self, usuario_id: str, cuando: datetime, proposito: str | None = None) -> int:
        """Marca como usados los desafíos abiertos del usuario (de un propósito o de todos)."""
        ...


class RepositorioDesafiosDjango(RepositorioDjango[DesafioVerificacion]):
    modelo = DesafioVerificacion

    def consumir_intento(self, id):
        abiertos = self._qs().filter(pk=id, intentos_restantes__gt=0, bloqueado=False, usado_en__isnull=True)
        # En el UPDATE, F() y When() leen el valor anterior de la fila: sin carreras entre peticiones.
        abiertos.update(
            intentos_restantes=F("intentos_restantes") - 1,
            bloqueado=Case(When(intentos_restantes__lte=1, then=Value(True)), default=Value(False)),
        )
        restantes = self._qs().filter(pk=id).values_list("intentos_restantes", flat=True).first()
        return restantes or 0

    def marcar_usado(self, id, cuando):
        return self._qs().filter(pk=id, usado_en__isnull=True, bloqueado=False).update(usado_en=cuando) == 1

    def invalidar_abiertos(self, usuario_id, cuando, proposito=None):
        qs = self._qs().filter(usuario_id=usuario_id, usado_en__isnull=True)
        if proposito:
            qs = qs.filter(proposito=proposito)
        return qs.update(usado_en=cuando)


class RepositorioDesafiosMemoria(RepositorioMemoria[DesafioVerificacion]):
    """Para pruebas de servicio sin base de datos."""

    def consumir_intento(self, id):
        d = self._datos.get(id)
        if d is None or d.bloqueado or d.usado_en is not None or d.intentos_restantes <= 0:
            return d.intentos_restantes if d else 0
        d.intentos_restantes -= 1
        if d.intentos_restantes == 0:
            d.bloqueado = True
        return d.intentos_restantes

    def marcar_usado(self, id, cuando):
        d = self._datos.get(id)
        if d is None or d.usado_en is not None or d.bloqueado:
            return False
        d.usado_en = cuando
        return True

    def invalidar_abiertos(self, usuario_id, cuando, proposito=None):
        n = 0
        for d in self._datos.values():
            if d.usuario_id == usuario_id and d.usado_en is None and (proposito is None or d.proposito == proposito):
                d.usado_en = cuando
                n += 1
        return n
