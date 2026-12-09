"""Forma de entrada y salida de la API de identidad (docs/LOGIN_CONTRATO.md y docs/USUARIOS_CONTRATO.md)."""
from rest_framework import serializers


class AccesoSerializer(serializers.Serializer):
    correo = serializers.CharField(max_length=254, help_text="Correo institucional")
    password = serializers.CharField(trim_whitespace=False, max_length=256)


class DesafioIdSerializer(serializers.Serializer):
    desafio_id = serializers.CharField(max_length=64)


class RecuperacionSerializer(serializers.Serializer):
    correo = serializers.CharField(max_length=254)


class ActivacionSerializer(serializers.Serializer):
    correo = serializers.CharField(max_length=254)


class ActivarSerializer(serializers.Serializer):
    desafio_id = serializers.CharField(max_length=64)
    codigo = serializers.CharField(max_length=12)
    password = serializers.CharField(trim_whitespace=False, max_length=256)


class RestablecerSerializer(serializers.Serializer):
    desafio_id = serializers.CharField(max_length=64)
    codigo = serializers.CharField(max_length=12)
    password_nueva = serializers.CharField(trim_whitespace=False, max_length=256)


# ---------------------------------------------------------------- alta de usuarios (docs/USUARIOS_CONTRATO.md)


class AltaUsuarioSerializer(serializers.Serializer):
    """Solo la forma (tipos y longitudes). Las reglas (únicos, rol válido, administración única) las revisa
    ServicioUsuarios: una sola fuente de reglas."""

    numero_empleado = serializers.CharField(max_length=20)
    # Vacío llega al servicio, que responde con su mensaje («Escribe el nombre…»), no con «Revisa los datos enviados».
    nombres = serializers.CharField(max_length=120, allow_blank=True)
    primer_apellido = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    segundo_apellido = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    correo = serializers.CharField(max_length=254, allow_blank=True)  # el formato lo revisa el servicio
    rol = serializers.CharField(max_length=40)
    # Ficha institucional (ids). Campus vacío = Institucional; carrera y categoría solo para roles académicos.
    campus = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True, default=None)
    carrera = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True, default=None)
    categoria = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True, default=None)


class EdicionUsuarioSerializer(serializers.Serializer):
    """Editar y dar de baja (PATCH): solo la forma. Todo es opcional; lo que no llega no se toca.
    ``activo: false`` da de baja la cuenta y ``true`` la reactiva. Las reglas las revisa ServicioUsuarios."""

    numero_empleado = serializers.CharField(max_length=20, required=False)
    nombres = serializers.CharField(max_length=120, required=False, allow_blank=True)
    primer_apellido = serializers.CharField(max_length=120, required=False, allow_blank=True)
    segundo_apellido = serializers.CharField(max_length=120, required=False, allow_blank=True)
    correo = serializers.CharField(max_length=254, required=False, allow_blank=True)
    rol = serializers.CharField(max_length=40, required=False)
    activo = serializers.BooleanField(required=False)
    # Ficha institucional: si no se envía, se conserva; ``campus: null`` = Institucional.
    campus = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True)
    carrera = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True)
    categoria = serializers.CharField(max_length=36, required=False, allow_null=True, allow_blank=True)
    # Movimientos (rol, campus, carrera, categoría) y cambios de estado.
    fecha_efectiva = serializers.DateField(required=False, allow_null=True)
    motivo = serializers.CharField(max_length=180, required=False, allow_blank=True)


class UsuarioSerializer(serializers.Serializer):
    """Salida. Nunca incluye la contraseña. ``roles`` llega en el contexto (los calcula el servicio)."""

    id = serializers.CharField()
    numero_empleado = serializers.CharField()
    nombres = serializers.CharField()
    primer_apellido = serializers.CharField()
    segundo_apellido = serializers.CharField()
    nombre_completo = serializers.CharField()
    correo = serializers.CharField()
    activo = serializers.BooleanField(source="is_active")
    pendiente_activacion = serializers.SerializerMethodField()
    roles = serializers.SerializerMethodField()

    def get_pendiente_activacion(self, usuario) -> bool:
        return not usuario.has_usable_password()

    def get_roles(self, usuario) -> list[str]:
        return self.context["roles"]


# ---------------------------------------------------------------- ficha, historial y opciones (salida)


def _ref(objeto, nombre=None):
    """``{id, nombre}`` de un campus, carrera o categoría; ``None`` si no hay."""
    if objeto is None:
        return None
    return {"id": str(objeto.pk), "nombre": nombre if nombre is not None else objeto.nombre}


def cuenta(ficha) -> dict:
    """Una cuenta con sus roles, su estado (``sin_activar``, ``activo``, ``inactivo``) y su ficha de hoy."""
    datos = UsuarioSerializer(ficha.usuario, context={"roles": ficha.roles}).data
    categoria = ficha.categoria
    return {
        **datos,
        "estado": ficha.estado,
        "campus": _ref(ficha.campus),
        "carrera": _ref(ficha.carrera),
        "categoria": _ref(categoria, categoria.etiqueta() if categoria is not None else None),
    }


def detalle(d) -> dict:
    """La cuenta más su historial: cada tramo ``{nombre, inicio, fin, motivo}`` (fechas ISO o ``null``)."""
    def fecha(f):
        return f.isoformat() if f is not None else None

    return {
        **cuenta(d.ficha),
        "historial": {
            clave: [{"nombre": m.nombre, "inicio": fecha(m.inicio), "fin": fecha(m.fin), "motivo": m.motivo} for m in tramos]
            for clave, tramos in d.historial.items()
        },
    }


def opciones(o) -> dict:
    """Lo que ofrece el diálogo de usuario: roles, campus, carreras (con los ids de sus campus) y categorías."""
    return {
        "roles": [{"codigo": r.codigo, "nombre": r.nombre} for r in o.roles],
        "campus": [_ref(c) for c in o.campus],
        "carreras": [{"id": str(c.pk), "clave": c.clave, "nombre": c.nombre, "campus": [str(i) for i in sedes]}
                     for c, sedes in o.carreras],
        "categorias": [_ref(c, c.etiqueta()) for c in o.categorias],
    }
