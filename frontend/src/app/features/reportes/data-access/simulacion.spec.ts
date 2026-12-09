import { describe, expect, it } from 'vitest';
import { PadronApi } from '../models/vicerrectoria.model';
import { datosDesdePadron, periodosParaComparar, simularDocente } from './simulacion';
import { datosPrototipo } from './vicerrectoria.memoria.datos';

const ana: PadronApi['docentes'][number] = {
  id: 'u1', numero_empleado: '209', nombre: 'Ana Ramírez', correo: 'ana@x.mx', estado: 'activo', roles: ['DOCENTE'],
  campus: 'Tehuantepec', carrera: 'Ingeniería en Computación', categoria: 'Asociado A', es_investigador: false, fecha_ingreso: '2026-01-01',
};

describe('simulación de métricas del padrón real', () => {
  it('es determinista: el mismo número de empleado da las mismas cifras', () => {
    expect(simularDocente(ana)).toEqual(simularDocente(ana));
  });

  it('respeta los datos reales del docente', () => {
    const d = simularDocente(ana);
    expect(d).toMatchObject({ id: '209', nombre: 'Ana Ramírez', campus: 'Tehuantepec', carrera: 'Ingeniería en Computación', ingreso: 2026, real: true });
    expect(d.planHoras).toBeGreaterThan(0);
    expect(['cumplido', 'incompleto', 'critico', 'extraordinario']).toContain(d.estado);
  });

  it('un investigador siempre aparece en el SNII', () => {
    expect(simularDocente({ ...ana, es_investigador: true }).sni).toBe(true);
  });

  it('un docente sin campus ni carrera también se puede filtrar', () => {
    const datos = datosDesdePadron({ docentes: [{ ...ana, campus: null, carrera: null }], campus: [], periodos: [] });
    expect(datos.campus['Sin campus']).toEqual(['Sin carrera asignada']);
    expect(datos.docentes[0].campus).toBe('Sin campus');
  });

  it('el tablero siempre tiene al menos dos periodos para comparar', () => {
    expect(periodosParaComparar(['2026-2027 A'])).toEqual(['2026-2027 A', '2025-2026 A']);
    expect(periodosParaComparar(['2026-2027 A', '2025-2026 B'])).toHaveLength(2);
    expect(periodosParaComparar([], new Date(2026, 11, 7))).toEqual(['2026-2027', '2025-2026']);
  });

  it('usa los campus y carreras del catálogo real', () => {
    const datos = datosDesdePadron({ docentes: [ana], campus: [{ nombre: 'Tehuantepec', carreras: ['Ingeniería en Computación', 'Ingeniería Industrial'] }], periodos: ['2026-2027 A'] });
    expect(Object.keys(datos.campus)).toEqual(['Tehuantepec']);
    expect(datos.evalCarrera['Ingeniería Industrial']).toBeGreaterThanOrEqual(3.6);
    expect(datos.nota).toContain('Padrón real');
  });
});

describe('datos del prototipo (repositorio en memoria)', () => {
  it('trae los cuatro docentes del prototipo con su ficha ampliada', () => {
    const datos = datosPrototipo();
    expect(datos.docentes.map((d) => d.id)).toEqual(['84920', '10482', '10293', '44102']);
    expect(datos.docentes[0].campus).toBe('Tehuantepec');
    expect(datos.periodos.length).toBeGreaterThanOrEqual(2);
  });

  it('cada llamada da una copia nueva (no comparte estado)', () => {
    const a = datosPrototipo();
    a.docentes[0].nombre = 'cambiado';
    expect(datosPrototipo().docentes[0].nombre).not.toBe('cambiado');
  });
});
