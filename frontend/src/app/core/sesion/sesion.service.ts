import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { MonoTypeOperatorFunction, Observable, catchError, defer, firstValueFrom, of, switchMap, tap, throwError } from 'rxjs';
import { MODULOS } from '../modulos/modulos.registry';
import { CredencialesAcceso, Desafio, ErrorAcceso, Perfil } from './perfil.model';
import { SesionRepository } from './sesion.repository';

const MSJ_SIN_MODULOS = 'Tu cuenta no tiene módulos asignados. Pide a Administración que revise tus roles.';

/** El perfil puede entrar a algo: tiene al menos un módulo del registro. */
function tieneModulos(p: Perfil): boolean {
  return MODULOS.some((m) => p.modulos.includes(m.id));
}

/** Nombre visible de cada rol (mismos textos del prototipo v17). */
export const NOMBRE_ROL: Record<string, string> = {
  DOCENTE: 'Docente',
  JEFE_CARRERA: 'Jefe de carrera',
  VICERRECTORIA: 'Vicerrectoría Académica',
  RECTORIA: 'Rectoría',
  SECRETARIA_ACADEMICA: 'Secretaría Académica',
  REPRESENTANTE_INSTITUCIONAL: 'Representante institucional',
  SECRETARIA_RECTORIA: 'Secretaría de Rectoría',
  SECRETARIA_VICERRECTORIA: 'Secretaría de Vicerrectoría',
  ADMINISTRADOR: 'Administrador general',
};

