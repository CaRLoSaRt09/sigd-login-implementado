# Contrato del Informe de Actividades: frontend ↔ `apps/informe`

> Estado: **propuesta**. El frontend ya usa este contrato con datos en memoria (`npm run start:demo`). El backend
> (`backend/apps/informe/`) todavía no existe. Cuando exista, basta con cumplir lo de aquí: las pantallas no cambian.

## Alcance de esta primera versión

| Entra | Queda para después |
|---|---|
| Panel del docente y de Jefatura, captura de las secciones A–I, evidencias PDF, envío a revisión, devolver con observaciones y aprobar | Historial de versiones (`document_versions`) en pantalla |
| Un informe por docente y periodo; solo se edita el del periodo activo | Registro de secciones visitadas por quien revisa (`review_visits`) |
| Catálogo (rubro → actividad → campos → opciones) que dibuja las secciones B–I | Concurrencia optimista por `version` (409 `conflicto_version`) |
| Vista previa y PDF (el PDF lo genera hoy el frontend; el backend podrá reemplazarlo) | Plan de Trabajo como origen del informe (`plan_document_id`) |

Código del frontend: `frontend/src/app/features/informe-actividades/`.

| Pieza | Archivo |
|---|---|
| Modelos (espejo de los serializers) | `models/informe.model.ts`, `models/catalogo.model.ts` |
| Contrato del repositorio | `data-access/informe.repository.ts` |
| Implementación HTTP (los endpoints de abajo) | `data-access/informe.http.repository.ts` |
| Implementación en memoria (mismas reglas) | `data-access/informe.memoria.repository.ts`, `informe.memoria.datos.ts`, `catalogo.memoria.ts` |
| Reglas de negocio | `comun/reglas.ts` |
| Contenido de solo lectura (revisión, vista previa y PDF) | `comun/bloques.ts` |
| Ayudantes del editor (etiquetas, pestañas, financiamiento) | `comun/editor.ts` |

### Etapas del frontend

| Etapa | Qué entra | Estado |
|---|---|---|
| 0 | Modelos, contrato, repositorio en memoria, reglas y rutas | ✅ |
| 1 | Pantallas visibles fieles al prototipo v3: panel del docente, editor A–I, revisión del jefe, panel de Jefatura y vista previa. Solo se conecta lo que el repositorio ya resuelve; lo demás avisa «Disponible en la etapa N» | ✅ |
| 2 | Acciones y validaciones del docente: enviar a revisión con su lista de verificación y campos marcados en rojo | Pendiente |
| 3 | Acciones de Jefatura: agregar y quitar observaciones, devolver y aprobar | Pendiente |
| 4 | Evidencias PDF (subir, ver anexos) y descarga del PDF | Pendiente |
| 5 | Cierre y PR | Pendiente |

## Estados

Valores de `backend/apps/core/enums.py`.

| Prototipo v3 | `documents.state` (`EstadoDocumento`) | Texto en pantalla |
|---|---|---|
| `borrador` | `BORRADOR` | Borrador |
| `revision` | `ENVIADO` | En revisión |
| `obs` | `DEVUELTO` | Devuelto |
| `aprobado` | `APROBADO` | Aprobado |

| Prototipo v3 | `document_sections.state` (`EstadoSeccion`) | Texto |
|---|---|---|
| `pend` | `PENDIENTE` | Pendiente |
| `done` | `CONFIRMADA` | Completa |
| `noact` | `SIN_ACTIVIDAD` | Sin actividad (en vista previa y PDF: «Sin actividad que reportar (S/A)») |

- `reviews.result` no está en `enums.py`. Se propone `APROBADO` / `DEVUELTO`.
- Sinodal de extraordinario: `NO_APLICA`, `EXTRAORDINARIO_1`, `EXTRAORDINARIO_2`, `ESPECIAL`. `NO_APLICA` excluye a las demás.
- `documents.kind` = `INFORME` (`TipoDocumento`).

Transiciones:

