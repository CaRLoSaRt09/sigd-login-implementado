# Diseño · Usuarios completo (alta con todos los datos, estados, historial, importación y bitácora)

Fecha: 2026-12-06. Estado: **propuesta, pendiente de aprobación**. Reemplaza la primera versión de este mismo
documento (que creaba tablas propias); esta usa las tablas del modelo Chen V2 de `Poxym/sigd-postgres`.

## 1. Para qué

Terminar por completo la sección **Usuarios** del módulo Administración dentro del SIGD antes de pasar a otra.
Lo más importante: que al **dar de alta** a una persona desde el panel se guarden en la base de datos **todos** sus
datos institucionales, y que los cambios posteriores queden con historial, fecha y motivo. Hoy esos datos (campus,
carrera, categoría, historiales) solo existen en el modo local del módulo (`localStorage`).

### Metas
- Alta y edición con: número, nombres, apellidos, correo, **rol (los 8 del módulo)**, **campus** (o institucional) y,
  para roles académicos, **carrera** y **categoría docente**.
- **Estados** claros (Sin activar, Activo, Inactivo) con baja y reactivación como movimientos con motivo.
- Cambios de rol, campus, carrera y categoría con **fecha efectiva y motivo**; historiales visibles al editar.
- **Importación por CSV** en el SIGD, con las mismas reglas del alta.
- **Bitácora** en el servidor de todo lo anterior.

### Fuera de alcance
- Conectar la pantalla de **Catálogos** a Django (es lo siguiente después de Usuarios, a pedido del usuario). Hasta
  entonces, un campus o carrera nuevo dado de alta en Catálogos **no aparece** en Usuarios del SIGD.
- Mostrar la bitácora del servidor en la pantalla **Bitácora** (sigue en `localStorage`).
- Movimientos con fecha **futura**, licencias y sabáticos (`LicenciaProfesor`), grados, distinciones, carrera
  sucesora, permisos por rol.

### Anti-metas
- Perder datos: nada se borra; lo anterior se cierra con fecha de fin o queda en la bitácora.
- Duplicar tablas o datos que ya define el modelo de base de datos del equipo (`sigd-postgres`).
- Romper el modo local del módulo (`npm run dev`) o sus pruebas.

## 2. Decisiones del usuario

| # | Decisión |
|---|---|
| U1 | Listas en la base solo para Usuarios; Catálogos se conecta después (y es lo siguiente) |
| U2 | Roles: «Secretaría de Rectoría» → `SECRETARIA_RECTORIA`; «Secretaría de Vicerrectoría» → `SECRETARIA_VICERRECTORIA` (los dos entran a **Reportes** como `SECRETARIA_ACADEMICA`); «Representante de distinciones» → `REPRESENTANTE_INSTITUCIONAL` |
| U3 | Categorías: **Titular A, B, C y Asociado A, B, C** |
| U4 | Usar las tablas de `sigd-postgres` (Chen V2) con sus nombres y columnas; Django las crea y `sigd-postgres` deja de crearlas (PR en ese repositorio) |
| U5 | Estados y transiciones de la sección 5 |

## 3. Caminos considerados

| Camino | Por qué sí / no |
|---|---|
| Tablas propias de Django según el diagrama V4 | Descartado: choca con `campuses`, `careers`, `teacher_categories`, `teachers`, `affiliations` y `audit_events` que ya define `sigd-postgres`, cuyo ADR-010 dice que el Chen V2 gobierna el modelo de datos |
| Django solo usa las tablas Chen (`managed = False`) y no las crea | Las pruebas de `sigd-sistema` necesitarían correr los scripts del otro repositorio: amarra los dos |
| **Django crea las tablas Chen idénticas y `sigd-postgres` deja de crearlas** (elegido) | Una sola definición; las pruebas y el CI de `sigd-sistema` siguen solos; es el mismo trato que ya tienen `users` y `roles`. Requiere que el responsable de `sigd-postgres` apruebe su PR |

## 4. Datos

### 4.1 Tablas que pasan a crear Django (mismas columnas que `migrations/chen/001_chen_v2.sql`)

