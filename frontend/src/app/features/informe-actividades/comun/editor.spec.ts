import { CATALOGO_MEMORIA } from '../data-access/catalogo.memoria';
import { datosIniciales } from '../data-access/informe.memoria.datos';
import { Informe } from '../models/informe.model';
import {
  aNumero,
  actividadesGenericas,
  etiquetaPestana,
  etiquetaSeccion,
  seccionInicial,
  textoFinanciamiento,
  vecinas,
} from './editor';

const informe = (id: string): Informe => datosIniciales().informes.find((i) => i.id === id)!;

describe('Ayudantes del editor', () => {
  it('etiqueta de la sección como el prototipo', () => {
    const luis = informe('inf-luis-2026A');
    expect(etiquetaSeccion(luis, 'A')).toBe('2 cursos, justificada');
    expect(etiquetaSeccion(luis, 'B')).toBe('Pendiente');
    expect(etiquetaSeccion(luis, 'C')).toBe('Sin actividad');
    expect(etiquetaSeccion(informe('inf-laura-2026A'), 'D')).toBe('Completa');
  });

  it('A con un curso sin justificar se ve pendiente', () => {
    const luis = informe('inf-luis-2026A');
    luis.docencia.cursos[1].justificacion = '';
    expect(etiquetaSeccion(luis, 'A')).toBe('Pendiente');
  });

  it('abre en la sección de la primera observación pendiente', () => {
    expect(seccionInicial(informe('inf-ana-2026A'))).toBe('A');
    const ana = informe('inf-ana-2026A');
    ana.observaciones[0].atendida_en = '2026-12-03T10:00:00Z';
    expect(seccionInicial(ana)).toBe('B');
    expect(seccionInicial(informe('inf-luis-2026A'))).toBe('A');
  });

  it('vecinas en los extremos', () => {
    expect(vecinas('A')).toEqual({ anterior: null, siguiente: 'B' });
    expect(vecinas('E')).toEqual({ anterior: 'D', siguiente: 'F' });
    expect(vecinas('I')).toEqual({ anterior: 'H', siguiente: null });
  });

  it('pestañas sin paréntesis', () => {
    expect(etiquetaPestana('Dirección de tesis (solo tesis concluidas y aprobadas por la VR Académica)')).toBe('Dirección de tesis');
    expect(etiquetaPestana('Otro (patente, informe técnico, prototipo, entre otros)')).toBe('Otro');
  });

  it('B tiene 5 apartados genéricos además de proyecto y artículo', () => {
    const b = CATALOGO_MEMORIA.rubros.find((r) => r.clave === 'B')!;
    expect(actividadesGenericas(b.actividades).map((a) => a.clave)).toEqual(['B.MEMORIAS', 'B.PONENCIAS', 'B.CARTELES', 'B.LIBROS', 'B.OTRO']);
  });

  it('texto del financiamiento', () => {
    expect(textoFinanciamiento({ financiamiento_interno: true, financiamiento_prodep: true })).toBe('Interno, Prodep');
    expect(textoFinanciamiento({ financiamiento_otro: true, financiamiento_otro_especifique: ' Fondo X ' })).toBe('Otro: Fondo X');
    expect(textoFinanciamiento({})).toBe('');
  });

  it('números capturados', () => {
    expect(aNumero('')).toBeNull();
    expect(aNumero('28')).toBe(28);
    expect(aNumero('abc')).toBeNull();
  });
});
