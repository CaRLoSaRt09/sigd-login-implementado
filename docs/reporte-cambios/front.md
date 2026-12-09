# Reporte · agente de Front — acceso por correo con código

## Qué se hizo
Pantallas de inicio de sesión por correo institucional con código de 6 dígitos y recuperación de contraseña,
programadas contra la API de `SesionService` de `docs/LOGIN_CONTRATO.md`. No se tocó `core/`, `layout/`, `marco.css` ni el backend.

## Rutas (`app.routes.ts`)
`acceso` ahora tiene hijos, todos perezosos (`loadComponent`) y con `invitadoGuard`:

| Ruta | Componente | Guards extra |
|---|---|---|
| `/acceso` | `AccesoPage` | — |
| `/acceso/verificar` | `VerificarPage` | `desafioGuard('ACCESO')` |
| `/acceso/recuperar` | `RecuperarPage` | — |
| `/acceso/restablecer` | `RestablecerPage` | `desafioGuard('RECUPERACION')` |
| `/acceso/**` | redirige a `/acceso` | |

`desafioGuard` (`features/acceso/comun/desafio.guard.ts`): sin desafío en curso del propósito correcto, regresa a `/acceso`.

## Pantallas
- **`/acceso`**: correo (`type="email"`, `autocomplete="email"`, validación de formato) + contraseña con mostrar/ocultar. Envía `iniciarAcceso` → `/acceso/verificar`. Error `credenciales` en el aviso de siempre (borra la contraseña y le da foco). Enlace «¿Olvidaste tu contraseña?» bajo la contraseña. Conserva panel de identidad, franja, ayuda (texto actualizado: ya no dice que el sistema no envía correos) y nota de seguridad. Con `?aviso=contrasena-actualizada` muestra el aviso verde «Tu contraseña se actualizó» y limpia el parámetro de la barra (`Location.replaceState`). Al entrar descarta cualquier desafío a medias.
- **`/acceso/verificar`**: «Enviamos un código de 6 dígitos a an***@…», campo de código, intentos restantes, cuenta regresiva m:ss hasta `expira_en`, botón **Reenviar código** (habilitado desde `reenviar_desde` y con `reenvios_restantes` > 0; muestra «Puedes reenviarlo en 0:45» / «Te quedan N reenvíos» / «Ya no quedan reenvíos»), **Volver** (`olvidarDesafio` + `/acceso`). Errores: `codigo_incorrecto` bajo el campo con intentos restantes; `codigo_expirado` y vencimiento local → aviso y botón «Verificar» deshabilitado; `intentos_agotados` / `desafio_invalido` / intentos en 0 → se oculta el formulario y solo queda «Volver a iniciar sesión»; `reenvio_no_permitido` → aviso. Éxito → `sesion.rutaInicial()`. Con `codigo_demo` muestra una nota discreta «Modo demostración: el código es 246810».
- **`/acceso/recuperar`**: correo → `solicitarRecuperacion` → `/acceso/restablecer`. El texto es neutral en ambas pantallas («Si el correo está registrado, te enviamos un código…»).
- **`/acceso/restablecer`**: código + contraseña nueva + confirmación (cada una con mostrar/ocultar). Valida en el cliente que haya 6 dígitos y que coincidan; muestra la lista `detalle.mensajes` de `contrasena_invalida` bajo la contraseña nueva. Mismos intentos / cuenta regresiva / reenvío que verificar; si se bloquea ofrece «Solicitar un código nuevo». Éxito → `/acceso?aviso=contrasena-actualizada`.

