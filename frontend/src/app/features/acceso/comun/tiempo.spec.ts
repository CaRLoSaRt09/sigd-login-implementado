import { minutosEnPalabras, mmss, segundosHasta } from './tiempo';

describe('cuenta regresiva (tiempo.ts)', () => {
  const base = Date.parse('2026-11-30T18:50:00-06:00');

  it('calcula los segundos que faltan y nunca da negativos', () => {
    expect(segundosHasta('2026-11-30T19:05:00-06:00', base)).toBe(900);
    expect(segundosHasta('2026-11-30T18:50:00.400-06:00', base)).toBe(1); // redondea hacia arriba
    expect(segundosHasta('2026-11-30T18:49:00-06:00', base)).toBe(0);
    expect(segundosHasta('no es fecha', base)).toBe(0);
    expect(segundosHasta(null, base)).toBe(0);
  });

  it('da formato m:ss', () => {
    expect(mmss(900)).toBe('15:00');
    expect(mmss(75)).toBe('1:15');
    expect(mmss(45)).toBe('0:45');
    expect(mmss(0)).toBe('0:00');
    expect(mmss(-3)).toBe('0:00');
  });

  it('describe los minutos con palabras para lectores de pantalla', () => {
    expect(minutosEnPalabras(900)).toBe('15 minutos');
    expect(minutosEnPalabras(61)).toBe('2 minutos');
    expect(minutosEnPalabras(60)).toBe('1 minuto');
    expect(minutosEnPalabras(30)).toBe('menos de un minuto');
  });
});
