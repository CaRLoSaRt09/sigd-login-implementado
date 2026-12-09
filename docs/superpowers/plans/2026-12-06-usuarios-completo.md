# Usuarios completo (paso 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el alta y la edición de usuarios del SIGD guarden campus, carrera y categoría con historial, estados claros y bitácora, usando las tablas del modelo Chen V2 creadas por Django; más el PR que adapta `sigd-postgres`.

**Architecture:** Django crea 8 tablas con los nombres y columnas de `sigd-postgres/migrations/chen/001_chen_v2.sql` (`estructura`, `docentes`, `bitacora`). `ServicioUsuarios` recibe tres repositorios nuevos (estructura, docentes, bitácora) más un `atomico` (unidad de trabajo) y aplica las reglas del diseño; la API agrega `opciones` y el detalle con historial. El módulo `modulos/administracion` (modo `http`) muestra los campos nuevos siguiendo ADR-006.

**Tech Stack:** Django 6.1 + DRF, PostgreSQL 17 (pruebas), módulo Vite/vanilla JS con Playwright, Angular 22 (solo `NOMBRE_ROL`).

**Spec:** `docs/superpowers/specs/2026-12-06-usuarios-completo-design.md`

## Global Constraints

- Capas: `api → servicios → repositorios → models`; cada repositorio con versión Django y versión Memoria (CLAUDE.md §2).
- Errores de negocio: `ReglaNegocio(mensaje, detalle={"campo": ...})` (422), `NoEncontrado` (404).
- Tablas y columnas **idénticas** a Chen V2: `universities(nombre)`, `campuses(universidad_id, nombre, estado)`, `careers(anterior_id, clave UNIQUE, nombre, estado)`, `career_campuses(carrera_id, campus_id, UNIQUE juntos)`, `teacher_categories(nombre, nivel, descripcion '', estado, es_investigador false)`, `teachers(usuario_id UNIQUE, categoria_id, fecha_ingreso)`, `affiliations(docente_id, carrera_id, fecha_inicio, fecha_fin, CHECK fin>=inicio)`, `audit_events(usuario_id, fecha_hora, accion, descripcion, entidad_afectada, campo_afectado NULL, id_registro_afectado, valor_anterior jsonb NULL, valor_nuevo jsonb NULL)`. Ids `varchar(36)` UUID v7 (`ModeloBase`). `estado` = `'ACTIVO'`/`'INACTIVO'` (`EstadoRegistro`).
- Roles académicos: `DOCENTE`, `JEFE_CARRERA`. Roles nuevos: `SECRETARIA_RECTORIA`, `SECRETARIA_VICERRECTORIA` → `["reportes"]`.
- Etiquetas del módulo ↔ código: Docente `DOCENTE`, Jefe de carrera `JEFE_CARRERA`, Rectoría `RECTORIA`, Vicerrectoría `VICERRECTORIA`, Secretaría de Rectoría `SECRETARIA_RECTORIA`, Secretaría de Vicerrectoría `SECRETARIA_VICERRECTORIA`, Representante de distinciones `REPRESENTANTE_INSTITUCIONAL`, Administrador general `ADMINISTRADOR`.
- Mensajes nuevos (exactos): «Selecciona una adscripción institucional vigente.» (campo `campus`), «Selecciona una carrera vigente del campus indicado.» (`carrera`), «Selecciona una categoría docente vigente.» (`categoria`), «No puedes dar de baja tu propia cuenta.» (`activo`), «Indica la fecha efectiva y el motivo del movimiento.» (`motivo`), «Los movimientos futuros deben registrarse mediante una solicitud programada.» (`fecha_efectiva`), «La fecha efectiva no puede ser anterior al inicio de la asignación actual.» (`fecha_efectiva`), «Indica el motivo de la baja o la reactivación.» (`motivo`).
- Motivo: máx. 180. Bitácora del alta: `descripcion = "Alta inicial"`.
- No se edita `frontend/src/styles/marco.css` ni el `.js` compilado a mano; el bundle sale de `npm run build:sigd`.
- Rama `administracion/usuarios-completo` desde `administracion/usuarios-editar-baja`; commits en español con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- Cuenta existente **sin campus ni categoría** (todas las de hoy) que se edita solo para cambiar el nombre: debe guardarse sin pedir campus a quien no es académico; a un académico sí se le pide → prueba en Task 4.
- Edición que no cambia nada institucional pero manda los mismos campus/carrera/categoría: no debe pedir fecha ni motivo ni crear movimientos → Task 4.
- Cuenta con varios roles (Luis: Docente + Jefe) a la que se le cambia el campus: todas sus asignaciones vigentes pasan al campus nuevo, sin perder roles → Task 4.
- Sesión abierta de una cuenta dada de baja: la siguiente petición responde 403 → Task 6.
- Carrera que se ofrece en otro campus (Química en Ixtepec): 422 `carrera`, también en el navegador antes de enviar → Tasks 3 y 9.

