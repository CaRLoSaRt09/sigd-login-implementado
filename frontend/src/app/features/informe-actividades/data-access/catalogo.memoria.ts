import { ACTIVIDAD_ARTICULO, ACTIVIDAD_PROYECTO, Actividad, CatalogoInforme, DefinicionCampo, Rubro, TipoCampo } from '../models/catalogo.model';
import { CLAVES_SECCION, ClaveSeccion } from '../models/informe.model';
import { SECCIONES } from '../comun/textos';

/**
 * Catálogo del Informe para el modo demostración. Reproduce exactamente los apartados y campos de `G`
 * del prototipo v3 (B–I), más las actividades de B que tienen pantalla propia (proyecto y artículo).
 * A (Docencia) no tiene actividades de catálogo: se captura con su propio componente.
 *
 * Paso de `G` al catálogo: texto → text; «Descripción…» → textarea; number → integer;
 * «Fecha…» → date; select → select con sus opciones; w=1 o «Descripción|Título|Nombre del» → ancho_completo.
 */

/** Campo compacto: [clave, etiqueta, tipo?, opciones?, ancho?]. Sin tipo, se deduce como en `fd()` del prototipo. */
type C = [clave: string, etiqueta: string, tipo?: TipoCampo, opciones?: string[], ancho?: boolean];

const COMISION = ['Personal Académico', 'Planes y programas de estudio', 'Finanzas', 'Reglamentos', 'Cafetería', 'Mixta de Seguridad e Higiene', 'Fondo de Ahorro'];
const COMITE = ['Obras', 'Adquisiciones, Arrendamientos y Servicios', 'Ética', 'Estímulo al Personal Académico', 'Participativo de Salud'];
const PROGRAMA = ['Servicio Social', 'Estancias profesionales', 'Tutorías', 'Programa de lecturas'];

const DESC: C = ['descripcion', 'Descripción'];
const FECHA: C = ['fecha', 'Fecha'];
const LUGAR: C = ['lugar', 'Lugar'];
const PERIODO: C = ['periodo', 'Periodo'];