```
BORRADOR ──enviar──► ENVIADO ──devolver──► DEVUELTO ──enviar──► ENVIADO ──aprobar──► APROBADO
```

Se edita en `BORRADOR` y `DEVUELTO`. `ENVIADO` y `APROBADO` bloquean la edición.

## Reglas de negocio

| Regla | Valor |
|---|---|
| Informe por docente | Uno por docente y periodo (UQ `teacher_id, period_id, kind`). Solo se edita el del periodo activo |
| Secciones | 9: A Docencia, B Investigación, C Dirección de tesis, D Tutorías, E Vinculación, F Difusión de la cultura, G Gestión, H Distinciones, I Promoción al desarrollo |
| Docencia: alumnos que cursan | Entero > 0 |
| Docencia: aprobados | Entero ≥ 0 y ≤ alumnos que cursan |
| Docencia: reprobados y % | Se calculan: reprobados = inscritos − aprobados; % con un decimal. No se guardan |
| Docencia: justificación | Obligatoria desde `periods.rejection_threshold` (30 %, inclusive), mínimo 10 caracteres |
| Confirmar A | Al menos un curso; todos válidos y justificados |
| Confirmar B–I | Al menos un registro con algún campo capturado |
| Artículo (B) | Nombre, revista y autores obligatorios; solo artículos con «Publicado» |
| Proyecto (B) | Nombre obligatorio |
| Evidencias | Solo `application/pdf`, hasta 5 MB (5 × 1 048 576 bytes) |
| Enviar | Las 9 secciones en `CONFIRMADA` o `SIN_ACTIVIDAD`, y A sin cursos incompletos ni sin justificar. Al enviar, las observaciones anteriores quedan atendidas |
| Eliminar | Solo en `BORRADOR` |
| Devolver | Requiere al menos una observación con texto |
| Aprobar | Puede llevar observaciones (quedan registradas) |
| Permisos | El docente solo ve y modifica lo suyo; Jefatura revisa informes de otros, nunca el propio. Una cuenta con los dos roles (p. ej. Luis) usa las dos partes |

Los mensajes exactos están en `comun/reglas.ts`. Son los del prototipo v3; conviene que el backend use los mismos.

## Endpoints

Todos bajo `/api/informe/`, con la sesión iniciada (cookie + CSRF). Las operaciones que cambian el informe
responden **200 con el `Informe` completo**, para que la pantalla solo lo reemplace.

| Método y ruta | Quién | Cuerpo | Respuesta correcta |
|---|---|---|---|
| `GET panel/docente/` | DOCENTE | — | `PanelDocente` |
| `GET panel/jefatura/` | JEFE_CARRERA | — | `PanelJefatura` |
| `GET catalogo/?periodo=<id>` | Todos | — | `CatalogoInforme` |
| `GET informes/actual/` | DOCENTE | — | `Informe` del periodo activo · **404** si aún no lo crea |
| `GET informes/{id}/` | Dueño o JEFE_CARRERA | — | `Informe` |
| `POST informes/` | DOCENTE | `{}` | **201** `Informe` (borrador vacío del periodo activo) |
| `DELETE informes/{id}/` | Dueño | — | **204** |
| `PUT informes/{id}/docencia/` | Dueño | `Docencia` | `Informe` (no cambia el estado de A) |
| `PUT informes/{id}/secciones/{clave}/` | Dueño | `CapturaSeccion` (B–I) | `Informe` (guarda sin validar) |
| `POST informes/{id}/secciones/{clave}/confirmar/` | Dueño | `{}` | `Informe` (valida → `CONFIRMADA`) |
| `POST informes/{id}/secciones/{clave}/sin-actividad/` | Dueño | `{}` | `Informe` (→ `SIN_ACTIVIDAD`) |
| `POST informes/{id}/evidencias/` | Dueño | multipart: `archivo`, `registro_id` (opcional) | **201** `Evidencia` |
| `DELETE informes/{id}/evidencias/{evidencia_id}/` | Dueño | — | **204** |
| `POST informes/{id}/enviar/` | Dueño | `{}` | `Informe` (→ `ENVIADO`, `version + 1`) |
| `POST informes/{id}/observaciones/atender/` | Dueño | `{}` | `Informe` (las pendientes reciben `atendida_en`) |
| `POST informes/{id}/devolver/` | JEFE_CARRERA | `ResultadoDeRevision` | `Informe` (→ `DEVUELTO`, `revision + 1`) |
| `POST informes/{id}/aprobar/` | JEFE_CARRERA | `ResultadoDeRevision` | `Informe` (→ `APROBADO`, `revision + 1`) |

