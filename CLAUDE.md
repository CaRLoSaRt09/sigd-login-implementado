# Instrucciones de trabajo (SIGD)

## Antes que nada: herramientas que necesitas

Revisa que las tengas. Si alguna falta, instálala antes de empezar.

| Herramienta | Para qué | Cómo revisar | Cómo instalar |
|---|---|---|---|
| **graphify** (paquete `graphifyy`, con doble «y»; versión usada: 0.9.124) | Leer y actualizar el grafo del código (`graphify-out/`) | `graphify --help` | `pip install graphifyy` |
| **Skill de graphify para tu agente** (opcional) | Que Claude Code, Codex, Cursor… usen el grafo directo | — | `graphify install --platform claude` (o `codex`, `cursor`, `agents`…) |
| **Python 3.12+** (se usa 3.13) | Backend Django | `python --version` | python.org |
| **Node 24** y npm | Frontend Angular, módulo Administración y versión Node | `node --version` | nodejs.org (LTS 24) |
| Dependencias del backend | Django, DRF… | — | `cd backend && python -m venv .venv`, activar el entorno, y `pip install -r requirements/dev.txt` |
| Dependencias del frontend | Angular | — | `cd frontend && npm install` |
| Docker Desktop (opcional) | Levantar todo con `docker compose up --build`, con PostgreSQL y Mailpit | `docker --version` | docker.com |

El grafo **ya viene en el repo** (`graphify-out/graph.json`, `graph.html` y `GRAPH_REPORT.md`). No hay que generarlo para leerlo: solo se actualiza con `graphify update .` después de cambiar código (sección 4).


Estas instrucciones son para cualquier persona o agente (Claude, Codex, Cursor…) que vaya a cambiar algo en este repositorio. La regla principal es esta:

> **Primero lee el grafo para saber dónde está cada cosa. Después trabaja. Al terminar, actualiza el grafo.**

El grafo está en `graphify-out/`. Es un mapa del código (clases, funciones, archivos y cómo se conectan) agrupado en comunidades con nombre en español, por ejemplo «Login · API de acceso».

---

## 0. Mapa rápido (léelo primero)

**Qué es.** El SIGD (Sistema Integral de Gestión Docente, UNISTMO) tiene 4 módulos: **Administración** (`/admin`), **Plan de Trabajo** (`/plan`), **Informe de Actividades** (`/informe`) y **Vicerrectoría/Reportes** (`/reportes`). Cada usuario entra a los módulos que le dan sus roles. El negocio está en `docs/CONTEXTO.md`.

**Cómo está armado.** Angular 22 (`frontend/`) → Django 6.1 + DRF (`backend/`) → PostgreSQL 17 (también en las pruebas automáticas). Docker Compose levanta db, backend, frontend y Mailpit. Las dos mitades usan **patrón repositorio** (sección 2).

**El grafo ya tiene las conexiones.** `graphify-out/graph.json` sabe qué clase llama a cuál, qué archivo importa qué y qué pruebas cubren qué. **No revises archivo por archivo**: pregúntale al grafo con `graphify query`, `explain`, `path` o `affected` (sección 1) y abre solo lo que te señale. Las comunidades tienen nombre en español, y el prefijo dice de qué zona son:

| Prefijo de la comunidad | Qué cubre |
|---|---|
| `Login · …` | Iniciar sesión, activar cuenta, recuperar contraseña, códigos por correo y reglas de contraseña (back y front) |
| `Identidad · …` | Usuario, roles y su vigencia, modelos y datos demo |
| `Backend · …` | Base común: errores (`ErrorDominio`), repositorio genérico, periodos |
| `Front · …` | Arranque, interceptor HTTP, sesión, guards, barra con el cambio de módulo |
| `Admin · …` | El módulo Administración (proyecto Vite aparte en `modulos/administracion`) |
| `Herramientas · …`, `Versión Node · …`, `CI …`, `Docker …` | Scripts, la versión Node que convive en la raíz, CI y Docker |

**Qué funciona hoy y qué no** (para no buscar lo que no existe):

