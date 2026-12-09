import { REGLAS_CONTRASENA, reglasQueFaltan } from './reglas-contrasena';

describe('reglas de la contraseña', () => {
  const faltan = (p: string) => reglasQueFaltan(p).map((r) => r.id);

  it('una contraseña completa cumple todo', () => {
    expect(faltan('MiClaveSegura#2027')).toEqual([]);
    expect(faltan('Ñandú#2027')).toEqual([]); // acentos y ñ cuentan como letras
  });

  it('dice exactamente lo que falta, en el orden de la pantalla', () => {
    expect(faltan('')).toEqual(['largo', 'mayuscula', 'minuscula', 'numero', 'especial']);
    expect(faltan('diana2027')).toEqual(['mayuscula', 'especial']);
    expect(faltan('Abc#1')).toEqual(['largo']);
    expect(faltan('Password1!')).toEqual(['comun']);
  });

  it('cada regla tiene su texto y su texto de «falta»', () => {
    expect(REGLAS_CONTRASENA.map((r) => r.texto)).toEqual([
      'Mínimo 8 caracteres', 'Una mayúscula', 'Una minúscula', 'Un número', 'Un carácter especial', 'No es una clave común',
    ]);
    expect(REGLAS_CONTRASENA.every((r) => r.falta)).toBe(true);
  });
});
