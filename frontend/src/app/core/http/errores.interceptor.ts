import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SesionService } from '../sesion/sesion.service';
import { API } from './api';

/**
 * Rutas del propio flujo de acceso (docs/LOGIN_CONTRATO.md). Sus 4xx (credenciales, código incorrecto,
 * intentos agotados, CSRF...) los maneja la pantalla: no deben limpiar la sesión ni redirigir a /acceso.
 */
const RUTAS_DEL_ACCESO = [`${API}/identidad/acceso/`, `${API}/identidad/activacion/`, `${API}/identidad/recuperacion/`];

export function esRutaDelAcceso(url: string): boolean {
  const ruta = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  return RUTAS_DEL_ACCESO.some((r) => ruta.startsWith(r));
}

/** Si el backend responde 401/403 por sesión vencida, limpia la sesión y vuelve al acceso. */
export const erroresInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (!esRutaDelAcceso(req.url) && (e.status === 401 || (e.status === 403 && !sesion.autenticado()))) {
        sesion.limpiar();
        router.navigateByUrl('/acceso');
      }
      return throwError(() => e);
    }),
  );
};
