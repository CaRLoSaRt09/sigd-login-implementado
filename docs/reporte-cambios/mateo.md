# Reporte de cambios · Mateo (conexión backend ↔ frontend del acceso con código)

Rama `login-correo-verificacion`. Sin commits. Contrato: `docs/LOGIN_CONTRATO.md` (sin cambios; tampoco en
`dominio_acceso.py` ni en `perfil.model.ts`).

## Qué hice

### Backend
- **API** `apps/identidad/api/`: rutas del contrato bajo `/api/identidad/` (`acceso/`, `acceso/verificar/`,
  `acceso/reenviar/`, `recuperacion/`, `recuperacion/reenviar/`, `recuperacion/restablecer/`). Vistas delgadas
  que llaman a `crear_servicio_acceso()`. `acceso/verificar/` hace `login(request, usuario, backend=ModelBackend)`
  y responde el perfil con `ServicioSesion`. `DesafioSerializer` saca las fechas en ISO 8601 con zona
  (`America/Mexico_City`, p. ej. `…-06:00`).
- **`POST sesion/` eliminado** → 405 (solo `DELETE` exige sesión, para que el POST no dé 403 antes del 405).
  `GET sesion/` usa `ensure_csrf_cookie` (entrega `csrftoken`).
- Cuerpos con forma inválida (falta un campo…) → `400 {codigo: "datos_invalidos", mensaje, detalle: {campos}}`,
  la misma forma uniforme que el resto de errores (error propio de la API, en `views.py`).
- **Settings**: `AUTH_PASSWORD_VALIDATORS` estándar (similitud con correo/nombre, mínimo 8, comunes, solo
  dígitos); correo por entorno (`EMAIL_BACKEND`, `EMAIL_HOST/PORT/HOST_USER/HOST_PASSWORD/USE_TLS/USE_SSL/TIMEOUT`,
  `DEFAULT_FROM_EMAIL`); tasas del límite por IP y `NUM_PROXIES`.
- **Docker**: servicio `mailpit` (8025 web, 1025 SMTP); el backend en Docker envía ahí (fijado en `environment`,
  gana a `.env`). `.env.example` documenta las variables nuevas en la sección del esqueleto.

### Frontend (`core/sesion/`, `core/http/`)
- `sesion.repository.ts`: contrato `SesionRepository` (`actual`, `iniciarAcceso`, `verificarAcceso`,
  `reenviarCodigo(desafio)`, `solicitarRecuperacion`, `restablecerContrasena`, `cerrar`); sin el viejo `iniciar`.
  - `SesionHttpRepository`: rutas del contrato; `reenviarCodigo` elige `acceso/` o `recuperacion/` por `proposito`.
  - `SesionMemoriaRepository`: cuentas demo por **correo**, contraseña `Unistmo#2026`, código fijo `246810`
    en `codigo_demo`; simula 3 intentos, 15 min, reenvío (60 s, máx. 3), recuperación (incluida la cuenta
    inexistente) y validación de contraseña. Errores como `HttpErrorResponse` con `error = {codigo, mensaje, detalle}`
    y el mismo HTTP que el backend. Exporta `PASSWORD_DEMO`, `CODIGO_DEMO` y un reloj `ahora` sustituible en pruebas.
- `sesion.service.ts`: signals `perfil` y `desafio`; `iniciarAcceso`, `verificarCodigo`, `reenviarCodigo`,
  `solicitarRecuperacion`, `restablecerContrasena`, `olvidarDesafio`. Conserva `autenticado`, `modulos`,
  `etiquetaRol`, `rutaInicial`, `asegurarCargada`, `cerrar`, `limpiar` (ahora también limpia el desafío),
  `tieneRol`, `avisarInicioDeSesion`/`accesoPendiente`. Si un error trae `detalle.intentos_restantes` actualiza
  el desafío; con `intentos_agotados` lo pone en 0. Sin desafío en curso (o de otro propósito) falla como
  `desafio_invalido` sin llamar al repositorio.
- `errores.interceptor.ts`: los 4xx de `/api/identidad/acceso/…` y `/api/identidad/recuperacion/…` ya **no**
  limpian la sesión ni mandan a `/acceso` (los maneja la pantalla). El resto sigue igual.