| App · modelo | Tabla | Columnas | Datos iniciales |
|---|---|---|---|
| `estructura.Universidad` | `universities` | `nombre` | Universidad del Istmo |
| `estructura.Campus` | `campuses` | `universidad_id`, `nombre`, `estado` | Tehuantepec, Juchitán, Ixtepec |
| `estructura.Carrera` | `careers` | `anterior_id`, `clave` única, `nombre`, `estado` | Las 13 de la semilla del módulo (claves `REF-…`) |
| `estructura.CarreraCampus` | `career_campuses` | `carrera_id`, `campus_id` (únicos juntos) | Cada carrera en su campus |
| `docentes.CategoriaDocente` | `teacher_categories` | `nombre`, `nivel`, `descripcion`, `estado`, `es_investigador` | Titular A/B/C, Asociado A/B/C (`nombre` = Titular o Asociado, `nivel` = A, B o C) |
| `docentes.Docente` | `teachers` | `usuario_id` único, `categoria_id`, `fecha_ingreso` | — |
| `docentes.Adscripcion` | `affiliations` | `docente_id`, `carrera_id`, `fecha_inicio`, `fecha_fin` | — |
| `bitacora.EventoAuditoria` | `audit_events` | `usuario_id` (quién), `fecha_hora`, `accion`, `descripcion`, `entidad_afectada`, `campo_afectado`, `id_registro_afectado`, `valor_anterior`, `valor_nuevo` | — |

Ids `varchar(36)` con UUID v7, como el resto. Las migraciones de datos solo agregan lo que falta. Otra migración
agrega los roles `SECRETARIA_RECTORIA` y `SECRETARIA_VICERRECTORIA`.

### 4.2 Dónde queda cada dato de una persona

| Dato | Dónde | Historial |
|---|---|---|
| Datos personales y estado | `users` (`is_active`; «sin activar» = sin contraseña utilizable) | Bitácora |
| Rol y **campus** | `role_assignments` (`campus_id`; vacío = institucional, como el `alcance` que deriva Chen) | Las asignaciones cerradas |
| Jefe de carrera | Su asignación `JEFE_CARRERA` lleva además `carrera_id` = su carrera (alcance de carrera) | Igual |
| Carrera | `affiliations` (una abierta a la vez) | Las cerradas |
| Categoría | `teachers.categoria_id` (la actual) | Bitácora (`campo_afectado = "categoria"`, valor anterior y nuevo) |
| Motivo de un movimiento | `audit_events.descripcion` | — |

La pantalla de edición arma los historiales con esas fuentes.

## 5. Estados

| Estado | Cómo se sabe | ¿Entra? |
|---|---|---|
| **Sin activar** | `is_active` y sin contraseña utilizable | No, hasta activarla |
| **Activo** | `is_active` y con contraseña | Sí |
| **Inactivo** | `is_active = false` | No |

| Cambio | Quién | Requisitos |
|---|---|---|
| Alta → Sin activar | Administración | El alta no ofrece estado: toda cuenta nueva nace así |
| Sin activar → Activo | La propia persona («Activar mi cuenta») | — (Administración nunca pone una contraseña) |
| Activo o Sin activar → Inactivo (**baja**) | Administración, al editar | **Motivo** obligatorio; confirmación en pantalla; no puede ser la propia cuenta («No puedes dar de baja tu propia cuenta.»); no puede ser la única administración activa |
| Inactivo → Activo o Sin activar (**reactivar**) | Administración | **Motivo** obligatorio; regla de administración única |

La baja no cierra roles, campus, carrera ni categoría: al reactivar, la cuenta vuelve como estaba. Las sesiones
abiertas de una cuenta dada de baja dejan de valer en su siguiente petición (se agrega una prueba). Ninguna cuenta se
borra. En la tabla, filtro por estado (Activos, Inactivos, Sin activar).

## 6. Reglas de negocio

Orden (la primera que falla responde 422 con `detalle.campo` y **no se cambia nada**): número → correo → rol →
campus → carrera → categoría → administración → propia cuenta → movimiento (fecha y motivo).

| Regla | Valor |
|---|---|
| Rol | Uno de los 8 códigos, activo |
| Rol académico | `DOCENTE` o `JEFE_CARRERA` |
| Campus | Obligatorio para rol académico (vigente, o el que ya tenía); opcional para los demás (vacío = Institucional). Mensaje «Selecciona una adscripción institucional vigente.» |
| Carrera | Obligatoria para rol académico; activa y **ofrecida en ese campus** (`career_campuses`), o la que ya tenía. «Selecciona una carrera vigente del campus indicado.» |
| Categoría | Obligatoria para rol académico; activa o la que ya tenía. «Selecciona una categoría docente vigente.» |
| Rol no académico | Si la cuenta deja de ser académica, su carrera abierta se cierra con la fecha del movimiento; su fila de `teachers` se conserva |
| Administración | Única y requerida, como hoy |
| Alta | Todo empieza hoy; bitácora «Alta inicial»; invitación por correo como hoy |
| Movimiento | Si cambia rol, campus, carrera o categoría: **fecha efectiva** (no futura, no anterior al inicio de lo que reemplaza) y **motivo** (máx. 180). Lo anterior se cierra con fin = fecha − 1 día y lo nuevo empieza en la fecha (si lo anterior empezaba ese día o después, se reemplaza). Cambiar campus sin cambiar rol cierra la asignación y abre otra del mismo rol con el nuevo campus |
| Baja y reactivación | Motivo obligatorio (sección 5) |
| Datos personales | Nombre, correo y número no piden fecha ni motivo; sí quedan en la bitácora |

