import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionService } from '../../../core/sesion/sesion.service';

export type RolInforme = 'DOCENTE' | 'JEFE_CARRERA';

/**
 * Pantallas del Informe por rol (PERM del prototipo): el docente no entra a la revisión ni la jefatura
 * al editor. Sin el rol, vuelve al panel. (El backend debe volver a comprobarlo.)
 */
export const rolInformeGuard = (rol: RolInforme): CanActivateFn => async () => {
  const s = inject(SesionService);
  const router = inject(Router);
  await s.asegurarCargada();
  return s.tieneRol(rol) || router.parseUrl('/informe/panel');
};
