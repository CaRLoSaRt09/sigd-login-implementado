import { AbstractControl } from '@angular/forms';
import { ErrorAcceso } from '../../../core/sesion/perfil.model';

/** Normaliza cualquier error (HttpErrorResponse u objeto del repositorio en memoria) a `ErrorAcceso`. */
export function leerError(e: unknown): ErrorAcceso {
  const cuerpo = (e as { error?: Partial<ErrorAcceso> } | null)?.error;
  const codigo = typeof cuerpo?.codigo === 'string' ? cuerpo.codigo : 'desconocido';
  const mensaje = cuerpo?.mensaje || 'No fue posible completar la operación. Intenta de nuevo.';
  return { codigo, mensaje, detalle: cuerpo?.detalle };
}

/** Error del campo de correo de `acceso`, `activar` y `recuperar`, o `null` si no hay que mostrar nada. */
export function errorDeCorreo(c: AbstractControl, intentado: boolean): string | null {
  if (!intentado || c.valid) return null;
  return c.hasError('required') ? 'Escribe tu correo institucional.' : 'Escribe un correo válido, p. ej. nombre@unistmo.example.';
}

/** Qué mostrar cuando falla el código al activar la cuenta o al restablecer la contraseña. */
export function falloDeCodigo(e: ErrorAcceso, intentosAntes?: number): { agotado?: true; error?: string; errorCodigo?: string } {
  switch (e.codigo) {
    case 'codigo_incorrecto': {
      const quedan = e.detalle?.intentos_restantes ?? intentosAntes;
      if (quedan === 0) return { agotado: true, error: 'Agotaste los intentos para este código.' };
      return { errorCodigo: `Código incorrecto.${quedan != null ? ` Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.` : ''}` };
    }
    case 'intentos_agotados':
    case 'desafio_invalido':
      return { agotado: true, error: e.mensaje };
    case 'codigo_expirado':
      return { error: `${e.mensaje} Pide uno nuevo con «Reenviar código» o vuelve a empezar.` };
    default:
      return { error: e.mensaje };
  }
}
