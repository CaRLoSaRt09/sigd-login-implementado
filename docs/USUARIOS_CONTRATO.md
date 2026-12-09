# Contrato de usuarios: alta, lista, edición y baja (`/api/identidad/usuarios/`)

Documento compartido por quienes trabajan el alta de cuentas (backend, API y el módulo de Administración).
Si algo de aquí no se puede cumplir, se anota en el reporte de cambios en lugar de cambiar el contrato por cuenta propia.

Rama: `administracion/usuarios-api`. Sigue el mismo patrón de capas que `apps/estructura` (Periodo):
`api → servicios → repositorios → models`.

## Alcance de esta primera versión

| Entra | Queda para después |
|---|---|
| Dar de alta **una** cuenta con número de empleado, nombres, apellidos, correo y **un** rol | Borrar cuentas de verdad (`DELETE`): la baja es `activo: false`, ver «Editar y dar de baja» |
| **Listar** todas las cuentas con sus roles vigentes (`GET`), para la tabla de la pantalla de usuarios | Paginación y filtros en el servidor (hoy la pantalla filtra en el navegador) |
| La cuenta queda **sin contraseña**: la persona la activa en «Activar mi cuenta» (ver `LOGIN_CONTRATO.md`) | Importación por CSV (va en otro PR) |
| Solo quien tiene acceso al módulo `admin` | Movimientos con fecha futura (solicitud programada) |
| **Editar** una cuenta y **darla de baja** o reactivarla (`PATCH`, agregado el 2026-12-06) | Editar campus, carreras y categorías: eso es Catálogos |
| **Campus, carrera y categoría docente**, estados, movimientos con motivo, bitácora e historial (ver «Versión completa», agregado el 2026-12-06) | |

## Versión completa (rama `administracion/usuarios-completo`, 2026-12-06)

Lo que se agregó para que el alta y la edición registren **todos** los datos de una persona.

### Dónde se guarda

Django crea las tablas del modelo Chen V2 con **los mismos nombres y columnas** (`sigd-postgres` deja de crearlas,
en su propio PR):

| App | Tablas | Qué guarda |
|---|---|---|
| `estructura` | `universities`, `campuses`, `careers`, `career_campuses` | Campus y carreras, y en qué campus se ofrece cada carrera. La migración `0003` carga los campus y carreras de la universidad |
| `docentes` | `teacher_categories`, `teachers`, `affiliations` | Categoría (Titular A/B/C, Asociado A/B/C), la ficha docente y la adscripción a una carrera, con fecha de inicio y de fin (una sola abierta a la vez) |
| `bitacora` | `audit_events` | Cada alta, edición, movimiento, baja y reactivación: quién, cuándo, qué campo, valor anterior y nuevo, y el motivo. Solo se agrega, nunca se borra |
| `identidad` | `role_assignments` (ya existía) | Ahora guarda también el `campus` y, para Jefe de carrera, la `carrera` de cada rol |

Roles nuevos (migración `0009`): `SECRETARIA_RECTORIA` y `SECRETARIA_VICERRECTORIA`, que ven Reportes.
«Representante de distinciones» es `REPRESENTANTE_INSTITUCIONAL`.

### Ficha institucional

| Rol | Campus | Carrera | Categoría |
|---|---|---|---|
| Docente, Jefe de carrera (académicos) | Obligatorio | Obligatoria, **del campus elegido** | Obligatoria |
| Los demás | Opcional (vacío = «Institucional») | Se ignora | Se ignora |

Solo se aceptan registros **vigentes**; uno ya cerrado solo se acepta si es el que la cuenta ya tenía. Orden de las
revisiones: número → nombres → apellidos → correo → rol → **campus → carrera → categoría** → administración única. Mensajes:
«Selecciona una adscripción institucional vigente.», «Selecciona una carrera vigente del campus indicado.»,
«Selecciona una categoría docente vigente.».

### Estados

| Estado | Cuándo | Puede entrar |
|---|---|---|
| `sin_activar` | Recién dada de alta: activa pero sin contraseña | No, hasta activarla |
| `activo` | Activa y con contraseña | Sí |
| `inactivo` | Dada de baja | No |

- El alta **no** tiene campo de estado: siempre empieza `sin_activar`.
- Baja y reactivación piden **motivo** («Indica el motivo de la baja o la reactivación.»); en la pantalla, la baja
  pide además confirmación.
