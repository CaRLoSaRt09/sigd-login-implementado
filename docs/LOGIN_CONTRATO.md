# Contrato del acceso: correo + contraseña, y código por correo para activar o recuperar

Documento compartido por quienes trabajan el login (backend, API y front). Si algo de aquí no se puede cumplir,
se anota en el reporte de cambios en lugar de cambiar el contrato por cuenta propia.

## Reglas de negocio

| Regla | Valor |
|---|---|
| Iniciar sesión | **Correo institucional + contraseña**, sin código. Una cuenta sin activar responde «correo o contraseña incorrectos» |
| Activar cuenta | Para cuentas dadas de alta **sin contraseña**. Paso 1: correo → llega un código; **cada solicitud crea un desafío nuevo** y el anterior deja de servir (nunca se devuelve uno que ya existía: con su id, un extraño podría gastar los intentos del código que le llegó a la persona). Al darla de alta, Administración solo manda un aviso **sin código** (`USUARIOS_CONTRATO.md`). Paso 2: código + contraseña nueva + confirmación → la cuenta queda activa. **No inicia sesión**: después se entra con correo y contraseña |
| Recuperar contraseña | Paso 1: correo → llega un código. Paso 2: código + contraseña nueva + confirmación |
| El código | **6 dígitos**, vence a los **5 minutos**, **3 intentos** (al tercero se bloquea). La pantalla muestra cuánto le queda; al llegar a cero ya no sirve |
| Reenvío | Cuando **vence** el código (a los 5 minutos), máximo 3 por solicitud. Cada reenvío genera un código nuevo (el anterior deja de servir) y reinicia los 5 min y los 3 intentos |
| No revelar cuentas | Activar o recuperar con un correo que no existe (o, al activar, con una cuenta ya activada o dada de baja) responde **igual**: se crea un desafío "vacío" que nunca acepta código y no se manda correo |
| Guardado del código | Nunca en claro: HMAC-SHA256 con la `SECRET_KEY`. Comparación en tiempo constante |
| Contraseña nueva | Mínimo 8 caracteres, una mayúscula, una minúscula, un número, un carácter especial, que no sea común ni parecida al correo o al nombre. Lo revisan los validadores de Django + `apps/identidad/validadores.py`; la pantalla muestra la misma lista (`core/sesion/reglas-contrasena.ts`) |
| Orden al activar o restablecer | Primero el código (un código incorrecto gasta un intento) y después la contraseña (si no cumple, el código sigue sirviendo). La pantalla no envía nada si la contraseña no cumple la lista, para no gastar intentos |

## Backend · servicio (`apps/identidad/servicios.py`)

```python
class ServicioAcceso:
    def iniciar_acceso(self, correo: str, password: str) -> Usuario: ...          # sin código
    def solicitar_activacion(self, correo: str) -> DesafioEmitido: ...
    def activar_cuenta(self, desafio_id: str, codigo: str, password: str) -> None: ...
    def solicitar_recuperacion(self, correo: str) -> DesafioEmitido: ...
    def restablecer_contrasena(self, desafio_id: str, codigo: str, password_nueva: str) -> None: ...
    def reenviar_codigo(self, desafio_id: str) -> DesafioEmitido: ...             # activación o recuperación

def crear_servicio_acceso() -> ServicioAcceso: ...   # con los repositorios Django
```

Errores (en `apps/identidad/dominio_acceso.py`, heredan de `ErrorDominio`; la API los convierte a JSON):

| Excepción | `codigo` | HTTP | `detalle` |
|---|---|---|---|
| `CredencialesInvalidas` | `credenciales` | 400 | — |
| `DesafioInvalido` | `desafio_invalido` | 400 | — (no existe, ya se usó o es de otro propósito) |
| `CodigoIncorrecto` | `codigo_incorrecto` | 400 | `intentos_restantes` |
| `CodigoExpirado` | `codigo_expirado` | 410 | — |
| `IntentosAgotados` | `intentos_agotados` | 429 | — |
| `ReenvioNoPermitido` | `reenvio_no_permitido` | 429 | `segundos` (espera restante; 0 si ya no quedan reenvíos) |
| `ContrasenaInvalida` | `contrasena_invalida` | 422 | `mensajes` (lista de textos, p. ej. «Falta una mayúscula.») |
| `CorreoNoEnviado` | `correo_no_enviado` | 503 | — (el servidor de correo falló; el desafío se cierra y la persona vuelve a empezar) |

Solo una cuenta real provoca envío, así que con el servidor de correo caído `correo_no_enviado` sí delata que la cuenta
existe. Se acepta: es una falla de operación pasajera, y la alternativa sería decir «listo» sin que llegue el código.

## Backend · API (`apps/identidad/api/`)

Todas bajo `/api/identidad/`, con CSRF (cookie `csrftoken` → cabecera `X-CSRFToken`; `GET sesion/` entrega la cookie).

| Método y ruta | Cuerpo | Respuesta correcta |
|---|---|---|
| `GET sesion/` | — | 200 `Perfil` o 204 sin sesión |
| `DELETE sesion/` | — | 204 |
| `POST acceso/` | `{correo, password}` | 200 `Perfil` y **se inicia la sesión** (cookie). Límite por IP: 10/min |
| `POST activacion/` | `{correo}` | 200 `Desafio` (propósito `ACTIVACION`), exista o no la cuenta. Límite por IP: 5/min |
| `POST activacion/reenviar/` | `{desafio_id}` | 200 `Desafio` |
| `POST activacion/activar/` | `{desafio_id, codigo, password}` | 204 (no inicia sesión) |
| `POST recuperacion/` | `{correo}` | 200 `Desafio` (propósito `RECUPERACION`), exista o no la cuenta. Límite por IP: 5/min |
| `POST recuperacion/reenviar/` | `{desafio_id}` | 200 `Desafio` |
| `POST recuperacion/restablecer/` | `{desafio_id, codigo, password_nueva}` | 204 |