## Componentes comunes (`features/acceso/comun/`)
- `MarcoAcceso` (`<sigd-marco-acceso>`): panel verde de identidad + tarjeta con franja y nota de seguridad; el contenido se proyecta. Elimina el HTML repetido en las 4 pantallas.
- `CampoCodigo` (`<sigd-campo-codigo>`): un solo `<input>` con `inputmode="numeric"`, `autocomplete="one-time-code"`, `maxlength=6`; al escribir o pegar deja solo dígitos («Código: 246 810» → `246810`).
- `EstadoDesafio` (`<sigd-estado-desafio>`): intentos, cuenta regresiva y reenvío (llama a `reenviarCodigo`; emite `reenviado` / `fallo` para que la página muestre avisos).
- `tiempo.ts` (`segundosHasta`, `mmss`, `minutosEnPalabras`, `relojPorSegundo`), `errores.ts` (`leerError`: normaliza errores http/memoria con textos de respaldo), `correo.ts` (patrón de correo).

## Diseño y accesibilidad
- Mismo HTML/clases del prototipo (`.login .access .identity .entry-in .stripe .pt .desc .fld .fl .fw .fc .fe .notice .lg-btn .lnote .hbox .sec`, íconos Tabler). Lo nuevo está al final de `_sigd.scss` en `// ---- Acceso: verificación y recuperación ----`, acotado a `.login` y solo con variables existentes: `.notice.ok`, chips `.desafio-estado` (ámbar `--warn` cuando urge), `.reenvio`, `.demo-nota`, código grande con cifras tabulares, `.lnote.olvido`, `.btn.volver`, `.ayuda`.
- Etiquetas en todos los campos; `aria-invalid` y `aria-describedby` hacia ayuda y error; errores con ícono + texto (nada de solo color); `role="alert"` en avisos de error y `role="status"` en los de éxito; `aria-live` en los errores de campo.
- Cuenta regresiva: el m:ss visible es `aria-hidden`; para lectores hay texto en minutos y una región `aria-live="polite"` que solo cambia cada minuto y al vencer (no anuncia cada segundo).
- Foco: al abrir verificar/restablecer va al código; en cada error al campo que falló; tras reenviar, al código.

## Pruebas
- `ng build` (producción) y `ng build --configuration development`: sin errores.
- `ng test --watch=false`: 8 archivos, 36 pruebas en verde (5 archivos / 14 pruebas nuevas en `features/acceso/comun/`: tiempo, errores, guard, campo de código y estado del desafío).
- Navegador (Chrome + Playwright, modo demo, 1366×800 y 390×800), sin desborde horizontal en ninguna pantalla y sin errores de consola:
  acceso → código incorrecto (2 de 3 intentos, foco al campo) → pegar «Código: 246 810» → entra a `/modulos`;
  recuperar → restablecer (no coinciden; `contrasena_invalida` con 2 mensajes) → aviso en `/acceso` → entra con la contraseña nueva;
  3 códigos incorrectos → bloqueo; `/acceso/verificar` sin desafío → `/acceso`.
  Con reloj simulado: reenvío deshabilitado 60 s, luego habilitado; al reenviar aviso + reinicio de la espera; a los 15 min «El código venció» y «Verificar» deshabilitado; «Volver» → `/acceso`.
- Capturas en `docs/reporte-cambios/capturas/`: `01-acceso-correo-escritorio`, `02-verificar-codigo-incorrecto-escritorio`, `03-dentro-tras-verificar`, `04-restablecer-contrasena-invalida-movil`, `05-acceso-aviso-contrasena-actualizada`, `06-verificar-intentos-agotados-movil`.

## Pendientes / notas
- Al recargar `/acceso/verificar` o `/acceso/restablecer` el desafío (en memoria del servicio) se pierde y se regresa a `/acceso`; es lo que pide el contrato. Si se quisiera sobrevivir a la recarga, tendría que persistirlo `core/sesion/`.
- El texto de ayuda de la contraseña nueva («al menos 8 caracteres…») resume los validadores por defecto de Django; si Mari cambia `AUTH_PASSWORD_VALIDATORS`, conviene ajustarlo.
- No se probó contra el backend real (solo modo demo); los textos de error usan `mensaje` del servidor y, si falta, uno de respaldo.
