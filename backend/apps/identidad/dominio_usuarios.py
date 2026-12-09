"""Contrato del alta de usuarios (ver docs/USUARIOS_CONTRATO.md).

Constantes y mensajes que comparten el repositorio y el servicio. No contiene lógica.
Los mensajes son los mismos textos que muestra hoy el módulo de Administración (usuarios/modelo.js).
"""

ROL_ADMINISTRADOR = "ADMINISTRADOR"

MSJ_NUMERO_SOLO_DIGITOS = "El número de empleado debe contener solo dígitos."
MSJ_NUMERO_REPETIDO = "El número de empleado ya está asignado."
MSJ_CORREO_REPETIDO = "El correo institucional ya está registrado."
MSJ_ROL_INVALIDO = "Selecciona un rol institucional válido."
MSJ_ADMINISTRACION_UNICA = "La administración general solo puede asignarse a una cuenta activa."
# Editar y dar de baja: la última administración activa no se puede quitar ni dar de baja.
MSJ_ADMINISTRACION_REQUERIDA = "Debe mantenerse una cuenta de administración general activa."

# Ficha institucional (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, sección 6).
# Los roles académicos piden campus, carrera y categoría; los demás, campus opcional (vacío = Institucional).
ROLES_ACADEMICOS = frozenset({"DOCENTE", "JEFE_CARRERA"})
MSJ_CAMPUS_INVALIDO = "Selecciona una adscripción institucional vigente."
MSJ_CARRERA_INVALIDA = "Selecciona una carrera vigente del campus indicado."
MSJ_CATEGORIA_INVALIDA = "Selecciona una categoría docente vigente."
MSJ_BAJA_PROPIA = "No puedes dar de baja tu propia cuenta."
MSJ_MOVIMIENTO_INCOMPLETO = "Indica la fecha efectiva y el motivo del movimiento."
MSJ_FECHA_FUTURA = "Los movimientos futuros deben registrarse mediante una solicitud programada."
MSJ_FECHA_ANTERIOR = "La fecha efectiva no puede ser anterior al inicio de la asignación actual."
MSJ_MOTIVO_ESTADO = "Indica el motivo de la baja o la reactivación."
MSJ_NOMBRE_REQUERIDO = "Escribe el nombre o los nombres."
MSJ_APELLIDO_REQUERIDO = "Escribe el primer apellido."
MSJ_NOMBRE_INVALIDO = "El nombre y los apellidos solo pueden llevar letras, espacios, guiones y apóstrofos."
MSJ_CORREO_INVALIDO = "Escribe un correo válido, por ejemplo nombre@unistmo.edu.mx."
MSJ_JEFE_UNICO = "Esta carrera ya tiene un jefe de carrera activo. Cambia o da de baja a la jefatura actual primero."
# Rol que se incluye en la sesión: el Jefe de carrera también da clases (decisión del 2026-12-07).
ROLES_INCLUIDOS = {"JEFE_CARRERA": ("DOCENTE",)}
MSJ_ESTADO_SIN_ACTIVAR = (
    "La cuenta todavía no se activa: su estado pasará a «Activo» cuando la persona cree su contraseña."
)
MOTIVO_MAXIMO = 180
DESCRIPCION_ALTA = "Alta inicial"