---

### Task 1: Rama, tablas Chen y datos iniciales

**Files:**
- Modify: `backend/apps/estructura/models.py`, `backend/apps/docentes/models.py`, `backend/apps/bitacora/models.py`, `backend/apps/identidad/models.py` (AsignacionRol: `campus` y `carrera` como FK con `db_column="campus_id"`/`"carrera_id"`, null, PROTECT)
- Create: migraciones `estructura/0002_chen_estructura.py`, `estructura/0003_datos_iniciales.py`, `docentes/0001_initial.py`, `docentes/0002_categorias_iniciales.py`, `bitacora/0001_initial.py`, `identidad/0008_roles_secretarias.py`, `identidad/0009_asignacion_campus_carrera_fk.py`
- Modify: `backend/apps/identidad/servicios.py` (`MODULOS_POR_ROL`), `frontend/src/app/core/sesion/sesion.service.ts` (`NOMBRE_ROL`), `frontend/src/app/core/sesion/sesion.service.spec.ts`
- Test: `backend/apps/estructura/tests/test_tablas_chen.py`

**Interfaces:**
- Produces: modelos `estructura.Universidad`, `Campus(universidad, nombre, estado)`, `Carrera(anterior, clave, nombre, estado)`, `CarreraCampus(carrera, campus)`; `docentes.CategoriaDocente(nombre, nivel, descripcion, estado, es_investigador)` con `etiqueta() -> "Titular A"`; `docentes.Docente(usuario OneToOne, categoria, fecha_ingreso)`; `docentes.Adscripcion(docente, carrera, fecha_inicio, fecha_fin)`; `bitacora.EventoAuditoria(usuario, fecha_hora, accion, descripcion, entidad_afectada, campo_afectado, id_registro_afectado, valor_anterior, valor_nuevo)`.