- `proxy.conf.mjs`: sin cambios (ya manda `/api` a Django).

## Decisiones
- **CSRF**: DRF exime sus vistas del middleware y `SessionAuthentication` solo valida CSRF con usuario
  autenticado. Como todo el flujo es sin sesión, la base `VistaAccesoPublica` lleva
  `method_decorator(csrf_protect, name="dispatch")`: sin cookie `csrftoken` + cabecera `X-CSRFToken` → 403.
  El front ya manda `X-CSRFToken` (`withXsrfConfiguration` en `app.config.ts`); la cookie sale en `GET sesion/`,
  que el guard llama antes de mostrar `/acceso`. `login()` rota el token; Angular lee la cookie nueva solo.
- **Correo por entorno**: `base` = SMTP por variables; `dev` = consola por defecto (código en la terminal de
  `runserver`), sobreescribible con `EMAIL_BACKEND`; `test` = `locmem` (forzado); `prod` = SMTP con TLS activado
  por defecto.
- **Límite por IP**: throttle de DRF con la caché de Django, solo en `acceso/` (10/min) y `recuperacion/`
  (5/min), configurables con `SIGD_LIMITE_ACCESO` / `SIGD_LIMITE_RECUPERACION`. Responde
  `429 {codigo: "demasiadas_solicitudes", detalle: {segundos}}`. `verificar` y `reenviar` ya tienen sus límites
  en el servicio (3 intentos, 60 s, 3 reenvíos).

## Pruebas
- Backend `manage.py test` (settings de prueba): **44 pruebas OK** (incluye las de Mari).
  `tests/test_api_acceso.py` (17): flujo completo con `mail.outbox`, código no reutilizable, credenciales
  inválidas sin correo, código incorrecto (intentos 2), intentos agotados → 429, desafío inexistente, reenvío
  inmediato → 429 con `segundos`, cuerpo incompleto → `datos_invalidos`, `POST sesion/` → 405, CSRF (403 sin
  token; 200 con cookie+cabecera; DELETE con token rotado), límite por IP en acceso y recuperación, recuperación
  con correo existente/inexistente (misma forma, un solo correo, desafío vacío no acepta), restablecer y entrar
  con la nueva (la vieja falla), contraseña débil → 422, desafío de recuperación no inicia sesión.
  `tests/test_sesion.py` (4): GET 204 + cookie CSRF, perfil con sesión, `POST sesion/` → 405, cerrar sesión.
- Frontend `npx ng test --watch=false`: **8 archivos, 36 pruebas OK** (servicio con repositorio en memoria:
  acceso + verificación, aviso a módulos, número de empleado ya no sirve, intentos 3→0 y bloqueo, vencimiento,
  reenvíos, recuperación existente/inexistente, restablecer, contraseña débil; guards; interceptor nuevo).
- `npx ng build --configuration development`: **OK** (las pantallas del agente de Front ya usan la API nueva).

## Pendientes y riesgos
- **Caché del límite**: sin `CACHES` configurado es `LocMemCache` por proceso; con varios workers de gunicorn
  el límite se multiplica. En producción conviene Redis/BD como caché y `SIGD_NUM_PROXIES=1` detrás de nginx
  (si no, `X-Forwarded-For` se toma completo y la IP es falsificable).
- `acceso/reenviar/` acepta también desafíos de recuperación (y al revés): el servicio no recibe propósito.
  Impacto bajo (el desafío sigue siendo del mismo correo). Si se quiere estricto: añadir `proposito` a
  `reenviar_codigo` (cambio de contrato, Mari).
- SMTP caído → `send_mail` lanza excepción y la API responde 500 HTML (decisión de Mari: que se note). Se podría
  traducir a un `503 {codigo: "correo_no_disponible"}` en la vista si se prefiere.
- Modo demo: `codigo_demo` solo viene cuando la cuenta existe (en recuperación de un correo inexistente no hay
  pista, porque ese desafío nunca acepta código). Las contraseñas cambiadas en demo viven en memoria (se pierden
  al recargar).
