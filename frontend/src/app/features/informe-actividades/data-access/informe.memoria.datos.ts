import {
  CLAVES_SECCION,
  ClaveSeccion,
  DatosGenerales,
  EstadoDocumento,
  EstadoSeccion,
  Informe,
  PeriodoInforme,
  RegistroActividad,
  ResultadoRevision,
  ValorCampo,
} from '../models/informe.model';
import { CATALOGO_MEMORIA } from './catalogo.memoria';

/**
 * Datos de demostración del Informe, tomados del prototipo v3 (`initial()`, `SAMPLE`, `rows()`, `JPo`, `JR`, `DG()`).
 * Solo para `npm run start:demo` y las pruebas. Cada llamada a `datosIniciales()` arma copias nuevas.
 */

/** Revisión de Jefatura (reviews). Interna del repositorio en memoria. */
export interface RevisionMemoria {
  id: string;
  informe_id: string;
  revisor_id: string;
  resultado: ResultadoRevision;
  comentario: string;
  fecha: string; // ISO 8601
}

export interface AlmacenInforme {
  informes: Informe[];
  revisiones: RevisionMemoria[];
}

/** Hora del centro de México, como guardaría Django las fechas de ejemplo. */
const f = (dia: string, hora = '12:00') => `${dia}T${hora}:00-06:00`;

export const PERIODO_ACTIVO: PeriodoInforme = { id: CATALOGO_MEMORIA.periodo_id, clave: '2026-2027 A', fecha_limite: '2026-12-15', umbral_reprobacion: 30 };
const PERIODO_2025_B: PeriodoInforme = { id: 'per-2025-2026-B', clave: '2025-2026 B', fecha_limite: '2026-06-15', umbral_reprobacion: 30 };
const PERIODO_2025_A: PeriodoInforme = { id: 'per-2025-2026-A', clave: '2025-2026 A', fecha_limite: '2026-01-15', umbral_reprobacion: 30 };

const CATEGORIA = 'Profesor-Investigador Titular A';
const CARRERA = 'Ingeniería en Computación';
const CAMPUS = 'Tehuantepec';

/** Docentes de las cuentas demo, por número de empleado (DG() del prototipo). */
export const DOCENTES_DEMO: Record<string, { docente_id: string; datos: DatosGenerales }> = {
  '209': { docente_id: 'doc-209', datos: { nombre: 'Ana Ramírez', categoria: CATEGORIA, carrera: CARRERA, numero_empleado: '209', campus: CAMPUS } },
  '118': { docente_id: 'doc-118', datos: { nombre: 'Luis López', categoria: CATEGORIA, carrera: CARRERA, numero_empleado: '118', campus: CAMPUS } },
  '301': { docente_id: 'doc-301', datos: { nombre: 'Diana Cruz', categoria: CATEGORIA, carrera: CARRERA, numero_empleado: '301', campus: CAMPUS } },
};

/** Docentes que solo aparecen en las listas de Jefatura (JPo y JR). El prototipo no muestra su categoría ni nómina. */
const otro = (id: string, nombre: string) => ({ docente_id: id, datos: { nombre, categoria: '', carrera: CARRERA, numero_empleado: '', campus: CAMPUS } });
const LAURA = otro('doc-lps', 'Laura Pérez Santiago');
const JORGE = otro('doc-jlm', 'Jorge López Martínez');
const MENDEZ = otro('doc-rm', 'R. Méndez');
const GOMEZ = otro('doc-sg', 'S. Gómez');

export const JEFE_DEMO_ID = 'u118';

// ─────────────────────────────────────────────── Contenido

type Curso = [materia: string, grupo: string, inscritos: number, aprobados: number, justificacion: string];

interface Contenido {
  cursos: Curso[];
  estados: Record<ClaveSeccion, EstadoSeccion>;
  registros: { seccion: ClaveSeccion; actividad: string; valores: Record<string, ValorCampo> }[];
}

const estados = (s: string): Record<ClaveSeccion, EstadoSeccion> => {
  const m: Record<string, EstadoSeccion> = { c: 'CONFIRMADA', p: 'PENDIENTE', s: 'SIN_ACTIVIDAD' };
  return Object.fromEntries(CLAVES_SECCION.map((k, i) => [k, m[s[i]]])) as Record<ClaveSeccion, EstadoSeccion>;
};