- Nadie puede darse de baja a sí mismo («No puedes dar de baja tu propia cuenta.»).
- Una cuenta `sin_activar` **no cambia de estado a mano**: pasa a `activo` sola cuando la persona crea su contraseña
  («La cuenta todavía no se activa: su estado pasará a «Activo» cuando la persona cree su contraseña.»). En la
  pantalla, «Editar usuario» muestra «Sin activar» sin poder elegir Activo o Inactivo; los demás datos sí se editan.
- La baja **no** cierra roles ni la ficha: al reactivar, la persona vuelve como estaba.
- Una edición que solo cambia el estado no revisa la ficha (una cuenta incompleta también se puede dar de baja).

### Movimientos

Cambiar rol, campus, carrera o categoría es un **movimiento**: pide `fecha_efectiva` y `motivo` («Indica la fecha
efectiva y el motivo del movimiento.»). La fecha no puede ser futura («Los movimientos futuros deben registrarse
mediante una solicitud programada.») ni anterior al inicio de lo que reemplaza («La fecha efectiva no puede ser
anterior al inicio de la asignación actual.»). Lo anterior se cierra el día previo a la fecha efectiva, así queda el
historial. Cambiar nombre o correo no es movimiento: queda en la bitácora sin pedir motivo.

### API nueva o ampliada

| Método y ruta | Qué hace |
|---|---|
| `POST usuarios/` | Además: `campus`, `carrera`, `categoria` (ids o `null`) |
| `PATCH usuarios/<id>/` | Además: `campus`, `carrera`, `categoria`, `fecha_efectiva` (`AAAA-MM-DD`), `motivo` (máx. 180). Un campo que no se manda no cambia |
| `GET usuarios/` | Cada cuenta trae `estado`, `campus`, `carrera` y `categoria` como `{id, nombre}` o `null` |
| `GET usuarios/<id>/` | **Nuevo.** La cuenta más `historial: {roles, carreras, categorias, estados}`; cada tramo `{nombre, inicio, fin, motivo}` (fin `null` = vigente), el más reciente primero |
| `GET usuarios/opciones/` | **Nuevo.** `roles`, `campus`, `carreras` (con `clave` y los ids de sus `campus`) y `categorias`, solo lo vigente |

`POST` y `PATCH` responden la cuenta con la misma forma que `GET usuarios/`. Todas piden el módulo `admin`.

### En la pantalla (modo SIGD)

«Nuevo usuario» muestra Campus (con «Institucional (servicios centrales)»); con Docente o Jefe de carrera aparecen
Categoría y Carrera, y la carrera solo ofrece las del campus elegido. «Editar» precarga todo, muestra **fecha efectiva**
(hoy) y **motivo** solo cuando cambia algo que los pide, y debajo los cuatro historiales. El filtro de estado tiene
«Sin activar». La pantalla revisa lo mismo antes de enviar, pero quien decide es Django.

## Reglas de negocio

Son las mismas que hoy revisa el módulo de Administración en el navegador (`usuarios/modelo.js`, función `revisar`),
pasadas al servidor, que es quien decide.