/** Actividades por sección, en el orden del prototipo: [clave, nombre, campos]. */
const ACTIVIDADES: Record<Exclude<ClaveSeccion, 'A'>, [string, string, C[]][]> = {
  B: [
    [ACTIVIDAD_PROYECTO, 'Proyectos de investigación', [
      ['participacion_direccion', 'Dirección', 'boolean'],
      ['participacion_colaboracion', 'Colaboración', 'boolean'],
      ['financiamiento_interno', 'Interno', 'boolean'],
      ['financiamiento_conacyt', 'Conacyt', 'boolean'],
      ['financiamiento_prodep', 'Prodep', 'boolean'],
      ['financiamiento_otro', 'Otro', 'boolean'],
      ['financiamiento_otro_especifique', 'Otro (especifique)', 'text'],
      ['colaboradores', 'Colaboradores del proyecto', 'text'],
      ['productos', 'Productos esperados', 'text'],
      ['descripcion', 'Breve descripción del proyecto', 'textarea', undefined, true],
    ]],
    [ACTIVIDAD_ARTICULO, 'Artículos publicados', [
      ['nombre', 'Nombre del artículo', 'text', undefined, true],
      ['revista', 'Nombre de la revista', 'text'],
      ['autores', 'Autores', 'text'],
      ['indexado', 'Indexado', 'boolean'],
      ['arbitrado', 'Arbitrado', 'boolean'],
      ['divulgacion', 'Divulgación', 'boolean'],
      ['aceptado', 'Aceptado', 'boolean'],
      ['publicado', 'Publicado', 'boolean'],
      ['nacional', 'Nacional', 'boolean'],
      ['extranjero', 'Extranjero', 'boolean'],
      ['fecha_publicacion', 'Fecha de publicación', 'date'],
      ['numero', 'Número', 'text'],
      ['volumen', 'Volumen', 'text'],
      ['tiraje', 'Tiraje', 'text'],
      ['issn', 'ISSN', 'text'],
      ['indice_jcr', 'JCR', 'boolean'],
      ['indice_scopus', 'SCOPUS / Índice CONACYT', 'boolean'],
      ['otro_indice', 'Otro índice (especifique)', 'text'],
      ['url_doi', 'URL / DOI', 'url'],
    ]],
    ['B.MEMORIAS', 'Memorias de congreso', [['nombre_trabajo', 'Nombre del trabajo presentado'], ['congreso', 'Nombre del congreso'], FECHA, LUGAR, ['isbn', 'ISBN']]],
    ['B.PONENCIAS', 'Ponencias en congresos, seminarios, foros o talleres', [['evento', 'Nombre del evento'], FECHA, LUGAR]],
    ['B.CARTELES', 'Publicación de carteles', [['cartel', 'Nombre del cartel'], FECHA, LUGAR]],
    ['B.LIBROS', 'Libro / capítulo de libro', [
      ['tipo', 'Tipo', 'select', ['Libro', 'Capítulo de libro']],
      ['titulo', 'Nombre del libro y/o capítulo', 'text', undefined, true],
      ['autores', 'Nombre de los autores'],
      ['participacion', 'Participación', 'select', ['Autor', 'Coautor']],
      ['alcance', 'Alcance', 'select', ['Nacional', 'Extranjero']],
      ['editorial', 'Editorial'],
      ['isbn', 'ISBN'],
      ['tiraje', 'Tiraje', 'integer'],
      ['fecha_publicacion', 'Fecha de publicación'],
    ]],
    ['B.OTRO', 'Otro (patente, informe técnico, prototipo, entre otros)', [
      ['actividad', 'Nombre de la actividad'],
      ['clave', 'Clave / número de oficio / número de informe'],
      DESC,
    ]],
  ],
  C: [
    ['C.JURADO', 'Jurado de exámenes profesionales', [['sustentante', 'Sustentante'], FECHA]],
    ['C.DIRECCION_TESIS', 'Dirección de tesis (solo tesis concluidas y aprobadas por la VR Académica)', [
      ['titulo', 'Título de la tesis'], ['tesista', 'Tesista'], ['fecha_examen', 'Fecha de examen de titulación'],
    ]],
    ['C.REVISION_TESIS', 'Revisión de tesis', [['titulo', 'Título de la tesis'], ['tesista', 'Tesista'], FECHA]],
  ],
  D: [['D.TUTORIAS', 'Tutorías', [['tutorado', 'Nombre del tutorado'], ['matricula', 'Matrícula'], ['semestre_grupo', 'Semestre / grupo']]]],
  E: [
    ['E.ASESORIA', 'Asesoría y capacitación profesional externas', [DESC, ['institucion', 'Institución o empresa']]],
    ['E.DISTINCIONES', 'Distinciones obtenidas', [DESC]],
    ['E.OTRAS', 'Otras actividades de vinculación', [DESC]],
  ],
  F: [
    ['F.EVENTOS', 'Participación en eventos culturales', [['evento', 'Nombre del evento'], FECHA]],
    ['F.COORDINACION', 'Coordinación relacionada con la cultura', [DESC]],
    ['F.COMPILACION', 'Compilación de libros y revistas culturales', [DESC]],
    ['F.MATERIALES', 'Elaboración de materiales', [['tipo_material', 'Tipo de material', 'select', ['Tríptico', 'Folleto', 'Cartel', 'Otro']], DESC]],
  ],
  G: [
    ['G.COMISION', 'Integrante de comisión', [['comision', 'Comisión', 'select', COMISION], PERIODO]],
    ['G.COMITE', 'Integrante de comité', [['comite', 'Comité', 'select', COMITE], PERIODO]],
    ['G.PROGRAMA', 'Coordinador(a) de programa', [['programa', 'Programa', 'select', PROGRAMA], PERIODO]],
    ['G.PLANEACION', 'Planeación institucional', [DESC]],
    ['G.PRODEP', 'PRODEP', [DESC]],
    ['G.CONACYT', 'CONACYT', [DESC]],
    ['G.REPRESENTACIONES', 'Representaciones externas a la UNISTMO', [DESC]],
    ['G.SINODALES', 'Sinodales en los concursos de definitividad', [DESC]],
    ['G.VIAJES', 'Viajes de prácticas', [DESC]],
    ['G.ACTUALIZACION', 'Actualización de planes y programas', [DESC]],
    ['G.CUERPO_ACADEMICO', 'Representante de Cuerpo Académico', [['cuerpo_academico', 'Cuerpo académico'], PERIODO]],
    ['G.OTRAS', 'Otras actividades de gestión', [DESC]],
  ],
  H: [['H.DISTINCIONES', 'Distinciones, perfil deseable y becas', [
    ['tipo', 'Tipo', 'select', ['SNI', 'Perfil Deseable', 'Becas', 'Otros']],
    ['distincion', 'Nombre de la distinción'],
    ['fuente', 'Fuente de financiamiento'],
    ['nivel', 'Nivel'],
    ['vigencia', 'Vigencia (inicio – término)'],
  ]]],
  I: [['I.PROYECTOS', 'Proyectos de promoción al desarrollo', [
    ['proyecto', 'Nombre del proyecto', 'text', undefined, true],
    ['apoyo', 'Descripción del apoyo'],
    ['hombres', 'Hombres beneficiados', 'integer'],
    ['mujeres', 'Mujeres beneficiadas', 'integer'],
    ['municipio', 'Municipio'],
  ]]],
};

