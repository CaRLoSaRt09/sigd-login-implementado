# Graph Report - sigd-sistema  (2026-12-08)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 3076 nodes · 6743 edges · 227 communities (94 shown, 133 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 512 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `292ef436`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Admin · ayudantes de pruebas
- identidad/api/views.py
- bitacora/index.js
- Config Angular (angular.json)
- Docker Compose (con Mailpit)
- Pestanas
- Dependencias del frontend
- Front · servicio de sesión
- crearDominioPlan
- Front · repositorios y Administración
- Apps Django por contexto
- Generador de diagramas del modelo
- Admin · Usuarios
- Backend · repositorio genérico y periodos
- Admin · Catálogos
- Estructura · campus y carreras
- Informe · revisión del jefe
- Login · pruebas de la API (acceso, código y activación)
- backend
- Informe · pruebas de la revisión del jefe
- build-adrs.py
- ServicioAccesoTest
- @angular/core
- Admin · paquete y build
- Admin · ayudantes de identificadores
- crearModeloPeriodos
- Backend · enums y exportación
- .solicitar_activacion
- nxApp
- ServicioAcceso
- Admin · reglas de Usuarios y Catálogos
- Admin · adaptador HTTP de cuentas
- crearMotorPlan
- RepositorioDesafiosMemoria
- InformeHttpRepository
- Identidad · servicio de usuarios y repositorio en memoria
- RegistroActividad
- reglas.ts
- Herramientas · PDF (pdf.cjs)
- Identidad · ayudantes de identificadores
- Identidad · modelos
- Admin · Solicitudes (diálogos)
- CI del sistema Node
- Estructura y Docentes · modelos (Chen V2)
- Reportes · motor de Vicerrectoría (front)
- Informe · repositorio en memoria
- Login · pantallas de acceso (front)
- Login · pruebas de activación
- Versión Node · archivos
- Admin · Inicio
- Login · cuenta demo que se reinicia
- Informe · contrato del repositorio
- bloques.ts
- Informe
- sigd.js
- Bitácora · repositorio y eventos
- Reportes · simulación y modelo del tablero (front)
- Identidad · pruebas de movimientos y estados
- Identidad · pruebas del alta completa
- Identidad · reglas de alta y edición de usuarios
- RepositorioDocentes
- Backend · repositorio genérico
- Reportes · padrón: servicio y repositorios
- Archivo · src/environments/environment.demo.ts
- Archivo · src/environments/environment.development.ts
- Login · correos (código e invitación)
- Informe · panel del docente
- Herramientas · diagrama E-R (generate-er.cjs)
- Identidad · rutas de la API
- Identidad · pruebas de la API de alta de usuarios
- identidad/repositorios.py
- Reportes · montaje en el SIGD
- Docentes · modelos y repositorios (Chen V2)
- Admin · montaje en el SIGD (host.js)
- Estructura · API de periodos
- SesionTest
- crear_servicio_acceso
- Informe · catálogos en memoria
- Informe · pantalla Mi informe
- Identidad · cuenta demo
- ids.py
- Dependencias (package.json)
- Identidad · pruebas de los roles iniciales
- ListaConsultasFijasTest
- Login · validadores y desafíos en memoria
- Front · repositorio de sesión
- Front · configuración de la aplicación
- Admin · pruebas de Usuarios en el SIGD
- Identidad · repositorio Django de usuarios
- crearAlmacenLocal
- GestorUsuarios
- render
- Admin · pruebas del repositorio
- Identidad · modelo Usuario
- base.py
- modulo-administracion.ts
- RestablecerPage
- accesibilidad.spec.mjs
- renderDlg
- sesion.repository.ts
- ConVigencia
- capturas.spec.mjs
- tipografia.spec.mjs
- Plan · montaje en el SIGD
- Reportes · API del padrón y permiso de módulo
- flujos.spec.mjs
- AccesoPage
- encabezado.spec.mjs
- datos-guardados.spec.mjs
- makePdf
- 0003_datos_iniciales.py
- informe-modulo.ts
- _Casos
- marca.ts
- P
- Reportes · datos de simulación
- Reportes · motor de Vicerrectoría (clase)
- Admin · diálogos de Usuarios
- basePlan
- renderConflict
- pdfName
- Reportes · archivo del motor (front)
- identidad/servicios.py
- Scripts (package.json)
- 0002_categorias_iniciales.py
- 0006_correo_sin_mayusculas.py
- 0007_roles_iniciales.py
- 0009_roles_secretarias.py
- Informe · pruebas de Mi informe

