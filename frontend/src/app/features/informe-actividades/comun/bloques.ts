import { ACTIVIDAD_ARTICULO, ACTIVIDAD_PROYECTO, CatalogoInforme, DefinicionCampo } from '../models/catalogo.model';
import { ClaveSeccion, Informe, RegistroActividad, ValorCampo } from '../models/informe.model';
import { actividadesGenericas } from './editor';
import { fecha } from './fechas';
import { estadoVisible, porcentajeReprobacion, registroLleno, reprobados, requiereJustificacion, seccionTieneDatos, textoPorcentaje } from './reglas';
import { SECCIONES, TEXTO_SINODAL } from './textos';

/**
 * Contenido de una sección en solo lectura (blocks, secHTML y evidList del prototipo v3).
 * Lo usan la revisión de Jefatura y la vista previa; el PDF de la etapa 4 usará lo mismo.
 */

export interface FilaBloque {
  celdas: string[];
  /** Curso con reprobación desde el umbral (se pinta en rojo). */
  mal: boolean;
  nota: string;
}

export interface Bloque {
  titulo: string;
  /** [texto, peso] — el peso es el ancho relativo que usará el PDF. */
  columnas: [string, number][];
  filas: FilaBloque[];
}

export type ContenidoSeccion =
  | { tipo: 'sin_actividad' }
  | { tipo: 'pendiente' }
  | { tipo: 'bloques'; bloques: Bloque[] };

const fila = (celdas: (string | number)[], nota = '', mal = false): FilaBloque => ({ celdas: celdas.map(String), mal, nota });
const unir = (partes: (string | false | null | undefined)[], sep: string) => partes.filter(Boolean).join(sep);
const texto = (v: ValorCampo | undefined) => (v == null || v === false ? '' : v === true ? 'Sí' : String(v).trim());
const marcadas = (v: Record<string, ValorCampo>, casillas: [string, string][]) => casillas.filter(([k]) => v[k] === true).map(([, t]) => t).join(', ');

function evidenciaDe(inf: Informe, r: RegistroActividad): string {
  return inf.evidencias.find((e) => e.registro_id === r.id)?.nombre_archivo ?? '';
}

/** Valor de un campo como se lee en la tabla: fechas dd/mm/aaaa, opciones por su etiqueta. */
function celda(c: DefinicionCampo, v: ValorCampo | undefined): string {
  if (c.tipo === 'date') return fecha(texto(v) || null, '');
  if (c.tipo === 'select') return c.opciones.find((o) => o.valor === v)?.etiqueta ?? (texto(v) || '—');
  return texto(v) || '—';
}

function bloquesDocencia(inf: Informe): Bloque[] {
  const d = inf.docencia;
  const umbral = inf.periodo.umbral_reprobacion;
  return [
    {
      titulo: 'Cursos impartidos',
      columnas: [['Materia', 2.2], ['Grupo', 1], ['Cursan', 0.9], ['Aprobados', 1], ['Reprobados', 1.05], ['% Reprob.', 1]],
      filas: d.cursos.map((c) => {
        const mal = requiereJustificacion(c, umbral);
        const nota = mal ? `Justificación: ${c.justificacion.trim() || 'Sin justificar'}` : '';
        return fila([c.materia, c.grupo, c.inscritos ?? '', c.aprobados ?? '', reprobados(c) ?? '—', textoPorcentaje(porcentajeReprobacion(c))], nota, mal);
      }),
    },
    {
      titulo: 'Sinodal de examen extraordinario',
      columnas: [['Participación', 1], ['Especificación', 2]],
      filas: [fila([d.sinodal.map((s) => TEXTO_SINODAL[s]).join(', ') || '—', d.sinodal_especificar || '—'])],
    },
  ];
}

