import { falloDeCodigo, leerError } from './errores';

describe('leerError', () => {
  it('usa el cuerpo del backend tal cual', () => {
    const e = leerError({ error: { codigo: 'codigo_incorrecto', mensaje: 'Código incorrecto.', detalle: { intentos_restantes: 2 } } });
    expect(e).toEqual({ codigo: 'codigo_incorrecto', mensaje: 'Código incorrecto.', detalle: { intentos_restantes: 2 } });
  });

  it('pone un texto genérico si falta el mensaje o el error no es del backend', () => {
    expect(leerError({ error: { codigo: 'credenciales' } }).mensaje).toContain('No fue posible');
    expect(leerError(new Error('red')).codigo).toBe('desconocido');
    expect(leerError(null).mensaje).toContain('No fue posible');
  });
});

describe('falloDeCodigo', () => {
  const e = (codigo: string, detalle = {}) => ({ codigo, mensaje: 'M.', detalle });

  it('código incorrecto: avisa los intentos que quedan, o bloquea al llegar a 0', () => {
    expect(falloDeCodigo(e('codigo_incorrecto', { intentos_restantes: 1 }))).toEqual({ errorCodigo: 'Código incorrecto. Te queda 1 intento.' });
    expect(falloDeCodigo(e('codigo_incorrecto'), 2).errorCodigo).toContain('quedan 2 intentos');
    expect(falloDeCodigo(e('codigo_incorrecto', { intentos_restantes: 0 })).agotado).toBe(true);
  });

  it('agotado o inválido bloquean; vencido y otros solo muestran el mensaje', () => {
    expect(falloDeCodigo(e('intentos_agotados'))).toEqual({ agotado: true, error: 'M.' });
    expect(falloDeCodigo(e('desafio_invalido')).agotado).toBe(true);
    expect(falloDeCodigo(e('codigo_expirado')).error).toContain('Reenviar código');
    expect(falloDeCodigo(e('otro'))).toEqual({ error: 'M.' });
  });
});
