/**
 * Modelos del Informe de Actividades: espejo del futuro serializer de Django (apps/informe).
 * Los nombres traducen las columnas de modelo/schema.json al español con guion bajo (como Periodo).
 * La equivalencia columna ↔ campo está en docs/INFORME_CONTRATO.md.
 */

/** Estado del documento (apps/core/enums.py · EstadoDocumento). */
export type EstadoDocumento = 'BORRADOR' | 'ENVIADO' | 'DEVUELTO' | 'APROBADO';

/** Estado de cada sección A–I (apps/core/enums.py · EstadoSeccion). */
export type EstadoSeccion = 'PENDIENTE' | 'SIN_ACTIVIDAD' | 'CONFIRMADA';

/** Letra de la sección del informe (rubrics.code y observations.section_key). */
export type ClaveSeccion = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';

export const CLAVES_SECCION: readonly ClaveSeccion[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

/** Sinodal de examen extraordinario (sección A). `NO_APLICA` excluye a los demás. */
export type SinodalExtraordinario = 'NO_APLICA' | 'EXTRAORDINARIO_1' | 'EXTRAORDINARIO_2' | 'ESPECIAL';

/** reviews.result (no está en enums.py; se propone reutilizar los valores del documento). */
export type ResultadoRevision = 'APROBADO' | 'DEVUELTO';

/** Periodo del informe con lo que la pantalla necesita. `fecha_limite` sale de capture_windows.closes_at. */
export interface PeriodoInforme {
  id: string;
  clave: string; // «2026-2027 A»
  fecha_limite: string | null; // AAAA-MM-DD
  umbral_reprobacion: number; // % desde el que se exige justificación (periods.rejection_threshold)
}

/** Datos generales del docente: vienen de Administración, solo lectura. */
export interface DatosGenerales {
  nombre: string;
  categoria: string;
  carrera: string;
  numero_empleado: string; // «nómina» en el prototipo
  campus: string;
}

/** document_sections */
export interface SeccionInforme {
  id: string;
  clave: ClaveSeccion;
  rubro_id: string;
  estado: EstadoSeccion;
  confirmada_en: string | null; // ISO 8601
}

/** course_results. Materia y grupo vendrán de la asignación (teaching_assignments); hoy se capturan. */
export interface ResultadoCurso {
  id: string;
  asignacion_id: string | null;
  materia: string;
  grupo: string;
  inscritos: number | null; // alumnos que cursan (enrolled)
  aprobados: number | null; // passed
  justificacion: string;
}

/** Sección A. `sinodal` y `sinodal_especificar` no tienen columna: van en documents.content. */
export interface Docencia {
  cursos: ResultadoCurso[];
  sinodal: SinodalExtraordinario[];
  sinodal_especificar: string;
}

export type ValorCampo = string | number | boolean | null;

/** activity_records. `valores` usa como llave la `clave` de cada DefinicionCampo del catálogo. */
export interface RegistroActividad {
  id: string;
  clave_seccion: ClaveSeccion;
  actividad_id: string;
  proyecto_id: string | null;
  origen_id: string | null;
  minutos_semanales: number; // weekly_minutes: el Informe no lo captura (0)
  valores: Record<string, ValorCampo>;
}

/** projects */
export interface Proyecto {
  id: string;
  clave: string;
  nombre: string;
  financiamiento: string;
  inicio: string | null; // AAAA-MM-DD
  fin: string | null;
}

/** evidence (sin ruta de almacenamiento ni sha256: no los necesita la pantalla). */
export interface Evidencia {
  id: string;
  registro_id: string | null;
  tipo_id: string;
  nombre_archivo: string;
  tipo_mime: string;
  bytes: number;
  subido_en: string; // ISO 8601
}

/** observations. Ligada a una sección (D4). */
export interface Observacion {
  id: string;
  revision_id: string;
  clave_seccion: ClaveSeccion | null;
  registro_id: string | null;
  texto: string;
  atendida_en: string | null; // resolved_at
}

/** documents + activity_reports + lo capturado. */
export interface Informe {
  id: string;
  docente_id: string;
  periodo_id: string;
  carrera_id: string;
  catalogo_id: string;
  estado: EstadoDocumento;
  version: number;
  revision: number;
  creado_en: string;
  actualizado_en: string;
  enviado_en: string | null;
  aprobado_en: string | null;
  plan_id: string | null; // activity_reports.plan_document_id (null mientras no exista el Plan)
  plan_version_id: string | null;
  seccion_actual: ClaveSeccion | null;
  periodo: PeriodoInforme;
  datos_generales: DatosGenerales;
  secciones: SeccionInforme[];
  docencia: Docencia;
  registros: RegistroActividad[];
  proyectos: Proyecto[];
  evidencias: Evidencia[];
  observaciones: Observacion[];
}

/** Fila de «Mis informes» en el panel del docente. */
export interface ResumenInforme {
  id: string;
  periodo_clave: string;
  estado: EstadoDocumento;
  enviado_en: string | null;
  aprobado_en: string | null;
  editable: boolean; // solo el del periodo activo y si su estado lo permite
}

/** Fila de las listas de Jefatura (pendientes y revisados). */
export interface ResumenRevision {
  id: string;
  docente_nombre: string;
  periodo_clave: string;
  estado: EstadoDocumento;
  enviado_en: string | null;
  revisado_en: string | null;
}

export interface PanelDocente {
  periodo_activo: PeriodoInforme;
  informes: ResumenInforme[];
}

export interface PanelJefatura {
  pendientes: ResumenRevision[];
  revisados: ResumenRevision[];
}

// ─────────────────────────────────────────────── Cuerpos de petición

/** PUT informes/{id}/secciones/{clave}/ (B–I). */
export interface CapturaSeccion {
  registros: RegistroActividad[];
  proyectos?: Proyecto[];
}

export interface ObservacionNueva {
  clave_seccion: ClaveSeccion;
  texto: string;
}

/** POST informes/{id}/devolver/ y aprobar/. */
export interface ResultadoDeRevision {
  comentario: string;
  observaciones: ObservacionNueva[];
}