## God Nodes (most connected - your core abstractions)
1. `crearMotorPlan()` - 74 edges
2. `@angular/core` - 73 edges
3. `Usuario` - 71 edges
4. `crearMotorVicerrectoria()` - 70 edges
5. `nxApp()` - 51 edges
6. `SesionService` - 49 edges
7. `InformeMemoriaRepository` - 43 edges
8. `@angular/router` - 41 edges
9. `Informe` - 40 edges
10. `RepositorioUsuariosDjango` - 39 edges

## Surprising Connections (you probably didn't know these)
- `AccesoView` --uses--> `AccesoSerializer`  [INFERRED]
  backend/apps/identidad/api/views.py → backend/apps/identidad/api/serializers.py
- `ActivacionView` --uses--> `ActivacionSerializer`  [INFERRED]
  backend/apps/identidad/api/views.py → backend/apps/identidad/api/serializers.py
- `ActivarView` --uses--> `ActivarSerializer`  [INFERRED]
  backend/apps/identidad/api/views.py → backend/apps/identidad/api/serializers.py
- `UsuariosView` --uses--> `AltaUsuarioSerializer`  [INFERRED]
  backend/apps/identidad/api/views.py → backend/apps/identidad/api/serializers.py
- `ReenviarCodigoView` --uses--> `DesafioIdSerializer`  [INFERRED]
  backend/apps/identidad/api/views.py → backend/apps/identidad/api/serializers.py

## Import Cycles
- None detected.

## Communities (227 total, 133 thin omitted)

### Community 0 - "Admin · ayudantes de pruebas"
Cohesion: 0.23
Nodes (11): CLAVE_BD, CUENTA_DEMO, enviarAcceso(), FECHA_FIJA, normalizar(), NOCHE, diferencias(), estados() (+3 more)

### Community 1 - "identidad/api/views.py"
Cohesion: 0.13
Nodes (8): AccesoSerializer, ActivacionSerializer, ActivarSerializer, AltaUsuarioSerializer, DesafioIdSerializer, EdicionUsuarioSerializer, RecuperacionSerializer, RestablecerSerializer

### Community 2 - "bitacora/index.js"
Cohesion: 0.14
Nodes (10): crearControladorBitacora(), exportar(), init(), render(), ADR-0006, nxBitacora(), crearModeloBitacora(), ADR-0006 (+2 more)

### Community 3 - "Config Angular (angular.json)"
Cohesion: 0.04
Nodes (47): build, serve, test, builder, configurations, defaultConfiguration, options, cli (+39 more)

### Community 4 - "Docker Compose (con Mailpit)"
Cohesion: 0.04
Nodes (46): build, command, depends_on, env_file, environment, ports, volumes, context (+38 more)

### Community 6 - "Dependencias del frontend"
Cohesion: 0.14
Nodes (19): devDependencies, @angular/build@^22.3.0, @angular/cli@^22.3.0, @angular/compiler-cli@^22.3.0, jsdom@^31.0.0, prettier@^3.8.1, typescript@~6.0.2, vitest@^5.0.0 (+11 more)

### Community 7 - "Front · servicio de sesión"
Cohesion: 0.14
Nodes (5): SesionService, tieneModulos(), RolInforme, rolInformeGuard(), correr()

### Community 8 - "crearDominioPlan"
Cohesion: 0.10
Nodes (23): crearDominioPlan(), A(), be(), C(), de(), E(), F(), ge() (+15 more)

### Community 9 - "Front · repositorios y Administración"
Cohesion: 0.13
Nodes (8): PeriodosHttpRepository, PeriodosMemoriaRepository, PeriodosRepository, NuevoPeriodo, Periodo, PeriodosPage, EncabezadoPagina, PaginaPendiente

