# ADR-011: Modelo entidad-relación y contrato físico compartido del SIGD

> **Aviso (4 de diciembre de 2026):** este documento describe la integración del PR #2 (identidad en Node y Plan en un iframe). Esa parte **no quedó en `main`**: al unir el PR #3 se eligió que Django sea dueño de los usuarios. Lo que sí está implementado se explica en `README.md` y en `docs/REPORTE_CAMBIOS.md` («Unión con `main`»). El documento se conserva como antecedente; su ratificación sigue pendiente entre equipos (ver D11 en `docs/DECISIONES.md`).

- Fecha: 30/11/2026
- Versión: 1.0
- Responsable: The Seven
- Estado: implementado técnicamente; pendiente de ratificación interequipos

## 1. Contexto y problema

Descripción del contexto. El ADR-006 define las clases comunes del SIGD y sus responsables; su diagrama de clases describe objetos y responsabilidades, pero no establece por sí solo las claves, nulabilidad y restricciones físicas de una base de datos. Los tres repositorios revisados contienen el mismo schema.json de 58 tablas y 90 referencias foráneas. PostgreSQL materializa ese contrato; Firebase representa sus tablas mediante colecciones y referencias de aplicación.

Descripción del problema. La integración requiere distinguir tres representaciones: modelo conceptual de entidades y relaciones, esquema relacional con PK/FK/UQ, e implementación de cada proveedor. El esqueleto Django usa algunos nombres de tabla iguales con columnas incompatibles. También existe contenido congelado en JSONB y proyecciones relacionales: presentarlos como fuentes independientes podría provocar divergencias históricas o comparaciones incorrectas de Plan e Informe.

Pregunta de decisión. ¿Qué entidades y relaciones se consideran canónicas, qué restricciones se ejecutan en PostgreSQL y cuáles pertenecen al servicio, y cómo se conserva la trazabilidad sin duplicar la identidad o reescribir documentos ya aprobados?

- DR1. Identidad: la persona conserva un ID estable; número de empleado, rol y adscripción tienen significado y vigencia propios.
- DR2. Integridad: expresar PK, FK, obligatoriedad y unicidad desde una fuente verificable, sin relaciones inventadas en el diagrama.
- DR3. Historia: conservar versiones y catálogos congelados, así como el vínculo exacto de un Informe con el Plan aprobado.
- DR4. Configuración: rubros, actividades, campos y opciones deben variar por periodo sin una tabla por actividad.
- DR5. Interoperabilidad: compartir nombres, tipos y significado entre módulos y proveedores, preservando sus diferencias de implementación.
- DR6. Legibilidad: separar vista conceptual y láminas físicas por dominio; el detalle debe poder leerse a tamaño real.
- DR7. Alcance: una FK no sustituye la autorización por carrera ni demuestra que un estado de negocio sea válido.

## 2. Decisión propuesta

Decisión. Adoptar src/schema.json como contrato físico canónico de negocio y el diagrama SIGD_ER_INTEGRADO.pdf como representación conceptual y relacional de ese mismo contrato. El documento incluye dos vistas conceptuales de integración y las láminas físicas completas con las 58 tablas y 90 FK. Las tablas técnicas o experimentales de Django permanecen en sigd_control, fuera del conteo de negocio y fuera de la identidad institucional.

### 2.1 Entidades y fronteras de dominio

| Área | Entidades principales | Relación o propósito |
| --- | --- | --- |
| Estructura académica | Universidad, Campus, Carrera, Plan de estudio, Materia, Periodo, Grupo, Oferta y Asignación | Carrera se liga directamente al campus; las asignaciones docentes conservan vigencia |
| Identidad docente | Usuario, Docente, Categoría, Grado, Adscripción, Historial de número y Distinción | Un docente complementa a un usuario; la categoría laboral no equivale al grado académico |
| Seguridad | Rol, Permiso, Asignación de rol, Delegación, Credencial y Sesión | Roles y alcances cambian sin duplicar a la persona |
| Catálogo | Rubro, Actividad, Definición de campo, Opción, Versión de catálogo y Configuraciones | La versión selecciona la estructura vigente para un periodo y congela su significado |
| Documentos | Documento, Plan, Informe, Sección, Registro, Valor, Resultado de curso y Evidencia | Plan e Informe comparten base documental; los archivos no son columnas binarias |
| Revisión | Versión, Revisión, Visita de sección, Observación e Idempotencia | Las decisiones apuntan a versiones concretas y conservan trazabilidad |
| Consulta y operación | Indicador, Panel, Notificación, Bitácora, Solicitud y Configuración | Soporte de consultas y procesos; existencia de tabla no equivale a pantalla terminada |

