import { ACTIVIDAD_ARTICULO, ACTIVIDAD_PROYECTO } from '../models/catalogo.model';
import { CATALOGO_MEMORIA, valorDeOpcion } from './catalogo.memoria';

const rubro = (k: string) => CATALOGO_MEMORIA.rubros.find((r) => r.clave === k)!;
const actividad = (clave: string) => CATALOGO_MEMORIA.rubros.flatMap((r) => r.actividades).find((a) => a.clave === clave)!;

describe('Catálogo en memoria (G del prototipo v3)', () => {
  it('tiene las 9 secciones; A no tiene actividades de catálogo', () => {
    expect(CATALOGO_MEMORIA.rubros.map((r) => r.clave)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
    expect(rubro('A').actividades).toEqual([]);
  });

  it('cada sección B–I tiene los apartados de G (B suma proyecto y artículo)', () => {
    const cuenta = Object.fromEntries(CATALOGO_MEMORIA.rubros.map((r) => [r.clave, r.actividades.length]));
    expect(cuenta).toEqual({ A: 0, B: 7, C: 3, D: 1, E: 3, F: 4, G: 12, H: 1, I: 1 });
    expect(rubro('B').actividades.slice(0, 2).map((a) => a.clave)).toEqual([ACTIVIDAD_PROYECTO, ACTIVIDAD_ARTICULO]);
  });

  it('los campos de cada apartado coinciden con G', () => {
    const campos = (c: string) => actividad(c).campos.map((f) => f.etiqueta);
    expect(campos('B.MEMORIAS')).toEqual(['Nombre del trabajo presentado', 'Nombre del congreso', 'Fecha', 'Lugar', 'ISBN']);
    expect(campos('B.LIBROS')).toEqual([
      'Tipo', 'Nombre del libro y/o capítulo', 'Nombre de los autores', 'Participación', 'Alcance', 'Editorial', 'ISBN', 'Tiraje', 'Fecha de publicación',
    ]);
    expect(campos('C.DIRECCION_TESIS')).toEqual(['Título de la tesis', 'Tesista', 'Fecha de examen de titulación']);
    expect(campos('D.TUTORIAS')).toEqual(['Nombre del tutorado', 'Matrícula', 'Semestre / grupo']);
    expect(campos('H.DISTINCIONES')).toEqual(['Tipo', 'Nombre de la distinción', 'Fuente de financiamiento', 'Nivel', 'Vigencia (inicio – término)']);
    expect(campos('I.PROYECTOS')).toEqual(['Nombre del proyecto', 'Descripción del apoyo', 'Hombres beneficiados', 'Mujeres beneficiadas', 'Municipio']);
    // Total de campos por sección (C–I), contados en G del prototipo.
    const porSeccion = Object.fromEntries(
      CATALOGO_MEMORIA.rubros.filter((r) => r.clave > 'B').map((r) => [r.clave, r.actividades.reduce((n, a) => n + a.campos.length, 0)]),
    );
    expect(porSeccion).toEqual({ C: 8, D: 3, E: 4, F: 6, G: 16, H: 5, I: 5 });
    const memorias = rubro('B').actividades.slice(2).map((a) => a.campos.length);
    expect(memorias).toEqual([5, 3, 3, 9, 3]);
  });

  it('deduce los tipos de campo como el prototipo', () => {
    const tipo = (c: string, k: string) => actividad(c).campos.find((f) => f.clave === k)!.tipo;
    expect(tipo('B.MEMORIAS', 'fecha')).toBe('date');
    expect(tipo('B.LIBROS', 'fecha_publicacion')).toBe('date');
    expect(tipo('B.LIBROS', 'tiraje')).toBe('integer');
    expect(tipo('B.LIBROS', 'tipo')).toBe('select');
    expect(tipo('E.OTRAS', 'descripcion')).toBe('textarea');
    expect(tipo('I.PROYECTOS', 'hombres')).toBe('integer');
    expect(tipo('B.ARTICULO', 'publicado')).toBe('boolean');
    expect(actividad('B.MEMORIAS').campos[0].restricciones.ancho_completo).toBe(true);
    expect(actividad('B.LIBROS').campos[2].restricciones.ancho_completo).toBeUndefined();
  });

  it('las listas de opciones son las del prototipo', () => {
    const opciones = (c: string) => actividad(c).campos[0].opciones.map((o) => o.etiqueta);
    expect(opciones('G.COMISION')).toHaveLength(7);
    expect(opciones('G.COMITE')).toHaveLength(5);
    expect(opciones('G.PROGRAMA')).toEqual(['Servicio Social', 'Estancias profesionales', 'Tutorías', 'Programa de lecturas']);
    expect(opciones('H.DISTINCIONES')).toEqual(['SNI', 'Perfil Deseable', 'Becas', 'Otros']);
    expect(actividad('G.COMISION').campos[0].opciones[1].valor).toBe('PLANES_Y_PROGRAMAS_DE_ESTUDIO');
    expect(valorDeOpcion('Capítulo de libro')).toBe('CAPITULO_DE_LIBRO');
  });

  it('el artículo tiene los campos que validan las reglas', () => {
    const claves = actividad(ACTIVIDAD_ARTICULO).campos.map((f) => f.clave);
    expect(claves).toEqual(expect.arrayContaining(['nombre', 'revista', 'autores', 'publicado']));
  });
});
