import { CATALOGO_MEMORIA } from '../data-access/catalogo.memoria';
import { datosIniciales } from '../data-access/informe.memoria.datos';
import { Informe } from '../models/informe.model';
import { bloques, contenidoSeccion, evidenciasAnexas } from './bloques';

const informe = (id: string): Informe => datosIniciales().informes.find((i) => i.id === id)!;

describe('Contenido de solo lectura (bloques)', () => {
  it('A: cursos con reprobados, % y la marca de justificación; sinodal', () => {
    const [cursos, sinodal] = bloques(informe('inf-laura-2026A'), CATALOGO_MEMORIA, 'A');
    expect(cursos.titulo).toBe('Cursos impartidos');
    expect(cursos.columnas.map((c) => c[0])).toEqual(['Materia', 'Grupo', 'Cursan', 'Aprobados', 'Reprobados', '% Reprob.']);
    expect(cursos.filas[0]).toEqual({ celdas: ['Estructuras de Datos', '301-A', '30', '27', '3', '10%'], mal: false, nota: '' });
    expect(cursos.filas[1]).toEqual({
      celdas: ['Redes', '502-B', '26', '18', '8', '30.8%'], mal: true, nota: 'Justificación: Alta inasistencia durante el semestre.',
    });
    expect(sinodal.filas[0].celdas).toEqual(['No aplica', '—']);
  });

  it('apartados del catálogo: columnas del catálogo y opciones por su etiqueta', () => {
    const inf = informe('inf-laura-2026A');
    const [tutorias] = bloques(inf, CATALOGO_MEMORIA, 'D');
    expect(tutorias.titulo).toBe('Tutorías');
    expect(tutorias.columnas.map((c) => c[0])).toEqual(['Nombre del tutorado', 'Matrícula', 'Semestre / grupo']);
    expect(tutorias.filas.map((f) => f.celdas[0])).toEqual(['Ana López Ruiz', 'Luis Pérez Gómez']);
    const [comision] = bloques(inf, CATALOGO_MEMORIA, 'G');
    expect(comision.filas[0].celdas).toEqual(['Planes y programas de estudio', 'Ene–Jun 2025']);
  });

  it('fechas en dd/mm/aaaa y evidencia como nota', () => {
    const inf = informe('inf-luis-2026A');
    inf.registros.push({ id: 'r1', clave_seccion: 'C', actividad_id: 'C.JURADO', proyecto_id: null, origen_id: null, minutos_semanales: 0, valores: { sustentante: 'María Cruz', fecha: '2026-10-05' } });
    inf.evidencias.push({ id: 'e1', registro_id: 'r1', tipo_id: 'ev-tipo-pdf', nombre_archivo: 'acta.pdf', tipo_mime: 'application/pdf', bytes: 10, subido_en: '2026-10-06T10:00:00Z' });
    const [jurado] = bloques(inf, CATALOGO_MEMORIA, 'C');
    expect(jurado.filas[0]).toEqual({ celdas: ['María Cruz', '05/10/2026'], mal: false, nota: 'Evidencia: acta.pdf' });
    expect(evidenciasAnexas(inf, CATALOGO_MEMORIA)).toEqual([['C. Dirección de tesis', 'Jurado de exámenes profesionales', 'acta.pdf']]);
  });

  it('B: proyecto con su registro y artículo publicado', () => {
    const inf = informe('inf-luis-2026A');
    inf.proyectos.push({ id: 'p1', clave: 'PRY-01', nombre: 'Sensores', financiamiento: 'Interno', inicio: '2026-01-15', fin: '2026-12-15' });
    inf.registros.push(
      { id: 'r1', clave_seccion: 'B', actividad_id: 'B.PROYECTO', proyecto_id: 'p1', origen_id: null, minutos_semanales: 0, valores: { participacion_direccion: true, productos: 'Prototipo' } },
      { id: 'r2', clave_seccion: 'B', actividad_id: 'B.ARTICULO', proyecto_id: null, origen_id: null, minutos_semanales: 0, valores: { nombre: 'IoT', revista: 'RIIT', autores: 'L. López', indexado: true, publicado: true, numero: '4', indice_jcr: true } },
    );
    const [proyectos, articulos] = bloques(inf, CATALOGO_MEMORIA, 'B');
    expect(proyectos.filas[0]).toEqual({ celdas: ['Sensores', 'Interno', 'Dirección', 'PRY-01', '15/01/2026 al 15/12/2026', '—'], mal: false, nota: 'Productos esperados: Prototipo' });
    expect(articulos.filas[0].celdas).toEqual(['IoT', 'RIIT', 'L. López', 'Indexado · Publicado', 'Núm. 4', 'JCR']);
  });

  it('qué se muestra: S/A, pendiente o tablas', () => {
    const luis = informe('inf-luis-2026A');
    expect(contenidoSeccion(luis, CATALOGO_MEMORIA, 'A').tipo).toBe('bloques');
    expect(contenidoSeccion(luis, CATALOGO_MEMORIA, 'B')).toEqual({ tipo: 'pendiente' });
    expect(contenidoSeccion(luis, CATALOGO_MEMORIA, 'C')).toEqual({ tipo: 'sin_actividad' });
  });
});
