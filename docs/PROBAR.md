# Cómo probar lo que hay

Se entra con **correo institucional + contraseña** (sin código). Contraseña de todas las cuentas demo: `Unistmo#2026`.
El código de 6 dígitos (5 minutos, 3 intentos) solo se usa para **activar una cuenta nueva** y para **recuperar la contraseña**.

| Cuenta (correo) | Qué ve |
|---|---|
| `coordinacion.sigd@unistmo.example` | Administración, Plan e Informe (administración + jefatura; la mejor para revisar el cambio de módulo) |
| `administracion@unistmo.example` | Solo Administración (Carlos Mendoza): las seis pantallas del módulo ya funcionan |
| `luis.lopez@unistmo.example` | Plan e Informe (docente + jefatura; Reportes es de Vicerrectoría, no del Jefe de carrera) |
| `ana.ramirez@unistmo.example` | Plan e Informe (docente) |
| `vicerrectoria@unistmo.example` | Solo Reportes (entra directo) |
| `diana.cruz@unistmo.example` | **Sin contraseña todavía**: sirve para probar «Activar mi cuenta» (su código llega a Mailpit o a la terminal; para recibirlo en un correo real, da de alta tu propia cuenta, ver opción C, paso 4). En desarrollo vuelve sola a «sin activar» **10 minutos** después de activarla (cámbialo con `SIGD_DEMO_REINICIO_MINUTOS` en `.env`; 0 = nunca). |

**¿Dónde veo el código (al activar o recuperar)?**

| Cómo lo corres | Dónde aparece |
|---|---|
| Sin Docker (opción C, `run-local.ps1`) | Llega por Gmail al correo registrado en la cuenta. La terminal de Django muestra los errores SMTP, no el código |
| Sin Docker, con `runserver` a mano | En la terminal de `runserver` |
| Con Docker (opción A) | En **Mailpit**: http://localhost:8025 |
| Con Docker y Gmail en `.env` | Llega por Gmail al correo registrado en la cuenta |
| Solo frontend (`npm run start:demo`) | Siempre es `246810` y la pantalla te lo recuerda |

## Opción A · Todo con Docker (recomendada)

Requiere Docker Desktop abierto.

```bash
git clone https://github.com/CaRLoSaRt09/sigd-login-implementado.git
cd sigd-login-implementado
cp .env.example .env          # en PowerShell: copy .env.example .env
docker compose up --build     # la primera vez tarda varios minutos
```

En otra terminal, una sola vez, crea las cuentas de prueba:

```bash
docker compose exec backend python manage.py sembrar_demo
```

Abre http://localhost:4200 · la API responde en http://localhost:8000/api/salud/

Para apagar: `Ctrl+C` y luego `docker compose down` (agrega `-v` si quieres borrar la base de datos).

### Con Docker y correos reales de Gmail

Agrega a tu `.env` los datos de una cuenta Gmail que envíe (la contraseña es una **contraseña de aplicación** de
Google, escrita sin espacios; cómo crearla, en el paso 1 de la opción C) y vuelve a levantar con
`docker compose up --build`:

```dotenv
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=1
EMAIL_HOST_USER=remitente@gmail.com
EMAIL_HOST_PASSWORD=xxxxxxxxxxxxxxxx
DEFAULT_FROM_EMAIL=remitente@gmail.com
```

`docker-compose.yml` toma esos valores en lugar de Mailpit. Para volver a Mailpit, borra o comenta esas líneas. La
prueba de alta y activación es la del paso 4 de la opción C. Si algo falla, el detalle está en
`docker compose logs backend` (`SMTPAuthenticationError` = contraseña de aplicación equivocada).

## Opción B · Solo el frontend, sin backend (para revisar diseño)

Requiere Node 24 (o 22.22+).

```bash
cd frontend
npm install
npm run start:demo
```

Abre http://localhost:4200. Usa datos en memoria con las mismas cuentas; lo que crees se pierde al recargar.

## Opción C · Sin Docker, todo local en Windows (SQLite + Gmail)

Requiere Python 3.12 o posterior, Node.js 24 y npm. El script local configura Django con SQLite, aplica migraciones,
carga las cuentas demo y activa el envío por Gmail SMTP. No uses Docker para estos pasos.

### 1. Preparar el `.env`

Desde la raíz del repositorio, crea tu archivo local y ábrelo:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Configura estos valores con una cuenta Gmail remitente y una contraseña de aplicación:

```dotenv
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_HOST_USER=remitente@gmail.com
EMAIL_HOST_PASSWORD=abcdefghijklmnop
EMAIL_USE_TLS=1
DEFAULT_FROM_EMAIL=remitente@gmail.com
```

