# ADR-010: Integración de Plan de Trabajo, identidad única y persistencia compartida

> **Aviso (4 de diciembre de 2026):** este documento describe la integración del PR #2 (identidad en Node y Plan en un iframe). Esa parte **no quedó en `main`**: al unir el PR #3 se eligió que Django sea dueño de los usuarios. Lo que sí está implementado se explica en `README.md` y en `docs/REPORTE_CAMBIOS.md` («Unión con `main`»). El documento se conserva como antecedente; su ratificación sigue pendiente entre equipos (ver D11 en `docs/DECISIONES.md`).

- Fecha: 30/11/2026
- Versión: 1.0
- Responsable: The Seven
- Estado: implementado técnicamente; pendiente de ratificación interequipos

## 1. Contexto y problema

Descripción del contexto. El SIGD reúne Administración, Plan de Trabajo, Informe de Actividades y Reportes. El ADR-006 enviar.pdf, fechado el 26/11/2026, establece un usuario común, roles con vigencia y alcance, un periodo compartido, catálogo configurable, documentos históricos y UUID v7. El sistema publicado ya contiene un dominio Node con adaptadores SQLite, PostgreSQL y Firebase. La rama esqueleto-django-angular incorpora un marco Angular y aplicaciones Django por contexto; no implementa por sí sola la captura del Plan.

Descripción del problema. La revisión de código detectó que coincidir en el nombre de una tabla no equivale a compartir su contrato. El esqueleto crea users, roles, role_assignments y periods con columnas diferentes de las migraciones del repositorio PostgreSQL. Asimismo, su autenticación consulta usuarios del ORM y users.password, mientras el sistema existente conserva las credenciales en credentials. Ejecutar ambas migraciones sobre public produciría colisiones o dos fuentes de identidad.

| Elemento | Contrato canónico | Esqueleto revisado |
| --- | --- | --- |
| Usuario | employee_number, email, active; credenciales separadas | numero_empleado, correo, is_active; password en users |
| Rol y asignación | code, name; user_id, role_id, start, end | codigo, nombre; usuario_id, rol_id, inicio, fin |
| Periodo | code, start, end, catalog_id y política de carga | clave, inicio, fin; campos y tipos diferentes |
| Identificadores nuevos | ADR-006 requiere UUID v7 | Django propone v7; dominio Node generaba v4 |
| Acceso | Cookie sigd y permisos del dominio | Sesión Django independiente; POST anónimo sin CSRF explícito |

Pregunta de decisión. ¿Cómo incorporar la rama Django/Angular y entregar el Plan operativo, preservando las reglas ya verificadas y la identidad compartida, sin declarar terminada una migración nativa a Python que todavía no existe?

- DR1. Consistencia: una sola identidad institucional y un contrato de datos común a los módulos y proveedores.
- DR2. Seguridad: comprobar sesión, rol, carrera o delegación en el servidor; proteger también el inicio de sesión anónimo contra CSRF.
- DR3. Continuidad: conservar captura, navegación, pendientes, carga semanal, revisión y versiones del Plan existente.
- DR4. Trazabilidad: congelar catálogo y versiones; el Informe debe señalar la versión aprobada exacta del Plan.
- DR5. Modularidad: conservar las rutas y capas de Django/Angular con un adaptador sustituible por una implementación nativa posterior.
- DR6. Integridad y reversibilidad: evitar migraciones destructivas o cambios masivos de identificadores históricos.
- DR7. Verificabilidad: comprobar el recorrido HTTP y la base PostgreSQL real, además de las pruebas unitarias.
- DR8. Portabilidad: mantener Firebase como proveedor alternativo del dominio, sin inventar replicación entre bases.

## 2. Decisión propuesta

Decisión. Adoptar Django como entrada HTTP y Angular como enrutador del sistema, integrando el Plan original mediante un marco embebido del mismo origen y un repositorio HTTP hacia el dominio Node canónico. Este dominio sigue siendo responsable de las transacciones, las credenciales y la autorización institucional. La solución es una integración funcional de transición; no es una reescritura del dominio en Django ni un frontend Angular nativo del Plan.

