/**
 * Reglas de la contraseña, en el orden en que las muestra la pantalla. Son las mismas que exige el backend:
 * validadores de Django (largo mínimo, no común, no solo números) + `apps/identidad/validadores.py`
 * (mayúscula, minúscula, número y carácter especial). El backend siempre vuelve a revisar.
 */
export interface ReglaContrasena {
  id: 'largo' | 'mayuscula' | 'minuscula' | 'numero' | 'especial' | 'comun';
  /** Texto cuando se cumple (o antes de revisar). */
  texto: string;
  /** Texto cuando falta. */
  falta: string;
  cumple: (password: string) => boolean;
}

/** Algunas de las contraseñas más comunes. La lista completa (unas 20 000) la revisa el backend. */
const COMUNES = new Set([
  'password', 'password1', 'password123', 'contraseña', 'contrasena', '12345678', '123456789', '1234567890',
  'qwerty123', 'qwertyuiop', 'abc12345', 'iloveyou', 'admin123', 'welcome1', 'unistmo', 'unistmo2026',
  'p@ssw0rd', 'passw0rd', 'password!', 'password1!', 'qwerty1!', 'contraseña1', 'mexico123',
]);

export const REGLAS_CONTRASENA: ReglaContrasena[] = [
  { id: 'largo', texto: 'Mínimo 8 caracteres', falta: 'Faltan caracteres (mínimo 8)', cumple: (p) => p.length >= 8 },
  { id: 'mayuscula', texto: 'Una mayúscula', falta: 'Falta una mayúscula', cumple: (p) => /[A-ZÁÉÍÓÚÜÑ]/.test(p) },
  { id: 'minuscula', texto: 'Una minúscula', falta: 'Falta una minúscula', cumple: (p) => /[a-záéíóúüñ]/.test(p) },
  { id: 'numero', texto: 'Un número', falta: 'Falta un número', cumple: (p) => /\d/.test(p) },
  { id: 'especial', texto: 'Un carácter especial', falta: 'Falta carácter especial', cumple: (p) => /[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\s]/.test(p) },
  { id: 'comun', texto: 'No es una clave común', falta: 'Es una clave común', cumple: (p) => !COMUNES.has(p.toLowerCase()) },
];

/** Reglas que la contraseña no cumple (vacío = cumple todas las que se revisan en el navegador). */
export function reglasQueFaltan(password: string): ReglaContrasena[] {
  return REGLAS_CONTRASENA.filter((r) => !r.cumple(password ?? ''));
}
