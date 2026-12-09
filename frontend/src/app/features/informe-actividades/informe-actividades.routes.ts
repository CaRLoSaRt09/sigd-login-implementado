import { Routes } from '@angular/router';
import { AvisosService } from './comun/avisos';
import { rolInformeGuard } from './comun/permisos';
import { InformeModulo } from './informe-modulo';
import { InformeMemoriaRepository } from './data-access/informe.memoria.repository';
import { InformeRepository } from './data-access/informe.repository';

/**
 * Rutas del módulo Informe de Actividades.
 * El menú (core/modulos/modulos.registry.ts) solo tiene panel, mi-informe y revision; las demás pantallas
 * son subrutas sin entrada en el menú.
 *
 * Mientras no exista la API del Informe en Django (apps/informe, docs/INFORME_CONTRATO.md), el módulo usa
 * siempre sus datos de ejemplo en memoria, también cuando el resto del SIGD usa Django. Cuando la API exista,
 * volver a `proveerRepositorio(InformeRepository, InformeHttpRepository, InformeMemoriaRepository)`.
 */
const vistaPrevia = () => import('./pages/vista-previa/vista-previa.page').then((m) => m.VistaPreviaPage);

export default [
  {
    path: '',
    component: InformeModulo,
    providers: [{ provide: InformeRepository, useClass: InformeMemoriaRepository }, AvisosService],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      { path: 'panel', loadComponent: () => import('./pages/panel/panel.page').then((m) => m.PanelPage) },
      {
        path: 'mi-informe',
        canActivate: [rolInformeGuard('DOCENTE')],
        children: [
          { path: '', loadComponent: () => import('./pages/mi-informe/mi-informe.page').then((m) => m.MiInformePage) },
          { path: 'vista-previa', loadComponent: vistaPrevia },
        ],
      },
      {
        path: 'revision',
        canActivate: [rolInformeGuard('JEFE_CARRERA')],
        children: [
          { path: '', loadComponent: () => import('./pages/revision-lista/revision-lista.page').then((m) => m.RevisionListaPage) },
          { path: ':id', loadComponent: () => import('./pages/revision/revision.page').then((m) => m.RevisionPage) },
          { path: ':id/vista-previa', loadComponent: vistaPrevia },
        ],
      },
    ],
  },
] satisfies Routes;