`PUT secciones/{clave}/` **reemplaza** todos los registros de esa sección por los enviados. Un registro con `id`
vacío es nuevo; el backend le asigna uno. Las evidencias de registros que desaparecen se borran con ellos.

### JSON `Informe` (salida)

```json
{
  "id": "…", "docente_id": "…", "periodo_id": "…", "carrera_id": "…", "catalogo_id": "…",
  "estado": "DEVUELTO", "version": 1, "revision": 1,
  "creado_en": "2026-11-03T12:00:00-06:00", "actualizado_en": "2026-12-02T10:30:00-06:00",
  "enviado_en": "2026-11-28T12:00:00-06:00", "aprobado_en": null,
  "plan_id": null, "plan_version_id": null, "seccion_actual": "A",
  "periodo": { "id": "…", "clave": "2026-2027 A", "fecha_limite": "2026-12-15", "umbral_reprobacion": 30 },
  "datos_generales": { "nombre": "Ana Ramírez", "categoria": "Profesor-Investigador Titular A",
                       "carrera": "Ingeniería en Computación", "numero_empleado": "209", "campus": "Tehuantepec" },
  "secciones": [ { "id": "…", "clave": "A", "rubro_id": "…", "estado": "CONFIRMADA", "confirmada_en": "…" } ],
  "docencia": {
    "cursos": [ { "id": "…", "asignacion_id": null, "materia": "Bases de Datos", "grupo": "405-B",
                  "inscritos": 28, "aprobados": 18, "justificacion": "Grupo numeroso y contenidos complejos." } ],
    "sinodal": ["NO_APLICA"], "sinodal_especificar": ""
  },
  "registros": [ { "id": "…", "clave_seccion": "D", "actividad_id": "D.TUTORIAS", "proyecto_id": null, "origen_id": null,
                   "minutos_semanales": 0, "valores": { "tutorado": "Ana López Ruiz", "matricula": "2201001", "semestre_grupo": "3° A" } } ],
  "proyectos": [ { "id": "…", "clave": "", "nombre": "…", "financiamiento": "…", "inicio": null, "fin": null } ],
  "evidencias": [ { "id": "…", "registro_id": "…", "tipo_id": "…", "nombre_archivo": "constancia.pdf",
                    "tipo_mime": "application/pdf", "bytes": 123456, "subido_en": "…" } ],
  "observaciones": [ { "id": "…", "revision_id": "…", "clave_seccion": "B", "registro_id": null,
                       "texto": "Completar la sección de Investigación.", "atendida_en": null } ]
}
```

- `secciones` trae siempre las 9 en orden A–I.
- Las fechas con hora van en ISO 8601. Las fechas sin hora, en `AAAA-MM-DD`.

### Otros JSON

