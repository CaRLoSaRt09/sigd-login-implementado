import { ClaveSeccion, EstadoDocumento, EstadoSeccion, SinodalExtraordinario } from '../models/informe.model';

/** Secciones del informe (SEC del prototipo v3): nombre, título en mayúsculas e icono Tabler. */
export const SECCIONES: Record<ClaveSeccion, { nombre: string; titulo: string; icono: string }> = {
  A: { nombre: 'Docencia', titulo: 'DOCENCIA', icono: 'book' },
  B: { nombre: 'Investigación', titulo: 'INVESTIGACIÓN', icono: 'flask' },
  C: { nombre: 'Dirección de tesis', titulo: 'DIRECCIÓN DE TESIS', icono: 'school' },
  D: { nombre: 'Tutorías', titulo: 'TUTORÍAS', icono: 'user' },
  E: { nombre: 'Vinculación', titulo: 'VINCULACIÓN', icono: 'briefcase' },
  F: { nombre: 'Difusión de la cultura', titulo: 'DIFUSIÓN DE LA CULTURA', icono: 'book' },
  G: { nombre: 'Gestión', titulo: 'GESTIÓN', icono: 'clipboard-list' },
  H: { nombre: 'Distinciones', titulo: 'DISTINCIONES', icono: 'circle-check' },
  I: { nombre: 'Promoción al desarrollo', titulo: 'PROMOCIÓN AL DESARROLLO', icono: 'chart-bar' },
};

/** Píldora de estado (PL del prototipo): clase CSS e icono Tabler. */
export const PILDORA_ESTADO: Record<EstadoDocumento, { clase: string; icono: string }> = {
  BORRADOR: { clase: 'borrador', icono: 'pencil' },
  ENVIADO: { clase: 'revision', icono: 'clock' },
  APROBADO: { clase: 'aprobado', icono: 'circle-check' },
  DEVUELTO: { clase: 'obs', icono: 'alert-triangle' },
};

/** Texto de las acciones que llegan en una etapa posterior. */
export const disponibleEnEtapa = (n: number) => `Disponible en la etapa ${n}.`;

/** Texto del estado del documento (STN del prototipo). */
export const TEXTO_ESTADO: Record<EstadoDocumento, string> = {
  BORRADOR: 'Borrador',
  ENVIADO: 'En revisión',
  DEVUELTO: 'Devuelto',
  APROBADO: 'Aprobado',
};

export const TEXTO_ESTADO_SECCION: Record<EstadoSeccion, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADA: 'Completa',
  SIN_ACTIVIDAD: 'Sin actividad',
};

/** En vista previa y PDF. */
export const TEXTO_SIN_ACTIVIDAD = 'Sin actividad que reportar (S/A)';

/** SIN del prototipo. */
export const TEXTO_SINODAL: Record<SinodalExtraordinario, string> = {
  NO_APLICA: 'No aplica',
  EXTRAORDINARIO_1: 'Extraordinario 1',
  EXTRAORDINARIO_2: 'Extraordinario 2',
  ESPECIAL: 'Especial',
};