Ya no existen `POST sesion/` (405), `acceso/verificar/` ni `acceso/reenviar/` (404).

Errores: `{"codigo": "...", "mensaje": "texto para mostrar", "detalle": {...}}` con el HTTP de la tabla anterior.

### JSON `Desafio`

Las fechas son ISO 8601 en UTC (`Z`).

```json
{
  "desafio_id": "0193…",
  "proposito": "ACTIVACION",
  "correo_enmascarado": "di***@unistmo.example",
  "expira_en": "2026-12-01T00:55:00Z",
  "intentos_restantes": 3,
  "reenviar_desde": "2026-12-01T00:55:00Z",
  "reenvios_restantes": 3
}
```

### Correo

Asunto `SIGD · Activa tu cuenta` o `SIGD · Recupera tu contraseña`. Texto plano con el código, cuánto dura y un aviso de "si no fuiste tú, ignora este mensaje", más una versión HTML con el mismo contenido (`templates/identidad/codigo_verificacion.html`, que extiende `correo_base.html`).
El alta desde Administración manda otro correo, `SIGD · Tu cuenta está lista` (`invitacion.html`), con el enlace a `{SIGD_URL_FRONTEND}/acceso/activar` y **sin código**.
En desarrollo sin Docker se usa el backend de consola de Django: **el código aparece en la terminal de `runserver`** (solo si la cuenta existe y aplica). Con Docker, Mailpit en http://localhost:8025. Para enviar a Gmail mediante SMTP, configura en `.env` `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=1`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` (contraseña de aplicación de Google) y `DEFAULT_FROM_EMAIL` correspondiente al remitente Gmail. No uses la contraseña habitual de Gmail ni la guardes en el repositorio.

## Frontend · tipos y servicio (`core/sesion/`)

```ts
export interface CredencialesAcceso { correo: string; password: string }
export interface Desafio { desafio_id; proposito: 'RECUPERACION' | 'ACTIVACION'; correo_enmascarado; expira_en; intentos_restantes; reenviar_desde; reenvios_restantes; codigo_demo?: string }

// SesionService (lo que usan las pantallas)
perfil: Signal<Perfil | null>
desafio: Signal<Desafio | null>                                       // activación o recuperación en curso
iniciarAcceso(c: CredencialesAcceso): Observable<Perfil>               // al ok: perfil + aviso a módulos
solicitarActivacion(correo: string): Observable<Desafio>              // guarda el desafío
activarCuenta(codigo: string, password: string): Observable<void>     // limpia el desafío al ok; no inicia sesión
solicitarRecuperacion(correo: string): Observable<Desafio>
restablecerContrasena(codigo: string, passwordNueva: string): Observable<void>
reenviarCodigo(): Observable<Desafio>                                  // según desafio().proposito
olvidarDesafio(): void
```

Los errores llegan como `HttpErrorResponse` con `error = {codigo, mensaje, detalle}`. Si un error trae
`detalle.intentos_restantes`, el servicio actualiza `desafio().intentos_restantes`.

El repositorio en **memoria** (`npm run start:demo`) usa siempre el código `246810` y lo devuelve en `codigo_demo` para que la pantalla lo muestre. Tiene la cuenta pendiente `diana.cruz@unistmo.example`. El de **http** nunca trae `codigo_demo`.

**Cuenta demo con Django (solo desarrollo):** `diana.cruz@unistmo.example` vuelve a quedar sin activar cuando lleva `SIGD_DEMO_REINICIO_MINUTOS` (10 por defecto) activada. Lo hace `apps/identidad/demo.py` (middleware que solo está en `config/settings/dev.py`), para poder probar la activación varias veces.

## Frontend · pantallas (`features/acceso/`)

| Ruta | Pantalla |
|---|---|
| `/acceso` | «Bienvenido a tu espacio.»: correo + contraseña → «Entrar a mi espacio». Abajo: «Activar mi cuenta» y «¿Olvidaste tu contraseña?» |
| `/acceso/activar` | Paso 1 de 2: correo → «Enviar código» |
| `/acceso/activar/contrasena` | Paso 2 de 2: código + contraseña nueva (lista de requisitos) + confirmar → «Activar mi cuenta»; luego «Tu cuenta está activa» con «Iniciar sesión» (lleva el correo ya escrito) |
| `/acceso/recuperar` | Correo para recuperar |
| `/acceso/restablecer` | Código + contraseña nueva (lista de requisitos) + confirmación, reenviar, cuenta regresiva |

Todas con `invitadoGuard`. `activar/contrasena` y `restablecer` sin desafío en curso regresan a `/acceso`.

## Quién toca qué (para no pisarse)

| Agente | Archivos |
|---|---|
| **Mari** | `backend/apps/identidad/{models.py, repositorios.py, servicios.py, correo.py, migrations/, tests/test_acceso*.py, tests/test_activacion.py, validadores.py, management/commands/sembrar_demo.py}` |
| **Mateo** | `backend/apps/identidad/api/*`, `backend/apps/identidad/tests/test_api_acceso.py`, `backend/apps/identidad/tests/test_sesion.py`, `backend/config/settings/*`, `docker-compose.yml`, `.env.example`, `frontend/src/app/core/sesion/*` (incluye specs), `frontend/proxy.conf.mjs` |
| **Front** | `frontend/src/app/features/acceso/**`, `frontend/src/app/app.routes.ts`, al final de `frontend/src/styles/_sigd.scss` (sección propia) |
| Todos | Su propio reporte: `docs/reporte-cambios/<nombre>.md` |