| Zona | Estado | Dónde |
|---|---|---|
| Acceso: correo + contraseña; código por correo solo para **activar cuenta** y **recuperar contraseña** | ✅ Completo, con pruebas | `backend/apps/identidad/`, `frontend/src/app/features/acceso/`, contrato en `docs/LOGIN_CONTRATO.md` |
| Sesión, roles y módulos por rol | ✅ | `identidad/servicios.py` (`MODULOS_POR_ROL`), `frontend/src/app/core/sesion/`, `core/modulos/modulos.registry.ts` |
| Marco común (barra lateral y cabecera con el cambio de módulo; al entrar se va directo al primer módulo, sin pantalla intermedia) | ✅ | `frontend/src/app/layout/` |
| Periodos | ✅ API de ejemplo con Django | `backend/apps/estructura/`, pantalla `/admin/periodos-api` |
| Administración (6 pantallas) | 🟡 Funciona; **las cuentas ya son de Django** (en el SIGD), lo demás todavía **guarda en el navegador (localStorage)** | `modulos/administracion/` (se compila con `npm run build:sigd`), montaje en `features/administracion/integracion/` |
| Vicerrectoría / Reportes (5 pantallas y expediente) | 🟡 Funciona con el diseño del prototipo; **el padrón es real** (`GET /api/reportes/padron/`), horas, semáforo, reprobación y SNII **son simulación** hasta que existan Plan e Informe | `features/reportes/` (tablero en `integracion/`), `backend/apps/reportes/`, contrato en `docs/REPORTES_CONTRATO.md` |
| Plan e Informe | ⚪ Solo rutas con «pendiente» | `features/plan-trabajo/`, `features/informe-actividades/` |
| Campus, carreras, categorías, ficha docente y bitácora (tablas del modelo Chen V2, mismos nombres) | ✅ Modelos, repositorios y pruebas; **sin API ni pantalla propia** (las usa Usuarios; editarlas es Catálogos) | `backend/apps/estructura/`, `backend/apps/docentes/`, `backend/apps/bitacora/` |
| Las otras apps de Django (`plan_trabajo`, `informe`, `catalogo`, `documentos`, …) | ⚪ Solo esqueleto: sin modelos, API ni pruebas | `backend/apps/<app>/` |
| Usuarios desde Administración | ✅ Completo en Django dentro del SIGD: lista con estado (sin activar, activo, inactivo), alta con campus, carrera y categoría, edición con movimientos (fecha efectiva y motivo), baja y reactivación con motivo, historiales y bitácora (`/api/identidad/usuarios/`, `usuarios/<id>/`, `usuarios/opciones/`); importar aún no tiene API | `backend/apps/identidad/`, contrato en `docs/USUARIOS_CONTRATO.md` |
| Versión Node (sistema anterior) | Convive, no se mezcla | `src/`, `public/`, `test/` en la raíz y `README-node.md` |

**Datos para probar:** `python manage.py sembrar_demo` crea las cuentas demo (contraseña `Unistmo#2026`). Entre ellas está `diana.cruz@unistmo.example`, que no tiene contraseña para que se pueda probar la activación; en desarrollo vuelve sola a «sin activar» cada 10 minutos. Los pasos están en `docs/PROBAR.md`.

**Historia y decisiones:** `docs/REPORTE_CAMBIOS.md` (lo más reciente arriba) y `docs/DECISIONES.md`. ADR-010 y ADR-011 (`docs/adr/`) proponían otra identidad, con el login a través del sistema Node; **no** es lo implementado (ver «Unión con `main`» en el reporte).

---

## 1. Antes de tocar nada: leer el grafo

1. Abre `graphify-out/GRAPH_REPORT.md`. Ahí están:
   - las comunidades y sus archivos;
   - los nodos más conectados (los «hubs»: si cambias uno, afectas a mucho);
   - las conexiones que sorprenden.
2. Si quieres verlo, abre `graphify-out/graph.html` en el navegador. Necesita internet para cargar la librería de dibujo.
3. Busca lo que vas a tocar con la terminal (instalación en la sección 4):

   ```bash
   graphify query "recuperar contraseña"                       # qué nodos y archivos tienen que ver
   graphify explain "ServicioAcceso"                           # qué es y con qué se conecta
   graphify path "AccesoView" "RepositorioDesafiosDjango"      # cómo se conectan dos piezas
   graphify affected "RepositorioUsuariosDjango"               # qué se rompe si lo cambias
   graphify god-nodes                                          # los archivos/clases más centrales
   ```

   Si la respuesta sale cortada, sube `--budget 6000` o baja `--depth 1`. El front y el back se comunican por HTTP, así que el grafo no los une con una flecha. Para ir de una pantalla a su API, busca la ruta (por ejemplo `/api/identidad/acceso/`) con `graphify query`.
4. Con eso ya sabes **qué archivos abrir**. Ábrelos y léelos antes de editar. El grafo indica dónde buscar, pero no sustituye leer el código.