### Community 10 - "Apps Django por contexto"
Cohesion: 0.05
Nodes (12): AdministracionConfig, BitacoraConfig, CatalogoConfig, CoreConfig, DocentesConfig, DocumentosConfig, EstructuraConfig, IdentidadConfig (+4 more)

### Community 11 - "Generador de diagramas del modelo"
Cohesion: 0.16
Nodes (17): badge(), byName, dot(), edge(), esc(), fs, G, GROUPS (+9 more)

### Community 12 - "Admin · Usuarios"
Cohesion: 0.09
Nodes (18): crearControladorUsuarios(), abrir(), alMostrar(), dibujarPermisos(), guardar(), guardarEnSigd(), importar(), init() (+10 more)

### Community 13 - "Backend · repositorio genérico y periodos"
Cohesion: 0.10
Nodes (7): NoEncontrado, Periodo, Meta, RepositorioPeriodos, RepositorioPeriodosMemoria, ServicioPeriodos, ServicioPeriodosTest

### Community 14 - "Admin · Catálogos"
Cohesion: 0.09
Nodes (21): crearControladorCatalogos(), cambia(), enlaza(), limpia(), pintarCuerpo(), render(), ADR-0006, ADR-0006 (+13 more)

### Community 15 - "Estructura · campus y carreras"
Cohesion: 0.08
Nodes (4): Opciones, RepositorioEstructuraDjango, RepositorioEstructuraMemoria, OpcionesUsuario

### Community 16 - "Informe · revisión del jefe"
Cohesion: 0.09
Nodes (29): EstadoPill, PanelDeJefatura, accionesFila(), AccionFila, alertasDocente(), informeActivo(), nombreCorto(), PILDORA_ESTADO (+21 more)

### Community 17 - "Login · pruebas de la API (acceso, código y activación)"
Cohesion: 0.08
Nodes (9): ActivacionApiTest, AccesoTest, BaseAcceso, codigo_del_ultimo_correo(), CodigoPorCorreoTest, CsrfTest, LimitePorIPTest, otro_codigo() (+1 more)

### Community 18 - "backend"
Cohesion: 0.07
Nodes (35): defaults, env, runs-on, services, steps, run, DJANGO_SETTINGS_MODULE, POSTGRES_DB (+27 more)

### Community 19 - "Informe · pruebas de la revisión del jefe"
Cohesion: 0.40
Nodes (3): montar(), texto(), textos()

### Community 20 - "build-adrs.py"
Cohesion: 0.11
Nodes (3): cover(), center(), P()

### Community 22 - "@angular/core"
Cohesion: 0.09
Nodes (15): ModuloActivoService, ElementoNav, ModuloId, ModuloSigd, MODULOS, RESPONSABLE_PENDIENTE, invitadoGuard(), moduloGuard() (+7 more)

### Community 23 - "Admin · paquete y build"
Cohesion: 0.08
Nodes (24): author, bugs, url, description, devDependencies, @playwright/test@^1.65.1, vite@^8.3.8, homepage (+16 more)

### Community 24 - "Admin · ayudantes de identificadores"
Cohesion: 0.15
Nodes (19): esFechaValida(), fechaLegible(), idOf(), ADR-0006, crearRepositorio(), ADR-0006, aplicarMigraciones(), ADR-0006 (+11 more)

### Community 25 - "crearModeloPeriodos"
Cohesion: 0.11
Nodes (13): estadoDeVentana(), crearControladorPeriodos(), guardar(), init(), ADR-0006, nxPeriodos(), CAMPOS_VENTANA, crearModeloPeriodos() (+5 more)

### Community 26 - "Backend · enums y exportación"
Cohesion: 0.25
Nodes (6): FormatoExportacion, Archivo, DatosExportacion, Exportable, Exportador, ServicioExportacion

### Community 28 - "nxApp"
Cohesion: 0.08
Nodes (27): FUENTE_CUENTAS, esc(), fmt(), nxApp(), fillPeriods(), input(), irConFiltro(), navigate() (+19 more)

### Community 29 - "ServicioAcceso"
Cohesion: 0.14
Nodes (5): DesafioEmitido, DesafioVerificacion, Meta, RepositorioDesafios, ServicioAcceso

