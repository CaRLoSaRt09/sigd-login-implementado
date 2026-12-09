# Reporte de cambios · Mari (backend, dominio del login)

## Qué hice
Base del acceso por correo + contraseña + código de 6 dígitos, y de la recuperación de contraseña,
según `docs/LOGIN_CONTRATO.md`. Sin cambios en `dominio_acceso.py` ni en la API.

## Archivos
| Archivo | Cambio |
|---|---|
| `backend/apps/identidad/models.py` | Nuevo modelo `DesafioVerificacion` (`verification_challenges`) |
| `backend/apps/identidad/migrations/0003_desafios_verificacion.py` | Migración nueva |
| `backend/apps/identidad/repositorios.py` | `RepositorioDesafios` (Protocol) + `…Django` + `…Memoria`; `RepositorioUsuarios` gana `buscar`, `buscar_por_correo_activo`, `guardar_contrasena`; nuevo `RepositorioUsuariosMemoria` |
| `backend/apps/identidad/correo.py` | Nuevo: `EnviadorCorreo`, `EnviadorCorreoDjango`, `EnviadorCorreoMemoria`, `redactar_codigo()` |
| `backend/apps/identidad/servicios.py` | `ServicioAcceso` + `crear_servicio_acceso()`; `ServicioSesion` y `MODULOS_POR_ROL` intactos |
| `backend/apps/identidad/tests/test_acceso.py` | 19 pruebas nuevas (17 en memoria, 2 con BD) |
| `backend/apps/identidad/management/commands/sembrar_demo.py` | Si la cuenta demo ya existía, sincroniza su correo y la reactiva; mensaje final indica dónde llega el código. La contraseña sigue siendo `Unistmo#2026` |

## Decisiones
- **Hash del código:** `salted_hmac` de Django con HMAC-SHA256, `SECRET_KEY` y el id del desafío como parte del mensaje
  (`"<desafio_id>:<codigo>"`). Mismo código en dos desafíos → hashes distintos; sin la `SECRET_KEY` no se puede
  probar por fuerza bruta el millón de códigos posibles. Comparación con `constant_time_compare`. Cambiar la
  `SECRET_KEY` invalida los códigos pendientes (duran 15 min, aceptable).
- **Código:** `secrets.randbelow(10**6)` con ceros a la izquierda. Reloj y generador se inyectan por constructor.
- **Desafío vacío** (recuperación con correo inexistente o cuenta inactiva): se guarda con `usuario = NULL` y
  `codigo_hash = ""`, nunca coincide; responde, gasta intentos y se «reenvía» igual que uno real, sin mandar correo.
- **Tercer error:** lanza `IntentosAgotados` (no `CodigoIncorrecto` con 0) y deja el desafío `bloqueado`. Uno
  bloqueado tampoco se puede reenviar (`IntentosAgotados`): hay que volver a empezar.
- **Código con formato inválido** (no son 6 dígitos) cuenta como intento fallido.
- **Orden de comprobación:** desafío válido → bloqueado → vencido → código. Un desafío vencido sí se puede
  reenviar (si quedan reenvíos), porque el reenvío reinicia los 15 min.
- **Restablecer:** primero el código, luego `validate_password(password, user=usuario)`. Si la contraseña es
  débil se lanza `ContrasenaInvalida(mensajes=[…])` y el código **sigue sirviendo** (no se gasta). Al
  restablecer se invalidan todos los desafíos abiertos del usuario (acceso y recuperación). Las sesiones
  abiertas caen solas porque Django firma la sesión con el hash de la contraseña.
- **Credenciales:** mensaje único «Correo o contraseña incorrectos.» para correo inexistente, cuenta inactiva o
  contraseña mala; si el correo no existe se calcula un hash de relleno para igualar tiempos.
  Se usa `check_password` de `hashers` (no el del modelo) para que el servicio no guarde nada al verificar.
- **Concurrencia:** `consumir_intento` y `marcar_usado` son `UPDATE` condicionales en BD (no hay doble uso ni más
  de 3 intentos aunque lleguen peticiones simultáneas).
- Correos normalizados con `strip().lower()`; la búsqueda es `iexact` y solo cuentas activas. El correo se envía
  a la dirección guardada del usuario; `correo_enmascarado` sale del correo que se pidió.

## Pruebas
`manage.py test` (settings de prueba): **44 pruebas, todas OK**, incluidas las de la API de Mateo en ese momento.
Cubren: código correcto, incorrecto (bajan intentos), 3 errores → bloqueo, vencimiento a los 15 min, reenvío
(antes de 60 s falla con `segundos`, después funciona, máximo 3, reinicia intentos y vencimiento, el código
anterior deja de servir), nuevo acceso invalida el anterior, recuperación con correo existente e inexistente
(misma respuesta, sin correo), contraseña débil, restablecimiento correcto, el código no se guarda en claro,
mensaje único de credenciales y el flujo completo contra la BD.

## Para Mateo (API)
- `verificar_acceso` devuelve el `Usuario`; la vista hace `login(request, usuario)` (hay un solo backend de auth).
- `DesafioEmitido` trae `datetime` con zona: serializar `expira_en` y `reenviar_desde` en ISO.
- Los errores llevan `mensaje` en español listo para mostrar y `detalle` según el contrato.
- `reenviar_codigo` sirve para acceso y recuperación (no recibe propósito).
- Si el correo no sale (SMTP caído) `send_mail` lanza excepción (500): preferí que se note.

## Pendientes y riesgos
- Enviar el correo dentro de la petición hace que la recuperación con correo existente tarde un poco más que
  con uno inexistente (canal de tiempos). Mitigación futura: enviar en segundo plano (cola/tarea).
- Falta limitar el número de desafíos por correo/IP (spam de correos); el throttling de la API ayuda.
- Reenvíos simultáneos del mismo desafío podrían colarse ambos (se guarda con `save`, no `UPDATE` condicional);
  impacto bajo.
- Falta una tarea de limpieza de desafíos vencidos (hay índice en `expira_en` para ello).
