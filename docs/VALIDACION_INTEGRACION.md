# Validación de la integración de Plan de Trabajo

> **Aviso (4 de diciembre de 2026):** este documento describe la integración del PR #2 (identidad en Node y Plan en un iframe). Esa parte **no quedó en `main`**: al unir el PR #3 se eligió que Django sea dueño de los usuarios. Lo que sí está implementado se explica en `README.md` y en `docs/REPORTE_CAMBIOS.md` («Unión con `main`»). El documento se conserva como antecedente; su ratificación sigue pendiente entre equipos (ver D11 en `docs/DECISIONES.md`).

Fecha local: 30/11/2026, America/Mexico_City. Las ejecuciones de GitHub muestran 01/12/2026 UTC. Datos exclusivamente sintéticos; no se hizo un despliegue institucional.

## Evidencia ejecutada

La revisión funcional se verificó en el commit [`4f1ec522d59b689edf89b6358692a33da9650736`](https://github.com/Poxym/sigd-sistema/commit/4f1ec522d59b689edf89b6358692a33da9650736), además de las comprobaciones posteriores del PR. [Ejecución completa con PostgreSQL y navegador](https://github.com/Poxym/sigd-sistema/actions/runs/46553610986), [capturas y logs del recorrido](https://github.com/Poxym/sigd-sistema/actions/runs/46553610986/artifacts/15441673755).

| Comprobación | Resultado | Qué demuestra |
| --- | --- | --- |
| Dominio Node, incluida privacidad del bootstrap y UUID v7 | 33 correctas; 2 de proveedores omitidas en la ejecución sin servicios externos | Reglas, concurrencia, idempotencia, historial y alcance del dominio |
| Backend Django con dominio real y SQLite aislado | 20 correctas, sin omisiones | CSRF, sesión canónica y controladores; incluye tres pruebas conservadas del servicio de Periodo |
| Pruebas Angular y compilación | 5 correctas; compilación correcta | Servicio de sesión, guards y código Angular compilable |
| Migraciones PostgreSQL 17 | Primera y segunda ejecución correctas | SQL canónico y creación de sigd_control; no reaplicación |
| Migraciones Django sobre el mismo servidor PostgreSQL | Correctas en sigd_control | No crean django_migrations ni sustituyen las columnas canónicas de public |
| Contrato y restricciones físicas | 58 tablas, columnas exactas y 90 FK físicas verificadas | La base real corresponde a schema.json y al repositorio PostgreSQL |
| Proveedor PostgreSQL real | 2 correctas | Persistencia, reversión transaccional e Informe A-I con arreglos anidados |
| Django → dominio → PostgreSQL 17 | 20 correctas, sin omisiones | Recorrido autenticado con proveedor real, permisos, cambio de contraseña y Plan/Informe |
| Navegador Chrome: Angular → Django → dominio → PostgreSQL | 12 comprobaciones correctas; 0 errores de JavaScript | Acceso, Plan, navegación, sesión, dispositivos y contraseña temporal |

El recorrido del navegador comprende: acceso Angular con CSRF; selector de módulos; Plan sin un segundo login; alta; navegación lateral con regreso; 1440/768/390 px sin desborde y título visible; menú móvil; retorno al enrutador Angular al cambiar de módulo; recuperación al recargar; cierre común; alta canónica de usuario; cambio obligatorio de contraseña temporal. Las capturas se tomaron después de concluir la transición responsive de la barra lateral y se revisaron visualmente.

Las pruebas HTTP además rechazan origen ajeno, escritura sin CSRF, consulta de un Plan ajeno, publicación de catálogo por docente, revisión vencida y edición después del envío. Se repite el envío con la misma clave de idempotencia, se aprueba tras visitar las secciones y se crea un Informe que señala la versión aprobada exacta. La contraseña temporal bloquea la captura hasta su cambio.

## Contrato común de los tres repositorios

El blob Git de `src/schema.json` y `modelo/schema.json` consultado es `364768cae0efc0df453e30f9a0a0a1204c781b7d` en `sigd-sistema`, `sigd-postgres` y `sigd-firebase`.

SHA-256: `62bc627884a95e8ee8fc4bdde19be2a5614f9a0da0fc0fbc8c0b35481667ca81`.

La CI toma las migraciones PostgreSQL de un commit explícito del repositorio real, no de una recreación local. `tools/check_contract.py` comprueba columnas y relaciones físicas, además de la separación de los esquemas. Los UUID v7 y las reglas compartidas se sincronizan en los tres repositorios; el modelo físico de negocio no se altera en esta integración.

## Documentos y diagrama

- ADR-010: 7 páginas; contexto, drivers, decisión, alternativas, consecuencias y trazabilidad, siguiendo la organización del ADR-006 de referencia.
- ADR-011: 8 páginas; entidades, cardinalidades, integridad física, reglas del servicio, alternativas y límites.
- E-R/relacional: 11 páginas; dos conceptuales y las láminas físicas completas. Las vistas conceptuales tienen 9/12 entidades y 10/17 relaciones del subconjunto, con cero superposiciones de nodos en la comprobación geométrica.
- Se renderizaron y revisaron todas las páginas de los PDF finales; se conservaron fuentes editables Markdown, Mermaid, DOT/SVG y Draw.io. El Draw.io corresponde al modelo relacional completo previo, con el mismo contrato canónico; las dos vistas conceptuales nuevas tienen fuentes DOT/SVG propias.

La revisión visual no convierte la comprobación geométrica en una garantía universal de ausencia de cruces. La vista general física está destinada a ampliarse; las láminas por dominio conservan el detalle legible.

## Límites de la evidencia

No se probó producción, usuarios institucionales, carga de 114 usuarios concurrentes ni un Firebase real en la nube en esta sesión. Firebase conserva su proveedor y contrato; esta entrega no declara una nueva validación de emulador ni despliegue Firebase. Informe, Reportes y Administración conservan el avance real de sus equipos en Angular. Plan sigue usando su UI y dominio originales detrás de Django; no se declara una migración nativa completa.

La configuración Compose es de desarrollo. Antes de una operación institucional se requieren configuración productiva de TLS/secretos, aprovisionamiento de cuentas reales, revisión de permisos de infraestructura y mediciones de carga. Los ADR están pendientes de ratificación interequipos.
