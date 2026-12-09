/** Fechas como las muestra el prototipo v3 (`today()`, `now()`, `fmt()`): dd/mm/aaaa y dd/mm/aaaa HH:MM. */

const dos = (n: number) => String(n).padStart(2, '0');
const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** «2026-12-15» o un ISO con hora → «15/12/2026» (hora local). `vacio` si no hay fecha. */
export function fecha(valor: string | null | undefined, vacio = '--'): string {
  if (!valor) return vacio;
  const m = SOLO_FECHA.exec(valor);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(valor);
  return isNaN(d.getTime()) ? vacio : `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** ISO con hora → «06/12/2026 13:45» (hora local). */
export function fechaHora(valor: string | null | undefined, vacio = '--'): string {
  if (!valor) return vacio;
  const d = new Date(valor);
  return isNaN(d.getTime()) ? vacio : `${fecha(valor)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