- [ ] **Step 1:** `git switch -c administracion/usuarios-completo` desde `administracion/usuarios-editar-baja`.
- [ ] **Step 2: Prueba que falla** — `TablasChenTest(TestCase)`: para cada tabla de Global Constraints, `connection.introspection.get_table_description` da exactamente esas columnas (más `id`); `Campus.objects.count()==3` (Tehuantepec, Juchitán, Ixtepec, de «Universidad del Istmo»); `Carrera.objects.count()==13` y `CarreraCampus` liga `REF-TEH-04` con Tehuantepec y `REF-IXT-09` con Ixtepec; categorías `["Titular A","Titular B","Titular C","Asociado A","Asociado B","Asociado C"]` por `etiqueta()`; roles `SECRETARIA_RECTORIA` y `SECRETARIA_VICERRECTORIA` existen y activos; `MODULOS_POR_ROL` de ambos `== ["reportes"]`.
- [ ] **Step 3:** correr `docker compose run --rm --no-deps backend python manage.py test apps.estructura.tests.test_tablas_chen --settings=config.settings.test` → FAIL.
- [ ] **Step 4:** modelos (con `db_table` Chen, `CheckConstraint` en `affiliations`, `UniqueConstraint` en `career_campuses`) y migraciones; datos iniciales que solo agregan lo que falta (claves y nombres de carreras de `modulos/administracion/src/core/semilla.js`, `makeSeed().catalogs.carreras`); `EventoAuditoria` usa `JSONField` (jsonb). `audit_events.fecha_hora` con `default=timezone.now`.
- [ ] **Step 5:** misma prueba → PASS; toda la suite del backend → PASS (las 169).
- [ ] **Step 6: Frontend** — en `sesion.service.spec.ts` una prueba de que `NOMBRE_ROL.SECRETARIA_RECTORIA === 'Secretaría de Rectoría'` y `SECRETARIA_VICERRECTORIA === 'Secretaría de Vicerrectoría'`; agregar; `cd frontend && npx ng test --watch=false` → PASS.
- [ ] **Step 7:** commit «feat: tablas de estructura, docentes y bitácora del modelo Chen V2».

### Task 2: Repositorios de estructura, docentes y bitácora

**Files:**
- Modify/Create: `backend/apps/estructura/repositorios.py`, `backend/apps/docentes/repositorios.py`, `backend/apps/bitacora/repositorios.py`
- Test: `backend/apps/docentes/tests/test_repositorios.py`, `backend/apps/bitacora/tests/test_repositorio.py`

**Interfaces:**
- Produces (Protocol + `…Django` + `…Memoria`):
  - `RepositorioEstructura`: `campus(id) -> Campus|None`, `carrera(id) -> Carrera|None`, `se_ofrece_en(carrera_id, campus_id) -> bool`, `opciones() -> Opciones` (dataclass `campus: list[Campus]`, `carreras: list[tuple[Carrera, list[str]]]` con ids de campus, solo `ACTIVO`).
  - `RepositorioDocentes`: `categoria(id) -> CategoriaDocente|None`, `categorias_activas() -> list`, `docente_de(usuario_id) -> Docente|None`, `guardar_docente(docente) -> Docente`, `adscripcion_abierta(docente_id) -> Adscripcion|None`, `abrir_adscripcion(docente, carrera, inicio)`, `cerrar_o_quitar_adscripcion(adscripcion, fecha)` (fin = fecha−1; si `fecha_inicio >= fecha` la borra), `adscripciones(docente_id) -> list` (más reciente primero).
  - `RepositorioBitacora`: `registrar(evento: EventoAuditoria) -> None`, `de_registro(entidad, id_registro) -> list[EventoAuditoria]` (más reciente primero).
  - `atomico()` en `apps/core/repositorios.py`: Django → `transaction.atomic()`, Memoria → `contextlib.nullcontext()`.

- [ ] **Step 1: Pruebas que fallan** — `cerrar_o_quitar_adscripcion` cierra con fin 2026-11-30 para fecha 2026-12-01 y borra la que empieza ese día; `adscripcion_abierta` devuelve la de `fecha_fin` nula; `de_registro` ordena por `fecha_hora` descendente; `opciones()` excluye `INACTIVO`. Mismas pruebas contra la versión Memoria (SimpleTestCase).
- [ ] **Step 2:** correr → FAIL. **Step 3:** implementar. **Step 4:** correr → PASS. **Step 5:** commit «feat: repositorios de estructura, docentes y bitácora».

### Task 3: Alta completa en el servicio

**Files:**
- Modify: `backend/apps/identidad/servicios.py` (`ServicioUsuarios.__init__`, `dar_de_alta`, `crear_servicio_usuarios`), `backend/apps/identidad/dominio_usuarios.py` (mensajes de Global Constraints, `ROLES_ACADEMICOS`)
- Create: `backend/apps/identidad/ficha.py` (revisión de campus, carrera y categoría compartida por alta, edición e importación)
- Test: `backend/apps/identidad/tests/test_alta_completa.py`; ajustar `test_usuarios.py`, `test_editar_usuarios.py`