```jsonc
// PanelDocente
{ "periodo_activo": { /* PeriodoInforme */ },
  "informes": [ { "id": "…", "periodo_clave": "2026-2027 A", "estado": "DEVUELTO",
                  "enviado_en": "…", "aprobado_en": null, "editable": true } ] }   // más reciente primero

// PanelJefatura: pendientes = ENVIADO (cualquier periodo); revisados = APROBADO/DEVUELTO del periodo activo
{ "pendientes": [ { "id": "…", "docente_nombre": "Laura Pérez Santiago", "periodo_clave": "2026-2027 A",
                    "estado": "ENVIADO", "enviado_en": "…", "revisado_en": null } ],
  "revisados":  [ /* mismo formato, con revisado_en = fecha de la última revisión */ ] }

// Docencia (PUT docencia/)
{ "cursos": [ /* ResultadoCurso */ ], "sinodal": ["EXTRAORDINARIO_1"], "sinodal_especificar": "Cálculo, 301-A, 12/12/2026" }

// CapturaSeccion (PUT secciones/{clave}/)
{ "registros": [ /* RegistroActividad */ ], "proyectos": [ /* Proyecto, solo en B */ ] }

// ResultadoDeRevision (POST devolver/ y aprobar/)
{ "comentario": "", "observaciones": [ { "clave_seccion": "A", "texto": "Justificar con más detalle…" } ] }
```

`CatalogoInforme` (`catalog_versions` → `rubrics` → `activities` → `field_definitions` → `field_options`):

```json
{ "id": "…", "periodo_id": "…", "version": 1, "publicado_en": "…",
  "rubros": [ { "id": "…", "clave": "B", "nombre": "Investigación", "eje": "investigacion", "activo": true,
    "actividades": [ { "id": "…", "clave": "B.MEMORIAS", "nombre": "Memorias de congreso", "activo": true,
      "campos": [ { "id": "…", "clave": "fecha", "etiqueta": "Fecha", "tipo": "date", "obligatorio": false, "posicion": 3,
                    "restricciones": {}, "clave_comparacion": null, "opciones": [] } ] } ] } ] }
```

- `tipo` usa el vocabulario de `modelo/catalogos-referencia.json`, sin traducir: `text`, `textarea`, `integer`, `decimal`, `date`, `select`, `url`, `boolean`.
- `restricciones` (`constraints`) admite `max_longitud`, `minimo`, `maximo` y `ancho_completo`. Este último es una pista de diseño.
- El rubro A no tiene actividades: Docencia tiene su propio formulario.
- El contenido completo (B–I) está en `data-access/catalogo.memoria.ts` y reproduce `G` del prototipo v3.

## Errores

Todos con la forma `{codigo, mensaje, detalle}` de `apps/core/api/errores.py`.

| Caso | `codigo` | HTTP | `mensaje` | `detalle` |
|---|---|---|---|---|
| Acción de docente sin rol `DOCENTE` | `sin_permiso` | 403 | «Esta acción es solo para docentes.» | `{}` |
| Acción de Jefatura sin rol `JEFE_CARRERA` | `sin_permiso` | 403 | «Esta acción es solo para Jefatura de carrera.» | `{}` |
| Modificar el informe de otro docente | `sin_permiso` | 403 | «Solo el docente puede modificar su informe.» | `{}` |
| Revisar el propio informe | `sin_permiso` | 403 | «No puedes revisar tu propio informe.» | `{}` |
| El informe, la evidencia o el registro no existen | `no_encontrado` | 404 | «No existe el informe.» (o la evidencia o el registro) | `{}` |
| Crear con un informe ya existente en el periodo | `regla_negocio` | 422 | «Ya tienes un informe activo para 2026-2027 A.» | `{}` |
| Eliminar algo que no es borrador | `regla_negocio` | 422 | «Solo se puede eliminar un informe en borrador.» | `{}` |
| Modificar el informe de un periodo cerrado | `regla_negocio` | 422 | «Periodo cerrado: solo se edita el periodo activo (2026-2027 A).» | `{}` |
| Modificar en `ENVIADO` o `APROBADO` | `regla_negocio` | 422 | «El informe está bloqueado: ya se envió a revisión o está aprobado.» | `{}` |
| Confirmar A sin cursos | `regla_negocio` | 422 | «Agrega al menos un curso o marca la sección como «Sin actividad».» | `{"seccion": "A"}` |
| Confirmar A con un curso inválido | `regla_negocio` | 422 | «Curso 2: Los alumnos aprobados no pueden ser más que los que cursan.» | `{"seccion": "A", "curso": 1}` (índice desde 0) |
| Confirmar A sin justificar | `regla_negocio` | 422 | «Justifica la reprobación de Bases de Datos (35.7%), mínimo 10 caracteres.» | `{"seccion": "A", "curso": 1}` |
| Confirmar B–I sin datos | `regla_negocio` | 422 | «Captura información o marca la sección como «Sin actividad».» | `{"seccion": "D"}` |
| Evidencia que no es PDF o pesa más de 5 MB | `regla_negocio` | 422 | «El archivo debe ser PDF de hasta 5 MB.» | `{"campo": "archivo"}` |
| Enviar con una sección pendiente | `regla_negocio` | 422 | «No se puede enviar: la sección B. Investigación está pendiente. Complétala o márcala como «Sin actividad».» | `{"seccion": "B"}` |
| Devolver sin observaciones | `regla_negocio` | 422 | «Agrega al menos una observación para devolver el informe.» | `{}` |
| Devolver o aprobar algo que no está `ENVIADO` | `regla_negocio` | 422 | «El informe no está en revisión.» | `{}` |
| Alguien guardó antes (pendiente) | `conflicto_version` | 409 | — | — |