### Community 30 - "Admin · reglas de Usuarios y Catálogos"
Cohesion: 0.09
Nodes (24): hoyLocal(), includes(), crearModeloCatalogos(), coincide(), guardarRegistro(), historialRelacion(), revisar(), revisarRelacion() (+16 more)

### Community 31 - "Admin · adaptador HTTP de cuentas"
Cohesion: 0.15
Nodes (19): CODIGO_DE, crearCuentasHttp(), darDeAlta(), detalle(), editar(), enviar(), fallo(), leer() (+11 more)

### Community 32 - "crearMotorPlan"
Cohesion: 0.15
Nodes (23): crearMotorPlan(), capFooter(), chipText(), closeDlg(), closeRowAttempt(), derived(), extra(), fieldHtml() (+15 more)

### Community 33 - "RepositorioDesafiosMemoria"
Cohesion: 0.15
Nodes (3): Codigos, Reloj, ServicioAccesoDjangoTest

### Community 34 - "InformeHttpRepository"
Cohesion: 0.12
Nodes (4): ObservacionesLaterales, InformeHttpRepository, ClaveSeccion, Observacion

### Community 35 - "Identidad · servicio de usuarios y repositorio en memoria"
Cohesion: 0.10
Nodes (6): _con_fines(), _estado(), FichaListada, _historial_de_estados(), Movimiento, HistorialTest

### Community 36 - "RegistroActividad"
Cohesion: 0.08
Nodes (14): GrupoActividades, ArticuloAgregado, CapturaB, Casilla, ProyectoAgregado, SeccionInvestigacion, SeccionRegistros, AvisosService (+6 more)

### Community 37 - "reglas.ts"
Cohesion: 0.09
Nodes (40): IndiceSecciones, CampoCurso, SeccionDocencia, bloquesDocencia(), actividadesGenericas(), aNumero(), Apartado, cursoNuevo() (+32 more)

### Community 38 - "Herramientas · PDF (pdf.cjs)"
Cohesion: 0.13
Nodes (9): { execFileSync }, fs, htmlPath, nFk, pages, path, pdf, schema (+1 more)

### Community 39 - "Identidad · ayudantes de identificadores"
Cohesion: 0.14
Nodes (6): Migration, Migration, Migration, Migration, Migration, Migration

### Community 40 - "Identidad · modelos"
Cohesion: 0.08
Nodes (10): Rol, Meta, RepositorioUsuariosMemoria, ServicioUsuarios, ficha_de_prueba(), FichaDePrueba, _cuenta(), _cuenta() (+2 more)

### Community 41 - "Admin · Solicitudes (diálogos)"
Cohesion: 0.11
Nodes (22): crearControladorSolicitudes(), elegir(), render(), ADR-0006, ADR-0006, nxSolicitudes(), crearVistaSolicitudes(), pintarDetalle() (+14 more)

### Community 42 - "CI del sistema Node"
Cohesion: 0.18
Nodes (10): runs-on, steps, jobs, domain, name, on, run, uses (+2 more)

### Community 43 - "Estructura y Docentes · modelos (Chen V2)"
Cohesion: 0.05
Nodes (26): ModeloBase, Meta, Adscripcion, Meta, CategoriaDocente, Meta, Docente, Meta (+18 more)

### Community 44 - "Reportes · motor de Vicerrectoría (front)"
Cohesion: 0.08
Nodes (67): crearMotorVicerrectoria(), abrirDrawer(), accion(), active(), agrupar(), allowed(), aplicarAvanzadas(), aplicarColumnas() (+59 more)

### Community 45 - "Informe · repositorio en memoria"
Cohesion: 0.16
Nodes (6): copia(), fallo(), InformeMemoriaRepository, Rechazo, recientes(), regla()

### Community 46 - "Login · pantallas de acceso (front)"
Cohesion: 0.07
Nodes (22): ErrorAcceso, COMUNES, ReglaContrasena, REGLAS_CONTRASENA, reglasQueFaltan(), ActivarPage, CampoCodigo, soloDigitos() (+14 more)