**Interfaces:**
- Consumes: Task 2.
- Produces: `ServicioUsuarios(usuarios, estructura, docentes, bitacora, hoy=date.today, atomico=nullcontext)`; `dar_de_alta(*, numero_empleado, nombres, correo, rol, primer_apellido="", segundo_apellido="", campus=None, carrera=None, categoria=None, actor: Usuario|None=None) -> Usuario`; `ficha.revisar(rol_codigo, campus_id, carrera_id, categoria_id, estructura, docentes, actuales: Ficha|None) -> FichaValida` (lanza `ReglaNegocio`). `Ficha`/`FichaValida`: dataclass `campus, carrera, categoria` (objetos o None).

- [ ] **Step 1: Pruebas que fallan** (repositorios Memoria): alta Docente con campus TEH, carrera REF-TEH-04 y categoría Asociado A → asignación de rol con ese campus, `Docente` con categoría y `fecha_ingreso`=hoy, adscripción abierta desde hoy, un evento `ALTA` con descripción «Alta inicial» y actor; alta Rectoría sin campus → asignación con `campus` None, sin `Docente`; académico sin campus → 422 `campus`; carrera de otro campus → 422 `carrera`; sin categoría → 422 `categoria`; categoría `INACTIVO` → 422; no académico con carrera y categoría enviadas → se ignoran; Jefe de carrera → su asignación lleva `carrera`; orden: número repetido gana sobre carrera inválida.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (validar todo antes de escribir; escribir dentro de `atomico()`). **Step 4:** PASS, y las suites viejas ajustadas a la nueva firma. **Step 5:** commit «feat: alta con campus, carrera, categoría y bitácora».

### Task 4: Edición con movimientos y estados

**Files:**
- Modify: `backend/apps/identidad/servicios.py` (`editar`), `backend/apps/identidad/repositorios.py` (`actualizar` recibe el plan de movimientos: roles y campus/carrera de asignaciones)
- Test: `backend/apps/identidad/tests/test_movimientos.py`, `test_editar_usuarios.py`

**Interfaces:**
- Produces: `editar(id, *, …datos de hoy…, campus=…, carrera=…, categoria=…, fecha_efectiva: date|None=None, motivo: str="", actor=None) -> Edicion`; centinela `SIN_CAMBIO` para distinguir «no enviado» de `None` en `campus`, `carrera`, `categoria`. `Edicion` suma `movimientos: list[str]`.

- [ ] **Step 1: Pruebas que fallan:** cambio de categoría sin fecha/motivo → 422 `motivo`; con fecha futura → 422 `fecha_efectiva`; fecha anterior al inicio vigente → 422; cambio de campus con fecha 2026-11-15 → asignaciones vigentes cerradas al 14 y abiertas el 15 en el nuevo campus (Luis conserva Docente y Jefe); cambio de carrera cierra `affiliations` y abre otra; categoría cambia `teachers.categoria` y deja evento con `campo_afectado="categoria"`, valores anterior/nuevo y descripción = motivo; académico → Rectoría cierra la adscripción a carrera y conserva `teachers`; mismos valores reenviados → ningún movimiento ni motivo pedido; cuenta de hoy sin ficha que solo cambia el nombre → OK; baja sin motivo → 422 `motivo`; baja de la propia cuenta (`actor.pk == id`) → 422 `activo`; baja y reactivación con motivo → eventos `BAJA` y `REACTIVACION`; datos personales → evento `EDICION` con los campos cambiados; una regla rota no escribe nada (ni bitácora).
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS + suites de identidad. **Step 5:** commit «feat: movimientos con fecha y motivo, baja y reactivación con motivo».

### Task 5: Lista, detalle con historial y opciones (servicio)

