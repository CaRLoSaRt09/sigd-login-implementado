import { Routes } from '@angular/router';
import { proveerRepositorio } from '../../core/repositorios/proveer-repositorio';
import { VicerrectoriaHttpRepository } from './data-access/vicerrectoria.http.repository';
import { VicerrectoriaMemoriaRepository } from './data-access/vicerrectoria.memoria.repository';
import { VicerrectoriaRepository } from './data-access/vicerrectoria.repository';
import { ModuloVicerrectoria } from './integracion/modulo-vicerrectoria';

/**
 * Rutas del módulo Vicerrectoría / Reportes.
 *
 * Las cinco pantallas del menú las pinta el tablero del prototipo (integracion/modulo-vicerrectoria.ts).
 * Datos: con `fuenteDatos: 'http'` el padrón sale de GET /api/reportes/padron/ y las métricas se simulan
 * (data-access/simulacion.ts); con `'memoria'` se usan los datos del prototipo.
 */
const vista = (v: string) => ({ path: v, component: ModuloVicerrectoria, data: { vista: v } });

export default [
  {
    path: '',
    providers: [proveerRepositorio(VicerrectoriaRepository, VicerrectoriaHttpRepository, VicerrectoriaMemoriaRepository)],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumen' },
      vista('resumen'),
      vista('reprobacion'),
      vista('busqueda'),
      vista('investigacion'),
      vista('historico'),
    ],
  },
] satisfies Routes;