| Regla | Valor |
|---|---|
| Número de empleado | Obligatorio, **solo dígitos**, máximo 20. Se guardan sin espacios alrededor. **Único** entre todas las cuentas (activas o no) |
| Nombres | Obligatorio, máximo 120. Solo **letras** (con acentos y ñ), espacios, guiones y apóstrofos: «María José», «O'Connor». Los espacios de más se quitan. Vacío o solo espacios: 422 «Escribe el nombre o los nombres.» (`campo: nombres`); con números u otros signos: 422 «El nombre y los apellidos solo pueden llevar letras, espacios, guiones y apóstrofos.» |
| Primer apellido | **Obligatorio** (desde 2026-12-07), máximo 120, mismas letras que los nombres. Vacío: 422 «Escribe el primer apellido.» (`campo: primer_apellido`). Al **editar**, una cuenta antigua que ya no tenía apellido (p. ej. «Vicerrectoría») se puede seguir guardando sin él |
| Segundo apellido | Opcional, máximo 120, mismas letras que los nombres |
| Correo | Obligatorio, formato de correo (si no lo es: 422 «Escribe un correo válido, por ejemplo nombre@unistmo.edu.mx.», `campo: correo`), máximo 254. Se guarda en **minúsculas** y sin espacios. **Único** entre todas las cuentas (activas o no), sin distinguir mayúsculas. La base de datos también lo exige: restricción `users_correo_sin_mayusculas_uniq` sobre `Lower(correo)` (migración `0006`), porque `unique=True` distingue mayúsculas en PostgreSQL |
| Rol | **Un** código de rol que exista en la tabla `roles` y esté **activo** (p. ej. `DOCENTE`, `JEFE_CARRERA`, `ADMINISTRADOR`). La asignación empieza **hoy** y no tiene fin |
| Administración única | No se puede dar de alta una cuenta con rol `ADMINISTRADOR` si ya hay **otra cuenta activa** con ese rol vigente |
| Un Jefe de carrera por carrera | No se puede dar de alta un `JEFE_CARRERA` para una carrera que ya tiene **otra cuenta activa** como jefe vigente. 422 «Esta carrera ya tiene un jefe de carrera activo. Cambia o da de baja a la jefatura actual primero.» con campo `carrera`. Una cuenta dada de baja libera la carrera (decisión del 2026-12-07) |
| Jefe de carrera incluye a Docente | Se guarda **un** rol (`JEFE_CARRERA`), pero la sesión (`GET /api/identidad/sesion/`) agrega `DOCENTE` a sus `roles`, para que vea «Mi plan» y «Mi informe»: el jefe también da clases (`ROLES_INCLUIDOS` en `dominio_usuarios.py`, decisión del 2026-12-07) |
| Estado inicial | Activa (`is_active = true`) y **sin contraseña utilizable** (`set_unusable_password()`): no puede entrar hasta activarla |
| Atomicidad | La cuenta y su asignación de rol se guardan en la **misma transacción**: o quedan las dos o ninguna |
| Correo de aviso (invitación) | Al guardar la cuenta se le manda un aviso: «SIGD · Tu cuenta está lista», con el enlace a `{SIGD_URL_FRONTEND}/acceso/activar`. **No trae código**: el código se pide en «Activar mi cuenta», que siempre crea un desafío nuevo (`LOGIN_CONTRATO.md`, «No revelar cuentas»). Si el correo no sale, la cuenta **se queda** guardada y la respuesta lo dice con `invitacion_enviada: false` |

Orden de las revisiones (la primera que falle es la que se responde): número → nombres → primer apellido → segundo apellido → correo → rol → administración única.

## Backend · repositorio (`apps/identidad/repositorios.py`)

Se agregan al `Protocol` `RepositorioUsuarios` y a sus dos implementaciones (`…Django` y `…Memoria`):

```python
class RepositorioUsuarios(Protocol):
    # ya existen: buscar, buscar_por_correo_activo, codigos_de_rol_vigentes, guardar_contrasena
    def buscar_por_correo(self, correo: str) -> Optional[Usuario]: ...      # activa o no, sin distinguir mayúsculas
    def buscar_por_numero(self, numero: str) -> Optional[Usuario]: ...
    def rol_activo(self, codigo: str) -> Optional[Rol]: ...
    def hay_cuenta_activa_con_rol(self, codigo: str, fecha: date) -> bool: ...  # el servicio pregunta por ADMINISTRADOR
    def crear_con_rol(self, usuario: Usuario, rol: Rol, inicio: date) -> Usuario: ...  # una transacción
    def listar_con_roles(self, fecha: date) -> list[tuple[Usuario, list[str]]]: ...      # cada cuenta con sus roles
```

`listar_con_roles` devuelve **todas** las cuentas (activas o no), ordenadas por primer apellido, segundo apellido y
nombres, cada una con los códigos de sus roles vigentes en `fecha` (ordenados). La versión Django usa **dos
consultas** sin importar cuántas cuentas haya: una para las cuentas y otra para todas las asignaciones vigentes
(así no se hace una consulta por cuenta).

`hay_cuenta_activa_con_rol` recibe el código del rol en lugar de llamarse «hay administrador»: qué rol es único
es una regla de negocio y la decide el servicio, no el repositorio.

`crear_con_rol` es la última red de seguridad: si dos altas con el mismo número o correo pasan las revisiones al
mismo tiempo, la restricción UNIQUE de la base de datos rechaza la segunda y el repositorio la convierte en la misma
`ReglaNegocio` (con `campo`) que lanzaría el servicio. La versión en memoria imita ese comportamiento.

Las constantes y los mensajes compartidos (`ROL_ADMINISTRADOR`, `MSJ_…`) viven en `apps/identidad/dominio_usuarios.py`,
igual que los del acceso viven en `dominio_acceso.py`.