### 2.2 Identidad, roles y cardinalidades

- Usuario → Docente es 1 a 0..1: teachers.user_id es FK obligatoria y única. Un usuario administrativo puede no tener perfil docente. No se modela Jefe como una subclase o un segundo usuario.
- Usuario y Rol se relacionan mediante Asignación de rol: cada asignación requiere un usuario y un rol, y puede señalar campus o carrera. Inicio y fin determinan vigencia. El servicio comprueba el alcance operativo.
- Docente → Adscripción es 1 a 0..N a lo largo del tiempo. Cada adscripción requiere una carrera. Las fechas permiten conservar el antecedente aunque cambie la adscripción actual.
- Campus → Carrera es 1 a 0..N; cada carrera exige un campus. Se conserva la simplificación del ADR-006: no existe UbicacionCarrera ni se afirma conservar su historial.
- Número de empleado y correo son únicos para la identidad actual. El número se almacena como texto y tiene historial; no es la PK. auth_uid es una referencia externa opcional, no prueba de integración ya implementada con Firebase Authentication.

### 2.3 Periodo, catálogo, Plan e Informe

| Relación física | Cardinalidad | Regla complementaria |
| --- | --- | --- |
| teachers → documents | 1 a 0..N | UQ(teacher_id, period_id, kind) limita un documento de cada tipo por docente/periodo |
| periods → documents | 1 a 0..N | Cada documento requiere periodo y catálogo propios; la ventana autoriza la captura |
| periods → catalog_versions | 1 a 0..N | UQ(period_id, version); periods.catalog_id señala opcionalmente el catálogo vigente |
| catalog_versions → documents | 1 a 0..N | Cada documento conserva la versión de catálogo que interpreta su contenido |
| documents → work_plans / activity_reports | 1 a 0..1 para cada extensión | document_id es único en cada extensión; coherencia con kind pertenece al servicio |
| documents → document_versions | 1 a 0..N | UQ(document_id, number); la versión inmutable conserva el contenido del evento |
| Plan y versión aprobada → activity_reports | 1 a 0..N desde las FK | El servicio exige que ambas referencias pertenezcan al mismo Plan aprobado y al periodo correcto |
| Versión → reviews / review_visits | 1 a 0..N | La visita se identifica por versión, revisor y clave de sección |

La relación Plan-Informe no se resuelve eligiendo el Plan más reciente por fecha. activity_reports.plan_document_id identifica el documento y plan_version_id identifica la instantánea aprobada. Las dos FK aseguran existencia; el servicio asegura que la versión pertenece a ese Plan y que fue aprobada. Esta distinción evita atribuir a una FK una regla de aprobación que no ejecuta.

### 2.4 Captura configurable y desnormalización controlada

El catálogo representa rubros, actividades y definiciones de campo como datos. Un documento se divide en secciones, las secciones contienen registros y cada registro conserva valores asociados con definiciones. Los valores de selección múltiple se relacionan con opciones. Este diseño evita una nueva tabla para cada actividad, a costa de validaciones y consultas más elaboradas.

El contenido JSONB congelado y las proyecciones relacionales tienen funciones diferentes. La instantánea permite reconstruir el significado histórico sin depender del catálogo actual; las proyecciones facilitan consultas e integridad relacional. El servicio las actualiza en la misma transacción. Las lecturas de versiones históricas usan la instantánea; una proyección no autoriza reescribir una versión aprobada. No se afirma que todo el sistema sea una normalización estricta sin redundancia: la redundancia documental es deliberada y debe mantenerse consistente.

### 2.5 Restricciones físicas y reglas del servicio