Si el grafo no encuentra algo que sí existe, es probable que esté desactualizado: corre `graphify update .` (sección 4) y vuelve a buscar.

## 2. Mientras trabajas: respetar la arquitectura

Antes de un cambio grande, lee lo que aplique:

| Documento | Para qué |
|---|---|
| `docs/CONTEXTO.md` | Qué es el SIGD, roles y módulos |
| `docs/ARQUITECTURA.md` | Capas, carpetas y patrón repositorio |
| `docs/MODULOS.md` | Qué pantalla del prototipo va en qué módulo |
| `docs/FLUJO_TRABAJO.md` | Ramas, commits y revisión |
| `docs/DECISIONES.md` | Por qué se eligió cada cosa |
| `docs/LOGIN_CONTRATO.md` | API de inicio de sesión, código y recuperación |
| `docs/USUARIOS_CONTRATO.md` | API de usuarios: alta, lista, edición, baja, ficha, estados e historial |
| `docs/REPORTES_CONTRATO.md` | API del padrón de Vicerrectoría y qué datos del tablero son reales o simulación |
| `docs/PROBAR.md` | Cómo levantar y probar el sistema |

Reglas que no se rompen:

- **Backend (Django):** `api → servicios → repositorios → models`. Las vistas no consultan modelos directamente: llaman a un servicio, y el servicio usa un repositorio (con su versión Django y su versión en memoria para pruebas). Los errores de negocio se lanzan como `ErrorDominio` y salen como `{codigo, mensaje, detalle}`.
- **Frontend (Angular):** componentes standalone con signals. Cada repositorio tiene versión `Http` y versión `Memoria`, y se elige con `proveerRepositorio(...)` según `environment.fuenteDatos`.
- **Estilos:** `frontend/src/styles/marco.css` es copia fiel del prototipo y **no se edita**. Los ajustes van en `_sigd.scss`. Los íconos son de Tabler.
- **Administración** (`modulos/administracion`) es un proyecto aparte que se compila con `npm run build:sigd`. No edites a mano el `.js` compilado de `frontend/public/modulos/`.
- **No toques Vicerrectoría/Reportes** si tu tarea es de otro módulo.
- **No pongas nombres de empresas responsables** en documentos ni en código. Usa el marcador `[aquí empresa se encarga de ...]`.
- La versión Node (`src/`, `public/`, `test/` en la raíz y `README-node.md`) convive con el esqueleto. No la mezcles con `frontend/` ni con `backend/`.

## 3. Al terminar

1. **Pruebas.**
   ```bash
   docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test   # backend, contra PostgreSQL (contenedor db encendido)
   cd frontend && npm test                    # frontend
   cd frontend && npm run build               # que compile
   ```
2. **Reporte de cambios.** Agrega una entrada en `docs/REPORTE_CAMBIOS.md` con fecha, qué cambió, qué archivos tocaste y cómo se prueba. Escríbelo en lenguaje sencillo.
3. **Actualizar el grafo** (sección 4) y subir `graphify-out/` en el mismo commit que el código.
4. Commit en tu rama, nunca directo en `main`. Para llegar a `main` se abre un PR.

## 4. Instalar y actualizar el grafo

Una sola vez (Python 3.10 o más):

```bash
pip install graphifyy          # sí, con doble «y»
```

Después de cada cambio de código, desde la raíz del repo:

```bash
graphify update .
```

- Funciona sin internet y sin IA, porque lee el código directamente.
- Respeta `.graphifyignore`, que ya deja fuera el bundle compilado, los `package-lock.json`, `prototipo-referencia/` y la versión Node de la raíz. Si agregas una carpeta que no debe entrar al mapa, ponla ahí. Ancla con `/` las rutas de la raíz (`/src/`, no `src/`), porque si no excluirías también `frontend/src`.
- Si borraste mucho código y el grafo queda más chico, usa `graphify update . --force`.
- Los nombres en español de las comunidades están en `graphify-out/.graphify_labels.json`. Al reagrupar, algunas comunidades pueden salir como «Community N» o con un nombre que ya no les queda. Si es una que tocaste, ponle nombre a mano en ese archivo y corre `graphify cluster-only . --no-label` para regenerar el reporte. Las comunidades chicas sin nombre son normales.

Se suben al repo `graph.json`, `graph.html`, `GRAPH_REPORT.md` y `.graphify_labels.json`. La caché (`graphify-out/cache/`) y `manifest.json` (fechas de cada máquina) son locales y están en `.gitignore`.
