"""Cuentas sintéticas del prototipo v17 para desarrollo. Nunca ejecutar en producción."""
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.docentes.models import Adscripcion, CategoriaDocente, Docente
from apps.estructura.models import Campus, Carrera, Periodo
from apps.identidad.demo import CUENTA_PENDIENTE
from apps.identidad.models import AsignacionRol, Rol, Usuario

CLAVE = "Unistmo#2026"
CUENTAS = [
    ("209", "ana.ramirez@unistmo.example", "Ana", "Ramírez", ["DOCENTE"]),
    ("118", "luis.lopez@unistmo.example", "Luis", "López", ["DOCENTE", "JEFE_CARRERA"]),
    ("100", "vicerrectoria@unistmo.example", "Vicerrectoría", "", ["VICERRECTORIA"]),
    ("001", "administracion@unistmo.example", "Carlos", "Mendoza", ["ADMINISTRADOR"]),
    ("000", "coordinacion.sigd@unistmo.example", "Coordinación", "SIGD", ["ADMINISTRADOR", "JEFE_CARRERA"]),
]
# Cuenta dada de alta pero sin contraseña: sirve para probar «Activar mi cuenta». En desarrollo vuelve
# a quedar sin activar sola cada SIGD_DEMO_REINICIO_MINUTOS (apps/identidad/demo.py).
PENDIENTE = CUENTA_PENDIENTE
# Ficha de las cuentas académicas: (campus, clave de carrera, categoría, nivel). El Jefe de carrera lleva esa carrera
# en su asignación. Las demás cuentas quedan institucionales (sin campus).
FICHAS = {
    "209": ("Tehuantepec", "REF-TEH-04", "Asociado", "A"),
    "118": ("Tehuantepec", "REF-TEH-05", "Titular", "B"),
    "000": ("Tehuantepec", "REF-TEH-04", "Titular", "A"),
    "301": ("Ixtepec", "REF-IXT-09", "Asociado", "B"),
}
INICIO = date(2026, 1, 1)


def _dar_ficha(usuario):
    """Campus en sus asignaciones, ficha docente y carrera abierta; solo agrega lo que falta."""
    if usuario.numero_empleado not in FICHAS:
        return
    campus, clave, categoria, nivel = FICHAS[usuario.numero_empleado]
    campus = Campus.objects.get(nombre=campus)
    carrera = Carrera.objects.get(clave=clave)
    for asignacion in AsignacionRol.objects.filter(usuario=usuario, fin__isnull=True, campus__isnull=True).select_related("rol"):
        asignacion.campus = campus
        if asignacion.rol.codigo == "JEFE_CARRERA":
            asignacion.carrera = carrera
        asignacion.save(update_fields=["campus", "carrera"])
    docente, _ = Docente.objects.get_or_create(
        usuario=usuario,
        defaults={"categoria": CategoriaDocente.objects.get(nombre=categoria, nivel=nivel), "fecha_ingreso": INICIO},
    )
    if not Adscripcion.objects.filter(docente=docente, fecha_fin__isnull=True).exists():
        Adscripcion.objects.create(docente=docente, carrera=carrera, fecha_inicio=INICIO)


class Command(BaseCommand):
    help = "Crea cuentas y un periodo de demostración (idempotente)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reiniciar-pendiente",
            action="store_true",
            help=f"Vuelve a dejar sin contraseña a {PENDIENTE[1]} para probar otra vez la activación.",
        )

    def handle(self, *args, **opts):
        if not settings.DEBUG:
            raise CommandError("Solo disponible con DJANGO_DEBUG=1.")
        for num, correo, nombres, apellido, roles in CUENTAS:
            u, creado = Usuario.objects.get_or_create(
                numero_empleado=num, defaults={"correo": correo, "nombres": nombres, "primer_apellido": apellido}
            )
            if creado:
                u.set_password(CLAVE)
                u.save()
            elif u.correo != correo or not u.is_active:
                # El acceso ahora es solo por correo: la cuenta demo debe tener su correo y estar activa.
                u.correo, u.is_active = correo, True
                u.save(update_fields=["correo", "is_active"])
            for codigo in roles:
                rol, _ = Rol.objects.get_or_create(codigo=codigo, defaults={"nombre": codigo.replace("_", " ").title()})
                AsignacionRol.objects.get_or_create(usuario=u, rol=rol, defaults={"inicio": INICIO})
            _dar_ficha(u)
        num, correo, nombres, apellido, roles = PENDIENTE
        u, creado = Usuario.objects.get_or_create(
            numero_empleado=num, defaults={"correo": correo, "nombres": nombres, "primer_apellido": apellido}
        )
        if creado or opts["reiniciar_pendiente"]:
            u.correo, u.is_active = correo, True
            u.set_unusable_password()  # dada de alta, falta que la persona la active
            u.save()
        for codigo in roles:
            rol, _ = Rol.objects.get_or_create(codigo=codigo, defaults={"nombre": codigo.replace("_", " ").title()})
            AsignacionRol.objects.get_or_create(usuario=u, rol=rol, defaults={"inicio": INICIO})
        _dar_ficha(u)
        Periodo.objects.get_or_create(clave="2026-2027 A", defaults={"inicio": date(2026, 8, 10), "fin": date(2026, 12, 4)})
        self.stdout.write(self.style.SUCCESS(f"Listo. Entra con el correo de la cuenta y la contraseña {CLAVE}"))
        self.stdout.write("El código de verificación llega por correo: terminal de runserver o Mailpit (http://localhost:8025).")
        estado = "pendiente de activar" if not u.has_usable_password() else "ya activada"
        self.stdout.write(f"Cuenta para probar «Activar cuenta»: {correo} ({estado}).")