| Capa | Restricción | Evidencia o mitigación |
| --- | --- | --- |
| PostgreSQL | 58 PK de negocio; 90 FK; unicidad declarada; NOT NULL y comprobaciones de rango | Migración 001_schema.sql y verificación contra information_schema |
| PostgreSQL | FK diferibles, eliminación restringida y transacciones | Permiten ciclos como periodo/catálogo sin insertar referencias huérfanas |
| PostgreSQL | Inmutabilidad de document_versions, catalog_versions y audit_events | Disparadores impiden UPDATE y DELETE de instantáneas/bitácora |
| Servicio | Vigencia de roles y adscripciones; alcance por carrera y delegación | La existencia de una FK no otorga permiso de lectura o revisión |
| Servicio | Ventana de captura, máximo semanal y obligatoriedad del catálogo | El borrador puede guardarse; el envío requiere validación completa |
| Servicio | No autoaprobar; visitar secciones; aprobar o devolver con comentario cuando corresponde | Se prueban sobre la versión enviada y un usuario autenticado |
| Servicio | Concurrencia, idempotencia, coherencia de Plan/Informe y proyecciones | revision, claves por actor/solicitud y transacción común |
| Infraestructura | Separación public / sigd_control y persistencia de archivos | Migraciones y volúmenes diferentes; acceso por backend |

La presente integración no incorpora RLS de PostgreSQL ni nuevas restricciones de exclusión para todos los intervalos temporales. El servicio sigue siendo la frontera de autorización y de varias reglas de vigencia. Un acceso SQL directo con privilegios amplios puede saltarse esas reglas; los módulos deben consumir el repositorio de aplicación, no escribir en las tablas por su cuenta.

### 2.6 Identificadores y tipos compartidos

- El tipo lógico de los identificadores es texto estable. El backend genera UUID v7 nuevos, cuyo prefijo contiene tiempo Unix en milisegundos; versión y variante se verifican mediante pruebas. No se promete orden estricto entre IDs generados en el mismo milisegundo.
- Las claves históricas se conservan. No se convierte text a uuid de forma masiva porque hay claves sintéticas y referencias existentes. Tampoco se cambia el número de empleado a entero.
- PostgreSQL usa tipos nativos date, timestamptz, numeric, boolean y jsonb según el contrato. El adaptador conserva el significado al normalizar fechas, números y JSON; no debe sustituirlos por cadenas arbitrarias.
- Los archivos de evidencia viven en almacenamiento de archivos/objetos. evidence conserva nombre, MIME, bytes, SHA-256, ruta y referencias; la base no contiene el archivo binario.

### 2.7 Correspondencia con Firebase y Django

Firestore conserva una colección raíz por tabla y relaciones mediante IDs. Las restricciones referenciales, unicidad y reglas del servicio se validan en el backend; no se presentan como FK nativas de Firestore. El adaptador existente impone límites transaccionales propios y serializa JSON para los contenidos que incluyen arreglos anidados. La integración de Django puede usar ese dominio alternativo, pero el arranque coordinado entregado y la validación nueva de proveedor real se concentran en PostgreSQL. No se afirma un despliegue Firebase en la nube ni sincronización bidireccional.

Las tablas experimentales de Django en sigd_control no agregan nuevas entidades institucionales al modelo canónico. Son una separación técnica para conservar la rama y evitar colisiones mientras se migra. Su presencia no autoriza mantener una segunda persona ni una segunda contraseña del mismo docente. Un futuro ORM nativo debe mapear explícitamente columnas, credenciales y reglas, acompañado de una migración de datos revisada.

## 3. Alternativas consideradas

| Alternativa | Ventaja | Decisión razonada |
| --- | --- | --- |
| A. Un esquema por módulo | Autonomía inicial de cada equipo | Descartada: obliga a reconciliar usuarios, periodos y conceptos de Plan/Informe |
| B. Reemplazar el contrato por los modelos del esqueleto | Migraciones Django simples | Descartada ahora: faltan entidades y reglas; no es compatible con las tablas ya publicadas |
| C. Una tabla específica por actividad | Campos y validaciones visibles en SQL | Descartada: cada cambio de catálogo exige modificar código/esquema y complica historia |
| D. Guardar únicamente JSON sin relaciones | Flexibilidad de captura | Descartada: pierde las FK y dificulta consultas, trazabilidad e integridad compartida |
| E. Eliminar instantáneas y consultar siempre el catálogo actual | Menor redundancia | Descartada: cambia el significado histórico de documentos ya enviados |
| F. Contrato relacional común más instantáneas y proyecciones | Integridad física y reconstrucción histórica | Seleccionada: requiere actualización transaccional y una fuente canónica explícita |
| G. Convertir IDs y renumerar datos existentes | Homogeneidad superficial de claves | Descartada: alto riesgo sobre FK e historia; se homogeneiza la generación futura |

