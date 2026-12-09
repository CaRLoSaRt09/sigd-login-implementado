import {
  CLAVES_SECCION,
  ClaveSeccion,
  Docencia,
  EstadoDocumento,
  EstadoSeccion,
  Informe,
  Proyecto,
  RegistroActividad,
  ResultadoCurso,
  SinodalExtraordinario,
  ValorCampo,
} from '../models/informe.model';
import { SECCIONES } from './textos';

/**
 * Reglas de negocio del Informe (prototipo v3), como funciones puras (D7).
 * Las usan las pantallas y el repositorio en memoria; el backend deberá aplicar las mismas.
 */

export const UMBRAL_REPROBACION_DEFECTO = 30;
export const MIN_JUSTIFICACION = 10;
export const MAX_EVIDENCIA_BYTES = 5 * 1024 * 1024;
export const TIPO_MIME_EVIDENCIA = 'application/pdf';

// ─────────────────────────────────────────────── Docencia (sección A)

export function reprobados(c: ResultadoCurso): number | null {
  if (c.inscritos == null || c.aprobados == null) return null;
  return Math.max(0, c.inscritos - c.aprobados);
}

/** % de reprobación con un decimal, o `null` si faltan datos. */
export function porcentajeReprobacion(c: ResultadoCurso): number | null {
  const r = reprobados(c);
  if (!c.inscritos || r == null) return null;
  return Math.round((r / c.inscritos) * 1000) / 10;
}

/** «35.7%», «30%» o «—». */
export function textoPorcentaje(p: number | null): string {
  return p == null ? '—' : `${p.toFixed(1).replace('.0', '')}%`;
}

export function requiereJustificacion(c: ResultadoCurso, umbral = UMBRAL_REPROBACION_DEFECTO): boolean {
  const p = porcentajeReprobacion(c);
  return p != null && p >= umbral;
}

/** Error de captura de un curso (mismos mensajes que cErr del prototipo) o '' si está bien. */
export function errorCurso(c: ResultadoCurso): string {
  if (!c.materia.trim()) return 'Escribe el nombre de la materia.';
  if (c.inscritos == null || c.inscritos <= 0 || !Number.isInteger(c.inscritos)) {
    return 'Indica cuántos alumnos cursan la materia (número entero mayor a 0).';
  }
  if (c.aprobados == null || c.aprobados < 0 || !Number.isInteger(c.aprobados)) {
    return 'Indica cuántos alumnos aprobaron (número entero).';
  }
  if (c.aprobados > c.inscritos) return 'Los alumnos aprobados no pueden ser más que los que cursan.';
  return '';
}

export function faltaJustificacion(c: ResultadoCurso, umbral = UMBRAL_REPROBACION_DEFECTO): boolean {
  return requiereJustificacion(c, umbral) && c.justificacion.trim().length < MIN_JUSTIFICACION;
}

/** Índice del primer curso con datos incompletos o sin la justificación requerida; -1 si todos están bien. */
export function cursoConProblema(cursos: ResultadoCurso[], umbral = UMBRAL_REPROBACION_DEFECTO): number {
  return cursos.findIndex((c) => errorCurso(c) !== '' || faltaJustificacion(c, umbral));
}

/** Reprobación de todos los cursos juntos (reprobados / inscritos), con un decimal. */
export function reprobacionGlobal(cursos: ResultadoCurso[]): number | null {
  let inscritos = 0;
  let reprob = 0;
  for (const c of cursos) {
    const r = reprobados(c);
    if (c.inscritos && r != null) {
      inscritos += c.inscritos;
      reprob += r;
    }
  }
  return inscritos ? Math.round((reprob / inscritos) * 1000) / 10 : null;
}

/** Mensaje que impide guardar la sección A, o `null` si se puede confirmar. */
export function errorDocencia(d: Docencia, umbral = UMBRAL_REPROBACION_DEFECTO): { mensaje: string; curso?: number } | null {
  if (!d.cursos.length) return { mensaje: 'Agrega al menos un curso o marca la sección como «Sin actividad».' };
  const i = cursoConProblema(d.cursos, umbral);
  if (i < 0) return null;
  const c = d.cursos[i];
  const e = errorCurso(c);
  if (e) return { mensaje: `Curso ${i + 1}: ${e}`, curso: i };
  return {
    mensaje: `Justifica la reprobación de ${c.materia} (${textoPorcentaje(porcentajeReprobacion(c))}), mínimo ${MIN_JUSTIFICACION} caracteres.`,
    curso: i,
  };
}