### 2.1 Capas, responsabilidades y propiedad de los datos

| Capa | Responsabilidad | Límite |
| --- | --- | --- |
| Angular | Acceso, recuperación de perfil, guards y navegación entre módulos | Los guards no sustituyen los permisos del servidor |
| Plan integrado | Interfaz original de The Seven, navegación por secciones y captura | Comparte cookie y origen; no crea un segundo login |
| Django | Controladores, CSRF, adaptación de perfil y periodos, transporte HTTP acotado | No copia ni modifica usuarios institucionales en su ORM experimental |
| Dominio Node | Reglas del Plan/Informe, permisos, revisión, historial y transacciones | Único punto de escritura del contrato de negocio durante esta transición |
| sigd-postgres | Migraciones del esquema public, restricciones y esquema técnico sigd_control | El esquema de negocio no se reconstruye desde los modelos experimentales |
| sigd-firebase | Proveedor alternativo Firestore/Storage con el mismo contrato lógico | No se escribe simultáneamente en ambos proveedores |

El repositorio HTTP se concentra en backend/apps/core/dominio.py. Solo admite el origen configurado por el operador, rutas conocidas y cabeceras permitidas; no sigue redirecciones. Los controladores del Plan permanecen bajo apps/plan_trabajo. La implementación futura del repositorio deberá conservar respuestas, permisos, idempotencia y pruebas antes de sustituir el transporte, evitando reprogramar los componentes consumidores.

### 2.2 Acceso común y revisión del login

- Angular obtiene primero GET /api/identidad/sesion/ para recibir csrftoken. POST exige CSRF incluso sin sesión y rota el token al autenticar. El perfil procede del usuario canónico; no se vuelve a sembrar al usuario en Django.
- Las contraseñas conservan scrypt, salt aleatorio y comparación resistente a diferencias de contenido. Una credencial de relleno evita omitir el cálculo cuando no existe el usuario. No se exportan contraseñas ni hashes al navegador.
- La cookie sigd es HttpOnly y SameSite=Strict, con duración de ocho horas; Secure se activa para el dominio en HTTPS. Cerrar sesión revoca las sesiones activas del usuario y limpia la cookie. La indisponibilidad del dominio devuelve 503, nunca un perfil de demostración.
- Se conserva el límite de cinco fallos por dirección de conexión e identificador durante quince minutos. Al pasar por el proxy, la dirección observada es la del proxy; esta mitigación no equivale a un limitador distribuido de producción.
- Una cuenta con contraseña temporal solo puede consultar su perfil, cambiar la clave o salir hasta completar el cambio. Angular dirige a la pantalla existente de cambio; el dominio mantiene el bloqueo de las demás operaciones.
- El perfil usa los permisos vigentes del dominio. Se corrigió el listado de personas del bootstrap: jefatura solo recibe docentes de su carrera o de una delegación vigente, además de su propio perfil docente.

Conclusión de la revisión del acceso. La rama aportaba una base de sesión y roles, pero su login no podía considerarse integrado con las credenciales PostgreSQL existentes y requería protección CSRF explícita para el POST anónimo. La integración usa una sola fuente de identidad y añade pruebas del acceso, la rotación de CSRF, el cierre de sesión, el bloqueo por fallos y el cambio obligatorio de contraseña. Recuperación por correo, MFA y limitación distribuida no forman parte de esta entrega.

### 2.3 Contratos de integración