## 4. Consecuencias e impacto (Trade-offs)

- Fortaleza: un mismo docente y periodo pueden relacionar Plan, Informe, evidencia y revisión sin traducciones de identidad entre módulos (DR1, DR5).
- Fortaleza: claves, obligatoriedad y cardinalidades se derivan del mismo contrato que usa la persistencia. El diagrama no es una ilustración desligada del SQL (DR2).
- Fortaleza: la versión aprobada y el catálogo congelado permiten reconstruir lo que se autorizó, aun cuando cambie la configuración actual (DR3).
- Costo: un catálogo configurable y valores genéricos requieren validación contextual; las consultas de Reportes necesitan el significado de cada campo y versión (DR4).
- Costo: JSONB y proyecciones redundan información. Una escritura directa ajena al servicio puede romper su coherencia; toda modificación de negocio debe mantenerse en la transacción común (DR2, DR7).
- Riesgo: varias reglas de aprobación y temporalidad pertenecen al servicio y no a una FK. Deben mantenerse pruebas negativas, especialmente ante cambios de repositorio o nuevas APIs (DR7).
- Límite: el modelo refleja el alcance implementado y propuesto en las fuentes canónicas. No transforma por sí solo en funciones terminadas los paneles, solicitudes u otros procesos todavía pendientes de los equipos.

## Anexo A. Cómo leer y verificar el diagrama

- Las dos primeras láminas muestran identidad/autoridad y Plan/Informe con relaciones del subconjunto. No pretenden sustituir la vista física completa.
- Las láminas físicas incluyen vista general y detalle por dominio. PK señala clave primaria, FK referencia, UQ unicidad simple y UQ* combinación única; NULL determina opcionalidad del lado padre.
- Una FK requerida sin unicidad produce padre 1 a hijo 0..N; una FK opcional permite 0..1 padre. Una FK única limita el lado hijo a 0..1. La existencia obligatoria de al menos un hijo requiere otra regla y no se inventa en el dibujo.
- El generador conceptual y el Mermaid completo se derivan de schema.json. La comprobación geométrica no detecta superposición de nodos en las vistas conceptuales; la revisión visual complementa esa prueba y no equivale a ausencia universal de cruces.
- La CI compara columnas canónicas y las 90 FK físicas. Además comprueba que django_migrations exista en sigd_control y no en public. Los resultados están en VALIDACION_INTEGRACION.md.

## Anexo B. Aprobación y control de cambios

Estado: propuesta técnica implementada y verificada en la integración, pendiente de ratificación entre equipos. Cambiar un campo compartido requiere actualizar contrato, migraciones, adaptadores, diccionario, diagrama y pruebas de consumidores. Las migraciones no se consideran aprobadas institucionalmente por estar publicadas. The Seven es responsable de este registro; se reconoce a los otros equipos como participantes del SIGD sin atribuirles una aprobación no documentada.

## Fuentes y trazabilidad

- ADR-006 enviar.pdf, 26/11/2026: clases generales, identidad, roles, catálogo, DocumentoDocente y UUID v7.
- schema.json de los tres repositorios, blob 364768cae0efc0df453e30f9a0a0a1204c781b7d. SHA-256 62bc627884a95e8ee8fc4bdde19be2a5614f9a0da0fc0fbc8c0b35481667ca81.
- sigd-postgres/migrations/001_schema.sql y modelo/diagrama_relacional: base física previa conservada; 002_django_control.sql: aislamiento técnico de la integración.
- sigd-sistema/src/service.mjs, postgres.mjs y firebase.mjs: reglas de aplicación y diferencias de proveedor. ADR-010: decisión de integración y acceso común.
- PostgreSQL 17, Schemas: https://www.postgresql.org/docs/17/ddl-schemas.html. RFC 9562: https://www.rfc-editor.org/rfc/rfc9562.html.
