import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SesionService } from '../../../core/sesion/sesion.service';
import { VicerrectoriaRepository } from '../data-access/vicerrectoria.repository';
import { MotorVicerrectoria, RolVicerrectoria } from '../models/vicerrectoria.model';
import { crearMotorVicerrectoria } from './motor/motor-vicerrectoria';

/**
 * Integración del módulo Vicerrectoría / Reportes.
 *
 * El tablero es el del prototipo (motor/motor-vicerrectoria.ts) montado en un shadow root, igual que
 * Administración: así se respeta su diseño sin mezclar sus estilos con los del marco.
 *   - cada ruta del menú lateral llama a motor.navGo(<pantalla>);
 *   - si el tablero cambia de pantalla por dentro (p. ej. «Ver estadísticas completas»), la URL lo sigue;
 *   - los datos llegan del repositorio (memoria, o API de Django + simulación).
 * El motor se crea una vez por sesión: los filtros y la pantalla abierta se conservan al moverse por el menú.
 */
const PANTALLAS = ['resumen', 'reprobacion', 'busqueda', 'investigacion', 'historico'];
const RESTRINGIDAS_SECRETARIA = ['investigacion', 'historico'];

/** Rol del tablero según los roles de la sesión (el más amplio gana). */
export function rolDelTablero(roles: string[]): RolVicerrectoria {
  if (roles.includes('VICERRECTORIA')) return 'vicerrectoria';
  if (roles.includes('RECTORIA')) return 'rectoria';
  if (roles.some((r) => r.startsWith('SECRETARIA_'))) return 'secretaria';
  if (roles.includes('REPRESENTANTE_INSTITUCIONAL')) return 'representante';
  return 'vicerrectoria';
}

let cache: { clave: string; motor: Promise<MotorVicerrectoria> } | null = null;

@Component({
  selector: 'sigd-modulo-vicerrectoria',
  template: `
    @if (error()) {
      <div class="aviso error" role="alert"><i class="ti ti-alert-triangle"></i><span>{{ error() }}</span></div>
    } @else if (cargando()) {
      <p class="vr-cargando"><i class="ti ti-loader-2"></i> Cargando el tablero…</p>
    }
    <div #anfitrion class="vr-anfitrion"></div>
  `,
  styles: `:host { display: block; } .vr-anfitrion { min-height: 60vh; } .vr-cargando { color: var(--sub, #63748a); padding: 24px 4px; }`,
})
export class ModuloVicerrectoria {
  /** Pantalla del tablero; llega desde `data: { vista }` de la ruta. */
  vista = input.required<string>();
  private anfitrion = viewChild.required<ElementRef<HTMLElement>>('anfitrion');
  private router = inject(Router);
  private sesion = inject(SesionService);
  private repo = inject(VicerrectoriaRepository);
  protected error = signal<string | null>(null);
  protected cargando = signal(true);

  constructor() {
    effect(() => {
      const vista = this.vista();
      const el = this.anfitrion().nativeElement;
      this.motor()
        .then((motor) => {
          this.cargando.set(false);
          if (motor.rol() === 'secretaria' && RESTRINGIDAS_SECRETARIA.includes(vista)) {
            this.router.navigate(['/reportes', 'resumen'], { replaceUrl: true });
            return;
          }
          motor.onChange = () => {};
          if (!el.shadowRoot) motor.mount(el);
          if (motor.active() !== vista) motor.navGo(vista);
          motor.onChange = (pantalla) => {
            if (PANTALLAS.includes(pantalla) && pantalla !== this.vista()) {
              this.router.navigate(['/reportes', pantalla], { replaceUrl: true });
            }
          };
        })
        .catch(() => {
          this.cargando.set(false);
          this.error.set('No se pudieron cargar los datos de Vicerrectoría. Revisa que el backend esté encendido y vuelve a intentar.');
        });
    });
  }

  private motor(): Promise<MotorVicerrectoria> {
    const perfil = this.sesion.perfil();
    const clave = perfil?.id ?? 'sin-sesion';
    if (cache?.clave !== clave) {
      const rol = rolDelTablero(perfil?.roles ?? []);
      const motor = firstValueFrom(this.repo.cargar()).then((datos) => crearMotorVicerrectoria(datos, { rol }));
      cache = { clave, motor };
      motor.catch(() => (cache = null)); // un fallo de red no se queda guardado
    }
    return cache.motor;
  }
}