## Equivalencia `schema.json` ↔ frontend

Sigue la convención del repo (DECISIONES D3): las tablas conservan el nombre en inglés y los campos van en español
con guion bajo. Las fechas con hora terminan en `_en`, como `creado_en` en `apps/identidad`.

| Tabla · columna | Campo TypeScript |
|---|---|
| `documents` · id, teacher_id, period_id, career_id, catalog_id | `Informe` · id, docente_id, periodo_id, carrera_id, catalogo_id |
| `documents` · state, version, revision | estado, version, revision |
| `documents` · created_at, updated_at, submitted_at, approved_at | creado_en, actualizado_en, enviado_en, aprobado_en |
| `documents` · kind, content | no se exponen (kind = `INFORME`; ver `content` abajo) |
| `activity_reports` · plan_document_id, plan_version_id, current_section | plan_id, plan_version_id, seccion_actual |
| `periods` · code, rejection_threshold | `PeriodoInforme` · clave, umbral_reprobacion (número) |
| `capture_windows` · closes_at (ventana del Informe) | `PeriodoInforme` · fecha_limite |
| `teachers`, `teacher_categories`, `careers`, `campuses`, `users` | `DatosGenerales` · nombre, categoria, carrera, numero_empleado, campus (solo lectura) |
| `document_sections` · id, rubric_id, state, confirmed_at | `SeccionInforme` · id, rubro_id, estado, confirmada_en (+ `clave` = `rubrics.code`) |
| `course_results` · id, assignment_id, enrolled, passed, justification | `ResultadoCurso` · id, asignacion_id, inscritos, aprobados, justificacion |
| `teaching_assignments` → `course_offerings` → `subjects.name`, `groups.code` | `ResultadoCurso` · materia, grupo |
| `activity_records` · id, section_id, activity_id, project_id, origin_id, weekly_minutes, values | `RegistroActividad` · id, clave_seccion, actividad_id, proyecto_id, origen_id, minutos_semanales, valores |
| `field_values` / `selected_options` | dentro de `RegistroActividad.valores`, con la `clave` de cada campo como llave |
| `projects` · id, code, name, funding, start, end | `Proyecto` · id, clave, nombre, financiamiento, inicio, fin |
| `evidence` · id, record_id, type_id, filename, mime, bytes, uploaded_at | `Evidencia` · id, registro_id, tipo_id, nombre_archivo, tipo_mime, bytes, subido_en |
| `evidence` · document_id, uploaded_by, sha256, storage_path | no se exponen |
| `reviews` · id, reviewer_id, result, comment, at | `ResultadoDeRevision` · comentario (entrada); en salida, `ResumenRevision.revisado_en` |
| `observations` · id, review_id, section_key, record_id, text, resolved_at | `Observacion` · id, revision_id, clave_seccion, registro_id, texto, atendida_en |
| `catalog_versions` · id, period_id, version, published_at | `CatalogoInforme` · id, periodo_id, version, publicado_en |
| `rubrics` · id, code, name, axis, active | `Rubro` · id, clave, nombre, eje, activo |
| `activities` · id, code, name, active | `Actividad` · id, clave, nombre, activo |
| `field_definitions` · id, key, label, type, required, position, constraints, comparison_key | `DefinicionCampo` · id, clave, etiqueta, tipo, obligatorio, posicion, restricciones, clave_comparacion |
| `field_options` · id, value, label, position | `OpcionCampo` · id, valor, etiqueta, posicion |

