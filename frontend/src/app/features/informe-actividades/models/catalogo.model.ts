import { ClaveSeccion } from './informe.model';

/**
 * Catálogo que dibuja las secciones B–I (D2): rubro → actividad → campos → opciones.
 * Espejo de catalog_versions, rubrics, activities, field_definitions y field_options.
 */

/** Vocabulario de field_definitions.type (el mismo de modelo/catalogos-referencia.json, sin traducir). */
export type TipoCampo = 'text' | 'textarea' | 'integer' | 'decimal' | 'date' | 'select' | 'url' | 'boolean';

/** field_definitions.constraints */
export interface RestriccionesCampo {
  max_longitud?: number;
  minimo?: number;
  maximo?: number;
  /** Pista de diseño: el campo ocupa todo el ancho del formulario. */
  ancho_completo?: boolean;
}

/** field_options */
export interface OpcionCampo {
  id: string;
  valor: string;
  etiqueta: string;
  posicion: number;
}

/** field_definitions */
export interface DefinicionCampo {
  id: string;
  clave: string;
  etiqueta: string;
  tipo: TipoCampo;
  obligatorio: boolean;
  posicion: number;
  restricciones: RestriccionesCampo;
  clave_comparacion: string | null;
  opciones: OpcionCampo[];
}

/** activities */
export interface Actividad {
  id: string;
  clave: string; // p. ej. «B.MEMORIAS»
  nombre: string;
  activo: boolean;
  campos: DefinicionCampo[];
}

/** rubrics */
export interface Rubro {
  id: string;
  clave: ClaveSeccion;
  nombre: string;
  eje: string;
  activo: boolean;
  actividades: Actividad[];
}

/** catalog_versions */
export interface CatalogoInforme {
  id: string;
  periodo_id: string;
  version: number;
  publicado_en: string;
  rubros: Rubro[];
}

/** Actividades de B que se dibujan con componente propio (no como tabla genérica). */
export const ACTIVIDAD_PROYECTO = 'B.PROYECTO';
export const ACTIVIDAD_ARTICULO = 'B.ARTICULO';
