import { PanelDocente, ResumenInforme } from '../models/informe.model';
import { accionesFila, alertasDocente, informeActivo } from './presentacion';

const fila = (periodo_clave: string, estado: ResumenInforme['estado']): ResumenInforme => ({
  id: periodo_clave, periodo_clave, estado, enviado_en: null, aprobado_en: null, editable: false,
});
const panel = (...informes: ResumenInforme[]): PanelDocente => ({
  periodo_activo: { id: 'p', clave: '2026-2027 A', fecha_limite: '2026-12-15', umbral_reprobacion: 30 }, informes,
});

describe('Panel del docente (dp)', () => {
  it('acciones por estado, como el prototipo', () => {
    expect(accionesFila(fila('2026-2027 A', 'BORRADOR'), '2026-2027 A')).toEqual(['editar', 'eliminar']);
    expect(accionesFila(fila('2026-2027 A', 'ENVIADO'), '2026-2027 A')).toEqual(['consultar']);
    expect(accionesFila(fila('2025-2026 B', 'APROBADO'), '2026-2027 A')).toEqual(['consultar']);
    expect(accionesFila(fila('2026-2027 A', 'DEVUELTO'), '2026-2027 A')).toEqual(['editar', 'consultar']);
    expect(accionesFila(fila('2025-2026 A', 'DEVUELTO'), '2026-2027 A')).toEqual(['editar-cerrado', 'consultar']);
  });

  it('alertas: devueltos de cualquier periodo y estado del informe activo', () => {
    expect(alertasDocente(panel(fila('2026-2027 A', 'BORRADOR'), fila('2025-2026 A', 'DEVUELTO')))).toEqual([
      'El informe 2026-2027 A está en borrador, puedes enviarlo.',
      'Tu informe 2025-2026 A tiene observaciones pendientes.',
    ]);
    expect(alertasDocente(panel(fila('2026-2027 A', 'ENVIADO')))).toEqual(['Tu informe 2026-2027 A está en revisión por Jefatura.']);
    expect(alertasDocente(panel(fila('2026-2027 A', 'APROBADO')))).toEqual(['Tu informe 2026-2027 A fue aprobado.']);
    expect(alertasDocente(panel(fila('2025-2026 B', 'APROBADO')))).toEqual([]);
  });

  it('informe del periodo activo', () => {
    expect(informeActivo(panel(fila('2025-2026 B', 'APROBADO')))).toBeNull();
    expect(informeActivo(panel(fila('2026-2027 A', 'BORRADOR')))?.estado).toBe('BORRADOR');
  });
});