## Backend · servicio (`apps/identidad/servicios.py`)

```python
class ServicioUsuarios:
    def __init__(self, usuarios: RepositorioUsuarios, hoy: Callable[[], date] = date.today): ...

    def dar_de_alta(
        self, *, numero_empleado: str, nombres: str, correo: str, rol: str,
        primer_apellido: str = "", segundo_apellido: str = "",
    ) -> Usuario: ...

    def invitar(self, usuario: Usuario) -> bool: ...               # aviso por correo; True si salió
    def roles_vigentes(self, usuario: Usuario) -> list[str]: ...   # para el campo «roles» de la respuesta
    def listar(self) -> list[tuple[Usuario, list[str]]]: ...       # todas las cuentas, con sus roles de hoy

def crear_servicio_usuarios() -> ServicioUsuarios: ...   # con el repositorio Django
```

Errores: `ReglaNegocio` de `apps.core.excepciones` (no hace falta una excepción nueva). Siempre llevan
`detalle.campo` para que la pantalla marque el campo correcto.

| Caso | `codigo` | HTTP | `mensaje` | `detalle` |
|---|---|---|---|---|
| Número con algo que no sea dígito | `regla_negocio` | 422 | «El número de empleado debe contener solo dígitos.» | `{"campo": "numero_empleado"}` |
| Número repetido | `regla_negocio` | 422 | «El número de empleado ya está asignado.» | `{"campo": "numero_empleado"}` |
| Correo repetido | `regla_negocio` | 422 | «El correo institucional ya está registrado.» | `{"campo": "correo"}` |
| Rol que no existe o está inactivo | `regla_negocio` | 422 | «Selecciona un rol institucional válido.» | `{"campo": "rol"}` |
| Ya hay otra administración activa | `regla_negocio` | 422 | «La administración general solo puede asignarse a una cuenta activa.» | `{"campo": "rol"}` |

Los mensajes son los mismos textos que hoy muestra el módulo de Administración.

## Backend · API (`apps/identidad/api/`)

| Método y ruta | Permiso | Cuerpo | Respuesta correcta |
|---|---|---|---|
| `GET /api/identidad/usuarios/` | Sesión iniciada **y** `acceso_a_modulo("admin")` | — | **200** lista de `Usuario` |
| `POST /api/identidad/usuarios/` | Sesión iniciada **y** `acceso_a_modulo("admin")` | `AltaUsuario` | **201** `Usuario` + `invitacion_enviada` |
| `PATCH /api/identidad/usuarios/<id>/` | Sesión iniciada **y** `acceso_a_modulo("admin")` | `EdicionUsuario` | **200** `Usuario` (+ `invitacion_enviada` si se reenvió el aviso) |

- CSRF: obligatorio (cookie `csrftoken` → cabecera `X-CSRFToken`). Como ya hay sesión, `SessionAuthentication` lo exige sola.
- Sin sesión o sin acceso al módulo `admin`: **403** (formato estándar de DRF: `{"detail": "..."}`).
- Cuerpo con forma incorrecta (falta un campo obligatorio, demasiado largo, correo mal escrito): **400**, igual que
  las vistas de acceso:

  ```json
  {"codigo": "datos_invalidos", "mensaje": "Revisa los datos enviados.", "detalle": {"campos": {"correo": ["<mensaje de DRF>"]}}}
  ```

- Reglas de negocio: **422** con la tabla de arriba.
- `GET` devuelve **todas** las cuentas, activas o no, en el orden de `listar_con_roles`, como un arreglo JSON de
  `Usuario` (sin envoltura ni paginación). Una cuenta sin roles vigentes sale con `"roles": []`.
- En la lista solo hay `GET` y `POST`; en `usuarios/<id>/` solo `PATCH`. Lo demás (`PUT`, `DELETE`…) responde **405**.
- Un número de empleado vacío o solo con espacios es «falta un campo» (**400**), no la regla de solo dígitos (422):
  el serializer recorta los espacios antes de llegar al servicio.

### JSON `AltaUsuario` (entrada)

```json
{
  "numero_empleado": "302",
  "nombres": "Elena",
  "primer_apellido": "Martínez",
  "segundo_apellido": "",
  "correo": "elena.martinez@unistmo.example",
  "rol": "DOCENTE"
}
```

### JSON `Usuario` (salida)

Nunca incluye la contraseña ni su hash.