function bloquesInvestigacion(inf: Informe): Bloque[] {
  const b: Bloque[] = [];
  if (inf.proyectos.length) {
    b.push({
      titulo: 'Proyectos',
      columnas: [['Proyecto', 1.8], ['Financiamiento', 1.2], ['Participación', 1.1], ['Clave / oficio', 1.1], ['Vigencia', 1.3], ['Colaboradores', 1.4]],
      filas: inf.proyectos.map((p) => {
        const v = inf.registros.find((r) => r.actividad_id === ACTIVIDAD_PROYECTO && r.proyecto_id === p.id)?.valores ?? {};
        const participacion = marcadas(v, [['participacion_direccion', 'Dirección'], ['participacion_colaboracion', 'Colaboración']]);
        const vigencia = p.inicio ? `${fecha(p.inicio, '')} al ${fecha(p.fin, '')}` : '—';
        const nota = unir([texto(v['productos']) && `Productos esperados: ${texto(v['productos'])}`, texto(v['descripcion']) && `Descripción: ${texto(v['descripcion'])}`], ' · ');
        return fila([p.nombre, p.financiamiento || '—', participacion || '—', p.clave || '—', vigencia, texto(v['colaboradores']) || '—'], nota);
      }),
    });
  }
  const articulos = inf.registros.filter((r) => r.actividad_id === ACTIVIDAD_ARTICULO);
  if (articulos.length) {
    b.push({
      titulo: 'Artículos publicados',
      columnas: [['Artículo', 1.8], ['Revista', 1.3], ['Autores', 1.3], ['Tipo y alcance', 1.3], ['Datos', 1.6], ['Índice', 1]],
      filas: articulos.map((r) => {
        const v = r.valores;
        const tipo = unir([
          marcadas(v, [['indexado', 'Indexado'], ['arbitrado', 'Arbitrado'], ['divulgacion', 'Divulgación']]),
          marcadas(v, [['aceptado', 'Aceptado'], ['publicado', 'Publicado']]),
          marcadas(v, [['nacional', 'Nacional'], ['extranjero', 'Extranjero']]),
        ], ' · ');
        const datos = unir([
          texto(v['fecha_publicacion']) && `Fecha: ${fecha(texto(v['fecha_publicacion']), '')}`,
          texto(v['numero']) && `Núm. ${texto(v['numero'])}`,
          texto(v['volumen']) && `Vol. ${texto(v['volumen'])}`,
          texto(v['issn']) && `ISSN ${texto(v['issn'])}`,
          texto(v['tiraje']) && `Tiraje ${texto(v['tiraje'])}`,
        ], ' · ');
        const indice = unir([marcadas(v, [['indice_jcr', 'JCR'], ['indice_scopus', 'SCOPUS/CONACYT']]), texto(v['otro_indice'])], ', ');
        const ev = evidenciaDe(inf, r);
        const nota = unir([texto(v['url_doi']) && `DOI/URL: ${texto(v['url_doi'])}`, ev && `Evidencia: ${ev}`], ' · ');
        return fila([texto(v['nombre']), texto(v['revista']), texto(v['autores']), tipo || '—', datos || '—', indice || '—'], nota);
      }),
    });
  }
  return b;
}

/** Tablas de una sección. Los apartados sin registros capturados no aparecen. */
export function bloques(inf: Informe, catalogo: CatalogoInforme, clave: ClaveSeccion): Bloque[] {
  if (clave === 'A') return bloquesDocencia(inf);
  const b = clave === 'B' ? bloquesInvestigacion(inf) : [];
  const rubro = catalogo.rubros.find((r) => r.clave === clave);
  for (const a of actividadesGenericas(rubro?.actividades ?? [])) {
    const filas = inf.registros.filter((r) => r.clave_seccion === clave && r.actividad_id === a.id && registroLleno(r));
    if (!filas.length) continue;
    b.push({
      titulo: a.nombre,
      columnas: a.campos.map((c) => [c.etiqueta, c.restricciones.ancho_completo ? 1.6 : 1]),
      filas: filas.map((r) => {
        const ev = evidenciaDe(inf, r);
        return fila(a.campos.map((c) => celda(c, r.valores[c.clave])), ev ? `Evidencia: ${ev}` : '');
      }),
    });
  }
  return b;
}

/** Qué se muestra de una sección (secHTML): S/A, «pendiente de captura» o sus tablas. */
export function contenidoSeccion(inf: Informe, catalogo: CatalogoInforme, clave: ClaveSeccion): ContenidoSeccion {
  const estado = estadoVisible(inf, clave);
  if (estado === 'SIN_ACTIVIDAD') return { tipo: 'sin_actividad' };
  const b = bloques(inf, catalogo, clave);
  if (!b.length || (estado !== 'CONFIRMADA' && !seccionTieneDatos(inf, clave))) return { tipo: 'pendiente' };
  return { tipo: 'bloques', bloques: b };
}

/** Evidencias anexas: [sección, actividad, archivo] (evidList). */
export function evidenciasAnexas(inf: Informe, catalogo: CatalogoInforme): [string, string, string][] {
  const actividades = new Map(catalogo.rubros.flatMap((r) => r.actividades.map((a) => [a.id, a.nombre] as const)));
  return inf.evidencias.flatMap((e) => {
    const r = inf.registros.find((x) => x.id === e.registro_id);
    if (!r) return [];
    const k = r.clave_seccion;
    const actividad = r.actividad_id === ACTIVIDAD_ARTICULO ? `Artículo: ${texto(r.valores['nombre'])}` : (actividades.get(r.actividad_id) ?? '');
    return [[`${k}. ${SECCIONES[k].nombre}`, actividad, e.nombre_archivo] as [string, string, string]];
  });
}
