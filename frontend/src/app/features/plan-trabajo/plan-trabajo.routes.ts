import { Routes } from '@angular/router';
import { ModuloPlan } from './integracion/modulo-plan';

/**
 * Rutas del módulo Plan de Trabajo.
 * Las pantallas las pinta el prototipo Plan de Trabajo v5 (integracion/modulo-plan.ts).
 */
const vista = (v: string) => ({ path: v, component: ModuloPlan, data: { vista: v } });

export default [
  {
    path: '',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'mi-plan' },
      vista('mi-plan'),
      vista('historial'),
      vista('bandeja'),
      vista('notificaciones'),
      vista('ayuda'),
    ],
  },
] satisfies Routes;