```json
{
  "id": "0193b2c4-…",
  "numero_empleado": "302",
  "nombres": "Elena",
  "primer_apellido": "Martínez",
  "segundo_apellido": "",
  "nombre_completo": "Elena Martínez",
  "correo": "elena.martinez@unistmo.example",
  "activo": true,
  "pendiente_activacion": true,
  "roles": ["DOCENTE"]
}
```

`pendiente_activacion` es `true` mientras la cuenta no tenga contraseña utilizable.

La respuesta del **alta** (`POST`, 201) trae además `"invitacion_enviada": true | false`: si salió el correo de aviso.
La lista (`GET`) no lo trae.

## Editar y dar de baja (`PATCH /api/identidad/usuarios/<id>/`)

Agregado el 2026-12-06 (rama `administracion/usuarios-editar-baja`). **Dar de baja no borra la cuenta**: es un
`PATCH` con `"activo": false`. La cuenta, su historial y sus roles se quedan; la persona ya no puede entrar
(`buscar_por_correo_activo` no la encuentra). Reactivar es `"activo": true`.

### JSON `EdicionUsuario` (entrada)

Todos los campos son **opcionales**: solo cambia lo que se envía. Mismos límites que el alta.

```json
{
  "numero_empleado": "118",
  "nombres": "Luis",
  "primer_apellido": "López",
  "segundo_apellido": "",
  "correo": "luis.lopez@unistmo.example",
  "rol": "JEFE_CARRERA",
  "activo": false
}
```

### Reglas

Mismo orden que el alta: número → nombres → apellidos → correo → rol → administración. La primera que falla se responde (422 con
`detalle.campo`) y **no se cambia nada**.

| Regla | Valor |
|---|---|
| Número, nombre, apellidos y correo | Mismas reglas del alta (se revisan solo los que se envían). Repetido quiere decir «lo tiene **otra** cuenta»: la cuenta puede conservar los suyos (el correo, aunque cambie de mayúsculas) |
| Rol | Si la cuenta **ya tiene vigente** ese rol, sus roles no se tocan (así una cuenta con varios roles no pierde los otros al guardar). Si es otro rol: las asignaciones vigentes se cierran con fin **ayer** y la nueva empieza **hoy** sin fin. Una asignación que empezaba hoy o después se borra en lugar de cerrarse (nunca tuvo efecto, y cerrarla dejaría un fin antes que su inicio) |
| Administración única | No se puede dejar una **segunda** cuenta activa con `ADMINISTRADOR`: ni dándole el rol ni reactivando a una que lo tiene. Mensaje «La administración general solo puede asignarse a una cuenta activa.» con campo `rol` (si se envió rol nuevo) o `activo` |
| Un Jefe de carrera por carrera | Se revisa cuando la cuenta **pasa a ser** jefe activo de una carrera: al darle el rol, al cambiarla de carrera o al reactivarla. Si la carrera ya tiene otro jefe activo: 422 con campo `carrera` (o `activo` al reactivar). Un jefe que ya lo era puede seguir editando sus datos |
| Administración requerida | Si la cuenta es **la única** administración activa, no se le puede quitar el rol ni dar de baja. Mensaje «Debe mantenerse una cuenta de administración general activa.» con campo `activo` (baja) o `rol` |
| Aviso al corregir el correo | Si la cuenta sigue **sin activar**, está activa y su correo cambia, se le manda otra vez la invitación al correo nuevo. La respuesta trae `invitacion_enviada: true | false`; si no hubo aviso, la respuesta no trae ese campo. Si el correo no sale, el cambio se queda |
| Atomicidad | Los datos de la cuenta y el cambio de rol se guardan en la misma transacción |

| Caso | HTTP |
|---|---|
| Correcto | **200** `Usuario` con los datos ya guardados |
| La cuenta no existe | **404** `{"codigo": "no_encontrado", "mensaje": "La cuenta no existe.", ...}` |
| Cuerpo con forma incorrecta | **400**, igual que el alta |
| Regla de negocio | **422** |
| Sin sesión o sin acceso a `admin` | **403** |

En el servicio: `ServicioUsuarios.editar(id, **cambios) -> Edicion` (`Edicion.usuario`, `Edicion.invitacion_enviada`).
En el repositorio: `actualizar(usuario, rol_nuevo, fecha)`, y `hay_cuenta_activa_con_rol(codigo, fecha, excluir=id)`
para no contarse a sí misma.

### En la pantalla (modo `http`)