### Dónde se guarda cada cosa del prototipo

| Prototipo | Dónde va |
|---|---|
| Cursos (A) | `course_results` |
| Sinodal y «Especificar» (A) | **No tienen columna.** Se propone `documents.content` (`{"sinodal": [...], "sinodal_especificar": "..."}`) |
| Proyecto (B) | Una fila de `projects` (clave, nombre, financiamiento, vigencia) **más** un `activity_records` de la actividad `B.PROYECTO` con `project_id` («reporta avance de» en el E-R). En sus `valores` van participación (`participacion_direccion`, `participacion_colaboracion`), tipos de financiamiento (`financiamiento_interno`, `_conacyt`, `_prodep`, `_otro`, `_otro_especifique`), `colaboradores`, `productos` y `descripcion`. `projects.funding` lleva el texto legible de los tipos marcados |
| Artículo (B) | Un `activity_records` de la actividad `B.ARTICULO`. Sus casillas (indexado, publicado, JCR…) son campos `boolean` |
| Apartados de B–I | Un `activity_records` por fila, con la actividad del catálogo |
| Evidencia de un registro | `evidence.record_id` |
| Observaciones de Jefatura | `reviews` + `observations` con `section_key` |

## Diferencias con el E-R V2 y con `schema.json`

| Tema | E-R V2 / esquema | Informe (prototipo v3) | Propuesta |
|---|---|---|---|
| Observación ↔ sección | El E-R V2 liga la observación a `REGISTRO ACTIVIDAD` («se refiere a»), no a la sección | Cada observación es de una sección A–I | Usar `observations.section_key` (ya está en `schema.json`). **Falta en el E-R** |
| Tamaño de evidencia | E-R: «tamaño kb» | — | Esquema: `bytes`. Se usa `bytes` |
| `projects.code`, `projects.funding`, `projects.start` | Obligatorios | Clave, financiamiento y vigencia opcionales | Hacerlos opcionales o pedirlos en la pantalla |
| `activity_records.weekly_minutes` | Obligatorio | El Informe no captura minutos | `0` en el Informe (la memoria ya lo hace) |
| `evidence.type_id` | Obligatorio | El Informe no elige tipo | Tipo por defecto «PDF» (en memoria `ev-tipo-pdf`) |
| Fecha límite | No está en `periods` | 15/12/2026 en el panel | Sale de `capture_windows.closes_at` (ventana del Informe) |
| Cursos | `CURSO IMPARTIDO` «reporta resultados de» `ASIGNACIÓN MATERIA` (obligatorio) | Se capturan a mano (materia y grupo libres) | Cuando existan asignaciones, precargarlas; `asignacion_id` queda `null` mientras tanto |
| Nombre de C | Node: «Formación de recursos humanos» | «Dirección de tesis» | Se usa el del v3 |
| Sinodal | Sin entidad | Casillas + texto | Ver «Dónde se guarda cada cosa» |
| Eje del rubro (`rubrics.axis`) | Seed de Node: `docencia`, `investigacion` | — | Valores provisionales en memoria; `EjeSustantivo` está «por definir con el cliente» |

## Pendientes para el backend

