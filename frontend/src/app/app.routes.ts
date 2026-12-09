import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { invitadoGuard, moduloGuard, sesionGuard } from './core/sesion/sesion.guards';
import { SesionService } from './core/sesion/sesion.service';
import { desafioGuard } from './features/acceso/comun/desafio.guard';
import { Shell } from './layout/shell/shell';

/**
 * Rutas raíz. Cada módulo se carga perezosamente desde features/<modulo>/<modulo>.routes.ts
 * y solo si el perfil lo incluye (moduloGuard). Los segmentos coinciden con MODULOS[].ruta.
 */
export const routes: Routes = [
  {
    // Acceso por correo + contraseña; código solo para activar o recuperar (docs/LOGIN_CONTRATO.md). Todo solo para invitados; activar/contrasena y restablecer
    // además exigen un desafío en curso del propósito correcto (si no, regresan a /acceso).
    path: 'acceso',
    children: [
      { path: '', pathMatch: 'full', canActivate: [invitadoGuard], loadComponent: () => import('./features/acceso/acceso.page').then((m) => m.AccesoPage) },
      { path: 'recuperar', canActivate: [invitadoGuard], loadComponent: () => import('./features/acceso/recuperar.page').then((m) => m.RecuperarPage) },
      { path: 'restablecer', canActivate: [invitadoGuard, desafioGuard('RECUPERACION')], loadComponent: () => import('./features/acceso/restablecer.page').then((m) => m.RestablecerPage) },
      // Activar cuenta: paso 1 (correo) y paso 2 (código + contraseña nueva, y la pantalla de «cuenta activa»).
      { path: 'activar', canActivate: [invitadoGuard], loadComponent: () => import('./features/acceso/activar.page').then((m) => m.ActivarPage) },
      { path: 'activar/contrasena', canActivate: [invitadoGuard, desafioGuard('ACTIVACION')], loadComponent: () => import('./features/acceso/crear-contrasena.page').then((m) => m.CrearContrasenaPage) },
      { path: '**', redirectTo: '' },
    ],
  },
  {
    path: '',
    component: Shell,
    canActivate: [sesionGuard],
    children: [
      { path: 'admin', canMatch: [moduloGuard('admin')], loadChildren: () => import('./features/administracion/administracion.routes') },
      { path: 'plan', canMatch: [moduloGuard('plan')], loadChildren: () => import('./features/plan-trabajo/plan-trabajo.routes') },
      { path: 'informe', canMatch: [moduloGuard('informe')], loadChildren: () => import('./features/informe-actividades/informe-actividades.routes') },
      { path: 'reportes', canMatch: [moduloGuard('reportes')], loadChildren: () => import('./features/reportes/reportes.routes') },
      { path: '', pathMatch: 'full', redirectTo: () => inject(SesionService).rutaInicial() },
    ],
  },
  { path: '**', redirectTo: '' },
];