### Community 47 - "Login · pruebas de activación"
Cohesion: 0.14
Nodes (10): ConflictoVersion, ErrorDominio, SinPermiso, CodigoExpirado, CodigoIncorrecto, ContrasenaInvalida, CorreoNoEnviado, DesafioInvalido (+2 more)

### Community 48 - "Versión Node · archivos"
Cohesion: 0.18
Nodes (6): assert, {chromium}, fs, {chromium}, fs, path

### Community 49 - "Admin · Inicio"
Cohesion: 0.16
Nodes (11): crearControladorInicio(), init(), render(), ADR-0006, nxInicio(), crearModeloInicio(), accesosHoy(), resumen() (+3 more)

### Community 50 - "Login · cuenta demo que se reinicia"
Cohesion: 0.15
Nodes (4): reiniciar_cuenta_demo_si_toca(), ReiniciarCuentaDemoMiddleware, ReinicioCuentaDemoTest, SembrarDemoFichaTest

### Community 51 - "Informe · contrato del repositorio"
Cohesion: 0.09
Nodes (26): informe(), informe(), borrador(), AlmacenInforme, armarInforme(), Contenido, Curso, datosIniciales() (+18 more)

### Community 52 - "bloques.ts"
Cohesion: 0.16
Nodes (23): ContenidoSeccionVista, Bloque, bloques(), bloquesInvestigacion(), celda(), ContenidoSeccion, contenidoSeccion(), evidenciaDe() (+15 more)

### Community 53 - "Informe"
Cohesion: 0.11
Nodes (3): InformeRepository, Informe, VistaPreviaPage

### Community 54 - "sigd.js"
Cohesion: 0.23
Nodes (10): isActive(), MOD, nav(), navItems(), NAVS, open(), out(), render() (+2 more)

### Community 64 - "Bitácora · repositorio y eventos"
Cohesion: 0.10
Nodes (10): EventoAuditoria, Meta, RepositorioBitacora, RepositorioBitacoraDjango, RepositorioBitacoraMemoria, BitacoraDjangoTest, BitacoraMemoriaTest, _Casos (+2 more)

### Community 65 - "Reportes · simulación y modelo del tablero (front)"
Cohesion: 0.20
Nodes (15): ACTIVIDADES, datosDesdePadron(), estadoPara(), generador(), periodosParaComparar(), SEMESTRES, simularDocente(), ana (+7 more)

### Community 105 - "RepositorioDocentes"
Cohesion: 0.09
Nodes (3): RepositorioDocentes, RepositorioEstructura, Ficha

### Community 109 - "Reportes · padrón: servicio y repositorios"
Cohesion: 0.06
Nodes (11): CampusOferta, DocentePadron, RepositorioPadron, RepositorioPadronDjango, RepositorioPadronMemoria, crear_servicio_reportes(), Padron, ServicioReportes (+3 more)

### Community 156 - "Login · correos (código e invitación)"
Cohesion: 0.13
Nodes (4): enviar_correo(), redactar_codigo(), redactar_invitacion(), CorreosTest

### Community 162 - "Informe · panel del docente"
Cohesion: 0.12
Nodes (4): PanelDelDocente, leerErrorInforme(), mensajeDeError(), RevisionPage

### Community 163 - "Herramientas · diagrama E-R (generate-er.cjs)"
Cohesion: 0.20
Nodes (8): by, fs, groups, {instance}, out, path, root, schema

### Community 164 - "Identidad · rutas de la API"
Cohesion: 0.24
Nodes (3): OpcionesUsuariosView, SesionView, UsuarioDetalleView

### Community 165 - "Identidad · pruebas de la API de alta de usuarios"
Cohesion: 0.07
Nodes (5): _alta(), AltaUsuarioApiTest, EditarUsuarioApiTest, FichaApiTest, ListaUsuariosApiTest

### Community 166 - "identidad/repositorios.py"
Cohesion: 0.11
Nodes (9): Alcance, EstadoCaptura, EstadoDocumento, EstadoRegistro, EstadoSeccion, EstadoUsuario, Modulo, TipoDocumento (+1 more)