- Faltan en Django las apps comunes de las que depende el Informe: `documentos` (documents, sections, records, evidence, reviews, observations, versions), `docentes`, `catalogo` y las asignaciones de `estructura`.
- `activity_reports` exige `plan_document_id` y `plan_version_id`: un plan aprobado y su versión. El Plan aún no existe en Django.
- Permiso por rol en el backend: hoy `acceso_a_modulo("informe")` solo revisa el módulo. Falta distinguir `DOCENTE` de `JEFE_CARRERA` y el **alcance por carrera** del jefe.
- `review_visits`: Node exige visitar todas las secciones antes de aprobar; el prototipo v3 no lo exige. Decidir.
- Concurrencia optimista con `documents.version` → 409 `conflicto_version`.
- Al enviar, crear `document_versions` (`event` enviado, contenido congelado y `digest`).
- Generación del PDF en el servidor (lo hará el frontend en la etapa 4).

## Datos de demostración (`npm run start:demo`)

| Cuenta | Qué ve |
|---|---|
| `ana.ramirez@…` (docente) | Informe 2026-2027 A **devuelto** con 2 observaciones (A y B) e historial: 2025-2026 B aprobado y 2025-2026 A devuelto |
| `luis.lopez@…` (docente + jefe) | Su informe 2026-2027 A en **borrador** sin observaciones. En Revisión: pendientes Laura Pérez Santiago y Jorge López Martínez; revisados Ana Ramírez (devuelto, mientras no reenvíe), R. Méndez (aprobado) y S. Gómez (devuelto) |
| `diana.cruz@…` (docente) | **Sin informe**, para probar «Nuevo informe». Primero se activa la cuenta con el código `246810` |
| `coordinacion.sigd@…` (admin + jefe) | Solo la parte de Jefatura |

Los datos viven en memoria mientras la app esté abierta. Cuando se conecten el envío (etapa 2) y la revisión
(etapa 3), se podrá entrar como Ana, enviar, salir y revisar como Luis. Al recargar la página vuelven a los de ejemplo.

En la etapa 1, Luis abre su panel de docente en «Panel de control» y su Jefatura en «Revisión de informes».
El índice A–I del editor y de la revisión va dentro de la página: en el prototipo vive en el menú lateral del
SIGD, que es del marco común.

## Pruebas del frontend

| Archivo | Qué cubre |
|---|---|
| `comun/reglas.spec.ts` | Reprobación y umbral (30 % inclusive), justificación de 10 caracteres, datos de cursos, sinodal, avance, sección pendiente, artículos, proyectos, evidencias |
| `data-access/informe.memoria.repository.spec.ts` | Datos de Ana, Luis y Diana; crear, eliminar, guardar, confirmar, evidencias, permisos; flujo devuelto → enviado → devuelto y aprobación |
| `data-access/catalogo.memoria.spec.ts` | El catálogo coincide con `G` del prototipo (apartados, campos, tipos y opciones) |
| `comun/permisos.spec.ts` | Guard por rol de `mi-informe` y `revision` |
| `comun/bloques.spec.ts` | Tablas de solo lectura: reprobación marcada, justificación, opciones por su etiqueta, fechas, proyectos, artículos y evidencias |
| `comun/editor.spec.ts`, `comun/fechas.spec.ts`, `comun/presentacion.spec.ts` | Etiquetas del índice, sección inicial, pestañas, financiamiento, fechas, acciones y alertas del panel |
| `components/panel-docente/panel-docente.spec.ts` | Ana (3 informes y alertas) y Luis (borrador) |
| `components/panel-jefatura/panel-jefatura.spec.ts` | Luis (2 pendientes, 3 revisados), «Revisar» y «Consultar» |
| `pages/mi-informe/mi-informe.page.spec.ts` | Luis (avance 8/9, A con 2 cursos), apartados de B, guardar y «Sin actividad», observaciones de Ana |
| `pages/revision/revision.page.spec.ts` | Revisión del informe de Laura, navegación y solo consulta de un revisado |
| `pages/vista-previa/vista-previa.page.spec.ts` | Vista previa del docente y de Jefatura, volver y PDF pendiente |