El lápiz abre «Editar usuario» con los mismos campos del alta, ya llenos, más **Estado** (Activo / Inactivo; en una
cuenta sin activar solo se muestra «Sin activar», sin poder cambiarlo). La lista se vuelve a pedir al entrar a
Usuarios y al regresar a la pestaña del navegador, para que una cuenta recién activada aparezca «Activo».
Si la cuenta tiene un rol que el alta no ofrece, aparece como «<rol> (anterior)» y, si no se cambia, no se envía
`rol`. Antes de enviar se revisan en el navegador las mismas reglas (para avisar sin esperar al servidor).

| Respuesta | Qué hace la pantalla |
|---|---|
| 200 | «Usuario guardado correctamente», cierra el diálogo y vuelve a pedir la lista |
| 200 con `invitacion_enviada: true` | «Usuario guardado. Le enviamos otra vez el correo para activar su cuenta.» |
| 200 con `invitacion_enviada: false` | «Usuario guardado, pero no se pudo enviar el correo de aviso. Pide a la persona que entre a «Activar mi cuenta».» |
| 404 | «La cuenta ya no existe. Actualiza la lista.» |
| 400, 403, 422, sin conexión | Igual que el alta; el diálogo se queda abierto |

## Pantalla de usuarios conectada a la API (rama `administracion/usuarios-pantalla`)

> **Decisiones aprobadas el 2026-12-04:** nombre en tres campos; las tres etiquetas sin código no se ofrecen todavía;
> migración de datos para la tabla `roles` en su propio paso; «sin activar» visible en la tabla.

### Dos fuentes de datos, elegidas al compilar

Igual que `environment.fuenteDatos` de Angular, el módulo `modulos/administracion` elige de dónde salen las cuentas
**al compilar**, no al correr:

| Cómo se compila | Fuente de las cuentas | Para qué |
|---|---|---|
| `npm run dev`, `npm test`, `npm run build` | `local` (`localStorage`, como hoy) | Trabajar el módulo solo y correr sus 38 pruebas Playwright sin backend. **No cambia nada** |
| `npm run build:sigd` (lo que carga Angular) | `http` (`/api/identidad/usuarios/`) | El SIGD de verdad |

Solo cambian las **cuentas**. Catálogos, solicitudes, periodos, permisos por rol y bitácora siguen en `localStorage`
en los dos modos, hasta que tengan su propia API.

El módulo corre en el mismo origen que Angular (`localhost:4200`, con proxy a `/api`), así que `fetch` lleva la cookie
de sesión sola. En el `POST` hay que enviar la cabecera `X-CSRFToken` con el valor de la cookie `csrftoken`. Leer
`document.cookie` (el `document` global, no el del Shadow DOM) se hace **solo** en el adaptador HTTP, que es la
única pieza que sabe de dónde vienen los datos (ADR-006 del módulo).

### Cargar la lista

1. Al montar el módulo, el adaptador HTTP llama a `GET /api/identidad/usuarios/` y guarda la respuesta, traducida, en
   la memoria del repositorio (`repo.usuarios.todos()`). Así el modelo, la lista, los filtros y los conteos de Inicio
   siguen leyendo de forma **síncrona**, como hoy.
2. Mientras llega, la tabla muestra «Cargando cuentas…». Si falla, muestra un aviso y la tabla vacía (nunca las
   cuentas de ejemplo de `localStorage`).
3. Después de un alta correcta se vuelve a pedir la lista completa.

Traducción de cada `Usuario` de la API a la cuenta del módulo:

| Módulo | Sale de | Nota |
|---|---|---|
| `id` | `id` (UUID v7) | No cambia aunque la lista cambie de orden; lo necesitarán editar y dar de baja. La pantalla compara el id como texto, así que en modo local sigue funcionando con ids numéricos. (Antes era la posición en la lista; se cambió el 4-dic-2026.) |
| `num` | `numero_empleado` | |
| `name` | `nombre_completo` | |
| `mail` | `correo` | |
| `role` | `roles` → etiqueta (tabla de abajo) | Si tiene varios roles, se muestra el de **mayor prioridad** |
| `area` | — | `"—"`: Django aún no tiene adscripción |
| `status` | `activo` | `"Activo"` / `"Inactivo"` |
| `pendingActivation` | `pendiente_activacion` | Campo nuevo. La tabla muestra «sin activar» en una segunda línea bajo el estado |

### Roles: etiqueta ↔ código