**Files:**
- Modify: `backend/apps/identidad/servicios.py`, `backend/apps/identidad/repositorios.py` (`listar_con_roles` → `listar_fichas(fecha)`)
- Test: `backend/apps/identidad/tests/test_historial.py`, `test_repositorio_usuarios.py`

**Interfaces:**
- Produces: `listar() -> list[FichaListada]` (`usuario, roles, estado: "sin_activar"|"activo"|"inactivo", campus, carrera, categoria`); `detalle(id) -> Detalle` (lo anterior + `historial: dict` con `roles`, `carreras`, `categorias`, `estados`, cada uno `list[Movimiento(nombre, inicio, fin, motivo)]`, más reciente primero; motivo tomado del evento de bitácora del mismo día y campo); `opciones() -> Opciones` + roles activos.
- [ ] **Step 1: Pruebas que fallan:** estado de las tres formas; historial de categoría desde la bitácora; historial de roles muestra «Docente · Tehuantepec»; `listar_fichas` en número fijo de consultas (`assertNumQueries` constante con 1 y con 5 cuentas).
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Step 5:** commit «feat: lista y detalle de usuarios con historial».

### Task 6: API

**Files:**
- Modify: `backend/apps/identidad/api/serializers.py`, `views.py`, `urls.py`
- Test: `backend/apps/identidad/tests/test_api_usuarios.py`

**Interfaces:**
- Produces: `GET usuarios/opciones/` → `{roles:[{codigo,nombre}], campus:[{id,nombre}], carreras:[{id,clave,nombre,campus:[ids]}], categorias:[{id,nombre}]}`; `GET usuarios/` → cada `Usuario` + `estado`, `campus`, `carrera`, `categoria` (`{id,nombre}` o null); `GET usuarios/<id>/` → + `historial`; `POST`/`PATCH` aceptan `campus`, `carrera`, `categoria` (ids o null), `PATCH` además `fecha_efectiva` (date) y `motivo` (máx. 180). El actor es `request.user`. `UsuarioDetalleView` permite `get` y `patch`.
- [ ] **Step 1: Pruebas que fallan:** cada ruta 200/201; 403 sin permiso; 404 detalle; 400 `motivo` de 181; 422 carrera de otro campus; **sesión de una cuenta dada de baja: el cliente de Luis con sesión abierta recibe 403 en `GET /api/identidad/sesion/` tras la baja**; la bitácora guarda al administrador como actor.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Step 5:** commit «feat: API de opciones, detalle e historial de usuarios».

### Task 7: Datos demo

**Files:** Modify `backend/apps/identidad/management/commands/sembrar_demo.py`; Test `backend/apps/identidad/tests/test_demo.py`
- [ ] **Step 1: Prueba que falla:** tras `sembrar_demo`, Ana: Tehuantepec, Ingeniería en Computación, Asociado A; Luis: Tehuantepec, Ingeniería Industrial, Titular B, Jefe con esa carrera; Diana (pendiente): Ixtepec, Licenciatura en Derecho, Asociado B; las demás sin campus. Idempotente (dos corridas, mismos conteos).
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Step 5:** commit «feat: cuentas demo con campus, carrera y categoría».

### Task 8: Adaptador HTTP del módulo

**Files:** Modify `modulos/administracion/src/modules/admin/repositorio/cuentas-http.js`; Test `modulos/administracion/tests/cuentas-http.spec.mjs`

**Interfaces:**
- Produces: `ROLES` con las 8 etiquetas; `ROLES_DEL_ALTA` = las 8; `cuentaDesdeApi(u)` suma `estado` (`'Activo'|'Inactivo'`), `pendingActivation`, `area` (nombre del campus o `'Institucional'`), `campusId`, `careerId`, `careerName`, `categoryId`, `categoryName`; `opciones() -> {ok, campus, carreras, categorias}`; `detalle(id) -> {ok, cuenta, historial}`; `darDeAlta(f)` y `editar(id, f)` mandan `campus` (`f.campusId` o null), `carrera`, `categoria`, y `editar` además `fecha_efectiva` y `motivo`.
- [ ] **Step 1: Pruebas que fallan** (fetch falso): traducción de la ficha; cuerpo del POST y del PATCH con los campos nuevos; `opciones()` y `detalle()` con 200, 403 y sin red.
- [ ] **Step 2:** `cd modulos/administracion && npx playwright test tests/cuentas-http.spec.mjs` → FAIL. **Step 3–4:** implementar → PASS. **Step 5:** commit.

