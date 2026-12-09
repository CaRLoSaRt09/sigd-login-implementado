import { datosIniciales } from '../data-access/informe.memoria.datos';
import { Informe, ResultadoCurso } from '../models/informe.model';
import {
  alternarSinodal,
  avance,
  editable,
  errorArticulo,
  errorConfirmarSeccion,
  errorCurso,
  errorDocencia,
  errorEnvio,
  errorEvidencia,
  errorProyecto,
  estadoVisible,
  iniciales,
  nombreCorto,
  porcentajeReprobacion,
  primeraSeccionPendiente,
  reprobacionGlobal,
  reprobados,
  requiereJustificacion,
  textoPorcentaje,
} from './reglas';

const curso = (inscritos: number | null, aprobados: number | null, justificacion = '', materia = 'Bases de Datos'): ResultadoCurso => ({
  id: 'c', asignacion_id: null, materia, grupo: '405-B', inscritos, aprobados, justificacion,
});

/** Informe de Luis en los datos demo: borrador con A completa, B pendiente y C–I sin actividad. */
const borrador = (): Informe => datosIniciales().informes.find((i) => i.id === 'inf-luis-2026A')!;

describe('Reglas de Docencia', () => {
  it('18 de 28 aprobados: 10 reprobados, 35.7 % y requiere justificación', () => {
    const c = curso(28, 18);
    expect(reprobados(c)).toBe(10);
    expect(porcentajeReprobacion(c)).toBe(35.7);
    expect(textoPorcentaje(porcentajeReprobacion(c))).toBe('35.7%');
    expect(requiereJustificacion(c)).toBe(true);
  });

  it('desde 30 % exacto se exige justificación; 29.9 % no', () => {
    expect(porcentajeReprobacion(curso(10, 7))).toBe(30);
    expect(textoPorcentaje(30)).toBe('30%');
    expect(requiereJustificacion(curso(10, 7))).toBe(true);
    expect(porcentajeReprobacion(curso(1000, 701))).toBe(29.9);
    expect(requiereJustificacion(curso(1000, 701))).toBe(false);
  });

  it('respeta el umbral del periodo', () => {
    expect(requiereJustificacion(curso(10, 8), 20)).toBe(true);
    expect(requiereJustificacion(curso(10, 8))).toBe(false);
  });

  it('justificación de 9 caracteres no basta; de 10 sí', () => {
    const d = { cursos: [curso(28, 18, '123456789')], sinodal: [], sinodal_especificar: '' };
    expect(errorDocencia(d)).toEqual({ mensaje: 'Justifica la reprobación de Bases de Datos (35.7%), mínimo 10 caracteres.', curso: 0 });
    d.cursos[0].justificacion = '1234567890';
    expect(errorDocencia(d)).toBeNull();
  });

  it('valida los datos de cada curso con los mensajes del prototipo', () => {
    expect(errorCurso(curso(30, 20, '', ' '))).toBe('Escribe el nombre de la materia.');
    expect(errorCurso(curso(0, 0))).toBe('Indica cuántos alumnos cursan la materia (número entero mayor a 0).');
    expect(errorCurso(curso(10.5, 5))).toBe('Indica cuántos alumnos cursan la materia (número entero mayor a 0).');
    expect(errorCurso(curso(10, null))).toBe('Indica cuántos alumnos aprobaron (número entero).');
    expect(errorCurso(curso(10, -1))).toBe('Indica cuántos alumnos aprobaron (número entero).');
    expect(errorCurso(curso(10, 11))).toBe('Los alumnos aprobados no pueden ser más que los que cursan.');
    expect(errorCurso(curso(10, 10))).toBe('');
  });

  it('sin cursos pide agregar uno; el error del curso lleva su número', () => {
    expect(errorDocencia({ cursos: [], sinodal: [], sinodal_especificar: '' })?.mensaje).toBe('Agrega al menos un curso o marca la sección como «Sin actividad».');
    expect(errorDocencia({ cursos: [curso(10, 10), curso(10, 11)], sinodal: [], sinodal_especificar: '' })).toEqual({
      mensaje: 'Curso 2: Los alumnos aprobados no pueden ser más que los que cursan.', curso: 1,
    });
  });

  it('reprobación global = reprobados entre inscritos de todos los cursos', () => {
    expect(reprobacionGlobal([curso(35, 30), curso(28, 18)])).toBe(23.8);
    expect(reprobacionGlobal([])).toBeNull();
  });

  it('«No aplica» excluye a las demás opciones del sinodal', () => {
    expect(alternarSinodal(['NO_APLICA'], 'EXTRAORDINARIO_1')).toEqual(['EXTRAORDINARIO_1']);
    expect(alternarSinodal(['EXTRAORDINARIO_1', 'ESPECIAL'], 'NO_APLICA')).toEqual(['NO_APLICA']);
    expect(alternarSinodal(['EXTRAORDINARIO_1', 'ESPECIAL'], 'ESPECIAL')).toEqual(['EXTRAORDINARIO_1']);
  });
});

