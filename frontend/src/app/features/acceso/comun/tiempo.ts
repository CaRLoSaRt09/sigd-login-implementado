import { DestroyRef, Signal, inject, signal } from '@angular/core';

/** Segundos enteros que faltan para `iso` (nunca negativo). Si la fecha no es válida, 0. */
export function segundosHasta(iso: string | null | undefined, ahora: number): number {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.ceil((t - ahora) / 1000));
}

/** 75 → «1:15», 9 → «0:09», 900 → «15:00». */
export function mmss(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Texto para lectores de pantalla, sin dos puntos: «14 minutos», «1 minuto», «menos de un minuto». */
export function minutosEnPalabras(segundos: number): string {
  if (segundos < 60) return 'menos de un minuto';
  const m = Math.ceil(segundos / 60);
  return m === 1 ? '1 minuto' : `${m} minutos`;
}

/**
 * Señal con la hora actual (ms) que se actualiza cada segundo mientras viva el componente.
 * Debe llamarse en contexto de inyección (constructor o inicializador de campo).
 */
export function relojPorSegundo(): Signal<number> {
  const ahora = signal(Date.now());
  const id = setInterval(() => ahora.set(Date.now()), 1000);
  inject(DestroyRef).onDestroy(() => clearInterval(id));
  return ahora.asReadonly();
}