Google requiere Verificación en 2 pasos para crear una contraseña de aplicación; es un código de 16 caracteres y
no la contraseña normal de Gmail. La ayuda oficial explica cómo crearla y por qué la opción puede no aparecer en
algunas cuentas [Google: contraseñas de aplicación](https://support.google.com/accounts/answer/185833). El script
local quita espacios, valida que tenga 16 caracteres y exige que `DEFAULT_FROM_EMAIL` sea igual a
`EMAIL_HOST_USER`. No subas `.env` a GitHub.

### 2. Preparar e iniciar Django

Abre una terminal PowerShell en la raíz del repositorio:

```powershell
py -3.13 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements\dev.txt
powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\run-local.ps1
```

Si solo tienes Python 3.12, cambia `-3.13` por `-3.12`. Si ya existe `backend\.venv`, omite la creación del
entorno. `run-local.ps1` lee el `.env` de la raíz, selecciona SQLite,
ejecuta las migraciones y `sembrar_demo` y deja Django escuchando en http://localhost:8000. Conserva abierta esta
terminal. La base local queda en `backend/db.sqlite3` y no se sube al repositorio.

### 3. Instalar e iniciar Angular

En una segunda terminal PowerShell:

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

Abre http://localhost:4200. El proxy del frontend reenvía `/api` a Django en el puerto 8000. El bundle integrado
de Administración ya está incluido en el repositorio; solo necesitas instalar las dependencias del subproyecto
`modulos/administracion` y ejecutar `npm.cmd run build:sigd` si cambias sus fuentes.

### 4. Probar el alta y la activación

1. Inicia sesión con `administracion@unistmo.example` y la contraseña demo `Unistmo#2026`.
2. En **Administración → Usuarios → Nuevo usuario**, registra un número libre, el nombre, un Gmail al que tengas
   acceso, rol **Docente** y estado **Activo**.
3. La pantalla dice «Usuario guardado. Le enviamos un correo para activar su cuenta.». En la bandeja del
   destinatario (revisa también Spam) llega **«SIGD · Tu cuenta está lista»**, con el botón «Activar mi cuenta».
   Ese aviso no trae código.
4. Cierra sesión y abre el enlace del correo (o «Activar mi cuenta» en la pantalla de acceso). Escribe el correo
   registrado: llega un **segundo correo, «SIGD · Activa tu cuenta»**, con el código de 6 dígitos. Escríbelo y crea
   una contraseña que cumpla los requisitos.
5. Inicia sesión con el nuevo correo y la contraseña que acabas de crear.

El alta solo admite los roles con equivalencia configurada en Django. Si el aviso no sale (SMTP mal configurado),
la cuenta se crea igual y la pantalla lo dice: «Usuario guardado, pero no se pudo enviar el correo de aviso…»; el
error queda en la terminal del backend. Si lo que falla es el correo del código, «Activar mi cuenta» muestra «No
pudimos enviar el correo con tu código…». La pantalla de activación responde igual si el correo no corresponde a
una cuenta pendiente, por lo que primero hay que registrar la cuenta desde Administración.

**¿Por qué dos correos?** Si el aviso del alta trajera el código, «Activar mi cuenta» tendría que reutilizar ese
mismo código, y cualquiera que escribiera tu correo en esa pantalla podría gastarte los 3 intentos. Cada código se
crea en el momento en que la persona lo pide (`docs/LOGIN_CONTRATO.md`).

## Qué revisar

1. **Acceso**: entra con `ana.ramirez@unistmo.example` y una contraseña equivocada (debe mostrar el error). Luego con la correcta: entras directo.
1b. **Activar cuenta**: «Activar mi cuenta» → `diana.cruz@unistmo.example` → código (Mailpit con Docker, terminal con `runserver`) + contraseña nueva que cumpla la lista → «Tu cuenta está activa» → «Iniciar sesión» con esa contraseña. Si se usa un correo que no existe, la pantalla responde igual pero no llega código (a propósito).
1c. **Código** (en la activación o en la recuperación): escribe uno incorrecto («Código incorrecto. Te quedan 2 intentos»), luego el correcto. Con 3 errores seguidos se bloquea y hay que pedir otro. El reenvío se habilita al minuto.
1d. **Recuperar contraseña**: «¿Olvidaste tu contraseña?» → correo → código + contraseña nueva → aviso verde en el acceso → entra con la nueva. Con un correo que no existe la pantalla responde igual (a propósito).
2. **Entrada directa**: al iniciar sesión se entra directo al primer módulo del perfil, sin pantalla intermedia: Ana a Plan, Coordinación a Administración, Vicerrectoría a Reportes. Con más de un módulo se cambia desde la barra superior.
3. **Marco**: cambia de módulo en la barra superior; el menú lateral cambia con él. Prueba «Ocultar menú» y recarga (recuerda la preferencia).
4. **Celular**: en el navegador, F12 → modo dispositivo (390 px). El menú se abre con el botón ☰.
5. **Roles en el menú**: en Plan, Ana (`ana.ramirez@…`) ve «Mi plan» e «Historial»; Luis (`luis.lopez@…`) además ve «Bandeja de revisión».
6. **Administración**: con `administracion@…` recorre las seis pantallas del menú. En Inicio, «Accesos hoy» debe contar tu acceso; al dar clic en una cifra (p. ej. «Usuarios activos») te lleva a esa pantalla y el menú lateral la marca. Sus datos se guardan en el navegador.
6b. **Ejemplo con API**: entra a http://localhost:4200/admin/periodos-api. Crea un periodo; luego otro con fechas encimadas: Django lo rechaza con «Las fechas se traslapan con otro periodo».
7. **Permisos**: con Ana escribe a mano http://localhost:4200/admin/usuarios: te regresa a su módulo (Plan). Aunque se llame a la API directo, Django responde 403.

## Pruebas automáticas

```bash
# Backend (234 pruebas) · contra PostgreSQL, la misma base del sistema (con el contenedor db encendido).
# Django crea una base aparte (test_sigd) y la borra al terminar: no toca tus datos.
docker compose run --rm --no-deps backend python manage.py test --settings=config.settings.test

# Frontend (50 pruebas) · desde PowerShell en frontend
npx.cmd ng test --watch=false
```

Además, cada push a la rama ejecuta las dos suites en GitHub Actions (pestaña **Actions** del repo).