describe('Reglas de secciones y envío', () => {
  it('avance cuenta las secciones completas o sin actividad', () => {
    const inf = borrador();
    expect(avance(inf)).toBe(8);
    expect(primeraSeccionPendiente(inf)).toBe('B');
    expect(errorEnvio(inf)).toEqual({
      mensaje: 'No se puede enviar: la sección B. Investigación está pendiente. Complétala o márcala como «Sin actividad».', seccion: 'B',
    });
  });

  it('A completa pero con un curso sin justificar se ve como «falta datos» y bloquea el envío', () => {
    const inf = borrador();
    inf.secciones.find((s) => s.clave === 'B')!.estado = 'SIN_ACTIVIDAD';
    expect(primeraSeccionPendiente(inf)).toBeNull();
    inf.docencia.cursos[1].justificacion = 'corta';
    expect(estadoVisible(inf, 'A')).toBe('FALTA_DATOS');
    expect(avance(inf)).toBe(8);
    expect(errorEnvio(inf)?.seccion).toBe('A');
    inf.secciones.find((s) => s.clave === 'A')!.estado = 'SIN_ACTIVIDAD';
    expect(estadoVisible(inf, 'A')).toBe('SIN_ACTIVIDAD');
  });

  it('una sección B–I solo se confirma con al menos un registro capturado', () => {
    const inf = borrador();
    expect(errorConfirmarSeccion(inf, 'D')).toBe('Captura información o marca la sección como «Sin actividad».');
    inf.registros.push({ id: 'r', clave_seccion: 'D', actividad_id: 'D.TUTORIAS', proyecto_id: null, origen_id: null, minutos_semanales: 0, valores: { tutorado: '  ', matricula: null } });
    expect(errorConfirmarSeccion(inf, 'D')).not.toBeNull();
    inf.registros[0].valores['matricula'] = '2201001';
    expect(errorConfirmarSeccion(inf, 'D')).toBeNull();
  });

  it('ENVIADO y APROBADO bloquean la edición', () => {
    expect(editable('BORRADOR')).toBe(true);
    expect(editable('DEVUELTO')).toBe(true);
    expect(editable('ENVIADO')).toBe(false);
    expect(editable('APROBADO')).toBe(false);
  });
});

describe('Reglas de Investigación y evidencias', () => {
  it('artículo: nombre, revista y autores obligatorios, y solo publicados', () => {
    expect(errorArticulo({ nombre: 'X', revista: '', autores: 'A' })).toBe('Completa nombre del artículo, revista y autores.');
    expect(errorArticulo({ nombre: 'X', revista: 'R', autores: 'A', aceptado: true })).toBe('Solo se registran artículos publicados en el periodo: marca «Publicado».');
    expect(errorArticulo({ nombre: 'X', revista: 'R', autores: 'A', publicado: true })).toBeNull();
  });

  it('proyecto: el nombre es obligatorio', () => {
    expect(errorProyecto({ nombre: ' ' })).toBe('Escribe el nombre del proyecto.');
    expect(errorProyecto({ nombre: 'Robótica' })).toBeNull();
  });

  it('evidencia: solo PDF de hasta 5 MB', () => {
    const mb = 1024 * 1024;
    expect(errorEvidencia({ type: 'application/pdf', size: 5 * mb })).toBeNull();
    expect(errorEvidencia({ type: 'application/pdf', size: 5 * mb + 1 })).toBe('El archivo debe ser PDF de hasta 5 MB.');
    expect(errorEvidencia({ type: 'image/png', size: 100 })).toBe('El archivo debe ser PDF de hasta 5 MB.');
  });
});

describe('Nombres en listas de Jefatura', () => {
  it('iniciales y nombre corto como en el prototipo', () => {
    expect(iniciales('Laura Pérez Santiago')).toBe('L.P');
    expect(nombreCorto('Laura Pérez Santiago')).toBe('L. Pérez');
    expect(nombreCorto('R. Méndez')).toBe('R. Méndez');
    expect(iniciales('R. Méndez')).toBe('R.M');
  });
});