/** initial(): A completa, B pendiente, C–I sin actividad. */
const INICIAL: Contenido = {
  cursos: [
    ['Programación Web', '404-A', 35, 30, ''],
    ['Bases de Datos', '405-B', 28, 18, 'Grupo numeroso y contenidos complejos.'],
  ],
  estados: estados('cpsssssss'),
  registros: [],
};

/** SAMPLE: informe de ejemplo de los demás docentes y periodos. */
const MUESTRA: Contenido = {
  cursos: [
    ['Estructuras de Datos', '301-A', 30, 27, ''],
    ['Redes', '502-B', 26, 18, 'Alta inasistencia durante el semestre.'],
  ],
  estados: estados('csscsscss'),
  registros: [
    { seccion: 'D', actividad: 'D.TUTORIAS', valores: { tutorado: 'Ana López Ruiz', matricula: '2201001', semestre_grupo: '3° A' } },
    { seccion: 'D', actividad: 'D.TUTORIAS', valores: { tutorado: 'Luis Pérez Gómez', matricula: '2101045', semestre_grupo: '5° B' } },
    { seccion: 'G', actividad: 'G.COMISION', valores: { comision: 'PLANES_Y_PROGRAMAS_DE_ESTUDIO', periodo: 'Ene–Jun 2025' } },
  ],
};

const VACIO: Contenido = { cursos: [], estados: estados('ppppppppp'), registros: [] };

interface Datos {
  id: string;
  docente: { docente_id: string; datos: DatosGenerales };
  periodo: PeriodoInforme;
  estado: EstadoDocumento;
  contenido: Contenido;
  creado: string;
  enviado?: string;
  aprobado?: string;
  version?: number;
  revision?: number;
}

/** Arma un Informe completo (también lo usa `crear()` con contenido vacío). */
export function armarInforme(d: Datos): Informe {
  const actualizado = d.aprobado ?? d.enviado ?? d.creado;
  const registros: RegistroActividad[] = d.contenido.registros.map((r, i) => ({
    id: `${d.id}-r${i + 1}`, clave_seccion: r.seccion, actividad_id: r.actividad, proyecto_id: null, origen_id: null, minutos_semanales: 0, valores: { ...r.valores },
  }));
  return {
    id: d.id,
    docente_id: d.docente.docente_id,
    periodo_id: d.periodo.id,
    carrera_id: 'car-ing-computacion',
    catalogo_id: CATALOGO_MEMORIA.id,
    estado: d.estado,
    version: d.version ?? (d.enviado ? 1 : 0),
    revision: d.revision ?? 0,
    creado_en: d.creado,
    actualizado_en: actualizado,
    enviado_en: d.enviado ?? null,
    aprobado_en: d.aprobado ?? null,
    plan_id: null,
    plan_version_id: null,
    seccion_actual: 'A',
    periodo: { ...d.periodo },
    datos_generales: { ...d.docente.datos },
    secciones: CLAVES_SECCION.map((k) => ({
      id: `${d.id}-sec-${k}`, clave: k, rubro_id: `rub-${k}`, estado: d.contenido.estados[k],
      confirmada_en: d.contenido.estados[k] === 'PENDIENTE' ? null : actualizado,
    })),
    docencia: {
      cursos: d.contenido.cursos.map(([materia, grupo, inscritos, aprobados, justificacion], i) => ({
        id: `${d.id}-c${i + 1}`, asignacion_id: null, materia, grupo, inscritos, aprobados, justificacion,
      })),
      sinodal: ['NO_APLICA'],
      sinodal_especificar: '',
    },
    registros,
    proyectos: [],
    evidencias: [],
    observaciones: [],
  };
}

export function informeVacio(id: string, docente: { docente_id: string; datos: DatosGenerales }, creado: string): Informe {
  return armarInforme({ id, docente, periodo: PERIODO_ACTIVO, estado: 'BORRADOR', contenido: VACIO, creado });
}