| Etiqueta del módulo | Código en Django | Prioridad al mostrar |
|---|---|---|
| Administrador general | `ADMINISTRADOR` | 1 |
| Rectoría | `RECTORIA` | 2 |
| Vicerrectoría | `VICERRECTORIA` | 3 |
| Jefe de carrera | `JEFE_CARRERA` | 4 |
| Docente | `DOCENTE` | 5 |
| Secretaría de Rectoría | — | No se ofrece en modo `http` |
| Secretaría de Vicerrectoría | — | No se ofrece en modo `http` |
| Representante de distinciones | — | No se ofrece en modo `http` |

- `MODULOS_POR_ROL` (`identidad/servicios.py`) tiene `SECRETARIA_ACADEMICA` y `REPRESENTANTE_INSTITUCIONAL`, que no
  coinciden con las tres etiquetas del módulo. Hasta que se acuerde, esas etiquetas no se ofrecen en el alta.
- Un código sin etiqueta (p. ej. `SECRETARIA_ACADEMICA`) se muestra tal cual; una cuenta sin roles, como «Sin rol».
- **La tabla `roles` solo tiene filas si se corrió `sembrar_demo`**, y ahí no se crea `RECTORIA`. Un alta con un rol
  que no está en la tabla responde 422 «Selecciona un rol institucional válido.». Se agrega una migración de datos que
  crea los roles de `MODULOS_POR_ROL` que falten (sin tocar los que ya existen). Toca `apps/identidad`, que es
  compartida: va en su propio paso y su propio commit.

### Diálogo «Nuevo usuario» en modo `http`

| Campo | Modo `local` (hoy) | Modo `http` |
|---|---|---|
| Número de empleado | Igual | Igual → `numero_empleado` |
| Nombre | «Nombre completo» (un campo) | **Tres campos**: «Nombres» (obligatorio), «Primer apellido» y «Segundo apellido» (opcionales). Partir un nombre completo en automático falla con nombres como «María de los Ángeles» |
| Correo institucional | Igual | Igual → `correo` |
| Rol institucional | 8 etiquetas | Solo las 5 que tienen código → `rol` |
| Campus / adscripción, categoría, carrera | Sí | **No se muestran**: Django no los guarda y se perderían |
| Estado | Activo / Inactivo | No se muestra: el alta siempre es activa |

Al guardar:

| Respuesta | Qué hace la pantalla |
|---|---|
| 201 con `invitacion_enviada: true` | «Usuario guardado. Le enviamos un correo para activar su cuenta.», cierra el diálogo y vuelve a pedir la lista |
| 201 con `invitacion_enviada: false` | «Usuario guardado, pero no se pudo enviar el correo de aviso. Pide a la persona que entre a «Activar mi cuenta».», y lo mismo |
| 422 | Muestra `mensaje` del servidor en el aviso de siempre (los textos ya son los del módulo) y deja el diálogo abierto |
| 400 | «Revisa los datos enviados.» y deja el diálogo abierto |
| 403 | «Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.» |
| Sin conexión u otro error | «No se pudo conectar con el servidor. Intenta de nuevo.» |

Las revisiones locales del modelo (número solo dígitos, repetidos…) se siguen haciendo antes de enviar, para avisar
sin esperar al servidor; pero **quien decide es el servidor**. En modo `http` el alta no se anota en la bitácora
local: la bitácora del servidor está pendiente.

### Lo que no tiene API todavía (modo `http`)

| Acción | Qué hace la pantalla |
|---|---|
| Importar desde CSV | Aviso «La importación todavía no está conectada al servidor.» |
| Permisos por rol | Sin cambio (sigue en `localStorage`); no afecta lo que Django deja ver |

### Correspondencia de campos (referencia)

El módulo guarda hoy otra forma de cuenta:

| Módulo (`localStorage`) | API |
|---|---|
| `id` numérico | `id` texto (UUID v7) |
| `num` | `numero_empleado` |
| `name` (nombre completo en un solo campo) | `nombres`, `primer_apellido`, `segundo_apellido` |
| `mail` | `correo` |
| `role` (etiqueta, p. ej. «Docente») | `rol` (código, p. ej. `DOCENTE`) |
| `status` «Activo» / «Inactivo» | `activo` (en el alta siempre `true`) |
| `area`, `categoryCode`, `careerCode` | Sin equivalente todavía (ver «Alcance») |

## Pendientes de decidir (no bloquean esta versión)

