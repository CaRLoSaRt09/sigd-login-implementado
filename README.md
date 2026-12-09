# SIGD · Inicio de sesión implementado

**SIGD (Sistema Integral de Gestión Docente, Universidad del Istmo).** Este repositorio contiene la implementación del **inicio de sesión** dentro de la arquitectura del sistema:

- **Frontend:** Angular 22.
- **Backend:** Django 6.1 + Django REST Framework.
- **Base de datos:** PostgreSQL 17.
- **Contenedores:** Docker Compose.

**Qué hace el login**

- **Iniciar sesión** con correo institucional y contraseña. Cada persona entra directo al módulo que le corresponde por su rol.
- **Activar la cuenta:** el administrador da de alta a la persona sin contraseña; ella pide un **código de 6 dígitos por correo** y crea su propia contraseña.
- **Recuperar la contraseña** con el mismo tipo de código.
- **Reglas del código:** dura **5 minutos**, da **3 intentos** y se puede pedir otro cuando vence (máximo 3 veces). Se guarda cifrado (HMAC-SHA256), nunca tal cual.
- **Protecciones:** sesión en cookie HttpOnly, CSRF, límite de intentos por minuto y respuestas que no revelan qué correos tienen cuenta.

---

## 1. Requisitos

| Para | Necesitas |
|---|---|
| Opción A (recomendada) | **Docker Desktop** abierto |
| Opción B (sin Docker) | **Python 3.12+** (se usa 3.13) y **Node.js 24** con npm |
| Opción C (solo ver pantallas) | **Node.js 24** con npm |

Descarga el proyecto:

```bash
git clone https://github.com/CaRLoSaRt09/sigd-login-implementado.git
cd sigd-login-implementado
```

---

## 2. Cómo levantarlo

### Opción A · Con Docker (recomendada)

```bash
cp .env.example .env              # en PowerShell: copy .env.example .env
docker compose up --build         # la primera vez tarda varios minutos
```

Cuando termine, en **otra terminal** y una sola vez, crea las cuentas de prueba:

```bash
docker compose exec backend python manage.py sembrar_demo
```

| Qué | Dirección |
|---|---|
| Sistema (frontend) | http://localhost:4200 |
| Correos de prueba (Mailpit): aquí llega el código | http://localhost:8025 |
| API (salud) | http://localhost:8000/api/salud/ |

Para apagarlo: `Ctrl+C` y luego `docker compose down`. Agrega `-v` si además quieres borrar la base de datos.

### Opción B · Sin Docker (Windows, con SQLite)

**Terminal 1, el backend:**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # si PowerShell lo bloquea: Set-ExecutionPolicy -Scope Process Bypass
pip install -r requirements/dev.txt
$env:DB_ENGINE = "sqlite"             # va en CADA terminal nueva del backend
python manage.py migrate
python manage.py sembrar_demo
python manage.py runserver
```

**Terminal 2, el frontend:**

```powershell
cd frontend
npm install
npm start
```

Abre http://localhost:4200. En esta opción, el **código de verificación aparece en la Terminal 1** (la del `runserver`).

> Para que el código llegue a un correo real de Gmail, sigue la «Opción C» de [docs/PROBAR.md](docs/PROBAR.md), que usa `backend\run-local.ps1` y una contraseña de aplicación de Google. Esa contraseña va solo en tu `.env`, que nunca se sube al repositorio.

### Opción C · Solo las pantallas, sin backend

```bash
cd frontend
npm install
npm run start:demo
```

Usa datos en memoria. El código de verificación siempre es `246810` y la pantalla te lo recuerda.

---

## 3. Cuentas de prueba

La contraseña de todas es **`Unistmo#2026`**.

| Correo | Rol | Al entrar va a |
|---|---|---|
| `ana.ramirez@unistmo.example` | Docente | Plan de Trabajo |
| `luis.lopez@unistmo.example` | Docente y Jefe de carrera | Plan de Trabajo (también Informe) |
| `vicerrectoria@unistmo.example` | Vicerrectoría | Reportes (Panel de Control General) |
| `administracion@unistmo.example` | Administrador | Administración |
| `coordinacion.sigd@unistmo.example` | Administrador y Jefe de carrera | Administración (también Plan e Informe) |
| `diana.cruz@unistmo.example` | Docente **sin activar** (no tiene contraseña) | Sirve para probar «Activar mi cuenta» |

Diana vuelve sola a «sin activar» **10 minutos** después de activarla, para poder repetir la prueba.

---

## 4. Qué probar

1. **Iniciar sesión:** entra con `ana.ramirez@unistmo.example` / `Unistmo#2026`. Llega directo a su Plan de Trabajo.
2. **Error de credenciales:** escribe mal la contraseña. Sale «Correo o contraseña incorrectos», sin decir cuál de los dos falló.
3. **Activar la cuenta:** en el acceso entra a **Activar mi cuenta**, escribe `diana.cruz@unistmo.example`, busca el código (en Mailpit, en la terminal o en Gmail, según cómo lo levantaste), escribe una contraseña que cumpla las reglas y después entra con ella.
4. **Código incorrecto:** en el paso anterior, escribe mal el código. Sale «Te quedan 2 intentos».
5. **Recuperar la contraseña:** «¿Olvidaste tu contraseña?» con cualquier cuenta activa. Llega el código y se pone una contraseña nueva.
6. **Permisos por rol:** entra con `luis.lopez@unistmo.example` y escribe `/reportes` en la dirección. El sistema lo regresa a su módulo, porque Reportes es solo de Vicerrectoría.

**Pruebas automáticas** (opcional):

```bash
# backend, con Docker y el contenedor db encendido
docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test
# frontend
cd frontend && npm test
```

---

## 5. Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Backend del login (modelos, servicio, repositorios, API) | `backend/apps/identidad/` |
| Reglas del código (6 dígitos, 5 min, 3 intentos) | `backend/apps/identidad/dominio_acceso.py` |
| Pantallas del acceso (Angular) | `frontend/src/app/features/acceso/` |
| Sesión, guards y repositorio de sesión (Angular) | `frontend/src/app/core/sesion/` |
| Contrato de la API del login | [docs/LOGIN_CONTRATO.md](docs/LOGIN_CONTRATO.md) |
| Guía detallada para probar | [docs/PROBAR.md](docs/PROBAR.md) |
| Arquitectura (capas y patrón repositorio) | [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) |

**Arquitectura en una línea:**
- Backend: `api → servicios → repositorios → modelos`.
- Frontend: `pantalla → servicio → repositorio (Http o Memoria)`.

Cada repositorio tiene una versión real y una en memoria para las pruebas.

---

## 6. Problemas comunes

| Mensaje | Qué pasa y cómo se arregla |
|---|---|
| `failed to resolve host 'db'` | Corriste el backend sin Docker y sin SQLite. En esa terminal escribe `$env:DB_ENGINE = "sqlite"` y vuelve a correr. |
| `No se encuentra la ruta .\.venv\Scripts\Activate.ps1` | Falta crear el entorno: `python -m venv .venv`. Revisa que diga `Scripts`, con «s». |
| PowerShell no deja ejecutar `Activate.ps1` | Ejecuta `Set-ExecutionPolicy -Scope Process Bypass` y vuelve a activar. |
| No llega el código | Con Docker míralo en http://localhost:8025; con `runserver`, en su terminal. Si usas Gmail, revisa que la contraseña de aplicación esté en `.env`, sin espacios. |
| La pantalla dice «Demasiados intentos» | Es el límite por minuto. Espera los segundos que indica. |