| Operación | Entrada / contrato | Resultado o rechazo |
| --- | --- | --- |
| Sesión | GET, POST y DELETE /api/identidad/sesion/ | Perfil canónico; 204 sin sesión; 401 credenciales; 429 límite |
| Periodo | /api/estructura/periodos/ y /vigente/ | Traducción español/inglés; crear requiere Administración; traslapes rechazados |
| Plan | /api/plan-trabajo/documents/ y rutas /api/documents | Crear, guardar, enviar, revisar, visitar, migrar catálogo y exportar |
| Concurrencia | revision en guardado/envío/revisión | 409 si la revisión quedó vencida |
| Reintento | Idempotency-Key en envío y revisión | Repetir la misma operación conserva el resultado; reutilización distinta se rechaza |
| Evidencia | Binario PDF/PNG/JPEG válido, hasta 5 MiB | Archivo fuera de las tablas; ruta, hash y metadatos en el contrato |
| Disponibilidad | GET /api/salud/ → transacción de salud del dominio | 200 con proveedor real disponible; fallo de dependencia no autentica |

Se mantiene el flujo borrador → enviado a revisión → aprobado o devuelto. El servidor verifica ventana de captura, integridad del catálogo, campos, máximo semanal configurado y prohibición de autoaprobar. Jefatura debe visitar las secciones de la versión enviada. Un Informe nuevo referencia el Plan aprobado y su versión inmutable. Ninguna de estas reglas depende de ocultar botones en Angular.

### 2.4 PostgreSQL y despliegue coordinado

- El esquema public conserva exactamente las 58 tablas y 90 FK del contrato canónico. Los modelos experimentales y las tablas técnicas de Django se migran únicamente a sigd_control, con un search_path que no incluye public. No se siembran allí usuarios institucionales.
- sigd-postgres aplica 001_schema.sql y 002_django_control.sql. El migrador toma un bloqueo consultivo de sesión y registra cada archivo una sola vez en schema_migrations. La segunda ejecución no reaplica SQL.
- Si existe public.users sin employee_number, el migrador detiene el proceso con un diagnóstico de posible colisión. No renombra tablas, no elimina datos y no usa fake-initial para ocultar una incompatibilidad. Una base ya afectada requiere respaldo y plan de transformación específico.
- Docker Compose inicia PostgreSQL 17, espera su salud, ejecuta el migrador del repositorio hermano, inicia el dominio y Django, y finalmente sirve Angular. Solo el frontend publica el puerto de desarrollo; Node y PostgreSQL quedan en la red interna.
- DATABASE_URL conecta el dominio y el migrador con la base canónica. Django usa POSTGRES_DB/USER/PASSWORD/HOST/PORT, con DJANGO_DB_SCHEMA=sigd_control. No basta con cambiar el motor de Django para integrar el modelo.
- Los registros nuevos generados por el backend usan UUID v7 conforme a RFC 9562. No se reescriben claves históricas, UUID v4 existentes ni claves sintéticas de demostración. Las referencias siguen siendo texto, como exige el contrato vigente.

## 3. Alternativas consideradas

| Alternativa | Ventaja | Motivo de descarte o selección |
| --- | --- | --- |
| A. Fusionar sin adaptación | Menor trabajo inicial | Descartada: colisionan tablas, columnas y fuentes de autenticación; el Plan sigue pendiente |
| B. Reescribir ahora todo el dominio en Python | Una sola tecnología de backend | Pospuesta: requiere migración explícita de credenciales, 58 tablas y reglas; no conserva por sí sola el comportamiento probado |
| C. Dos bases o dos usuarios por persona | Cada equipo avanza de forma independiente | Descartada: rompe DR1 y exige reconciliar identidad, roles y documentos |
| D. Integrar únicamente el HTML | Apariencia disponible rápidamente | Descartada: no resuelve persistencia, sesiones, alcance ni aprobación |
| E. Repositorio adaptador y Plan original | Conserva reglas y habilita sustitución gradual | Seleccionada: cumple la integración funcional con el costo explícito de mantener dos runtimes |
| F. Mapear directamente el ORM con db_column | Acceso SQL nativo desde Django | Viable posteriormente: exige completar modelos, credenciales y restricciones, junto con una migración revisada |

