from django.urls import path

from .views import (
    AccesoView,
    ActivacionView,
    ActivarView,
    RecuperacionView,
    ReenviarCodigoView,
    RestablecerView,
    OpcionesUsuariosView,
    SesionView,
    UsuarioDetalleView,
    UsuariosView,
)

urlpatterns = [
    path("sesion/", SesionView.as_view(), name="sesion"),
    # Iniciar sesión: correo + contraseña (sin código).
    path("acceso/", AccesoView.as_view(), name="acceso"),
    # Activar cuenta (dada de alta sin contraseña): correo → código + contraseña nueva.
    path("activacion/", ActivacionView.as_view(), name="activacion"),
    path("activacion/reenviar/", ReenviarCodigoView.as_view(), name="activacion-reenviar"),
    path("activacion/activar/", ActivarView.as_view(), name="activacion-activar"),
    # Recuperar contraseña: correo → código + contraseña nueva.
    path("recuperacion/", RecuperacionView.as_view(), name="recuperacion"),
    path("recuperacion/reenviar/", ReenviarCodigoView.as_view(), name="recuperacion-reenviar"),
    path("recuperacion/restablecer/", RestablecerView.as_view(), name="recuperacion-restablecer"),
    # Alta de usuarios desde Administración (docs/USUARIOS_CONTRATO.md).
    path("usuarios/", UsuariosView.as_view(), name="usuarios"),
    # Roles, campus, carreras y categorías para el diálogo de usuario.
    path("usuarios/opciones/", OpcionesUsuariosView.as_view(), name="usuarios-opciones"),
    # Detalle con historial (GET); editar y dar de baja una cuenta (PATCH).
    path("usuarios/<uuid:id>/", UsuarioDetalleView.as_view(), name="usuario"),
]