### Community 167 - "Reportes · montaje en el SIGD"
Cohesion: 0.19
Nodes (8): VicerrectoriaHttpRepository, VicerrectoriaMemoriaRepository, VicerrectoriaRepository, ModuloVicerrectoria, PANTALLAS, RESTRINGIDAS_SECRETARIA, rolDelTablero(), rxjs

### Community 168 - "Docentes · modelos y repositorios (Chen V2)"
Cohesion: 0.10
Nodes (3): _orden_categorias(), RepositorioDocentesDjango, RepositorioDocentesMemoria

### Community 169 - "Admin · montaje en el SIGD (host.js)"
Cohesion: 0.11
Nodes (3): NxApi, NX, vistaAdmin

### Community 170 - "Estructura · API de periodos"
Cohesion: 0.20
Nodes (6): manejador_errores(), PeriodoSerializer, Meta, PeriodosView, PeriodoVigenteView, servicio()

### Community 172 - "crear_servicio_acceso"
Cohesion: 0.09
Nodes (13): AccesoView, ActivacionView, ActivarView, DatosInvalidos, DemasiadasSolicitudes, _desafio(), RecuperacionView, ReenviarCodigoView (+5 more)

### Community 173 - "Informe · catálogos en memoria"
Cohesion: 0.09
Nodes (22): CampoCatalogo, ACTIVIDADES, C, campo(), CATALOGO_MEMORIA, COMISION, COMITE, DESC (+14 more)

### Community 175 - "Identidad · cuenta demo"
Cohesion: 0.11
Nodes (7): cuenta(), detalle(), opciones(), _ref(), UsuarioSerializer, UsuariosView, crear_servicio_usuarios()

### Community 177 - "Dependencias (package.json)"
Cohesion: 0.14
Nodes (14): dependencies, @angular/common@^22.3.0, @angular/compiler@^22.3.0, @angular/core@^22.3.0, @angular/forms@^22.3.0, @angular/platform-browser@^22.3.0, @angular/router@^22.3.0, rxjs@~7.8.0 (+6 more)

### Community 180 - "Login · validadores y desafíos en memoria"
Cohesion: 0.08
Nodes (4): salud(), RepositorioDesafiosMemoria, ComposicionTest, ComposicionValidator

### Community 181 - "Front · repositorio de sesión"
Cohesion: 0.09
Nodes (8): CredencialesAcceso, Desafio, Perfil, DesafioDemo, fallo(), SesionHttpRepository, SesionMemoriaRepository, SesionRepository

### Community 182 - "Front · configuración de la aplicación"
Cohesion: 0.25
Nodes (5): App, appConfig, routes, proveerRepositorio(), environment

### Community 183 - "Admin · pruebas de Usuarios en el SIGD"
Cohesion: 0.14
Nodes (11): avisos(), ELENA, entrarAUsuarios(), HISTORIAL_LUIS, IXT, limpio(), LISTA, OPCIONES (+3 more)

### Community 184 - "Identidad · repositorio Django de usuarios"
Cohesion: 0.05
Nodes (11): RepositorioDjango, RepositorioPeriodosDjango, RepositorioDesafiosDjango, RepositorioUsuariosDjango, ActualizarTest, BusquedasTest, CrearConRolTest, CuentaActivaConRolTest (+3 more)

### Community 185 - "crearAlmacenLocal"
Cohesion: 0.31
Nodes (6): NXD, enrichDemoSeed(), makeSeed(), CLAVE_BD, crearAlmacenLocal(), cargar()

### Community 187 - "render"
Cohesion: 0.18
Nodes (16): badRev(), createPlan(), flush(), go(), logout(), navGo(), paintSave(), persist() (+8 more)

### Community 189 - "Identidad · modelo Usuario"
Cohesion: 0.06
Nodes (15): ReglaNegocio, PeriodosApiTest, id_de(), revisar(), _vigente_o_actual(), Usuario, Meta, _error_de_duplicado() (+7 more)

### Community 192 - "modulo-administracion.ts"
Cohesion: 0.28
Nodes (4): cargarModulo(), ModuloAdministracion, ADR-0006, Window

