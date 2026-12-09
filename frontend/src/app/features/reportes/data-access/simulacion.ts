/**
 * Métricas de simulación para el padrón real.
 *
 * El SIGD ya guarda quién es cada docente (campus, carrera, categoría, ingreso), pero todavía no guarda
 * su plan de trabajo, su informe, la reprobación de sus grupos ni su SNII. Mientras esos módulos no
 * existan, a cada docente real se le asignan cifras **deterministas**: salen de su número de empleado,
 * así que siempre son las mismas y la pantalla no «baila» al recargar.
 *
 * Cuando Plan e Informe tengan API, este archivo se reemplaza por lecturas reales; el tablero no cambia.
 */
import { DatosVicerrectoria, DocenteVR, EstadoCumplimiento, PadronApi, TrabajoInvestigacion } from '../models/vicerrectoria.model';

const SEMESTRES = ['1°', '3°', '5°', '7°', '9°'];
const SIN_CAMPUS = 'Sin campus';
const SIN_CARRERA = 'Sin carrera asignada';

/** Número pseudoaleatorio estable a partir de un texto (FNV-1a + LCG). */
export function generador(semilla: string): () => number {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  let s = h % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const ACTIVIDADES = [
  (r: () => number) => `Impartir ${120 + Math.round(r() * 12) * 10} hrs frente a grupo`,
  (r: () => number) => `Tutorías (${8 + Math.floor(r() * 14)} alumnos asignados)`,
  () => 'Participación en comité de titulación',
  () => 'Diseño de nuevo material didáctico',
  () => 'Publicación de artículo de divulgación',
];
const TRABAJOS = [
  ['Proyecto', 'Proyecto de vinculación con la región del Istmo'],
  ['Artículo', 'Artículo en revista arbitrada'],
  ['Material', 'Material didáctico para la carrera'],
  ['Estancia', 'Estancia de investigación'],
  ['Divulgación', 'Conferencia de divulgación'],
];

/** Semáforo repartido como en el prototipo: ~60 % cumplido, 20 % incompleto, 13 % crítico, 7 % extraordinario. */
function estadoPara(r: () => number): EstadoCumplimiento {
  const x = r();
  return x < 0.6 ? 'cumplido' : x < 0.8 ? 'incompleto' : x < 0.93 ? 'critico' : 'extraordinario';
}

export function simularDocente(d: PadronApi['docentes'][number], hoy = new Date()): DocenteVR {
  const r = generador(d.numero_empleado);
  const estado = estadoPara(r);
  const planHoras = 200 + Math.round(r() * 20) * 10;
  const factor = { cumplido: 1 + r() * 0.15, incompleto: 0.8 + r() * 0.15, critico: 0.55 + r() * 0.2, extraordinario: 0.3 + r() * 0.2 }[estado];
  const realHoras = Math.round(planHoras * factor);
  const n = 3 + Math.floor(r() * 2);
  const incumplidas = estado === 'cumplido' || estado === 'extraordinario' ? 0 : estado === 'incompleto' ? 1 : 2;
  const actividadesDetalle = ACTIVIDADES.slice(0, n).map((f, i) => ({ nombre: f(r), cumplida: i < n - incumplidas }));
  const ingreso = d.fecha_ingreso ? Number(d.fecha_ingreso.slice(0, 4)) : hoy.getFullYear() - 1 - Math.floor(r() * 12);
  const campus = d.campus ?? SIN_CAMPUS;
  const inv: TrabajoInvestigacion[] = [];
  for (let a = ingreso + 1, i = 0; a <= hoy.getFullYear() && inv.length < 4; a += 2 + Math.floor(r() * 3), i++) {
    const [tipo, t] = TRABAJOS[(i + Math.floor(r() * TRABAJOS.length)) % TRABAJOS.length];
    inv.push({ a, t, tipo, campus: r() < 0.75 ? campus : 'Externo' });
  }
  const sni = d.es_investigador || r() < 0.2;
  return {
    id: d.numero_empleado,
    nombre: d.nombre,
    carrera: d.carrera ?? SIN_CARRERA,
    campus,
    semestre: SEMESTRES[Math.floor(r() * SEMESTRES.length)],
    planHoras,
    realHoras,
    estado,
    perfilDeseable: sni || r() < 0.55,
    actividadesDetalle,
    sni,
    sniNivel: sni ? (['Candidato', 'Nivel I', 'Nivel II'] as const)[Math.floor(r() * 3)] : undefined,
    justificacion:
      estado === 'critico'
        ? `Discrepancia detectada: reportó ${realHoras} de ${planHoras} horas planeadas en su informe.`
        : estado === 'extraordinario'
          ? 'Caso con licencia o comisión autorizada. Estatus congelado por acuerdo de Vicerrectoría.'
          : undefined,
    ingreso,
    evalEst: Math.round((3.4 + r() * 1.4) * 10) / 10,
    inv,
    distinciones: r() < 0.15 ? 1 : 0,
    real: true,
  };
}

/** Si el SIGD tiene menos de dos periodos, se completan hacia atrás para poder comparar. */
export function periodosParaComparar(periodos: string[], hoy = new Date()): string[] {
  const lista = [...periodos];
  if (!lista.length) lista.push(`${hoy.getFullYear()}-${hoy.getFullYear() + 1}`);
  while (lista.length < 2) {
    const m = /^(\d{4})-(\d{4})(.*)$/.exec(lista[lista.length - 1]);
    lista.push(m ? `${+m[1] - 1}-${+m[2] - 1}${m[3]}` : `${lista[lista.length - 1]} (anterior)`);
  }
  return lista;
}

export function datosDesdePadron(p: PadronApi): DatosVicerrectoria {
  const docentes = p.docentes.map((d) => simularDocente(d));
  const campus: Record<string, string[]> = {};
  for (const c of p.campus) campus[c.nombre] = [...c.carreras];
  // Un docente cuyo campus o carrera no esté en el catálogo (p. ej. sin campus) también debe poder filtrarse.
  for (const d of docentes) {
    const lista = (campus[d.campus] ??= []);
    if (!lista.includes(d.carrera)) lista.push(d.carrera);
  }
  const evalCarrera: Record<string, number> = {};
  for (const carrera of new Set(Object.values(campus).flat())) {
    evalCarrera[carrera] = Math.round((3.6 + generador(carrera)() * 1.0) * 10) / 10;
  }
  return {
    docentes,
    campus,
    periodos: periodosParaComparar(p.periodos),
    evalCarrera,
    nota: 'Padrón real del SIGD · métricas de simulación',
  };
}