/** Estado de la sesión para toda la app (señales). */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private repo = inject(SesionRepository);
  private _perfil = signal<Perfil | null>(null);
  private _desafio = signal<Desafio | null>(null);
  private cargada = false;
  /** Cuenta del último inicio de sesión, aún no avisado a los módulos integrados. */
  private accesoPendiente: string | null = null;

  readonly perfil = this._perfil.asReadonly();
  /** Desafío en curso (activación o recuperación). Las pantallas de código lo leen; `null` si no hay. */
  readonly desafio = this._desafio.asReadonly();
  readonly autenticado = computed(() => this._perfil() !== null);
  /** Módulos visibles, en el orden del registro. */
  readonly modulos = computed(() => {
    const ids = this._perfil()?.modulos ?? [];
    return MODULOS.filter((m) => ids.includes(m.id));
  });

  /** Se llama una vez desde los guards: recupera la sesión de la cookie al recargar. */
  async asegurarCargada(): Promise<void> {
    if (this.cargada) return;
    try {
      // Una sesión sin módulos no tiene a dónde entrar: se trata como invitado (evita redirigir en ciclo).
      const p = await firstValueFrom(this.repo.actual());
      this._perfil.set(p && tieneModulos(p) ? p : null);
    } catch {
      this._perfil.set(null);
    }
    this.cargada = true;
  }

  // ─────────────────────────── Acceso, activación y recuperación (docs/LOGIN_CONTRATO.md)

  /** Correo + contraseña. Al ok: perfil y aviso pendiente a los módulos. Sin código. */
  iniciarAcceso(c: CredencialesAcceso): Observable<Perfil> {
    return this.repo.iniciarAcceso(c).pipe(
      // Sin módulos no hay a dónde entrar: se cierra la sesión que abrió el backend y se avisa en el acceso.
      switchMap((p) =>
        tieneModulos(p)
          ? of(p)
          : this.repo.cerrar().pipe(
              catchError(() => of(undefined)),
              switchMap(() => throwError(() => new HttpErrorResponse({ status: 403, error: { codigo: 'sin_modulos', mensaje: MSJ_SIN_MODULOS } }))),
            ),
      ),
      tap((p) => {
        this._perfil.set(p);
        this.cargada = true;
        this.accesoPendiente = p.numero_empleado;
        this._desafio.set(null);
      }),
    );
  }

  /** Código nuevo para el desafío en curso (activación o recuperación). Reinicia los 15 min y los 3 intentos. */
  reenviarCodigo(): Observable<Desafio> {
    return this.conDesafio(null, (d) =>
      this.repo.reenviarCodigo(d).pipe(
        tap((nuevo) => this._desafio.set(nuevo)),
        this.reflejarIntentos(),
      ),
    );
  }

  /** Pide el código para restablecer la contraseña. Responde igual exista o no la cuenta. */
  solicitarRecuperacion(correo: string): Observable<Desafio> {
    return this.repo.solicitarRecuperacion(correo).pipe(tap((d) => this._desafio.set(d)));
  }

  /** Código + contraseña nueva del desafío de recuperación en curso. Limpia el desafío al ok. */
  restablecerContrasena(codigo: string, passwordNueva: string): Observable<void> {
    return this.conDesafio('RECUPERACION', (d) =>
      this.repo.restablecerContrasena(d.desafio_id, codigo, passwordNueva).pipe(
        tap(() => this._desafio.set(null)),
        this.reflejarIntentos(),
      ),
    );
  }

  /** Activar cuenta, paso 1: correo. Guarda el desafío para la pantalla de código + contraseña. */
  solicitarActivacion(correo: string): Observable<Desafio> {
    return this.repo.solicitarActivacion(correo).pipe(tap((d) => this._desafio.set(d)));
  }

  /** Activar cuenta, paso 2: código + contraseña nueva. Limpia el desafío al ok. No inicia sesión. */
  activarCuenta(codigo: string, password: string): Observable<void> {
    return this.conDesafio('ACTIVACION', (d) =>
      this.repo.activarCuenta(d.desafio_id, codigo, password).pipe(
        tap(() => this._desafio.set(null)),
        this.reflejarIntentos(),
      ),
    );
  }

  /** Descarta el desafío en curso («volver», «usar otra cuenta»). */
  olvidarDesafio(): void {
    this._desafio.set(null);
  }

  /** Ejecuta `fn` con el desafío en curso; si no hay (o es de otro propósito) falla como `desafio_invalido`. */
  private conDesafio<T>(proposito: Desafio['proposito'] | null, fn: (d: Desafio) => Observable<T>): Observable<T> {
    return defer(() => {
      const d = this._desafio();
      if (!d || (proposito && d.proposito !== proposito)) {
        const error: ErrorAcceso = { codigo: 'desafio_invalido', mensaje: 'No hay una solicitud en curso. Vuelve a empezar.', detalle: {} };
        return throwError(() => new HttpErrorResponse({ status: 400, error }));
      }
      return fn(d);
    });
  }

  /** Si el error trae `detalle.intentos_restantes` (o agotó los intentos), lo refleja en el desafío. */
  private reflejarIntentos<T>(): MonoTypeOperatorFunction<T> {
    return catchError((e: unknown) => {
      const err = (e as HttpErrorResponse | undefined)?.error as ErrorAcceso | undefined;
      const actual = this._desafio();
      if (actual && err) {
        const restantes = err.codigo === 'intentos_agotados' ? 0 : err.detalle?.intentos_restantes;
        if (typeof restantes === 'number') this._desafio.set({ ...actual, intentos_restantes: restantes });
      }
      return throwError(() => e);
    });
  }

  async cerrar(): Promise<void> {
    try { await firstValueFrom(this.repo.cerrar()); } finally { this.limpiar(); }
  }

  /**
   * Avisa a los módulos integrados (evento «sigd:sesion-iniciada», el mismo del prototipo) que hubo un
   * inicio de sesión correcto. Lo llama el módulo cuando ya está montado y escuchando; se entrega una sola vez.
   */
  avisarInicioDeSesion(): void {
    if (!this.accesoPendiente) return;
    document.dispatchEvent(new CustomEvent('sigd:sesion-iniciada', { detail: { cuenta: this.accesoPendiente } }));
    this.accesoPendiente = null;
  }

  limpiar(): void {
    this._perfil.set(null);
    this._desafio.set(null);
  }

  /** Texto bajo el nombre del usuario (U.r en el prototipo): «Docente», «Jefe de carrera», «Todos los módulos»… */
  readonly etiquetaRol = computed(() => {
    const p = this._perfil();
    if (!p) return '';
    if (MODULOS.every((m) => p.modulos.includes(m.id))) return 'Todos los módulos';
    const orden = ['ADMINISTRADOR', 'VICERRECTORIA', 'RECTORIA', 'SECRETARIA_ACADEMICA', 'SECRETARIA_RECTORIA', 'SECRETARIA_VICERRECTORIA', 'REPRESENTANTE_INSTITUCIONAL', 'JEFE_CARRERA', 'DOCENTE'];
    const r = orden.find((x) => p.roles.includes(x));
    return r ? NOMBRE_ROL[r] : p.roles.join(' · ');
  });

  tieneRol(...roles: string[]): boolean {
    const mios = this._perfil()?.roles ?? [];
    return roles.some((r) => mios.includes(r));
  }

  /**
   * A dónde ir al entrar: directo al primer módulo del perfil (orden del registro). No hay pantalla
   * intermedia para elegir; los demás módulos se cambian desde la barra superior.
   */
  rutaInicial(): string {
    const mods = this.modulos();
    if (!this.autenticado() || !mods.length) return '/acceso';
    return `/${mods[0].ruta}`;
  }
}
