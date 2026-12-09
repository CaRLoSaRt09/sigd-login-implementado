import { NOMBRE_ROL } from './sesion.service';

// Roles nuevos de las secretarías (docs/superpowers/specs/2026-12-06-usuarios-completo-design.md, U2).
describe('NOMBRE_ROL', () => {
  it('tiene el nombre visible de las dos secretarías', () => {
    expect(NOMBRE_ROL['SECRETARIA_RECTORIA']).toBe('Secretaría de Rectoría');
    expect(NOMBRE_ROL['SECRETARIA_VICERRECTORIA']).toBe('Secretaría de Vicerrectoría');
  });
});