## 7. API (`/api/identidad/`)

Sesión + `acceso_a_modulo("admin")`, CSRF al escribir; 400 forma, 403, 404, 422 regla.

| Ruta | Qué hace |
|---|---|
| `GET usuarios/opciones/` | **Nuevo.** Roles, campus, carreras (con sus campus) y categorías activas, para el diálogo |
| `GET usuarios/` | Como hoy, más `estado` (`sin_activar`, `activo`, `inactivo`), `campus`, `carrera` y `categoria` actuales, en consultas fijas |
| `GET usuarios/<id>/` | **Nuevo.** La cuenta más `historial`: roles (con campus), carreras, categorías y estados, cada uno `{nombre, inicio, fin, motivo}` |
| `POST usuarios/` | Alta con `campus`, `carrera`, `categoria` (ids) |
| `PATCH usuarios/<id>/` | Edición; agrega `fecha_efectiva` y `motivo` |
| `POST usuarios/importar/` | **Nuevo (PR 3).** `{filas: [...]}` (máx. 500); cada fila por separado; responde `{creadas, omitidas: [{fila, mensaje}]}` |

## 8. Pantalla (módulo, modo `http`)

Mismo patrón ADR-006: solo `cuentas-http.js` conoce la API; el modelo revisa antes de enviar.

- **Nuevo usuario:** número, nombres, apellidos, correo, rol (8), campus (con «Institucional»), y si es académico
  categoría y carrera (solo las del campus elegido). Sin estado.
- **Editar usuario:** lo mismo lleno, más Estado (Activo/Inactivo), fecha efectiva y motivo (aparecen cuando hacen
  falta), confirmación al dar de baja, y los historiales. Valores que ya no están en la lista salen «(anterior)».
- **Tabla:** columna de campus y filtro por estado.
- **Importar (PR 3):** columnas `num`, `nombres`, `primer_apellido`, `segundo_apellido`, `correo`, `rol`, `campus`,
  `carrera`, `categoria` (nombre o clave); resumen con filas omitidas y su motivo.
- El modo local no cambia.

## 9. Otras piezas

- `sembrar_demo` da campus, carrera y categoría coherentes a las cuentas demo.
- Angular: `NOMBRE_ROL` y `MODULOS_POR_ROL` con los dos roles nuevos.
- Docs: `USUARIOS_CONTRATO.md`, `REPORTE_CAMBIOS.md`, `PROBAR.md`, `CLAUDE.md`, historial del módulo; grafo.

## 10. Pruebas

| Dónde | Qué |
|---|---|
| Servicio (memoria) | Cada regla en su orden; nada cambia si una falla; movimientos; estados y transiciones; bitácora |
| Repositorio (PostgreSQL) | Tablas y columnas iguales a Chen; historial; consultas fijas |
| API | Cada ruta y error; sesión cortada tras la baja |
| Módulo (Playwright) | Diálogos completos, carreras por campus, campos que aparecen y desaparecen, baja con confirmación, historiales; sabotaje |
| Frontend | Roles nuevos |
| `sigd-postgres` | Su CI (`chen-v2.yml`) pasa contra la nueva versión de `sigd-sistema` |

## 11. Entrega

1. **PR en `sigd-sistema`** (encima de `administracion/usuarios-editar-baja`, «va después de #13»): tablas, roles,
   estados, alta y edición completas, historiales, bitácora.
2. **PR en `sigd-postgres`**, junto con el 1: que sus scripts dejen de crear las 8 tablas que ahora crea Django (y
   sus FK duplicadas) y actualizar el contrato (`system-contract.json`) a la nueva versión del sistema. Lo revisa su
   responsable. **Punto a acordar con él:** su regla es no editar una migración ya aplicada, pero `001_chen_v2.sql`
   crea esas tablas y correría después de Django. Como aún no hay base de producción, lo más limpio parece
   ajustar `001` y renovar su checksum; la decisión es suya.
3. **PR en `sigd-sistema`**: importación CSV.

## 12. Decisiones mías (revisables)

- «Institucional» = asignación de rol sin campus (lo que Chen llama alcance INSTITUCIONAL); no hay tabla de áreas.
- El Jefe de carrera lleva su carrera en su asignación de rol.
- Historial de categoría y motivos salen de la bitácora (Chen no tiene columnas para eso).
- `teachers.fecha_ingreso` = fecha del alta como docente.
- La importación acepta nombres o claves y guarda fila por fila.
