# Reporte de cambios

Bitácora de lo que se va cambiando en el SIGD. Lo más reciente va arriba.

## 2026-12-08 · Correos: vuelve el ícono del sobre en lugar del escudo

Rama `login/correos-icono-sobre`. Por decisión del equipo, el encabezado de los correos vuelve a mostrar el **ícono del
sobre (✉)** en un cuadro azul claro, como antes de la propuesta D. El resto del diseño de Material 3 se queda igual:
tarjeta, pasos numerados, código en 6 casillas y nota al pie.

- El correo ya no lleva imágenes adjuntas: el sobre es un carácter con estilos en línea, así que se ve en Gmail sin
  «mostrar imágenes».
- Se quitó el adjunto del escudo (`CorreoSigd`) y la imagen `correo_recursos/escudo-unistmo.png`. `enviar_correo`
  usa directamente `EmailMultiAlternatives`.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/templates/identidad/correo_base.html` | El encabezado muestra el sobre en lugar del escudo |
| `backend/apps/identidad/correo.py` | Sin `CorreoSigd`, `ESCUDO` ni `CID_ESCUDO` |
| `backend/apps/identidad/correo_recursos/escudo-unistmo.png` | **Borrado** (queda en el historial de git) |
| `backend/apps/identidad/tests/test_correos.py` | La prueba del escudo ahora revisa el sobre y que no haya imágenes adjuntas |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(268 pruebas en verde). A mano: dar de alta una cuenta o pedir un código y ver el correo en Mailpit (http://localhost:8025).

## 2026-12-07 · PROBAR.md: qué módulos ve cada cuenta demo

Rama `docs/probar-modulos`. La tabla de cuentas de `docs/PROBAR.md` estaba desactualizada:

- `coordinacion.sigd@…` ve **Administración, Plan e Informe** (no los 4 módulos): es administración + jefatura.
- `luis.lopez@…` ve **Plan e Informe** (no Reportes): Reportes es de Vicerrectoría y áreas centrales, no del Jefe de
  carrera (`MODULOS_POR_ROL` en `backend/apps/identidad/servicios.py`).

| Archivo | Cambio |
|---|---|
| `docs/PROBAR.md` | Módulos correctos de Coordinación y Luis |

**Cómo se prueba:** entra con cada cuenta (contraseña `Unistmo#2026`) y revisa los módulos de la barra superior.

## 2026-12-07 · Correos con el escudo de la Universidad del Istmo (Material 3)

Rama `login/correos-m3`. Se rediseñaron los dos correos que manda el sistema («Tu cuenta está lista» y el del código)
con la propuesta D, elegida a partir de imágenes de 4 propuestas:

- **Escudo de la Universidad del Istmo** en el encabezado, en lugar del sobre. Viaja **dentro del correo** como imagen
  en línea (`cid:`): Gmail bloquea las imágenes en base64 y no puede ver una imagen en `localhost`. Es una copia de
  96 px (8 KB) en `backend/apps/identidad/correo_recursos/`.
- **Tarjeta tonal de Material 3** con los colores del SIGD: esquinas amplias, botón en forma de píldora y fondos suaves.
- **Mejor agrupación.** Aviso de cuenta nueva: los pasos van numerados (1, 2, 3) en un solo bloque. Correo del código:
  el código va en 6 casillas y su vigencia («Vence en 5 minutos · un solo uso») va dentro de la misma tarjeta. La nota
  de seguridad baja al pie en los dos.