## 4. Consecuencias e impacto (Trade-offs)

- Fortaleza: una identidad y un esquema de negocio para los módulos. El número de empleado conserva ceros iniciales y puede cambiar sin sustituir el ID del usuario (DR1, DR6).
- Fortaleza: el Plan conserva su interfaz y reglas verificadas, mientras Django/Angular pueden integrarse sin bloquear una migración posterior (DR3, DR5).
- Fortaleza: los reintentos, el historial y la referencia exacta del Informe al Plan aprobado permanecen en el mismo dominio transaccional (DR4).
- Costo: deben operarse Django y Node. Se añade una llamada HTTP y una dependencia de disponibilidad; el transporte falla cerrado y expone salud, pero se necesita observar latencia y errores antes de producción (DR7).
- Costo: el Plan sigue embebido y no se convierte en componentes Angular nativos. El puente valida origen y ventana emisora de postMessage; las rutas externas al Plan vuelven al enrutador Angular (DR5).
- Riesgo: el repositorio actual lee el conjunto de tablas por transacción y serializa escrituras. Es adecuado como integración verificable, pero no demuestra rendimiento institucional ni 114 usuarios concurrentes. Debe sustituirse por consultas acotadas con equivalencia de reglas.
- Riesgo: sigd_control conserva modelos experimentales que no son el contrato de negocio. Su aislamiento evita colisiones, pero su retiro o portado debe acordarse antes de habilitar escrituras institucionales nativas desde Django.
- Límite: Informe, Reportes y parte de Administración mantienen en Angular el avance real de sus equipos, incluidos marcadores o almacenamiento local donde existan. Esta entrega integra Plan, identidad y periodo; no certifica como completos los otros módulos.

## Anexo A. Validación y criterio de aceptación

La validación se conserva en los workflows del repositorio y en docs/VALIDACION_INTEGRACION.md. Comprende dominio compartido, compilación y pruebas de Angular, pruebas HTTP Django → Node, migraciones repetidas sobre PostgreSQL 17, igualdad del contrato y comprobación de las FK físicas. El navegador real debe completar acceso, alta, regreso entre secciones, cambio de módulo, recarga y salida, sin desborde a 1440, 768 y 390 px. Los resultados finales se registran con enlaces a las ejecuciones; no se sustituyen por afirmaciones de diseño.

## Anexo B. Gobierno y evolución

Estado de la decisión: implementada técnicamente en la integración y pendiente de ratificación entre equipos. The Seven documenta el trabajo de Plan; no se atribuye aceptación a Nexora, NextCode, Axion o al profesor. Para retirar Node, cada operación debe disponer de repositorio nativo, migración reversible y las mismas pruebas de autorización, historial, concurrencia e idempotencia. La publicación en GitHub no implica despliegue institucional.

## Fuentes y trazabilidad

- ADR-006 enviar.pdf, 26/11/2026: estructura del documento y decisiones comunes. Su estado Aceptado no se transfiere automáticamente a este ADR.
- Rama revisada: Poxym/sigd-sistema, esqueleto-django-angular, commit 2466d7f796433d6f900d6794778e66fb49b5bca1. Fusión del esqueleto: PR #1, commit 56e7aaf6a53951e23729c40c55d61547ac61cf49.
- Contrato src/schema.json: blob Git 364768cae0efc0df453e30f9a0a0a1204c781b7d; SHA-256 62bc627884a95e8ee8fc4bdde19be2a5614f9a0da0fc0fbc8c0b35481667ca81, coincidente en los tres repositorios consultados.
- Django REST Framework, Authentication / SessionAuthentication: https://www.django-rest-framework.org/api-guide/authentication/ (CSRF y login).
- PostgreSQL 17, Schemas: https://www.postgresql.org/docs/17/ddl-schemas.html (aislamiento y search_path). RFC 9562, sección 5.7: https://www.rfc-editor.org/rfc/rfc9562.html (UUID v7).
