import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { reglasQueFaltan } from '../../core/sesion/reglas-contrasena';
import { ErrorAcceso } from '../../core/sesion/perfil.model';
import { SesionService } from '../../core/sesion/sesion.service';
import { CampoCodigo } from './comun/campo-codigo';
import { falloDeCodigo, leerError } from './comun/errores';
import { MarcoAcceso } from './comun/marco-acceso';
import { ReglasContrasena } from './comun/reglas-contrasena';
import { mmss, relojPorSegundo, segundosHasta } from './comun/tiempo';

/**
 * Activar cuenta, paso 2 de 2: el código que llegó al correo + la contraseña nueva (con su lista de
 * requisitos) + confirmación. Al terminar muestra «Tu cuenta está activa»; no inicia sesión.
 */
@Component({
  selector: 'sigd-crear-contrasena',
  imports: [ReactiveFormsModule, MarcoAcceso, CampoCodigo, ReglasContrasena],
  templateUrl: './crear-contrasena.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrearContrasenaPage {
  private sesion = inject(SesionService);
  private router = inject(Router);
  private campo = viewChild(CampoCodigo);
  private ahora = relojPorSegundo();

  protected desafio = this.sesion.desafio;
  /** El correo que escribió en el paso 1 (llega en el estado de la navegación). */
  protected correo = signal<string>(((history.state as { correo?: unknown } | null)?.correo as string) || '');
  protected form = inject(FormBuilder).nonNullable.group({ codigo: '', password: '', confirmacion: '' });
  protected password = signal('');
  protected verClave = signal(false);
  protected verConfirmacion = signal(false);
  protected enviando = signal(false);
  protected reenviando = signal(false);
  protected intentado = signal(false);
  protected error = signal<string | null>(null);
  protected errorCodigo = signal<string | null>(null);
  protected errorClave = signal<string | null>(null);
  /** Motivos que mandó el backend y que la lista del navegador no puede saber (p. ej. «muy similar al correo»). */
  protected motivosServidor = signal<string[]>([]);
  protected errorConfirmacion = signal<string | null>(null);
  protected aviso = signal<string | null>(null);
  protected activada = signal(false);
  private agotado = signal(false);

  protected bloqueado = computed(() => this.agotado() || this.desafio()?.intentos_restantes === 0);
  /** Segundos que le quedan al código. El contador de la pantalla es su vigencia: al llegar a cero vence. */
  protected venceEn = computed(() => segundosHasta(this.desafio()?.expira_en, this.ahora()));
  protected venceTexto = computed(() => mmss(this.venceEn()));
  protected vencido = computed(() => !!this.desafio() && this.venceEn() <= 0);
  protected esperaReenvio = computed(() => segundosHasta(this.desafio()?.reenviar_desde, this.ahora()));
  protected puedeReenviar = computed(() => (this.desafio()?.reenvios_restantes ?? 0) > 0);
  /** Hay errores en los campos: se muestra el aviso general de arriba. */
  protected conErrores = computed(() => !!(this.errorCodigo() || this.errorClave() || this.errorConfirmacion()));

  constructor() {
    this.form.controls.password.valueChanges.subscribe((v) => {
      this.password.set(v);
      this.motivosServidor.set([]);
      if (this.errorClave() && reglasQueFaltan(v).length === 0) this.errorClave.set(null);
    });
    afterNextRender(() => this.campo()?.enfocar());
  }

  activar(): void {
    this.intentado.set(true);
    this.error.set(null);
    this.errorCodigo.set(null);
    this.errorClave.set(null);
    this.errorConfirmacion.set(null);
    this.motivosServidor.set([]);
    this.aviso.set(null);
    const { codigo, password, confirmacion } = this.form.getRawValue();
    if (codigo.length !== 6) this.errorCodigo.set('Escribe los 6 dígitos del código.');
    if (!password) this.errorClave.set('Escribe tu contraseña nueva.');
    else if (reglasQueFaltan(password).length) this.errorClave.set('La contraseña no cumple los requisitos.');
    if (!confirmacion) this.errorConfirmacion.set('Vuelve a escribir la contraseña.');
    else if (password && confirmacion !== password) this.errorConfirmacion.set('Las contraseñas no coinciden.');
    // Si algo está mal aquí mismo, no se manda: así no se gasta un intento del código.
    if (this.errorCodigo()) return this.campo()?.enfocar();
    if (this.errorClave()) return document.getElementById('pw')?.focus();
    if (this.errorConfirmacion()) return document.getElementById('confirmacion')?.focus();

    this.enviando.set(true);
    this.sesion.activarCuenta(codigo, password).subscribe({
      next: () => {
        this.enviando.set(false);
        this.activada.set(true);
      },
      error: (e) => {
        this.enviando.set(false);
        this.alFallar(leerError(e));
      },
    });
  }

  reenviar(): void {
    this.reenviando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    this.sesion.reenviarCodigo().subscribe({
      next: () => {
        this.reenviando.set(false);
        this.agotado.set(false);
        this.errorCodigo.set(null);
        this.form.controls.codigo.reset();
        this.aviso.set('Te enviamos un código nuevo. El anterior ya no sirve.');
        this.campo()?.enfocar();
      },
      error: (e) => {
        this.reenviando.set(false);
        this.alFallar(leerError(e));
      },
    });
  }

  protected alFallar(e: ErrorAcceso): void {
    this.aviso.set(null);
    if (e.codigo === 'contrasena_invalida') {
      this.errorClave.set('La contraseña no cumple los requisitos.');
      this.motivosServidor.set(e.detalle?.mensajes ?? []);
      this.form.patchValue({ password: '', confirmacion: '' });
      setTimeout(() => document.getElementById('pw')?.focus());
      return;
    }
    const f = falloDeCodigo(e, this.desafio()?.intentos_restantes);
    if (f.agotado) this.agotado.set(true);
    this.error.set(f.error ?? null);
    if (f.errorCodigo) {
      this.errorCodigo.set(f.errorCodigo);
      this.form.controls.codigo.reset();
      this.campo()?.enfocar();
    }
  }

  protected volver(): void {
    this.sesion.olvidarDesafio();
    this.router.navigateByUrl('/acceso/activar');
  }

  protected iniciarSesion(): void {
    this.router.navigateByUrl('/acceso', { state: { correo: this.correo() } });
  }
}