- **Limpieza.** Ya no se muestra la dirección `…/acceso/activar` («si el botón no funciona…»): el botón lleva el
  enlace. La versión de solo texto sí la conserva, porque ahí es la única forma de llegar. Dice «tu correo» en lugar de
  «correo institucional».

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/correo.py` | `CorreoSigd` y `enviar_correo`: texto + HTML con el escudo adjunto en línea; pasos de la activación |
| `backend/apps/identidad/servicios.py` | Envía con `enviar_correo` en lugar de `send_mail` |
| `backend/apps/identidad/templates/identidad/*.html` | Diseño nuevo de la base, la invitación y el código |
| `backend/apps/identidad/correo_recursos/escudo-unistmo.png` | **Nuevo.** Escudo reducido para el correo |
| `backend/apps/identidad/tests/test_correos.py` | **Nuevo.** Escudo en línea, sin dirección visible, código en casillas |
| `backend/apps/identidad/tests/` | Los simulacros de fallo de correo ahora apuntan a `enviar_correo` |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(268 pruebas). En el sistema: da de alta una cuenta con tu correo y luego pide el código en «Activar mi cuenta».

## 2026-12-07 · Usuarios: si la lista no cargó, lo vuelve a intentar

Rama `fix/usuarios-reintento-lista`. Si Usuarios se abre mientras el servidor se reinicia, sale «No se pudieron cargar
las cuentas.» y se quedaba así hasta recargar la página: los reintentos (al entrar a Usuarios o al volver a la pestaña
del navegador) solo ocurrían si la lista ya había cargado antes. Ahora también reintenta después de un error. El aviso
de error se muestra una sola vez, no en cada reintento.

| Archivo | Cambio |
|---|---|
| `modulos/administracion/src/modules/admin/usuarios/controlador.js` | `alMostrar()` reintenta después de un error, sin repetir el aviso |
| `modulos/administracion/tests/usuarios-sigd.spec.mjs` | La prueba «si la lista no carga» ahora revisa el reintento |
| `frontend/public/modulos/administracion/administracion.js` | Recompilado con `npm run build:sigd` |

**Cómo se prueba:** `cd modulos/administracion && npm test` (53 pruebas). En el navegador: con Usuarios abierto, corre
`docker compose restart backend` y recarga la página de inmediato; sale el error. Espera unos segundos, cambia a otra
pestaña y regresa: la lista aparece sola.

## 2026-12-07 · Usuarios: un Jefe de carrera por carrera, y el jefe también es docente

Rama `administracion/jefe-por-carrera`. Dos decisiones de negocio tomadas hoy:

- **Un solo Jefe de carrera activo por carrera.** Al dar de alta o editar una cuenta para hacerla jefe de una carrera
  que ya tiene jefe, sale «Esta carrera ya tiene un jefe de carrera activo. Cambia o da de baja a la jefatura actual
  primero.» Lo mismo al reactivar a un jefe si su carrera ya tiene otro. Un jefe dado de baja libera la carrera, y el
  jefe actual puede seguir editando sus datos.
- **El Jefe de carrera también es docente.** En el alta se elige un solo rol, pero al entrar al sistema el jefe recibe
  también lo de Docente («Mi plan», «Mi informe»). Antes, un jefe dado de alta desde Administración no veía esas
  pantallas (Luis del demo sí, porque tiene los dos roles guardados).
- El número de empleado se queda como estaba: distingue `01` de `1` y acepta hasta 20 dígitos, porque el formato de
  la universidad puede cambiar. El correo se limitará al dominio institucional al pasar a producción.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/dominio_usuarios.py` | Mensaje `MSJ_JEFE_UNICO` y `ROLES_INCLUIDOS` (Jefe de carrera → Docente) |
| `backend/apps/identidad/repositorios.py` | `hay_jefe_activo_en_carrera` en el contrato, en Django y en memoria |
| `backend/apps/identidad/servicios.py` | La regla en el alta y en la edición; la sesión agrega los roles incluidos |
| `backend/apps/identidad/tests/` | Pruebas de alta, edición, reactivación, repositorio y sesión |
| `docs/USUARIOS_CONTRATO.md` | Las dos reglas nuevas |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(265 pruebas). En el navegador: da de alta un Jefe de carrera de Ingeniería Industrial (Tehuantepec), la carrera de
Luis López: sale el aviso. Con otra carrera sí se guarda, y al activar esa cuenta y entrar ve «Mi plan» y «Mi informe».

## 2026-12-07 · Usuarios: alta y edición revisadas (apellido obligatorio, nombres y correo, «Sin activar»)

Rama `administracion/alta-revisada`. Al dar de alta una cuenta había campos sin asterisco que sí importan y datos que
se aceptaban aunque estuvieran mal. Ahora el navegador y Django revisan lo mismo, en el mismo orden:

- **Primer apellido obligatorio** (con asterisco). El segundo sigue siendo opcional. Las cuentas antiguas que no tenían
  apellido (p. ej. «Vicerrectoría») se pueden seguir editando sin pedírselo.
- **Nombre y apellidos solo con letras** (acentos y ñ incluidos), espacios, guiones y apóstrofos. Ya no se acepta un
  nombre de puros espacios ni con números; los espacios de más se quitan al guardar.
- **Correo con formato válido**, con un mensaje claro: «Escribe un correo válido, por ejemplo nombre@unistmo.edu.mx».
- **Campus para Docente y Jefe de carrera.** La lista empieza en «Seleccionar campus» en lugar de «Institucional», que
  no aplica a esos roles. Con los demás roles sigue diciendo «Institucional (servicios centrales)».
- **«Sin activar» ya no parece un campo.** En «Editar usuario», el estado de una cuenta sin activar se ve como etiqueta
  (igual que en la lista), no como un cuadro de texto que se pudiera borrar.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/servicios.py`, `dominio_usuarios.py` | Reglas de nombres, apellidos y correo en el alta y la edición, con sus mensajes |
| `backend/apps/identidad/api/serializers.py` | Nombre y correo vacíos o mal escritos llegan al servicio para responder con el mensaje claro (422) |
| `backend/apps/identidad/tests/` | Pruebas de las reglas nuevas; las que daban de alta sin apellido ahora lo llevan |
| `modulos/administracion/src/modules/admin/usuarios/modelo.js` | Las mismas revisiones antes de enviar |
| `modulos/administracion/src/modules/admin/usuarios/vista-dialogos.js` | Asterisco en primer apellido, «Seleccionar campus» y la etiqueta «Sin activar» |
| `modulos/administracion/tests/usuarios-sigd.spec.mjs` | Pruebas de todo lo anterior; dos avisos que dependen del servidor ahora esperan a que aparezcan |
| `frontend/public/modulos/administracion/administracion.js` | Recompilado con `npm run build:sigd` |
| `docs/USUARIOS_CONTRATO.md` | Reglas y orden de revisiones actualizados |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(253 pruebas); Administración `cd modulos/administracion && npm test` (53 pruebas). En el navegador: Administración →
Usuarios → «Nuevo usuario»: intenta guardar sin primer apellido, con «Elena2» o con «elena@unistmo»; cada caso muestra
su aviso. Edita a Diana Cruz (sin activar): su estado aparece como etiqueta.

## 2026-12-07 · Activación: el código vence con el contador y el estado de las cuentas se ve bien

Rama `login/codigo-y-estados`. Tres reglas que fallaban al probar la activación con correos reales:

- **El código vence cuando termina el contador.** Antes el código duraba 15 minutos, pero el contador de la pantalla
  era otro: la espera de 60 s para pedir uno nuevo. Al terminar el contador, el código viejo seguía sirviendo. Ahora el
  código dura **5 minutos**, la pantalla dice «El código vence en 4:59» y, al llegar a cero, el código **ya no sirve**
  y aparece «Reenviar código». El código nuevo reemplaza al anterior. Aplica también a «Recuperar contraseña».
- **La lista de Usuarios se actualiza sola.** Se pedía al servidor una sola vez, al abrir Administración: si la persona
  activaba su cuenta con la pantalla abierta, seguía saliendo «Sin activar». Ahora se vuelve a pedir al entrar a
  Usuarios y al regresar a la pestaña del navegador.
- **Una cuenta sin activar no se cambia a Activo o Inactivo.** «Editar usuario» muestra «Sin activar» sin poder
  elegirlo, con la nota «Pasará a «Activo» cuando la persona active su cuenta». Django también lo rechaza.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/dominio_acceso.py` | El código dura 5 min y se puede pedir otro justo cuando vence |
| `backend/apps/identidad/servicios.py`, `dominio_usuarios.py` | Regla: una cuenta sin activar no cambia de estado a mano |
| `backend/apps/identidad/tests/` | Pruebas de las dos reglas; las de tiempos, con 5 min |
| `frontend/src/app/features/acceso/crear-contrasena.page.*` | «El código vence en m:ss»; al vencer, «Reenviar código». Prueba nueva |
| `frontend/src/app/features/acceso/comun/estado-desafio.ts`, `core/sesion/sesion.repository.ts` | Mismos tiempos en Recuperar y en el modo demo |
| `modulos/administracion/src/modules/admin/` (`app.js`, `usuarios/`) | Recarga de la lista y estado de solo lectura; pruebas en `usuarios-sigd.spec.mjs` |
| `frontend/public/modulos/administracion/administracion.js` | Recompilado con `npm run build:sigd` |
| `docs/LOGIN_CONTRATO.md`, `docs/USUARIOS_CONTRATO.md`, `docs/PROBAR.md` | Las reglas nuevas |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(244), `cd frontend && npm test` (138) y `cd modulos/administracion && npm test` (53). A mano: dar de alta a alguien,
pedir el código en «Activar mi cuenta», esperar los 5 minutos y ver que el código ya no sirve; con Usuarios abierto en
otra pestaña, activar la cuenta y regresar: la cuenta aparece «Activo».

## 2026-12-07 · El Informe de Actividades llega a `main`

Rama `informe/integracion`. Une la rama `informe/frontend` (el trabajo del Informe, descrito más abajo en
«Informe de Actividades, etapa 1») con `main`, para que cualquiera que baje `main` vea las pantallas del Informe
en lugar de «pendiente».

- **Unión.** Solo chocaban los archivos del grafo (`graphify-out/`); se tomó la versión de `main` y se regeneró.
- **Corrección.** Las pantallas pedían sus datos a `/api/informe/...`, que todavía no existe en Django, y se
  quedaban vacías. Mientras no exista esa API, el módulo usa siempre sus **datos de ejemplo** (en memoria), aunque
  el resto del SIGD use Django. Cuando la API exista se regresa a `proveerRepositorio(...)`.
- **Qué se ve.** Ana (docente): Panel de control, Mi informe y la vista previa. Luis (jefe de carrera): además,
  Revisión de informes. Los datos son de ejemplo y no se guardan en la base de datos.

| Archivo | Cambio |
|---|---|
| `frontend/src/app/features/informe-actividades/` | Llega de la rama `informe/frontend` |
| `frontend/src/app/features/informe-actividades/informe-actividades.routes.ts` | Usa siempre el repositorio en memoria |
| `graphify-out/` | Grafo regenerado |

**Cómo se prueba:** `cd frontend && npm test` y `npm run build`. En el navegador, entrar como
`ana.ramirez@unistmo.example` o `luis.lopez@unistmo.example` (`Unistmo#2026`) y cambiar a Informe en la barra
superior.

## 2026-12-07 · Vicerrectoría / Reportes: las cinco pantallas con el padrón real

Rama `reportes/dashboard`. El módulo de Vicerrectoría deja de mostrar «pendiente»: sus cinco pantallas (Vista
General y KPIs, Estadísticas de Reprobación, Búsqueda e Informes, Investigación y SNII, Histórico y Comparativas) y el
expediente de cada docente ya funcionan dentro del SIGD, con el diseño del prototipo.

- **Datos mixtos.** Los docentes, su campus, carrera, categoría e ingreso, los campus con sus carreras y los periodos
  salen de Django (`GET /api/reportes/padron/`). Las horas del plan, el semáforo, la reprobación, el SNII y la
  evaluación todavía no existen en el sistema, así que se **simulan** a partir del número de empleado (siempre las
  mismas cifras). El tablero lo dice junto a los filtros. Detalle en `docs/REPORTES_CONTRATO.md`.
- **Cifras calculadas.** Lo que en el prototipo era texto fijo (padrón activo, balance planeado vs. realizado,
  alertas críticas, casos extraordinarios, semáforo del padrón, perfil deseable, miembros SNII, monitor de
  incidencias, lista de carreras del filtro) ahora se calcula con los datos.
- **Menú y URL sincronizados.** Los enlaces internos («Ver estadísticas completas», «Ver padrón») cambian la URL y el
  menú lateral marca la pantalla correcta. Filtros, vistas guardadas y columnas se conservan al moverse por el menú.
- **Roles.** El módulo es de Vicerrectoría y áreas centrales: el **Jefe de carrera ya no entra** (antes `MODULOS_POR_ROL`
  le daba Reportes). Secretaría no ve Investigación ni Histórico; Rectoría y Representante no ven el botón de auditar.

| Archivo | Cambio |
|---|---|
| `backend/apps/reportes/repositorios.py`, `servicios.py`, `api/` | **Nuevo.** Padrón (Django y memoria), servicio y `GET padron/` con permiso del módulo |
| `backend/apps/reportes/tests/test_padron.py` | **Nuevo.** Reglas del servicio en memoria y API con las cuentas demo |
| `frontend/src/app/features/reportes/integracion/` | **Nuevo.** Componente que monta el tablero y motor del prototipo (`motor/`: lógica, plantilla, estilos e íconos) |
| `frontend/src/app/features/reportes/data-access/` | **Nuevo.** Repositorio (contrato, Http, Memoria), simulación y datos del prototipo |
| `frontend/src/app/features/reportes/models/vicerrectoria.model.ts` | **Nuevo.** Tipos del tablero y de la API |
| `frontend/src/app/features/reportes/reportes.routes.ts` | Las cinco rutas usan el tablero en lugar de «pendiente» |
| `docs/REPORTES_CONTRATO.md` | **Nuevo.** API y tabla de qué es real y qué es simulación |

**Cómo se prueba.**

1. Backend con datos demo (`python manage.py migrate` y `python manage.py sembrar_demo`) y frontend con `npm start`.
2. Entrar con `vicerrectoria@unistmo.example` / `Unistmo#2026`: abre directo en Vista General.
3. Revisar que el padrón diga 4 docentes (Ana, Luis, Coordinación y Diana) y que los filtros de campus y carrera sean
   los del catálogo real. En Búsqueda, «Auditar Informe» abre el expediente con sus cuatro pestañas.
4. Sin backend: `npm run start:demo` muestra los cuatro docentes del prototipo.
5. Pruebas: backend `apps.reportes` (7) y frontend `simulacion.spec.ts` y `modulo-vicerrectoria.spec.ts` (14).

## 2026-12-06 · Usuarios completo: campus, carrera, categoría, estados e historial

Rama `administracion/usuarios-completo` (va después del PR #13). La sección Usuarios de Administración queda
terminada: al dar de alta o editar a una persona se registran **todos** sus datos, y cada cambio queda guardado con
fecha, motivo y quién lo hizo.

- **Dónde se guarda.** Django crea las tablas del modelo Chen V2 con los mismos nombres: campus y carreras
  (`estructura`), categoría, ficha docente y adscripción (`docentes`) y la bitácora (`bitacora`). Las listas de campus,
  carreras y categorías vienen cargadas; editarlas será la pantalla de Catálogos.
- **Alta.** Además de nombre, correo y rol: **campus** («Institucional» para áreas centrales) y, para Docente y Jefe
  de carrera, **categoría** y **carrera** (solo las que se ofrecen en ese campus). Hay 8 roles; los nuevos son
  Secretaría de Rectoría y Secretaría de Vicerrectoría, que ven Reportes.
- **Estados.** Sin activar (recién dada de alta), Activo e Inactivo. El alta no pide estado. Dar de baja o reactivar
  pide un **motivo**, y la baja pide confirmación. Nadie puede darse de baja a sí mismo. La baja no borra nada.
- **Movimientos.** Cambiar rol, campus, carrera o categoría pide **fecha efectiva** (hoy o antes) y **motivo**. Lo
  anterior se cierra el día previo, así queda el historial.
- **Historiales.** Al editar se ven cuatro: roles, carreras, categorías y estados, cada uno con sus fechas y motivo.
- **Lista.** Muestra el campus de cada persona y el filtro de estado tiene «Sin activar».
- **Datos demo.** Ana, Luis, Coordinación y Diana ya tienen campus, carrera y categoría.

| Archivo | Cambio |
|---|---|
| `backend/apps/estructura/`, `docentes/`, `bitacora/` | Modelos con los nombres de Chen V2, migraciones con los datos iniciales, repositorios (Django y memoria) y pruebas |
| `backend/apps/identidad/ficha.py` | **Nuevo.** Revisa campus → carrera → categoría |
| `backend/apps/identidad/servicios.py`, `repositorios.py`, `dominio_usuarios.py` | Alta con ficha y bitácora; edición con movimientos y estados; lista, detalle con historial y opciones |
| `backend/apps/identidad/api/` | `GET usuarios/<id>/`, `GET usuarios/opciones/`; `POST` y `PATCH` con la ficha, `fecha_efectiva` y `motivo` |
| `backend/apps/identidad/migrations/0008`, `0009` | Campus y carrera en las asignaciones de rol; roles de las secretarías |
| `backend/apps/identidad/management/commands/sembrar_demo.py` | Ficha de las cuentas demo |
| `backend/apps/identidad/tests/` | **Nuevos** `test_alta_completa.py`, `test_movimientos.py`, `test_historial.py`, `ficha_de_prueba.py`; ajustes en los demás |
| `modulos/administracion/src/modules/admin/repositorio/cuentas-http.js` | Ficha, opciones, detalle, 8 roles |
| `modulos/administracion/src/modules/admin/usuarios/` | Diálogo completo, reglas locales, confirmación de baja, filtro «Sin activar» |
| `modulos/administracion/tests/cuentas-http.spec.mjs`, `usuarios-sigd.spec.mjs` | Pruebas de todo lo anterior |
| `frontend/public/modulos/administracion/administracion.js` | Recompilado con `npm run build:sigd` |
| `docs/USUARIOS_CONTRATO.md` | Sección «Versión completa» |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(234 pruebas); módulo `cd modulos/administracion && npm test`. A mano: `python manage.py migrate` y
`python manage.py sembrar_demo`, entra como `administracion@unistmo.example` (`Unistmo#2026`) y ve a Usuarios.
Pulsa «Nuevo usuario», elige Docente y el campus Ixtepec: la carrera solo ofrece las de Ixtepec. En el lápiz de Luis
López cambia la categoría: aparecen fecha y motivo. Cambia el estado a «Inactivo»: pide motivo y confirmación.

**Pendiente:** importar por CSV (otro PR) y el PR de `sigd-postgres` para que deje de crear estas tablas.

**Correcciones tras probarlo a mano:** el diálogo de usuario (y cualquier diálogo del módulo) ya se desplaza cuando no
cabe en la pantalla; antes «Estado» quedaba cortado. La lista dice «Sin activar» en vez de «Activo · sin activar», los
historiales dicen «1 movimiento» y «Rol institucional» lleva el asterisco de obligatorio.

**Auditoría del módulo Administración (datos que se contradecían):** las tarjetas de Usuarios y «Usuarios activos» de
Inicio ya no cuentan las cuentas sin activar; un docente sin campus dice «Sin adscripción» en vez de «Institucional»;
y una ventana de captura cuyo cierre ya pasó se muestra «Cerrado» (o «Programado» si aún no empieza) aunque esté
guardada como «Abierto».

---

## 2026-12-06 · Editar y dar de baja usuarios desde Administración

Rama `administracion/usuarios-editar-baja`. En la pantalla de Usuarios del SIGD, el **lápiz** ya no dice «todavía no
está conectada»: abre «Editar usuario» con los datos de la cuenta y un campo nuevo, **Estado** (Activo / Inactivo).
Al guardar, los cambios van a Django con `PATCH /api/identidad/usuarios/<id>/`.

- **Dar de baja = poner «Inactivo».** La cuenta no se borra: se quedan sus datos y su historial de roles, pero la
  persona ya no puede entrar. Para reactivarla se vuelve a poner «Activo».
- **Cambiar el rol** cierra el rol anterior con fecha de ayer y el nuevo empieza hoy, así queda el historial. Si la
  cuenta ya tiene ese rol, sus roles no se tocan (una cuenta con varios roles no pierde los demás al guardar).
- **Administración general:** sigue habiendo una sola cuenta activa con ese rol, y ahora además **no se puede quedar
  sin ninguna**: a la única administración activa no se le puede quitar el rol ni dar de baja («Debe mantenerse una
  cuenta de administración general activa.»).
- **Corregir el correo de una cuenta sin activar** le vuelve a mandar el aviso «Tu cuenta está lista» al correo nuevo.
- Número y correo siguen sin repetirse, pero una cuenta puede conservar los suyos.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/dominio_usuarios.py` | Mensaje `MSJ_ADMINISTRACION_REQUERIDA` |
| `backend/apps/identidad/repositorios.py` | `actualizar(usuario, rol_nuevo, fecha)` y `hay_cuenta_activa_con_rol(..., excluir=)`, en Django y en memoria (la de memoria ahora guarda el fin de cada rol) |
| `backend/apps/identidad/servicios.py` | `ServicioUsuarios.editar` y `Edicion` |
| `backend/apps/identidad/api/serializers.py`, `views.py`, `urls.py` | `EdicionUsuarioSerializer`, `UsuarioDetalleView`, ruta `usuarios/<id>/` |
| `backend/apps/identidad/tests/` | **Nuevo** `test_editar_usuarios.py` (20 pruebas); más pruebas en `test_api_usuarios.py` y `test_repositorio_usuarios.py` |
| `modulos/administracion/src/modules/admin/repositorio/cuentas-http.js` | `editar(id, f)` con `PATCH`; la cuenta trae nombres y apellidos por separado |
| `modulos/administracion/src/modules/admin/usuarios/modelo.js`, `controlador.js`, `vista-dialogos.js`, `app.js` | Diálogo «Editar usuario», revisión local (`revisarEdicion`) y guardado |
| `modulos/administracion/tests/cuentas-http.spec.mjs`, `usuarios-sigd.spec.mjs` | Pruebas de la edición |
| `frontend/public/modulos/administracion/administracion.js` | Recompilado con `npm run build:sigd` |
| `docs/USUARIOS_CONTRATO.md` | Sección «Editar y dar de baja» |

**Cómo se prueba:** backend `docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test`
(169 pruebas); módulo `cd modulos/administracion && npm test`. A mano: entra como `administracion@unistmo.example`
(`Unistmo#2026`), ve a Usuarios, pulsa el lápiz de Luis López, cambia «Estado» a «Inactivo» y guarda: la fila dice
«Inactivo» y Luis ya no puede iniciar sesión. Vuelve a ponerlo «Activo» y puede entrar otra vez.

---

## 2026-12-06 · Se entra directo al módulo: adiós a «Elija un módulo»

Rama `login/entrada-directa-modulo` (va después del PR #11). Al iniciar sesión, quien tenía más de un módulo
(por ejemplo Ana, docente: Plan e Informe) pasaba por una pantalla intermedia, «Elija un módulo». Esa pantalla ya
no existe: **se entra directo al primer módulo del perfil**, en el orden del registro (Administración, Plan,
Informe, Reportes). Los demás módulos se cambian desde la barra superior, que ya tenía esos botones.

- Ana entra a Plan; Coordinación (los 4 módulos) entra a Administración; Vicerrectoría, a Reportes como antes.
- Si alguien escribe a mano un módulo que no le toca (o la dirección vieja `/modulos`), regresa a su primer módulo.
- **Cuenta sin módulos** (sin roles vigentes): antes veía el selector vacío; ahora no queda dentro. Al iniciar
  sesión se cierra la sesión y el acceso muestra «Tu cuenta no tiene módulos asignados…». Si recarga con una
  sesión así, se le trata como invitado (sin redirigir en ciclo).
- Los estilos `.picker` siguen en `styles/marco.css` porque ese archivo es copia fiel del prototipo y no se edita;
  ya nada los usa. La versión Node (`public/index.html`) tiene su propio selector y no se toca (convive aparte).

| Archivo | Cambio |
|---|---|
| `frontend/src/app/core/sesion/sesion.service.ts` | `rutaInicial()` va al primer módulo; cuenta sin módulos: se cierra la sesión (`sin_modulos`) |
| `frontend/src/app/app.routes.ts` | Sin la ruta `/modulos` |
| `frontend/src/app/layout/selector-modulo/selector-modulo.ts` | Borrado |
| `frontend/src/app/core/sesion/sesion.service.spec.ts`, `sesion.guards.spec.ts` | 3 pruebas nuevas y 2 ajustadas |
| `frontend/src/app/layout/marca/marca.ts` | Comentario |
| `CLAUDE.md`, `README.md`, `docs/ARQUITECTURA.md`, `docs/PROBAR.md` | Sin menciones al selector |

**Cómo se prueba:** `cd frontend && npm test` (49 pruebas) y `npm run build`. A mano: entra con
`ana.ramirez@unistmo.example` (`Unistmo#2026`): debes llegar directo a Plan, y en la barra superior cambiar a Informe.

---

## 2026-12-06 · Activación por correo: trabajo del PR #9 sobre la pantalla de usuarios, con correcciones

Rama `login/activacion-correo`. Toma el trabajo de Andréz Talin (PR #9, `feature/activacion-gmail-smtp`: SMTP por
`.env`, correo HTML, `run-local.ps1`, guía local; sus entradas siguen abajo) y lo pone encima de la pantalla de
usuarios (PR #10). Al revisarlo se encontraron cuatro cosas, y se corrigen aquí:

- **«Activar mi cuenta» dejaba saber qué cuentas estaban pendientes y permitía bloquearlas.** Si ya había un código
  vigente, la pantalla devolvía ese mismo desafío, con sus fechas de cuando se creó. Un correo que no existe recibe
  fechas nuevas, así que se notaba la diferencia; y con el id del desafío, un extraño podía gastar los 3 intentos
  del código que le llegó a la persona. Ahora **cada solicitud crea un desafío nuevo** (como antes del PR #9).
- **El alta ya no manda un código, manda un aviso.** Mandar el código al dar de alta solo funcionaba gracias a la
  reutilización anterior. Ahora llega «SIGD · Tu cuenta está lista», con el enlace a «Activar mi cuenta» y **sin
  código**; el código llega cuando la persona lo pide en esa pantalla. Son dos correos, pero ninguno se puede usar
  en contra de nadie. El enlace sale de `SIGD_URL_FRONTEND` (por defecto `http://localhost:4200`).
- **El alta pasa por la pantalla que ya existía.** El PR #9 hacía el `POST` desde Angular, con el nombre en un solo
  campo y los apellidos vacíos. Se quedó el adaptador del módulo (`cuentas-http.js`, PR #10); la respuesta 201 trae
  `invitacion_enviada` (en lugar de la cabecera `X-Activation-Email-Sent`) y la pantalla avisa si el correo no salió.
- **Si el servidor de correo falla**, «Activar mi cuenta» y «Reenviar» responden 503 `correo_no_enviado` con un
  mensaje claro (antes, error 500 genérico). El desafío se cierra, como ya hacía el PR #9.

Además: el correo HTML se separó en una base común (`correo_base.html`) para el código y la invitación; se quitó
`backend/preparar_demo_activacion.py`, que cambiaba el correo de la cuenta demo 301 por el de quien envía (ya no
hace falta: se da de alta una cuenta propia); y `PROBAR.md` explica cómo usar Gmail también con Docker.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/servicios.py` | `solicitar_activacion` sin reutilizar; `_enviar` responde `CorreoNoEnviado`; **nuevo** `ServicioUsuarios.invitar` |
| `backend/apps/identidad/dominio_acceso.py` | **Nuevo** `CorreoNoEnviado` (503) |
| `backend/apps/identidad/repositorios.py` | Se quitó `buscar_ultimo_abierto` (ya no se usa) |
| `backend/apps/identidad/correo.py`, `templates/identidad/` | **Nuevos** `redactar_invitacion`, `correo_base.html`, `invitacion.html`; el del código extiende la base |
| `backend/apps/identidad/api/views.py` | El alta llama a `invitar` y responde `invitacion_enviada` |
| `backend/config/settings/base.py`, `.env.example` | `SIGD_URL_FRONTEND`; comentarios de Gmail con Docker |
| `backend/run-local.ps1`; **borrado** `backend/preparar_demo_activacion.py` | Ya no cambia la cuenta demo |
| `modulos/administracion/src/.../cuentas-http.js`, `usuarios/controlador.js`, `app.js` | Lee `invitacion_enviada` y avisa; texto de ayuda del alta |
| `frontend/public/modulos/administracion/administracion.js` | Compilado nuevo (`npm run build:sigd`) |
| `docs/LOGIN_CONTRATO.md`, `docs/USUARIOS_CONTRATO.md`, `docs/PROBAR.md`, `docs/GUIA_LOCAL_SIGD.html` y `.pdf` | Flujo de dos correos, `correo_no_enviado`, Gmail con Docker |

**Cómo se prueba:**
- Backend: **135/135** contra PostgreSQL (eran 125). Las 10 nuevas fallaron antes del cambio; entre ellas, que dos
  solicitudes den desafíos distintos y que la respuesta con un código pendiente sea igual a la de un correo que no
  existe.
- Módulo de Administración: `npm test` (44 pruebas; dos de ellas revisan ahora el aviso de invitación). Sabotaje: si el controlador muestra siempre el aviso de éxito,
  `usuarios-sigd.spec.mjs` falla.
- A mano: Gmail en `.env` (`PROBAR.md`), dar de alta una cuenta propia, recibir el aviso, pedir el código en
  «Activar mi cuenta» y entrar.

---

## 2026-12-06 - Guía local sin Docker y verificación previa a push

Se actualizaron las instrucciones para que una persona nueva levante el SIGD en Windows sin Docker, con SQLite,
el script `backend/run-local.ps1` y Gmail SMTP. Se aclaró que el código llega al destinatario y que la cuenta demo
301 usa la dirección remitente. También se alinearon el README y los comentarios de `.env.example` con el flujo real.

| Archivo | Cambio |
|---|---|
| `docs/PROBAR.md` | Pasos de instalación, `.env`, Python, Node, arranque de ambos servidores y prueba de alta/activación sin Docker |
| `README.md` | Aclara que sin Docker el código se envía por Gmail SMTP al correo destinatario |
| `.env.example` | Diferencia la configuración Gmail de `run-local.ps1`, el backend manual y Mailpit |

Verificación: 115 pruebas backend, 46 pruebas Angular y 33 pruebas Node pasaron; 2 Node se omitieron por proveedor
externo. `makemigrations --check --dry-run` no detectó cambios y `npm run build:sigd` reprodujo el bundle sin
diferencias. La suite Playwright de Administración no finalizó en este entorno local; no se considera aprobada.
`.env` y `backend/db.sqlite3` están ignorados por Git. No se hizo commit ni push.

---

## 2026-12-05 - Alta administrativa conectada a Django y activación por correo

El formulario «Nuevo usuario» integrado con SIGD guarda la cuenta mediante `POST /api/identidad/usuarios/`.
Al completarse el alta, Django intenta enviar el código de activación con el servicio de correo existente. La
cuenta permanece sin contraseña utilizable y la persona debe entrar a «Activar cuenta» para validar el código y
crear su contraseña. Esa pantalla reutiliza el desafío vigente y no invalida el primer correo. Si SMTP falla,
el desafío fallido se invalida, el alta se conserva y la persona puede solicitar otro código.
El módulo Vite independiente conserva su comportamiento local. La integración solo cubre altas: edición, bajas,
importación CSV y los demás datos del módulo aún no se persisten en Django. Los roles institucionales sin una
equivalencia definida en el backend se rechazan explícitamente.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/api/views.py` | Emite activación al completar el alta; informa el resultado SMTP en `X-Activation-Email-Sent` sin cambiar el JSON ni revertir el registro |
| `backend/apps/identidad/servicios.py`, `repositorios.py` | Reutiliza el desafío vigente y descarta desafíos cuyo envío SMTP falló |
| `frontend/src/app/features/administracion/integracion/modulo-administracion.ts` | Conecta el alta con Django por `HttpClient`, conservando sesión y CSRF |
| `modulos/administracion/src/modules/admin/` | Permite al host inyectar la integración y guarda localmente solo tras el alta en backend |
| `frontend/public/modulos/administracion/administracion.js` | Bundle integrado actualizado |
| `docs/USUARIOS_CONTRATO.md` | Documenta activación, respuesta SMTP y equivalencias pendientes |

Verificación: `npm run build:sigd` y `npm run build` completaron correctamente. No se ejecutaron pruebas.
---

## 2026-12-05 - Activacion de cuentas por Gmail SMTP

La pantalla "Activar cuenta" y sus endpoints ya implementaban el envio y la validacion del codigo. Se dejo Docker Compose
configurable para enviar esos mensajes por Gmail SMTP con credenciales del `.env`; Mailpit sigue siendo el valor local
predeterminado. El correo ingresado debe ser el mismo que Administracion registro en la cuenta SIGD.

| Archivo | Cambio |
|---|---|
| `docker-compose.yml`, `.env.example` | Variables SMTP configurables; Mailpit se conserva por defecto |
| `backend/run-local.ps1`, `backend/preparar_demo_activacion.py` | Carga la configuracion local y prepara la cuenta demo con el correo Gmail remitente |
| `backend/apps/identidad/correo.py`, `backend/apps/identidad/templates/identidad/codigo_verificacion.html` | Correo HTML de marca con alternativa de texto plano |
| `backend/apps/identidad/servicios.py` | Envia el mensaje multipart de texto y HTML |
| `docs/LOGIN_CONTRATO.md` | Instrucciones de configuracion Gmail SMTP para activacion y recuperacion |

Se corrigio la carga de contrasenas de aplicacion con espacios, se valido el login SMTP con Gmail y se confirmo la entrega del codigo desde el frontend local. El backend necesita permiso de red saliente hacia Gmail SMTP.
---

## 2026-12-04 · Pantalla de usuarios: correcciones tras revisar la arquitectura

Una revisión del módulo Administración contra su ADR-006 (repositorio + MVC) encontró tres deslices en la pantalla de usuarios conectada a Django. Se corrigen antes de seguir:

- **El controlador ya no habla con el servidor.** Antes, `usuarios/controlador.js` llamaba directo al adaptador HTTP y tomaba la lista de roles de `repositorio/`, y eso rompe la regla Controlador → Modelo → Repositorio. Ahora el modelo recibe el adaptador y ofrece `cargarDelServidor()`, `darDeAltaEnServidor(f)`, `rolesDelAlta()` y `enSigd`. Es un cambio de orden interno: la pantalla hace exactamente lo mismo (las 44 pruebas pasaron sin tocarlas).
- **Cada cuenta se identifica por su UUID de Django**, no por su posición en la lista. Con la posición, en cuanto exista «editar» se podría editar la cuenta equivocada si la lista cambia de orden. La vista ya no convierte el id a número, y el modelo lo compara como texto (en modo local los ids numéricos siguen funcionando).
- **El texto de ayuda del diálogo de alta dice la verdad.** En modo SIGD decía «Los cambios se registran en el historial de la cuenta», y eso todavía no pasa. Ahora dice que la cuenta se crea sin contraseña y que la persona la activa con «Activar mi cuenta». En modo local no cambia.

**Archivos:** `modulos/administracion/src/modules/admin/usuarios/` (`controlador.js`, `modelo.js`, `index.js`, `vista.js`), `repositorio/cuentas-http.js`, `app.js`, pruebas `cuentas-http.spec.mjs` y `usuarios-sigd.spec.mjs`, el bundle `frontend/public/modulos/administracion/administracion.js`, `docs/USUARIOS_CONTRATO.md` (tabla de traducción) y el historial del módulo.

**Cómo se prueba:** `cd modulos/administracion && npm test` (44 pruebas). Las pruebas nuevas fallaron antes del cambio. Sabotaje: si la vista vuelve a convertir el id a número, el lápiz deja de encontrar la cuenta y la prueba falla.

**Sigue pendiente:** el alta en modo SIGD todavía **no deja registro en la bitácora**. La app `bitacora` de Django está vacía; se hará en su propio paso.

---

## 2026-12-04 · Pantalla de usuarios conectada a Django

Rama `administracion/usuarios-pantalla` (sale de `administracion/usuarios-api`). La pantalla «Usuarios y permisos»
del módulo de Administración ya **no guarda las cuentas en el navegador**: dentro del SIGD las lee de Django y las da
de alta en Django. Detalle y decisiones en [`docs/USUARIOS_CONTRATO.md`](USUARIOS_CONTRATO.md), sección «Pantalla de
usuarios conectada a la API».

**Qué cambia para quien administra (dentro del SIGD):**
- La tabla muestra las **cuentas reales** (las mismas con las que se inicia sesión), con «sin activar» bajo el estado
  si la persona todavía no crea su contraseña. Antes mostraba 11 cuentas de ejemplo que solo existían en el navegador.
- «Nuevo usuario» pide **nombres y apellidos por separado**, ofrece solo los 5 roles que existen en Django (Docente,
  Jefe de carrera, Rectoría, Vicerrectoría, Administrador general) y **guarda en Django**. La persona activa su cuenta
  con «Activar mi cuenta», como cualquier otra.
- Editar (lápiz) e «Importar» avisan que todavía no están conectados al servidor, en lugar de guardar en el
  navegador cosas que Django no conoce.
- Lo demás del módulo (catálogos, solicitudes, periodos, permisos, bitácora) sigue en el navegador por ahora.

**Qué se hizo, por pasos (un commit cada uno):**
1. **API de lista:** `GET /api/identidad/usuarios/`, todas las cuentas por apellidos con sus roles vigentes, en dos
   consultas sin importar cuántas cuentas haya.
2. **Contrato** de la pantalla, con las decisiones aprobadas: nombre en tres campos, etiquetas sin código fuera del
   alta, «sin activar» visible.
3. **Roles iniciales** (migración `0007_roles_iniciales`): la tabla `roles` trae los 7 de `MODULOS_POR_ROL` sin
   depender de `sembrar_demo`. Antes, en una base nueva, dar de alta con «Rectoría» respondía «rol inválido».
4. **Pruebas solo con PostgreSQL:** `config.settings.test` usa PostgreSQL (la base del sistema) y el CI levanta el suyo;
   se quitó `test_postgres.py`. Antes las pruebas corrían en SQLite, que esconde diferencias (así se escapó el correo
   con mayúsculas).
5. **Módulo de Administración:** un adaptador HTTP de cuentas (`repositorio/cuentas-http.js`) que solo se activa al
   compilar con `npm run build:sigd` (modo `sigd`); con `npm run dev` y `npm test` el módulo sigue con el navegador.
   Luego la pantalla conectada (lista, alta, avisos) sin cambiar el modo local.
6. **Saltos de línea LF** en `modulos/administracion` (`.gitattributes`): en Windows, `build:sigd` incrustaba `\r` en
   los CSS y el compilado no coincidía con el del CI.

| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/repositorios.py`, `servicios.py`, `api/views.py` | `listar_con_roles`, `ServicioUsuarios.listar`, `GET` en `UsuariosView` |
| `backend/apps/identidad/migrations/0007_roles_iniciales.py` | **Nuevo.** Crea los roles que falten, sin tocar los que existen |
| `backend/apps/identidad/tests/` | Pruebas del `GET` y **nuevo** `test_roles_iniciales.py`; las pruebas toman los roles de la tabla |
| `backend/config/settings/test.py`, `.github/workflows/ci.yml` | Pruebas solo con PostgreSQL; se quitó `test_postgres.py` |
| `modulos/administracion/src/config/fuente-datos.js`, `vite.integracion.config.mjs` | **Nuevo.** De dónde salen las cuentas, elegido al compilar |
| `modulos/administracion/src/modules/admin/repositorio/` | **Nuevos** `cuentas-http.js` y `almacen-sigd.js`; `usuarios.reemplazarTodas` |
| `modulos/administracion/src/modules/admin/usuarios/` y `app.js` | Lista, alta y avisos en modo SIGD |
| `modulos/administracion/tests/`, `playwright.config.mjs` | **Nuevos** `cuentas-http.spec.mjs` y `usuarios-sigd.spec.mjs`; segundo servidor en modo `sigd` (puerto 4202) |
| `modulos/administracion/.gitattributes` | Saltos LF en todo el módulo |
| `frontend/public/modulos/administracion/administracion.js` | Compilado nuevo (`npm run build:sigd`) |
| `docs/USUARIOS_CONTRATO.md`, `docs/PROBAR.md`, `CLAUDE.md` | Contrato de la pantalla, pruebas solo en PostgreSQL |

**Cómo se prueba:**
- Backend: **125/125** contra PostgreSQL (`docker compose run --rm --no-deps backend python manage.py test
  --settings=config.settings.test`).
- Módulo de Administración: **44/44** (`cd modulos/administracion && npm test`); las 41 anteriores sin regenerar
  referencias.
- A mano, con Docker: entrar como `administracion@unistmo.example`, ir a Usuarios (se ven las cuentas de Django y
  Diana «sin activar»), dar de alta a una persona con rol Rectoría, activarla con el código de Mailpit
  (http://localhost:8025) y entrar con ella (ve el módulo Reportes). Se probó así y la cuenta quedó en PostgreSQL con
  su rol `RECTORIA` desde hoy.

**Pendientes:** editar, dar de baja e importar no tienen API; adscripción, categoría y carrera tampoco (dependen de
`estructura` y `docentes`); las etiquetas «Secretaría de Rectoría», «Secretaría de Vicerrectoría» y «Representante de
distinciones» siguen sin código de rol. El diálogo de alta conserva el subtítulo del módulo «Los cambios se registran
en el historial de la cuenta», que en modo SIGD todavía no es cierto (no hay bitácora en el servidor).

---

## 2026-12-04 · Orden del repositorio: documentos al día y reglas de revisión

Una revisión del repositorio en GitHub encontró documentos que ya no describían lo implementado y que `main` no tiene protección. Este cambio solo toca documentos; no cambia código.

- **Avisos en los documentos del PR #2.** ADR-010, ADR-011, `REVISION_DJANGO.md` y `VALIDACION_INTEGRACION.md` ahora empiezan con un aviso: describen la identidad en Node y el Plan en iframe, y eso no quedó en `main`. Se conservan como antecedente; su texto no cambió. Los PDF de los ADR no llevan el aviso.
- **`DECISIONES.md`.** D6 ahora dice que Django usa solo PostgreSQL (también en pruebas). Se agregó D11, «quién es dueño de los usuarios», que sigue pendiente de ratificar con los autores de ADR-010.
- **`FLUJO_TRABAJO.md`.** Nueva sección «Revisión y protección de `main` (propuesta)»: nadie une su propio PR, solo con CI en verde, y qué debe activar el admin en GitHub para que se cumpla.
- **`.github/pull_request_template.md`** (nuevo). Cada PR nuevo abre con una lista corta: pruebas, reporte de cambios, grafo y quién revisa.

**Archivos:** `docs/adr/ADR-010_*.md`, `docs/adr/ADR-011_*.md`, `docs/REVISION_DJANGO.md`, `docs/VALIDACION_INTEGRACION.md`, `docs/DECISIONES.md`, `docs/FLUJO_TRABAJO.md`, `.github/pull_request_template.md` y este reporte.

**Cómo se prueba:** no hay código que probar. Al abrir un PR nuevo en GitHub, la descripción debe salir ya con la plantilla.

**Queda pendiente (lo tiene que hacer el admin del repositorio):** proteger `main`, borrar ramas al unir, corregir la descripción del repositorio (todavía dice «Node con SQLite, PostgreSQL o Firebase»), borrar las ramas ya unidas (`esqueleto-django-angular`, `integracion/plan-django-postgres`) y decidir si el repositorio sigue público.

---

## 2026-12-06 · Informe de Actividades, etapa 1: pantallas visibles (frontend)

Rama `informe/frontend`, un commit por pantalla. Las cinco pantallas del módulo Informe ya se ven como en el
prototipo v3, con los estilos del marco y los datos de ejemplo en memoria. Se cambió el orden de las etapas que
faltan (tabla en [`docs/INFORME_CONTRATO.md`](INFORME_CONTRATO.md)): 2 acciones del docente, 3 acciones de
Jefatura, 4 evidencias y PDF, 5 cierre.

**Qué se ve ahora:**
- **Panel del docente** («Panel de control» de Ana, Luis y Diana): periodo activo, fecha límite, estado,
  «Mis informes» con sus acciones y alertas. Funcionan Nuevo informe, Editar, Eliminar borrador y Consultar.
- **Editor** («Mi informe»): progreso, índice A–I, Anterior/Siguiente y pestañas por apartado. A calcula
  reprobados y porcentaje y pide justificación desde 30 %. B tiene proyectos, artículos y sus apartados. C–I se
  dibujan desde el catálogo. Las observaciones de Jefatura van en una columna al lado. Funcionan Guardar
  borrador, Guardar sección (con el mensaje de la regla si falta algo), Sin actividad, agregar y quitar cursos,
  registros, proyectos y artículos, y Marcar observaciones como atendidas.
- **Revisión del jefe** (`/informe/revision/:id`): las secciones en tablas de solo lectura, con la reprobación
  en rojo y la justificación. Se navega por secciones y se abre la vista previa.
- **Panel de Jefatura**: contadores, pendientes y revisados. Coordinación lo ve en «Panel de control» y Luis en
  «Revisión de informes». «Revisar» abre la revisión.
- **Vista previa**: hoja con escudo, datos generales, secciones A–I, evidencias anexas y firmas. Se puede imprimir.
- Lo que llega después muestra el aviso «Disponible en la etapa N»: enviar a revisión (2), agregar
  observaciones, devolver y aprobar (3), evidencias y PDF (4).
- Diferencia con el prototipo: el índice A–I va dentro de la página, porque el menú lateral es del marco común.

**Archivos:** solo dentro de `frontend/src/app/features/informe-actividades/`:
- nuevos: `informe-modulo.*`, `comun/` (`avisos`, `fechas`, `presentacion`, `editor`, `bloques`, `_campos.scss`,
  `_disposicion.scss`) y `components/` (paneles, secciones del editor, índice, pestañas, observaciones,
  contenido de solo lectura, píldora y aviso);
- reescritas: las páginas `panel`, `mi-informe`, `revision`, `revision-lista` y `vista-previa`;
- se quitó `components/en-construccion`.

Además, en `docs/` se actualizaron `INFORME_CONTRATO.md` (etapas, piezas y pruebas) y este reporte.

**Cómo se prueba:**
- `cd frontend && npm test` (118 pruebas) y `npm run build` sin avisos.
- Con `npm run start:demo`:
  - **Ana:** panel → «Editar» → observaciones a la derecha.
  - **Luis:** «Mi informe» (avance 8 de 9) → «Revisión de informes» → «Revisar» el de Laura → «Vista previa».
  - **Coordinación:** el panel de Jefatura.
  - **Diana:** primero se activa con el código `246810` y luego usa «Nuevo informe».

---

## 2026-12-06 · Informe de Actividades, etapa 0: modelos, contrato y datos de ejemplo (frontend)

Rama `informe/frontend`. Primera etapa de la migración del módulo Informe desde el prototipo v3. Todavía **no hay
pantallas**: se dejan las bases para dibujarlas en las siguientes etapas, y el acuerdo para que otro equipo haga
el backend sin cambiar las pantallas ([`docs/INFORME_CONTRATO.md`](INFORME_CONTRATO.md)).

**Qué se agregó:**
- Modelos TypeScript del informe y del catálogo, con los nombres del futuro serializer de Django (columnas de
  `schema.json` en español) y los estados de `apps/core/enums.py`.
- Contrato `InformeRepository` con sus dos versiones, como en Periodos:
  - HTTP: 17 endpoints propuestos bajo `/api/informe/`.
  - Memoria: aplica las mismas reglas con los datos del prototipo.
- Catálogo en memoria que reproduce los apartados y campos de B–I del prototipo (rubro → actividad → campos →
  opciones), para que el formulario se dibuje desde datos.
- Reglas de negocio como funciones puras: reprobación y justificación desde 30 %, validación de cursos,
  artículos, proyectos y evidencias PDF de hasta 5 MB, avance y bloqueo de envío.
- Rutas del módulo con páginas «En construcción»: panel, mi-informe (+ vista previa) y revision (+ `:id` y su
  vista previa). Un guard por rol impide, por ejemplo, que Coordinación (sin rol docente) abra «Mi informe».
- Datos de ejemplo:
  - Ana tiene su informe devuelto con 2 observaciones.
  - Luis tiene un borrador sin observaciones.
  - Diana no tiene informe.
  - Jefatura ve las listas del prototipo.

**Qué no se tocó:** `core/`, `layout/`, estilos globales, el menú (`modulos.registry.ts`), `app.routes.ts`, otros
módulos ni el backend.

| Archivo | Cambio |
|---|---|
| `frontend/src/app/features/informe-actividades/informe-actividades.routes.ts` | Repositorio, subrutas y guard por rol |
| `…/models/informe.model.ts`, `catalogo.model.ts` | **Nuevos.** Modelos |
| `…/data-access/informe.repository.ts`, `informe.http.repository.ts`, `informe.memoria.repository.ts`, `informe.memoria.datos.ts`, `catalogo.memoria.ts` | **Nuevos.** Contrato, HTTP, memoria y datos |
| `…/comun/reglas.ts`, `permisos.ts`, `errores.ts`, `textos.ts` | **Nuevos.** Reglas, guard, errores y textos |
| `…/pages/` (panel, mi-informe, vista-previa, revision-lista, revision), `…/components/en-construccion/` | **Nuevos.** Páginas vacías |
| `…/**/*.spec.ts` (4) | **Nuevas** pruebas: 37 |
| `docs/INFORME_CONTRATO.md` | **Nuevo.** Contrato para el backend |

**Cómo se prueba:**
- `cd frontend && npx ng test --watch=false`: **83/83**, de las cuales 37 son nuevas. `npx ng build`: sin errores.
- `npm run start:demo`: con Ana, Luis y Coordinación, las tres opciones del menú abren su página «En
  construcción». Coordinación, al escribir `/informe/mi-informe`, vuelve a `/informe/panel`.

---

## 2026-12-03 · API para dar de alta usuarios (`POST /api/identidad/usuarios/`)

Rama `administracion/usuarios-api`. Hasta ahora el módulo de Administración daba de alta cuentas **solo en el
navegador** (localStorage) y en Django no había forma de crearlas salvo `sembrar_demo` o el `/admin`. Ahora existe
la API, hecha con las capas del proyecto (`api → servicios → repositorios → models`). El acuerdo completo está en
[`docs/USUARIOS_CONTRATO.md`](USUARIOS_CONTRATO.md).

**Qué hace:**
- Quien tiene acceso al módulo `admin` envía número de empleado, nombres, apellidos, correo y **un** rol (por su
  código, p. ej. `DOCENTE`). Responde **201** con la cuenta, sin la contraseña.
- La cuenta nace **activa y sin contraseña**: la persona entra a «Activar mi cuenta», recibe el código por correo y
  crea su contraseña. Así el administrador nunca conoce la contraseña de nadie.
- Reglas (las mismas que revisaba el módulo en el navegador, con los mismos mensajes): número solo con dígitos 0-9,
  número y correo únicos (también contra cuentas dadas de baja; el correo sin distinguir mayúsculas), rol existente
  y activo, y una sola administración activa. Si algo falla: **422** con `detalle.campo` para marcar el campo.
- Forma incorrecta (falta un campo, correo mal escrito): **400**. Sin sesión, sin acceso a `admin` o sin token
  CSRF: **403**.
- La cuenta y su rol se guardan en una sola transacción: o quedan las dos o ninguna.

**Lo que se encontró al probar en PostgreSQL:** `unique=True` en el correo distingue mayúsculas en PostgreSQL, y
`create_user` solo pasa a minúsculas el dominio. Podían convivir `Luis.Lopez@…` y `luis.lopez@…`, y el login (que
busca sin distinguirlas) no sabría a cuál entrar. Se agregó una restricción única sobre el correo en minúsculas
(migración `0006_correo_sin_mayusculas`). En SQLite no se notaba.

**Qué no entra todavía:** listar, editar o dar de baja; adscripción, carrera y categoría docente (dependen de
`estructura` y `docentes`); bitácora; importación CSV; y **conectar la pantalla** de `modulos/administracion`, que
sigue guardando en el navegador.

| Archivo | Cambio |
|---|---|
| `docs/USUARIOS_CONTRATO.md` | **Nuevo.** Contrato: entrada, salida, reglas, errores, pendientes |
| `backend/apps/identidad/dominio_usuarios.py` | **Nuevo.** Mensajes y `ROL_ADMINISTRADOR` |
| `backend/apps/identidad/repositorios.py` | `buscar_por_correo`, `buscar_por_numero`, `rol_activo`, `hay_cuenta_activa_con_rol`, `crear_con_rol` (Django y memoria) |
| `backend/apps/identidad/servicios.py` | `ServicioUsuarios` (`dar_de_alta`, `roles_vigentes`) y `crear_servicio_usuarios()` |
| `backend/apps/identidad/api/` | `AltaUsuarioSerializer`, `UsuarioSerializer`, `UsuariosView`, ruta `usuarios/` |
| `backend/apps/identidad/models.py` + migración `0006` | Correo único sin distinguir mayúsculas |
| `backend/config/settings/test_postgres.py` | **Nuevo.** Correr las pruebas contra PostgreSQL |
| `backend/apps/identidad/tests/` | **Nuevos:** `test_repositorio_usuarios.py` (14), `test_usuarios.py` (19), `test_api_usuarios.py` (13) |
| `CLAUDE.md`, `docs/PROBAR.md` | Estado del alta de usuarios y comando de pruebas en PostgreSQL |

**Cómo se prueba:**
- Backend: **115/115** en SQLite (`--settings=config.settings.test`) y **115/115** en PostgreSQL
  (`--settings=config.settings.test_postgres`, ver `docs/PROBAR.md`). Antes eran 69.
- A mano, con Docker: entrar como `administracion@unistmo.example`, hacer `POST /api/identidad/usuarios/`, activar
  la cuenta nueva con el código que llega a Mailpit (http://localhost:8025) y entrar con ella. Se probó así, junto
  con los errores (duplicados, segundo administrador, rol inexistente, docente, sin sesión, sin CSRF).
- No se tocó el frontend.

**Pendientes de decidir** (detalle en el contrato): código de rol para «Secretaría de Rectoría», «Secretaría de
Vicerrectoría» y «Representante de distinciones»; `RECTORIA` está en `MODULOS_POR_ROL` pero `sembrar_demo` no lo crea
en la tabla `roles`; los datos demo ya traen dos administradores; si el correo debe ser del dominio institucional.

---

## 2026-11-30 · Mapa rápido en `CLAUDE.md`

- `CLAUDE.md` ahora empieza con un **mapa rápido** (sección 0): qué es el SIGD, cómo está armado, qué cubre cada prefijo de comunidad del grafo, qué funciona hoy y qué no, y dónde está cada cosa. La idea es que quien llegue (persona o agente) se oriente con el grafo en lugar de revisar archivo por archivo.
- Se volvieron a nombrar en español las comunidades del grafo que habían perdido su nombre con la unión (`graphify-out/.graphify_labels.json`).

---

## 2026-11-30 · Unión con `main`: queda una sola rama

Por decisión de Carlos, la rama del login (`login-correo-verificacion`, que ya incluía `esqueleto-django-angular`) se unió con `main`. En la misma tarde había entrado a `main` el PR #2 (`integracion/plan-django-postgres`, ADR-010). Ese PR proponía otra forma de manejar la identidad: Django reenvía el login y los periodos al sistema Node, y el Plan se integra en un iframe con la cookie `sigd`. Las dos formas no se pueden tener a la vez, así que se eligió **la de esta rama**: Django es dueño de los usuarios, con login por correo, activación y recuperación. Se hizo con un **merge real**, así que el historial del PR #2 queda completo en Git.

| De `main` (PR #2) | Qué pasó |
|---|---|
| Mejoras de la versión Node (`src/`, `public/`, `test/`, `package.json`, `Dockerfile.domain`) | **Se conservan.** Sus pruebas pasan: 33 y 2 omitidas |
| ADR-010, ADR-011, diagramas E-R (`modelo/integracion/`), `docs/REVISION_DJANGO.md`, `docs/VALIDACION_INTEGRACION.md`, `tools/` | **Se conservan** como documentos. Lo que dice ADR-010 sobre el acceso **no** es lo que quedó implementado |
| Validación de `DJANGO_SECRET_KEY` en `settings/prod.py` | **Se conserva**: producción no arranca con la clave de desarrollo ni con una de menos de 32 caracteres |
| Paso de `setup-node` en `ci.yml` | Se conserva |
| Login y sesión vía Node (`identidad/api/views.py`), `apps/core/dominio.py`, rutas de `config/urls.py`, periodos vía Node, `plan-frame.ts` (iframe del Plan), `test_integracion.py` | **Se quedan fuera.** Dependen de la identidad en Node |
| `docker-compose.yml` y `.env.example` con el servicio `dominio` | Se quedan los de esta rama (con Mailpit) |
| `.github/workflows/postgres.yml` | **Fuera**: probaba el esquema compartido y la integración por Node |
| Avisos agregados a `ARQUITECTURA.md`, `DECISIONES.md`, `MODULOS.md` y `PROBAR.md` | Fuera, porque decían que `sembrar_demo` estaba deshabilitado y que la identidad vive en Node |

**Qué deja de funcionar:** el **Plan de Trabajo integrado del PR #2**, que era el iframe del Plan original. Sin el reenvío a Node, el Plan no tiene sesión. Las rutas `/plan/*` vuelven a mostrar las pantallas pendientes del esqueleto. Para recuperarlo hay que adaptar el Plan a la sesión de Django, o decidir en equipo otra forma de integración.

**Cómo deshacerlo si hace falta:** `git revert -m 1 <commit del merge>` regresa `main` a como estaba con el PR #2. Ningún commit se perdió. También se puede tomar solo una parte con `git checkout 75721ff -- <archivo>`.

**Verificación sobre el resultado:** backend 69/69, frontend 46/46, `npm run build` sin avisos, versión Node 33/35 (2 omitidas, igual que antes).

---

## 2026-11-30 · La cuenta demo de activación se reinicia sola

`diana.cruz@unistmo.example` vuelve a quedar **sin activar** 10 minutos después de activarla. Así se puede probar «Activar mi cuenta» varias veces sin correr comandos.

- Lo hace `apps/identidad/demo.py`: un middleware que, antes de `acceso/` o `activacion/`, revisa cuándo se usó el último código de esa cuenta. Si ya pasó el tiempo, le quita la contraseña. Solo afecta a esa cuenta.
- **Solo en desarrollo:** está en `config/settings/dev.py` y no en producción (se comprobó con `settings.prod`).
- El tiempo se cambia con `SIGD_DEMO_REINICIO_MINUTOS` en `.env` (0 = nunca). Para reiniciarla al momento sigue existiendo `python manage.py sembrar_demo --reiniciar-pendiente`.
- `sembrar_demo` toma los datos de la cuenta de `demo.py` (`CUENTA_PENDIENTE`), así que están en un solo lugar.
- Pruebas: 5 nuevas en `tests/test_demo.py`. Backend 69/69.

---

## 2026-11-30 · Inicio de sesión sin código; el código queda solo para activar y recuperar

Por decisión del equipo, **para iniciar sesión basta el correo y la contraseña**. El código de 6 dígitos por correo se usa solo para **activar una cuenta nueva** y para **recuperar la contraseña**. Las pantallas siguen el diseño que pasó Carlos.

**Así queda el flujo:**
- **Iniciar sesión** (`/acceso`). Pantalla «Bienvenido a tu espacio.»: correo + contraseña → «Entrar a mi espacio». Abajo están los enlaces «Activar mi cuenta» y «¿Olvidaste tu contraseña?».
- **Activar cuenta, paso 1 de 2** (`/acceso/activar`): se escribe el correo y se presiona «Enviar código». Un aviso explica que solo se activan las cuentas que ya registró el administrador.
- **Activar cuenta, paso 2 de 2** (`/acceso/activar/contrasena`):
  - se escriben el código, la contraseña nueva y su confirmación;
  - la contraseña lleva una lista de requisitos que se va marcando mientras se escribe: mínimo 8 caracteres, una mayúscula, una minúscula, un número, un carácter especial y que no sea común;
  - abajo están «Volver» y «Podrás reenviar el código en N s», que cambia a «Reenviar código» cuando ya se puede;
  - si algo falla, aparece arriba «No pudimos activar la cuenta. Corrige los campos marcados.», y en la lista lo que falta sale en rojo.
- **«Tu cuenta está activa»**: muestra el correo y avisa que el código quedó usado. El botón «Iniciar sesión» lleva al acceso con el correo ya escrito. Activar la cuenta **no** inicia sesión.

| Qué cambió | Dónde |
|---|---|
| `acceso/` inicia sesión directo y responde el perfil. Se quitaron `acceso/verificar/` y `acceso/reenviar/`, y el propósito `ACCESO` | `identidad/api/`, `servicios.py`, `dominio_acceso.py`, `correo.py` |
| Activación: `activacion/` recibe solo `{correo}` y `activacion/activar/` recibe `{desafio_id, codigo, password}` y responde 204. Se quitó `password_pendiente` (migración `0005_login_sin_codigo`) | `servicios.py`, `models.py`, `migrations/` |
| Activar y restablecer comparten la misma lógica (`_cambiar_contrasena`): primero el código, después la contraseña | `servicios.py` |
| Reglas nuevas de contraseña: mayúscula, minúscula, número y carácter especial. Aplican también al restablecer | `identidad/validadores.py`, `config/settings/base.py` |
| La misma lista de reglas en el front, usada por la lista de requisitos y por el modo demo | `core/sesion/reglas-contrasena.ts`, `features/acceso/comun/reglas-contrasena.ts` |
| Pantallas nuevas `activar` y `crear-contrasena`. Se borró `verificar.page`. `restablecer` ahora muestra la lista de requisitos | `features/acceso/`, `app.routes.ts`, `_sigd.scss` |
| `CampoCodigo` acepta etiqueta, ayuda e ícono. Errores del código: «Código incorrecto. Te quedan N intentos.» | `features/acceso/comun/` |

**Diferencia con el diseño:** las imágenes decían «Código de 5 dígitos» y «Te quedan 4 intentos» (es decir, 5 intentos). Se dejaron **6 dígitos y 3 intentos**, porque esa regla se pidió explícitamente antes. Cambiarla es tocar `LONGITUD_CODIGO` e `INTENTOS_MAXIMOS` en `dominio_acceso.py`, y las mismas constantes en el front.

**Para tu base local:** `python manage.py migrate` (se aplica la `0005`) y `python manage.py sembrar_demo`. Las contraseñas que ya existen siguen sirviendo; las reglas nuevas solo se piden al crear o cambiar una contraseña.

**Cómo se prueba.**
- Backend: 64/64. Frontend: 46/46. `npm run build` compila sin avisos.
- Recorrido en el navegador contra Django:
  - Ana entra sin código (0 correos enviados);
  - Diana, que todavía no activa su cuenta, no puede entrar;
  - al activar, el paso 1 envía 1 correo;
  - en el paso 2, una contraseña que no cumple no se envía y la lista marca lo que falta;
  - un código incorrecto avisa «Te quedan 2 intentos»;
  - el código correcto muestra «Tu cuenta está activa»;
  - «Iniciar sesión» trae el correo ya escrito y Diana entra;
  - activar otra vez la misma cuenta no envía nada;
  - restablecer contraseña también muestra la lista;
  - en móvil (390 px) no hay desplazamiento horizontal;
  - 0 errores de JS.

**Pendiente que conviene decidir:** sin código, el inicio de sesión solo tiene el límite de 10 intentos por minuto por IP. Convendría agregar un bloqueo por cuenta tras varios intentos fallidos (por ejemplo, 5 fallos → 15 minutos).

---

## 2026-11-30 · Activar cuenta (correo + contraseña + código)

Para la persona que ya fue dada de alta pero todavía no tiene contraseña. En `/acceso` hay un enlace nuevo, «¿Primera vez en el SIGD? Activa tu cuenta». Ahí se escriben el correo, la contraseña y su confirmación, y llega un código al correo. Al confirmarlo, la contraseña queda guardada y la persona entra. Desde entonces entra como todos: correo, contraseña y código.

| Qué | Dónde |
|---|---|
| Propósito nuevo `ACTIVACION` y campo `password_pendiente` en el desafío. El campo guarda el *hash* de la contraseña elegida hasta confirmar el código; después se vacía. Migración `0004_activacion_cuenta` | `identidad/dominio_acceso.py`, `models.py`, `migrations/` |
| `solicitar_activacion()` y `activar_cuenta()`. Responden igual si la cuenta no existe, si ya estaba activada o si está dada de baja, y la contraseña se valida antes de buscar la cuenta | `identidad/servicios.py`, `repositorios.py` (`guardar_hash_contrasena`) |
| Endpoints `activacion/`, `activacion/reenviar/` y `activacion/verificar/` (este último inicia sesión) | `identidad/api/` |
| Correo «SIGD · Activa tu cuenta» | `identidad/correo.py` |
| Cuenta demo pendiente `diana.cruz@unistmo.example` y la opción `--reiniciar-pendiente` | `sembrar_demo.py` |
| Pantalla `/acceso/activar` y `/acceso/activar/verificar`; esta última reutiliza la pantalla del código con otros textos | `features/acceso/activar.page.*`, `verificar.page.*`, `app.routes.ts`, `_sigd.scss` |
| Repositorios Http y Memoria y el servicio: `solicitarActivacion` y `activarCuenta`. Diana también existe en modo demo | `core/sesion/*` |

**Cómo dar de alta a alguien hoy:** `Usuario.objects.create_user("correo@…", None, numero_empleado=…, nombres=…)` desde `python manage.py shell`. Sin contraseña, la cuenta queda pendiente de activar. Falta la API para que Administración lo haga desde su pantalla.

**Se corrigió de paso:** el comando de pruebas del backend en `CLAUDE.md` ahora lleva `--settings=config.settings.test` (sin Docker, el que estaba buscaba PostgreSQL). En `docs/PROBAR.md` se actualizaron los números de pruebas.

**Cómo se prueba.**
- Backend: 57/57, de las cuales 13 son nuevas, en `tests/test_activacion.py`.
- Frontend: 44/44, con 6 nuevas en `sesion.service.spec.ts`. `npm run build` compila sin avisos.
- Recorrido en el navegador contra Django:
  - una cuenta sin activar no entra por el acceso;
  - una contraseña débil se rechaza con sus motivos, y si no coinciden también;
  - llega 1 correo;
  - con un código incorrecto quedan 2 intentos;
  - el código correcto activa la cuenta y entra;
  - después entra normal con la contraseña nueva;
  - activar otra vez la misma cuenta, o un correo que no existe, muestra la misma pantalla y no envía correo;
  - en móvil (390 px) no hay desplazamiento horizontal.

---

## 2026-11-30 · Limpieza del login: menos código, mismo comportamiento

Se revisó el login buscando código de más y se quitó lo que sobraba. Para quien usa el sistema no cambia nada.

| Qué se quitó o simplificó | Por qué | Archivos |
|---|---|---|
| `manifest.json` del grafo ya no se sube | Guarda las fechas de cada máquina: cambiaba en cada `graphify update` y daba conflictos | `.gitignore`, `CLAUDE.md` |
| `buscar_por_identificador` | Nadie lo usaba desde que se entra solo por correo | `identidad/repositorios.py` |
| `ReenviarRecuperacionView` | Era igual a `ReenviarAccesoView`; las dos rutas siguen existiendo y usan la misma vista | `identidad/api/views.py`, `urls.py` |
| `_servicio_acceso()` en las vistas | Solo llamaba a `crear_servicio_acceso()` | `identidad/api/views.py` |
| Lógica de errores del código repetida en `verificar` y `restablecer` | Ahora está en `falloDeCodigo()`, y «¿ya venció?» se lee de `EstadoDesafio` en vez de llevar otro reloj por página | `features/acceso/comun/errores.ts`, `verificar.page.ts`, `restablecer.page.ts` |
| `EnviadorCorreo` y sus dos versiones | El servicio usa `send_mail` de Django directamente; en las pruebas el correo queda en `django.core.mail.outbox` | `identidad/correo.py`, `servicios.py`, `tests/test_acceso.py` |
| `LimitePorIP`, `LimiteAcceso` y `LimiteRecuperacion` | DRF ya trae `ScopedRateThrottle`: cada vista declara su `throttle_scope`. Las tasas y la respuesta 429 no cambian | `identidad/api/views.py`, `tests/test_api_acceso.py` |
| `DesafioSerializer` | Se responde con `asdict()`, como ya hacía `GET sesion/`. **Las fechas ahora salen en UTC** (`…Z`) en lugar de `-06:00`; el front las lee igual | `identidad/api/serializers.py`, `views.py`, `docs/LOGIN_CONTRATO.md` |
| Textos de respaldo de `leerError` | El servidor y el modo demo siempre mandan `mensaje`; si no llega, se muestra el texto genérico | `features/acceso/comun/errores.ts` |
| `comun/correo.ts` (`PATRON_CORREO`) | Se usa `Validators.email` de Angular; el backend vuelve a validar | `acceso.page.ts`, `recuperar.page.ts` |
| `errorCorreo()` repetido | Ahora es `errorDeCorreo()` en `comun/errores.ts` | `acceso.page.ts`, `recuperar.page.ts` |

**Grafo.** graphify 0.9.124 también mete los `.md` al mapa, así que se agregó `*.md` a `.graphifyignore` para que siga siendo solo de código. Los respaldos que ahora deja (`graphify-out/AAAA-MM-DD/`) y los `.sig` quedan fuera por `.gitignore`. Resultado: 1489 nodos, 2658 aristas y 159 comunidades, y se renombraron a mano las comunidades del login que salieron sin nombre.

**Cómo se prueba.** `cd backend && python manage.py test` (44/44) · `cd frontend && npm test` (38/38, con 2 nuevas de `falloDeCodigo`) · `npm run build` (compila sin avisos).

---

## 2026-11-30 · Inicio de sesión por correo con código de verificación

Rama `login-correo-verificacion`, que sale de `main` (56e7aaf). El trabajo se repartió entre tres agentes que siguieron un mismo contrato, [`docs/LOGIN_CONTRATO.md`](LOGIN_CONTRATO.md), y después se integró y probó de punta a punta.

### Qué cambia para quien usa el sistema

| Antes | Ahora |
|---|---|
| Se entraba con número de empleado **o** correo, más la contraseña | Se entra **solo con el correo institucional** y la contraseña |
| Con la contraseña correcta ya se entraba | Después llega un **código de 6 dígitos al correo**: dura **15 minutos** y admite **3 intentos**. Al tercer error se bloquea y hay que empezar de nuevo |
| No había forma de recuperar la contraseña | **«¿Olvidaste tu contraseña?»**: se escribe el correo, llega un código y se captura junto con la contraseña nueva |
| — | El código se puede **reenviar** un minuto después del último envío, hasta 3 veces. Cada reenvío trae un código nuevo, vuelve a dar 15 minutos y 3 intentos |
| — | La recuperación responde igual exista o no el correo, para no revelar qué cuentas existen |

**¿Dónde llega el código?** Sin Docker aparece en la terminal de `python manage.py runserver`. Con Docker llega a Mailpit (http://localhost:8025). En `npm run start:demo` siempre es `246810`.

### Quién hizo qué

| Agente | Parte | Reporte detallado |
|---|---|---|
| Coordinación | Contrato compartido (`LOGIN_CONTRATO.md`, `dominio_acceso.py`, tipos de `perfil.model.ts`), integración, prueba de punta a punta, documentación y este reporte | — |
| **Mari** | Backend: el modelo del código, los repositorios, el correo, el servicio de acceso y recuperación, y sus pruebas | [reporte-cambios/mari.md](reporte-cambios/mari.md) |
| **Mateo** | La conexión: la API de Django, la configuración del correo, Mailpit, el repositorio y el servicio de sesión de Angular, y el interceptor | [reporte-cambios/mateo.md](reporte-cambios/mateo.md) |
| **Agente de Front** | Las cuatro pantallas de acceso, los componentes comunes, las rutas y los guards | [reporte-cambios/front.md](reporte-cambios/front.md) |

### Archivos

**Backend** (`backend/`)
| Archivo | Cambio |
|---|---|
| `apps/identidad/dominio_acceso.py` | **Nuevo.** Las reglas (15 min, 3 intentos, 60 s, 3 reenvíos), `DesafioEmitido` y los 7 errores del contrato |
| `apps/identidad/models.py` | **Nuevo modelo** `DesafioVerificacion` (tabla `verification_challenges`) |
| `apps/identidad/migrations/0003_desafios_verificacion.py` | **Nueva migración.** Hay que correr `python manage.py migrate` |
| `apps/identidad/repositorios.py` | Repositorio de desafíos (Django y memoria); el de usuarios ahora busca por correo y guarda la contraseña |
| `apps/identidad/correo.py` | **Nuevo.** Envío de correos con los textos del código |
| `apps/identidad/servicios.py` | `ServicioAcceso` y `crear_servicio_acceso()` |
| `apps/identidad/api/{serializers,views,urls}.py` | 6 endpoints nuevos. **`POST sesion/` ya no existe** (responde 405) |
| `apps/identidad/management/commands/sembrar_demo.py` | Ajusta el correo de las cuentas demo y avisa dónde llega el código |
| `apps/identidad/tests/test_acceso.py`, `test_api_acceso.py`, `test_sesion.py` | 40 pruebas nuevas o ajustadas (19 del servicio, 17 de la API y 4 de sesión) |
| `config/settings/{base,dev,test,prod}.py` | El correo se configura por variables de entorno, validadores de contraseña, límite de solicitudes por IP |

**Frontend** (`frontend/src/`)
| Archivo | Cambio |
|---|---|
| `app/core/sesion/perfil.model.ts` | Tipos `CredencialesAcceso`, `Desafio` y `ErrorAcceso` |
| `app/core/sesion/sesion.repository.ts` | Contrato, versión HTTP y versión en memoria (demo); se quitó el viejo `iniciar` |
| `app/core/sesion/sesion.service.ts` | `desafio`, `iniciarAcceso`, `verificarCodigo`, `reenviarCodigo`, `solicitarRecuperacion`, `restablecerContrasena` y `olvidarDesafio` |
| `app/core/http/errores.interceptor.ts` | Ya no saca al usuario por los errores propios del acceso |
| `app/features/acceso/*` | `acceso`, `verificar`, `recuperar` y `restablecer`, más `comun/` (marco, campo del código, estado del desafío, guard y utilidades) |
| `app/app.routes.ts` | Las 4 rutas bajo `/acceso` |
| `styles/_sigd.scss` | Sección nueva al final: «Acceso: verificación y recuperación» |

**Infraestructura y documentación**
| Archivo | Cambio |
|---|---|
| `docker-compose.yml` | Servicio **Mailpit**: web en 8025 y SMTP en 1025 |
| `.env.example` | Variables del correo y del límite por IP |
| `docs/LOGIN_CONTRATO.md` | **Nuevo.** El contrato del acceso |
| `docs/PROBAR.md`, `README.md` | Las cuentas ahora van por correo y se explica dónde ver el código |
| `docs/reporte-cambios/` | Reportes de cada agente y capturas |

### Seguridad
- **El código nunca se guarda en claro.** Se guarda un HMAC-SHA256 hecho con `SECRET_KEY` y el id del desafío, y se compara en tiempo constante.
- **Los intentos no se pueden saltar.** Restar un intento y marcar un código como usado se hace en la base de datos de forma atómica, así que dos peticiones simultáneas no pasan del límite.
- **Un solo mensaje de error** («Correo o contraseña incorrectos») sirve para correo inexistente, cuenta inactiva o contraseña mala. Así no se puede adivinar cuál falló.
- **CSRF obligatorio** en todo el flujo: sin la cookie y la cabecera `X-CSRFToken` responde 403.
- **Límite por IP:** 10 solicitudes por minuto para entrar y 5 por minuto para recuperar. Al pasarse responde `429 demasiadas_solicitudes`.
- **Contraseña nueva** revisada con los validadores de Django: mínimo 8 caracteres, que no sea común, que no sea solo números y que no se parezca al nombre o al correo.
- Al restablecer la contraseña se anulan los demás códigos abiertos y se cierran las sesiones anteriores.

### Verificación
| Prueba | Resultado |
|---|---|
| Backend `manage.py test` | **44/44** |
| `makemigrations --check` | Sin migraciones pendientes |
| Frontend `ng test` | **36/36** (8 archivos) |
| `ng build` de producción | Compila sin avisos (600 kB inicial) |
| Sistema en Node `npm test` | 31 pasan y 2 se omiten, igual que antes |
| **De punta a punta contra Django** (Chrome, con el correo por consola) | Contraseña mala → rechazada · código incorrecto → «Te quedan 2 intentos» · código correcto → entra · 3 errores → bloqueo · recuperar → contraseña débil rechazada con los mensajes de Django → contraseña nueva → aviso verde → entra con la nueva · correo inexistente → misma respuesta · móvil a 390 px sin desborde · 0 errores de JS |

Capturas en `docs/reporte-cambios/capturas/`: las `0N-…` son del agente de Front (modo demo) y las `e2e-django-…` de la prueba contra el backend real.

### Grafo del código (graphify)
Lo regeneré con este cambio. Solo cubre el código: AST, sin IA y sin costo de tokens. `.graphifyignore` (nuevo, en la raíz) deja fuera el compilado de Administración, los `package-lock`, las capturas de las pruebas, el prototipo v17 y la versión Node.

| | Antes del login | Ahora |
|---|---|---|
| Nodos · aristas | 1179 · 1843 | **1514 · 2711** |
| Comunidades | 154 | 162, de ellas **14 nuevas del login** («Login · …») |
| Nodos más conectados | `nxApp()`, `Periodo`, `enviarAcceso()` | `nxApp()` 49, `Usuario` 39, `@angular/core` 37, **`ServicioAcceso` 34**, `ServicioAccesoTest` 33, **`SesionService` 33** |
| Importaciones circulares | Ninguna | Ninguna |

El login ya es el centro del backend de identidad: `Usuario` pasó de 20 a 39 conexiones y `SesionService` de 19 a 33.

### Cómo actualizar tu copia
```powershell
git pull
cd backend
.venv\Scripts\activate
$env:DB_ENGINE="sqlite"
python manage.py migrate        # crea la tabla de códigos
python manage.py sembrar_demo
python manage.py runserver      # el código del correo aparece en ESTA terminal
```
En otra terminal: `cd frontend` y `npm start`. Luego entra con `ana.ramirez@unistmo.example` / `Unistmo#2026`.

### Pendientes y riesgos (de los tres reportes)
| Tema | Detalle | Sugerencia |
|---|---|---|
| Correo dentro de la petición | Si el SMTP falla responde 500. Además, recuperar con un correo que sí existe tarda un poco más que con uno que no existe, y por ese tiempo se podría adivinar si la cuenta existe | Mandar el correo en segundo plano (cola de tareas) y responder `503 correo_no_disponible` |
| Límite por IP en producción | La caché local de cada proceso multiplica el límite cuando hay varios workers | Usar Redis o la BD como caché y poner `SIGD_NUM_PROXIES=1` detrás de nginx |
| Códigos vencidos | Se acumulan en la tabla | Una tarea programada de limpieza (ya hay índice en `expira_en`) |
| Correos por cuenta | No hay límite de desafíos por correo; solo el límite por IP | Limitar por correo y hora |
| Reenvío por propósito | `acceso/reenviar/` también acepta desafíos de recuperación. El impacto es bajo | Pasar el propósito a `reenviar_codigo` |
| Recargar la página | En `verificar` y `restablecer`, al recargar se pierde el desafío y regresa a `/acceso` | Guardarlo en `sessionStorage` si se quiere conservar |
| Sistema en Node | Sigue entrando con número de empleado y sin código. Este cambio es solo del esqueleto | Se retira cuando se migre |

---

## 2026-11-30 · Grafo en el repo e instrucciones de trabajo

- Se agregó `CLAUDE.md`, con `AGENTS.md` como versión corta: antes de trabajar se lee el grafo, después se trabaja respetando la arquitectura, y al final se anota el cambio aquí y se corre `graphify update .`.
- Se agregó `graphify-out/` (`graph.json`, `graph.html`, `GRAPH_REPORT.md`, `.graphify_labels.json`). La caché y `manifest.json` quedan fuera por `.gitignore`.
- `frontend/package-lock.json`: el nombre del paquete ahora coincide con `package.json` (`sigd-frontend`). Así `npm install` ya no lo marca como modificado.