/** Eje de cada rubro: provisional (EjeSustantivo está «por definir con el cliente» en enums.py). */
const EJE: Record<ClaveSeccion, string> = {
  A: 'docencia', B: 'investigacion', C: 'formacion', D: 'tutorias', E: 'vinculacion',
  F: 'difusion', G: 'gestion', H: 'distinciones', I: 'promocion',
};

/** «Capítulo de libro» → «CAPITULO_DE_LIBRO». */
export function valorDeOpcion(etiqueta: string): string {
  return etiqueta.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function campo(actividad: string, [clave, etiqueta, tipo, opciones, ancho]: C, posicion: number): DefinicionCampo {
  const id = `${actividad}.${clave}`;
  const t: TipoCampo = tipo ?? (/^Descripción/.test(etiqueta) ? 'textarea' : /^Fecha/.test(etiqueta) ? 'date' : 'text');
  const completo = ancho ?? /Descripción|Título|Nombre del/.test(etiqueta);
  return {
    id, clave, etiqueta, tipo: t, obligatorio: false, posicion,
    restricciones: completo ? { ancho_completo: true } : {},
    clave_comparacion: null,
    opciones: (opciones ?? []).map((o, i) => ({ id: `${id}.${valorDeOpcion(o)}`, valor: valorDeOpcion(o), etiqueta: o, posicion: i + 1 })),
  };
}

function rubro(clave: ClaveSeccion): Rubro {
  const actividades: Actividad[] = clave === 'A' ? [] : ACTIVIDADES[clave].map(([c, nombre, campos]) => ({
    id: c, clave: c, nombre, activo: true, campos: campos.map((f, i) => campo(c, f, i + 1)),
  }));
  return { id: `rub-${clave}`, clave, nombre: SECCIONES[clave].nombre, eje: EJE[clave], activo: true, actividades };
}

export const CATALOGO_MEMORIA: CatalogoInforme = {
  id: 'cat-2026-2027-A',
  periodo_id: 'per-2026-2027-A',
  version: 1,
  publicado_en: '2026-08-01T12:00:00Z',
  rubros: CLAVES_SECCION.map(rubro),
};