/** Historial de rows(): mismo para Ana y Luis. */
function historial(clave: string, docente: { docente_id: string; datos: DatosGenerales }): Informe[] {
  return [
    armarInforme({ id: `inf-${clave}-2025B`, docente, periodo: PERIODO_2025_B, estado: 'APROBADO', contenido: MUESTRA, creado: f('2026-04-20'), enviado: f('2026-05-15'), aprobado: f('2026-05-20'), revision: 1 }),
    armarInforme({ id: `inf-${clave}-2025A`, docente, periodo: PERIODO_2025_A, estado: 'DEVUELTO', contenido: MUESTRA, creado: f('2025-12-15'), enviado: f('2026-01-10'), revision: 1 }),
  ];
}

export function datosIniciales(): AlmacenInforme {
  const ana = DOCENTES_DEMO['209'];
  const luis = DOCENTES_DEMO['118'];

  // Ana: DEVUELTO con las 2 observaciones de initial(). Fechas de envío y revisión: de ejemplo.
  const informeAna = armarInforme({ id: 'inf-ana-2026A', docente: ana, periodo: PERIODO_ACTIVO, estado: 'DEVUELTO', contenido: INICIAL, creado: f('2026-11-03'), enviado: f('2026-11-28'), revision: 1 });
  const revisionAna: RevisionMemoria = { id: 'rev-ana-1', informe_id: informeAna.id, revisor_id: JEFE_DEMO_ID, resultado: 'DEVUELTO', comentario: '', fecha: f('2026-12-02', '10:30') };
  informeAna.actualizado_en = revisionAna.fecha;
  informeAna.observaciones = [
    { id: 'obs-ana-1', revision_id: revisionAna.id, clave_seccion: 'A', registro_id: null, texto: 'Justificar con más detalle la reprobación en Bases de Datos (35.7%).', atendida_en: null },
    { id: 'obs-ana-2', revision_id: revisionAna.id, clave_seccion: 'B', registro_id: null, texto: 'Completar la sección de Investigación.', atendida_en: null },
  ];

  // Luis (docente): BORRADOR sin observaciones. Diana: sin informe del periodo.
  const informeLuis = armarInforme({ id: 'inf-luis-2026A', docente: luis, periodo: PERIODO_ACTIVO, estado: 'BORRADOR', contenido: INICIAL, creado: f('2026-11-05') });

  // Jefatura: pendientes (JPo) y revisados recientemente (JR).
  const laura = armarInforme({ id: 'inf-laura-2026A', docente: LAURA, periodo: PERIODO_ACTIVO, estado: 'ENVIADO', contenido: MUESTRA, creado: f('2026-10-01'), enviado: f('2026-10-20') });
  const jorge = armarInforme({ id: 'inf-jorge-2025B', docente: JORGE, periodo: PERIODO_2025_B, estado: 'ENVIADO', contenido: MUESTRA, creado: f('2026-04-28'), enviado: f('2026-05-10') });
  const mendez = armarInforme({ id: 'inf-mendez-2026A', docente: MENDEZ, periodo: PERIODO_ACTIVO, estado: 'APROBADO', contenido: MUESTRA, creado: f('2026-10-01'), enviado: f('2026-10-22'), aprobado: f('2026-10-27'), revision: 1 });
  const gomez = armarInforme({ id: 'inf-gomez-2026A', docente: GOMEZ, periodo: PERIODO_ACTIVO, estado: 'DEVUELTO', contenido: MUESTRA, creado: f('2026-10-01'), enviado: f('2026-10-21'), revision: 1 });

  return {
    informes: [informeAna, ...historial('ana', ana), informeLuis, ...historial('luis', luis), laura, jorge, mendez, gomez],
    revisiones: [
      revisionAna,
      { id: 'rev-mendez-1', informe_id: mendez.id, revisor_id: JEFE_DEMO_ID, resultado: 'APROBADO', comentario: '', fecha: f('2026-10-27') },
      { id: 'rev-gomez-1', informe_id: gomez.id, revisor_id: JEFE_DEMO_ID, resultado: 'DEVUELTO', comentario: '', fecha: f('2026-10-26') },
    ],
  };
}
