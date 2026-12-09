import { ACTIVIDAD_ARTICULO, ACTIVIDAD_PROYECTO, Actividad } from '../models/catalogo.model';
import { CLAVES_SECCION, ClaveSeccion, Informe, RegistroActividad, ResultadoCurso, ValorCampo } from '../models/informe.model';
import { EstadoVisible, estadoVisible, requiereJustificacion } from './reglas';

/**
 * Ayudantes de presentación del editor (editor, sec, lab y tabify del prototipo v3).
 * Funciones puras: no guardan ni validan; eso lo hace el repositorio.
 */

/** Ícono y color del índice A–I según el estado visible (idxItems del prototipo). */
export const ICONO_ESTADO: Record<EstadoVisible, { icono: string; clase: string }> = {
  CONFIRMADA: { icono: 'file-check', clase: 'c1' },
  SIN_ACTIVIDAD: { icono: 'file-description', clase: 'c3' },
  PENDIENTE: { icono: 'file-alert', clase: 'c2' },
  FALTA_DATOS: { icono: 'file-alert', clase: 'c2' },
};

/** Texto corto del estado de una sección (lab del prototipo): «2 cursos, justificada», «Completa», «Sin actividad», «Pendiente». */
export function etiquetaSeccion(inf: Informe, clave: ClaveSeccion): string {
  const e = estadoVisible(inf, clave);
  if (e === 'SIN_ACTIVIDAD') return 'Sin actividad';
  if (e !== 'CONFIRMADA') return 'Pendiente';
  if (clave !== 'A') return 'Completa';
  const cursos = inf.docencia.cursos;
  const justificada = cursos.some((c) => requiereJustificacion(c, inf.periodo.umbral_reprobacion));
  return `${cursos.length} cursos${justificada ? ', justificada' : ''}`;
}

/** Sección con la que abre el editor: la de la primera observación pendiente, o A (edit() del prototipo). */
export function seccionInicial(inf: Informe): ClaveSeccion {
  return inf.observaciones.find((o) => !o.atendida_en && o.clave_seccion)?.clave_seccion ?? 'A';
}

/** Anterior y siguiente para el paginador. */
export function vecinas(clave: ClaveSeccion): { anterior: ClaveSeccion | null; siguiente: ClaveSeccion | null } {
  const i = CLAVES_SECCION.indexOf(clave);
  return { anterior: CLAVES_SECCION[i - 1] ?? null, siguiente: CLAVES_SECCION[i + 1] ?? null };
}

/** Nombre de la pestaña de un apartado: sin el texto entre paréntesis (tabify del prototipo). */
export function etiquetaPestana(nombre: string): string {
  return nombre.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Apartado de la barra de pestañas. `cuenta` vacía no se dibuja. */
export interface Apartado {
  texto: string;
  cuenta: number | '';
}

/** Actividades que se capturan como tabla genérica (todas menos proyecto y artículo de B). */
export function actividadesGenericas(actividades: Actividad[]): Actividad[] {
  return actividades.filter((a) => a.activo && a.clave !== ACTIVIDAD_PROYECTO && a.clave !== ACTIVIDAD_ARTICULO);
}

export function registroNuevo(clave: ClaveSeccion, actividadId: string, valores: Record<string, ValorCampo> = {}): RegistroActividad {
  return { id: '', clave_seccion: clave, actividad_id: actividadId, proyecto_id: null, origen_id: null, minutos_semanales: 0, valores };
}

export function cursoNuevo(): ResultadoCurso {
  return { id: '', asignacion_id: null, materia: '', grupo: '', inscritos: null, aprobados: null, justificacion: '' };
}

/** «Interno, Conacyt, Otro: Fondo X» a partir de las casillas del proyecto (projects.funding). */
export function textoFinanciamiento(v: Record<string, ValorCampo>): string {
  const tipos: [string, string][] = [['financiamiento_interno', 'Interno'], ['financiamiento_conacyt', 'Conacyt'], ['financiamiento_prodep', 'Prodep']];
  const partes = tipos.filter(([k]) => v[k] === true).map(([, t]) => t);
  if (v['financiamiento_otro'] === true) {
    const otro = String(v['financiamiento_otro_especifique'] ?? '').trim();
    partes.push(otro ? `Otro: ${otro}` : 'Otro');
  }
  return partes.join(', ');
}

/** Valor de un campo numérico capturado: vacío → null. */
export function aNumero(texto: string): number | null {
  return texto.trim() === '' || Number.isNaN(Number(texto)) ? null : Number(texto);
}
