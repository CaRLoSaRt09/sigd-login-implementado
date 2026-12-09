"""Identidad y acceso. Tablas: users, roles, role_assignments, verification_challenges
(el resto, pendiente; ver __init__)."""
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.db.models.functions import Lower

from apps.core.models import ConVigencia, ModeloBase

from .dominio_acceso import Proposito


class GestorUsuarios(BaseUserManager):
    def create_user(self, correo, password=None, **extra):
        usuario = self.model(correo=self.normalize_email(correo), **extra)
        usuario.set_password(password)
        usuario.save(using=self._db)
        return usuario

    def create_superuser(self, correo, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True)
        return self.create_user(correo, password, **extra)


class Usuario(ModeloBase, AbstractBaseUser):
    """Usuario institucional. El número de empleado es modificable y NO es la identidad.

    Nota: el esquema actual separa la contraseña en la tabla ``credentials``; aquí vive en
    ``password`` (AbstractBaseUser). Ver decisión D4 en docs/DECISIONES.md.
    """

    auth_uid = models.CharField(max_length=128, unique=True, null=True, blank=True)
    numero_empleado = models.CharField(max_length=20, unique=True)
    nombres = models.CharField(max_length=120)
    primer_apellido = models.CharField(max_length=120, blank=True)
    segundo_apellido = models.CharField(max_length=120, blank=True)
    correo = models.EmailField(unique=True)
    is_active = models.BooleanField("activo", default=True)
    is_staff = models.BooleanField(default=False)  # acceso a /admin de Django (solo soporte técnico)
    is_superuser = models.BooleanField(default=False)

    USERNAME_FIELD = "correo"
    REQUIRED_FIELDS = ["numero_empleado", "nombres", "primer_apellido"]
    objects = GestorUsuarios()

    class Meta:
        db_table = "users"
        constraints = [
            # «unique=True» distingue mayúsculas en PostgreSQL. El acceso busca el correo sin distinguirlas, así que
            # dos cuentas no pueden diferir solo en mayúsculas (docs/USUARIOS_CONTRATO.md).
            models.UniqueConstraint(Lower("correo"), name="users_correo_sin_mayusculas_uniq"),
        ]

    def nombre_completo(self) -> str:
        return " ".join(p for p in (self.nombres, self.primer_apellido, self.segundo_apellido) if p)

    # Mínimo que pide django.contrib.admin
    def has_perm(self, perm, obj=None):
        return self.is_superuser

    def has_module_perms(self, app_label):
        return self.is_superuser


class Rol(ModeloBase):
    codigo = models.CharField(max_length=40, unique=True)
    nombre = models.CharField(max_length=120)
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = "roles"

    def __str__(self):
        return self.nombre


class AsignacionRol(ModeloBase, ConVigencia):
    usuario = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="asignaciones")
    rol = models.ForeignKey(Rol, on_delete=models.PROTECT, related_name="asignaciones")
    # Alcance de la asignación (Chen V2 lo deriva en «alcance»): sin campus = institucional; el Jefe de carrera
    # lleva además su carrera.
    campus = models.ForeignKey(
        "estructura.Campus", null=True, blank=True, on_delete=models.PROTECT, db_column="campus_id", related_name="+"
    )
    carrera = models.ForeignKey(
        "estructura.Carrera", null=True, blank=True, on_delete=models.PROTECT, db_column="carrera_id", related_name="+"
    )

    class Meta:
        db_table = "role_assignments"


class DesafioVerificacion(ModeloBase):
    """Código de verificación enviado por correo (activación de cuenta o recuperación de contraseña).

    Reglas en docs/LOGIN_CONTRATO.md. El código nunca se guarda en claro: solo ``codigo_hash``.
    ``usuario`` es nulo en los desafíos «vacíos» (correo que no existe, o cuenta que no se puede
    activar): esos nunca aceptan un código, pero responden igual para no revelar qué cuentas existen.
    """

    usuario = models.ForeignKey(
        Usuario, on_delete=models.CASCADE, null=True, blank=True, related_name="desafios"
    )
    proposito = models.CharField(max_length=20, choices=Proposito.choices)
    correo = models.CharField(max_length=254)  # tal como se pidió (normalizado)
    codigo_hash = models.CharField(max_length=128, blank=True)
    creado_en = models.DateTimeField()
    enviado_en = models.DateTimeField()
    expira_en = models.DateTimeField()
    intentos_restantes = models.PositiveSmallIntegerField()
    reenvios_restantes = models.PositiveSmallIntegerField()
    bloqueado = models.BooleanField(default=False)
    usado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "verification_challenges"
        indexes = [
            # Invalidar los desafíos abiertos de un usuario al iniciar uno nuevo.
            models.Index(fields=["usuario", "proposito", "usado_en"], name="vc_usuario_prop_usado_idx"),
            # Limpieza periódica de desafíos vencidos.
            models.Index(fields=["expira_en"], name="vc_expira_idx"),
        ]

    def __str__(self):
        return f"{self.proposito} · {self.correo}"
