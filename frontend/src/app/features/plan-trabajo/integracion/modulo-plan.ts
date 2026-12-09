import { Component, ElementRef, effect, inject, input, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { SesionService } from '../../../core/sesion/sesion.service';
import { ICONOS, PTCSS } from './motor/estilos';
import { crearMotorPlan, UsuarioPlan } from './motor/motor-plan';

/**
 * Integración del módulo Plan de Trabajo (prototipo v5).
 *
 * Las pantallas son las del prototipo (motor/motor-plan.ts) montadas en un shadow root, igual que
 * Reportes y Administración: se respeta su diseño sin mezclar estilos con el marco.
 *   - cada ruta del menú lateral llama a motor.navGo(<pantalla>);
 *   - si el plan cambia de pantalla por dentro, la URL lo sigue;
 *   - por ahora usa los datos de ejemplo del prototipo (se guardan en el navegador) hasta que exista la API de Plan.
 */
const RUTA_A_PANTALLA: Record<string, string> = {
  'mi-plan': 'home',
  historial: 'history',
  bandeja: 'inbox',
  notificaciones: 'notes',
  ayuda: 'help',
};
const PANTALLA_A_RUTA = Object.fromEntries(Object.entries(RUTA_A_PANTALLA).map(([r, p]) => [p, r]));

/** Cuenta del prototipo según la sesión: Jefatura (118) si es jefe de carrera; si no, Docente (209). */
export function usuarioDelPlan(roles: string[], nombre: string): UsuarioPlan {
  return { k: roles.includes('JEFE_CARRERA') ? '118' : '209', n: nombre };
}

let cache: { clave: string; motor: any } | null = null;

@Component({
  selector: 'sigd-modulo-plan',
  template: `<div #anfitrion class="pt-anfitrion"></div>`,
  styles: `:host { display: block; } .pt-anfitrion { min-height: 60vh; }`,
})
export class ModuloPlan {
  /** Pantalla del plan; llega desde `data: { vista }` de la ruta. */
  vista = input.required<string>();
  private anfitrion = viewChild.required<ElementRef<HTMLElement>>('anfitrion');
  private router = inject(Router);
  private sesion = inject(SesionService);

  constructor() {
    effect(() => {
      const pantalla = RUTA_A_PANTALLA[this.vista()] ?? 'home';
      const el = this.anfitrion().nativeElement;
      const motor = this.motor();
      motor.onChange = () => {};
      if (!el.shadowRoot) motor.mount(el, ICONOS + PTCSS);
      if (motor.active() !== pantalla) motor.navGo(pantalla);
      motor.onChange = () => {
        const ruta = PANTALLA_A_RUTA[motor.active()];
        if (ruta && ruta !== this.vista()) this.router.navigate(['/plan', ruta], { replaceUrl: true });
      };
    });
  }

  private motor(): any {
    const perfil = this.sesion.perfil();
    const clave = perfil?.id != null ? String(perfil.id) : 'sin-sesion';
    if (cache?.clave !== clave) {
      cache = { clave, motor: crearMotorPlan(usuarioDelPlan(perfil?.roles ?? [], perfil?.nombre ?? '')) };
    }
    return cache.motor;
  }
}