### Community 196 - "renderDlg"
Cohesion: 0.20
Nodes (15): canView(), decidable(), decide(), fail(), openDlg(), openRowDlg(), recordVisit(), renderDlg() (+7 more)

### Community 197 - "sesion.repository.ts"
Cohesion: 0.10
Nodes (14): API, ErrorApi, erroresInterceptor(), esRutaDelAcceso(), RUTAS_DEL_ACCESO, CODIGO_DEMO, DEMO, enmascararCorreo() (+6 more)

### Community 199 - "capturas.spec.mjs"
Cohesion: 0.33
Nodes (3): entrar(), PANTALLAS, VISTAS

### Community 201 - "Plan · montaje en el SIGD"
Cohesion: 0.25
Nodes (6): ModuloPlan, PANTALLA_A_RUTA, RUTA_A_PANTALLA, usuarioDelPlan(), ICONOS, PTCSS

### Community 202 - "Reportes · API del padrón y permiso de módulo"
Cohesion: 0.14
Nodes (5): acceso_a_modulo(), has_permission(), ServicioSesion, padron(), PadronView

### Community 205 - "encabezado.spec.mjs"
Cohesion: 0.50
Nodes (3): ANCHOS, entrar(), VISTAS

### Community 207 - "makePdf"
Cohesion: 0.33
Nodes (10): makePdf(), hex(), hs(), need(), page(), rect(), tab(), text() (+2 more)

### Community 213 - "P"
Cohesion: 0.39
Nodes (8): b(), L(), P(), saveHtml(), tile(), vCatalog(), vHome(), vSummary()

### Community 214 - "Reportes · datos de simulación"
Cohesion: 0.20
Nodes (9): BASE_DOCENTES, CAMPUS_PROTOTIPO, datosPrototipo(), DISTINCIONES, EVAL_CARRERA_PROTOTIPO, EXTRA_DOC, PERIODOS_PROTOTIPO, montar() (+1 more)

### Community 216 - "Admin · diálogos de Usuarios"
Cohesion: 0.18
Nodes (12): fechaDMA(), stateTag(), pintar(), crearVistaDialogosUsuarios(), abrirAlta(), abrirUsuario(), historiales(), selectInstitutionalArea() (+4 more)

### Community 218 - "basePlan"
Cohesion: 0.70
Nodes (5): allDone(), basePlan(), hist(), other(), seed()

### Community 223 - "Reportes · archivo del motor (front)"
Cohesion: 0.29
Nodes (5): ESTILOS, ICONOS, BODY, HD, DatosVicerrectoria

### Community 224 - "identidad/servicios.py"
Cohesion: 0.07
Nodes (8): atomico(), Proposito, Detalle, Edicion, enmascarar_correo(), generar_codigo_seguro(), hash_codigo(), PerfilSesion

### Community 226 - "Scripts (package.json)"
Cohesion: 0.29
Nodes (7): scripts, build, ng, start, start:demo, test, watch

### Community 234 - "Informe · pruebas de Mi informe"
Cohesion: 0.40
Nodes (3): montar(), texto(), textos()

## Knowledge Gaps
- **32 isolated node(s):** `ADR-0006`, `ADR-0006`, `ADR-0006`, `ADR-0006`, `ADR-0006` (+27 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 1133 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **133 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `NxApi` connect `Admin · montaje en el SIGD (host.js)` to `modulo-administracion.ts`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `crearMotorPlan()` (e.g. with `logout()` and `mount()`) actually correct?**
  _`crearMotorPlan()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0006`, `ADR-0006`, `ADR-0006` to the rest of the system?**
  _32 weakly-connected nodes found - possible missing edges._
- **Should `identidad/api/views.py` be split into smaller, more focused modules?**
  _Cohesion score 0.12987012987012986 - nodes in this community are weakly interconnected._
- **Why does `NX` connect `Admin · montaje en el SIGD (host.js)` to `nxApp`, `sigd.js`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `Usuario` (e.g. with `PeriodosApiTest` and `reiniciar_cuenta_demo_si_toca()`) actually correct?**
  _`Usuario` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Should `bitacora/index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14210526315789473 - nodes in this community are weakly interconnected._