### Task 9: Diálogos, revisión local, historiales y filtro

**Files:** Modify `usuarios/modelo.js` (`revisarAlta`, `revisarEdicion`, `opciones`, `cargarDetalle`), `usuarios/vista-dialogos.js` (`abrirAlta(roles, opciones, u, historial)`), `usuarios/controlador.js`, `usuarios/vista.js` (columna de campus y filtro de estado), `app.js` (ayuda); Test `modulos/administracion/tests/usuarios-sigd.spec.mjs`

- [ ] **Step 1: Pruebas que fallan** (API simulada): «Nuevo usuario» muestra Campus con «Institucional»; con Docente aparecen Categoría y Carrera, con Rectoría desaparecen; al elegir Ixtepec la carrera solo ofrece las 4 de Ixtepec; carrera de otro campus forzada → aviso local sin POST; el POST lleva los ids; «Editar» de Luis precarga todo, muestra fecha (hoy) y motivo solo al cambiar campus/carrera/categoría/rol/estado, pide motivo, la baja pide confirmación («¿Dar de baja a Luis López? Ya no podrá entrar al SIGD.») y cancelar no envía; los cuatro historiales se pintan desde `GET usuarios/<id>/`; la tabla muestra el campus y el filtro «Sin activar» deja solo a Diana.
- [ ] **Step 2:** FAIL. **Step 3–4:** implementar → PASS; `npm test` completo (las 46 + nuevas) → PASS. **Step 5: Sabotaje:** quitar la revisión de campus en `revisarAlta` → la prueba de carrera de otro campus falla; restaurar. **Step 6:** `npm run build:sigd`; commit «feat: diálogo de usuario completo en el SIGD».

### Task 10: Documentos, grafo y PR de `sigd-sistema`

- [ ] `docs/USUARIOS_CONTRATO.md` (tablas, estados, reglas, API), `docs/REPORTE_CAMBIOS.md`, `docs/PROBAR.md` (conteo), `CLAUDE.md` (estado de Usuarios y de `estructura`/`docentes`/`bitacora`), historial y README del módulo.
- [ ] Backend completo, `frontend` `npm test` + `npm run build`, módulo `npm test` → PASS.
- [ ] `python -m graphify update .`; renombrar en `.graphify_labels.json` las comunidades que pierdan nombre; `python -m graphify cluster-only . --no-label`.
- [ ] Commit, push y PR a `main` con la plantilla («va después de #13»).

### Task 11: PR en `sigd-postgres`

**Files:** en `../sigd-postgres`: `migrations/chen/001_chen_v2.sql` (o una migración nueva, según acuerde su responsable), `system-contract.json`, `README.md`, `docs/INTEGRACION_DJANGO.md`
- [ ] Rama `bd/tablas-de-usuarios-en-django` desde su `main`.
- [ ] Quitar la creación de las 8 tablas y sus FK `chen_fk_*` duplicadas con las que crea Django; conservar las FK de otras tablas hacia ellas, `chen_vigencia_rol`, la columna `alcance` y los triggers.
- [ ] Renovar huellas del contrato a la rama de Task 10; correr `python tools/migrate_chen.py` y `python tools/verify_chen.py` contra una base de prueba (`test_…`), y `python -m unittest discover -s tests -v`.
- [ ] PR explicando qué tablas pasan a Django y por qué, y el punto abierto de editar `001` (no hay base productiva).