/** «No aplica» excluye a las demás opciones del sinodal. */
export function alternarSinodal(actual: SinodalExtraordinario[], opcion: SinodalExtraordinario): SinodalExtraordinario[] {
  if (opcion === 'NO_APLICA') return ['NO_APLICA'];
  const sin = actual.filter((o) => o !== 'NO_APLICA');
  return sin.includes(opcion) ? sin.filter((o) => o !== opcion) : [...sin, opcion];
}

// ─────────────────────────────────────────────── Registros B–I

function valorLleno(v: ValorCampo): boolean {
  if (v == null || v === false) return false;
  return typeof v === 'string' ? v.trim() !== '' : true;
}

/** Un registro cuenta si tiene al menos un campo capturado (rowFilled del prototipo). */
export function registroLleno(r: RegistroActividad): boolean {
  return Object.values(r.valores).some(valorLleno);
}

export function seccionTieneDatos(inf: Pick<Informe, 'docencia' | 'registros'>, clave: ClaveSeccion): boolean {
  if (clave === 'A') return inf.docencia.cursos.length > 0;
  return inf.registros.some((r) => r.clave_seccion === clave && registroLleno(r));
}

/** Mensaje que impide confirmar la sección, o `null`. */
export function errorConfirmarSeccion(inf: Informe, clave: ClaveSeccion): string | null {
  if (clave === 'A') return errorDocencia(inf.docencia, inf.periodo.umbral_reprobacion)?.mensaje ?? null;
  return seccionTieneDatos(inf, clave) ? null : 'Captura información o marca la sección como «Sin actividad».';
}

/** Artículo de B: nombre, revista y autores obligatorios; solo publicados. */
export function errorArticulo(valores: Record<string, ValorCampo>): string | null {
  const txt = (k: string) => String(valores[k] ?? '').trim();
  if (!txt('nombre') || !txt('revista') || !txt('autores')) return 'Completa nombre del artículo, revista y autores.';
  if (valores['publicado'] !== true) return 'Solo se registran artículos publicados en el periodo: marca «Publicado».';
  return null;
}

export function errorProyecto(p: Pick<Proyecto, 'nombre'>): string | null {
  return p.nombre.trim() ? null : 'Escribe el nombre del proyecto.';
}

/** Evidencias: solo PDF de hasta 5 MB. */
export function errorEvidencia(archivo: { type: string; size: number }): string | null {
  return archivo.type !== TIPO_MIME_EVIDENCIA || archivo.size > MAX_EVIDENCIA_BYTES ? 'El archivo debe ser PDF de hasta 5 MB.' : null;
}

// ─────────────────────────────────────────────── Estado del informe

/** Estado que se muestra: A con cursos incompletos se ve como «falta justificación o datos». No se guarda. */
export type EstadoVisible = EstadoSeccion | 'FALTA_DATOS';

export function estadoVisible(inf: Informe, clave: ClaveSeccion): EstadoVisible {
  const s = inf.secciones.find((x) => x.clave === clave)?.estado ?? 'PENDIENTE';
  if (clave === 'A' && s !== 'SIN_ACTIVIDAD' && cursoConProblema(inf.docencia.cursos, inf.periodo.umbral_reprobacion) > -1) {
    return 'FALTA_DATOS';
  }
  return s;
}

/** Secciones completas o sin actividad (de 9). */
export function avance(inf: Informe): number {
  return CLAVES_SECCION.filter((k) => ['CONFIRMADA', 'SIN_ACTIVIDAD'].includes(estadoVisible(inf, k))).length;
}

/** Primera sección que impide enviar el informe, o `null`. */
export function primeraSeccionPendiente(inf: Informe): ClaveSeccion | null {
  return CLAVES_SECCION.find((k) => ['PENDIENTE', 'FALTA_DATOS'].includes(estadoVisible(inf, k))) ?? null;
}

export function errorEnvio(inf: Informe): { mensaje: string; seccion: ClaveSeccion } | null {
  const k = primeraSeccionPendiente(inf);
  if (!k) return null;
  return { mensaje: `No se puede enviar: la sección ${k}. ${SECCIONES[k].nombre} está pendiente. Complétala o márcala como «Sin actividad».`, seccion: k };
}

/** ENVIADO y APROBADO bloquean la edición. */
export function editable(estado: EstadoDocumento): boolean {
  return estado === 'BORRADOR' || estado === 'DEVUELTO';
}

// ─────────────────────────────────────────────── Nombres

/** «Laura Pérez Santiago» → «L.P» */
export function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/);
  return p.length > 1 ? `${p[0][0]}.${p[1][0]}` : (p[0]?.[0] ?? '');
}

/** «Laura Pérez Santiago» → «L. Pérez»; «R. Méndez» se queda igual. */
export function nombreCorto(nombre: string): string {
  const p = nombre.trim().split(/\s+/);
  return p.length > 1 ? `${p[0][0]}. ${p[1]}` : nombre.trim();
}
