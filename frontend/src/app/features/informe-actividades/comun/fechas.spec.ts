import { fecha, fechaHora } from './fechas';

describe('fechas como en el prototipo', () => {
  it('fecha sin hora: dd/mm/aaaa sin moverse por la zona horaria', () => {
    expect(fecha('2026-12-15')).toBe('15/12/2026');
  });

  it('fecha con hora: se muestra en hora local', () => {
    const d = new Date(2026, 9, 20, 9, 5); // 20/10/2026 09:05 local
    expect(fecha(d.toISOString())).toBe('20/10/2026');
    expect(fechaHora(d.toISOString())).toBe('20/10/2026 09:05');
  });

  it('sin fecha o inválida: «--» o el texto indicado', () => {
    expect(fecha(null)).toBe('--');
    expect(fecha('', '—')).toBe('—');
    expect(fechaHora('no es fecha')).toBe('--');
  });
});