- ~~Etiquetas sin código de rol~~: resuelto en la «Versión completa» (`SECRETARIA_RECTORIA`,
  `SECRETARIA_VICERRECTORIA` y `REPRESENTANTE_INSTITUCIONAL`).
- **Dos administradores en los datos demo.** `sembrar_demo` crea `administracion@` y `coordinacion.sigd@`, ambas con
  `ADMINISTRADOR`. La regla de administración única solo se revisa al dar de alta; no corrige datos que ya existen.
- **Dominio del correo.** Hoy no se exige que sea del dominio institucional. Si se quiere, va en el servicio.

## Pruebas

| Archivo | Tipo | Qué cubre |
|---|---|---|
| `apps/identidad/tests/test_repositorio_usuarios.py` | `TestCase` (con base de datos) | `actualizar` (datos sin tocar el rol, cierre del rol anterior, borrado del que empezaba hoy, duplicado sin cambios) y `excluir`. Búsquedas sin distinguir mayúsculas e incluyendo bajas, vigencia de roles, duplicados convertidos en `ReglaNegocio` (también un correo que solo cambia en mayúsculas), guardado atómico, lista con roles vigentes en dos consultas |
| `apps/identidad/tests/test_usuarios.py` | `SimpleTestCase` con `RepositorioUsuariosMemoria` | Cada regla de la tabla, normalización de correo y número, cuenta sin contraseña, rol asignado desde hoy; la invitación lleva el enlace y ningún código, y si el correo falla la cuenta se queda |
| `apps/identidad/tests/test_editar_usuarios.py` | `SimpleTestCase` con `RepositorioUsuariosMemoria` | Edición: solo cambia lo enviado, cada regla en orden, una regla rota no cambia nada, cambio de rol con historial, administración única y requerida, baja y reactivación, aviso al corregir el correo de una cuenta sin activar |
| `apps/identidad/tests/test_api_usuarios.py` | `TestCase` (con base de datos) | `PATCH`: 200, cambio de rol, la baja impide entrar y la reactivación lo permite, reenvío del aviso, 422, 400, 404, 403 y 405. 201 con administrador; 403 sin sesión y con docente; 400 por forma; 422 por correo repetido; la cuenta nueva puede pedir su activación; el alta manda la invitación y responde `invitacion_enviada` (también `false` si el correo falla, con la cuenta creada); `GET`: 200 con la lista y sus roles, sin contraseña, y 403 sin permiso |

Las pruebas con base de datos se corren en PostgreSQL (`config.settings.test`, también en el CI), la misma base
del sistema; ver `docs/PROBAR.md`. Antes se corrían en SQLite: la restricción del correo sin mayúsculas solo se notaba
en PostgreSQL.

## Quién toca qué

| Archivo | Cambio |
|---|---|
| `apps/identidad/dominio_usuarios.py` | **Nuevo.** Constantes y mensajes del alta (y `MSJ_ADMINISTRACION_REQUERIDA` de la edición) |
| `apps/identidad/repositorios.py` | Métodos nuevos en el `Protocol` y sus dos implementaciones |
| `apps/identidad/servicios.py` | `ServicioUsuarios` y `crear_servicio_usuarios()` |
| `apps/identidad/api/serializers.py`, `views.py`, `urls.py` | `AltaUsuarioSerializer`, `UsuarioSerializer`, `UsuariosView`, ruta `usuarios/`; para editar, `EdicionUsuarioSerializer`, `UsuarioDetalleView` y ruta `usuarios/<id>/` |
| `apps/identidad/tests/` | Los tres archivos de pruebas |
| `apps/identidad/models.py` + migración `0006_correo_sin_mayusculas` | Restricción única del correo sin distinguir mayúsculas |
| `config/settings/test.py` y `.github/workflows/ci.yml` | Las pruebas corren solo en PostgreSQL (el CI levanta el suyo) |
| `apps/identidad/migrations/0007_roles_iniciales.py` + `tests/test_roles_iniciales.py` | **Nuevo.** Crea los roles de `MODULOS_POR_ROL` que falten. Las pruebas que creaban `DOCENTE`, `ADMINISTRADOR` o `JEFE_CARRERA` ahora los toman de la tabla |

No se agregan tablas ni columnas (la migración `0007` solo agrega filas a `roles`). El cambio toca `apps/identidad`, que comparten todos: el pull request lo revisa
alguien de otro equipo (`FLUJO_TRABAJO.md`).
