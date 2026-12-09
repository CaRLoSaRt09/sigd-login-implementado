import { PanelDocente, ResumenInforme } from '../models/informe.model';

/** Qué se muestra en los paneles (dp / dj del prototipo v3). Funciones puras, sin reglas de negocio nuevas. */

export type AccionFila = 'editar' | 'editar-cerrado' | 'eliminar' | 'consultar';

/** Acciones de cada fila de «Mis informes» según su estado (ac() del prototipo). */
export function accionesFila(r: ResumenInforme, periodoActivo: string): AccionFila[] {
  const activo = r.periodo_clave === periodoActivo;
  switch (r.estado) {
    case 'BORRADOR': return ['editar', 'eliminar'];
    case 'ENVIADO':
    case 'APROBADO': return ['consultar'];
    case 'DEVUELTO': return [activo ? 'editar' : 'editar-cerrado', 'consultar'];
  }
}

/** Alertas del panel del docente, con los textos del prototipo. */
export function alertasDocente(panel: PanelDocente): string[] {
  const activo = panel.periodo_activo.clave;
  const al: string[] = [];
  for (const r of panel.informes) {
    const esActivo = r.periodo_clave === activo;
    if (r.estado === 'DEVUELTO') al.push(`Tu informe ${r.periodo_clave} tiene observaciones pendientes.`);
    if (esActivo && r.estado === 'BORRADOR') al.push(`El informe ${r.periodo_clave} está en borrador, puedes enviarlo.`);
    if (esActivo && r.estado === 'ENVIADO') al.push(`Tu informe ${r.periodo_clave} está en revisión por Jefatura.`);
    if (esActivo && r.estado === 'APROBADO') al.push(`Tu informe ${r.periodo_clave} fue aprobado.`);
  }
  return al;
}

/** Informe del periodo activo en el panel, si existe. */
export function informeActivo(panel: PanelDocente): ResumenInforme | null {
  return panel.informes.find((r) => r.periodo_clave === panel.periodo_activo.clave) ?? null;
}
