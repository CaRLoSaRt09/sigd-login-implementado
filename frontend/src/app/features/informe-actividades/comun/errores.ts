import { ErrorApi } from '../../../core/http/api';

/** Normaliza cualquier error (HttpErrorResponse u otro) a `{codigo, mensaje, detalle}`. */
export function leerErrorInforme(e: unknown): ErrorApi {
  const cuerpo = (e as { error?: Partial<ErrorApi> } | null)?.error;
  return {
    codigo: typeof cuerpo?.codigo === 'string' ? cuerpo.codigo : 'desconocido',
    mensaje: cuerpo?.mensaje || 'No fue posible completar la operación. Intenta de nuevo.',
    detalle: cuerpo?.detalle,
  };
}

/** Texto para mostrar al usuario. */
export function mensajeDeError(e: unknown): string {
  return leerErrorInforme(e).mensaje;
}
