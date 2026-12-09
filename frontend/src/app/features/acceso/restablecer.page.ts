import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ErrorAcceso } from '../../core/sesion/perfil.model';
import { reglasQueFaltan } from '../../core/sesion/reglas-contrasena';
import { SesionService } from '../../core/sesion/sesion.service';
import { CampoCodigo } from './comun/campo-codigo';
import { falloDeCodigo, leerError } from './comun/errores';
import { EstadoDesafio } from './comun/estado-desafio';
import { MarcoAcceso } from './comun/marco-acceso';
import { ReglasContrasena } from './comun/reglas-contrasena';

/** Recuperar contraseña, paso 2: código del correo + contraseña nueva (validada por el backend). */
@Component({
  selector: 'sigd-restablecer',
  imports: [ReactiveFormsModule, MarcoAcceso, CampoCodigo, EstadoDesafio, ReglasContrasena],
  templateUrl: './restablecer.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RestablecerPage {
  private sesion = inject(SesionService);
  private router = inject(Router);
  private campo = viewChild(CampoCodigo);
  private estado = viewChild(EstadoDesafio);

  protected desafio = this.sesion.desafio;
  protected form = inject(FormBuilder).nonNullable.group({ codigo: '', nueva: '', confirmacion: '' });
  protected nueva = signal('');
  protected intentado = signal(false);
  protected verNueva = signal(false);
  protected verConfirmacion = signal(false);
  protected enviando = signal(false);
  protected error = signal<string | null>(null);
  protected errorCodigo = signal<string | null>(null);
  protected erroresNueva = signal<string[]>([]);
  protected errorConfirmacion = signal<string | null>(null);
  protected aviso = signal<string | null>(null);
  private agotado = signal(false);

  protected vencido = computed(() => this.estado()?.vencido() ?? false);
  protected bloqueado = computed(() => this.agotado() || this.desafio()?.intentos_restantes === 0);

  constructor() {
    this.form.controls.nueva.valueChanges.subscribe((v) => this.nueva.set(v));
    afterNextRender(() => this.campo()?.enfocar());
  }

  private limpiarErrores(): void {
    this.error.set(null);
    this.errorCodigo.set(null);
    this.erroresNueva.set([]);
    this.errorConfirmacion.set(null);
    this.aviso.set(null);
  }

  restablecer(): void {
    this.limpiarErrores();
    this.intentado.set(true);
    const { codigo, nueva, confirmacion } = this.form.getRawValue();
    if (codigo.length !== 6) this.errorCodigo.set('Escribe los 6 dígitos del código.');
    if (!nueva) this.erroresNueva.set(['Escribe tu contraseña nueva.']);
    else if (reglasQueFaltan(nueva).length) this.erroresNueva.set(['La contraseña no cumple los requisitos.']);
    if (!confirmacion) this.errorConfirmacion.set('Vuelve a escribir la contraseña nueva.');
    else if (nueva && confirmacion !== nueva) this.errorConfirmacion.set('Las contraseñas no coinciden.');
    if (this.errorCodigo()) return this.campo()?.enfocar();
    if (this.erroresNueva().length) return document.getElementById('nueva')?.focus();
    if (this.errorConfirmacion()) return document.getElementById('confirmacion')?.focus();

    this.enviando.set(true);
    this.sesion.restablecerContrasena(codigo, nueva).subscribe({
      next: () => this.router.navigateByUrl('/acceso?aviso=contrasena-actualizada'),
      error: (e) => {
        this.enviando.set(false);
        this.alFallar(leerError(e));
      },
    });
  }

  protected alReenviar(): void {
    this.limpiarErrores();
    this.agotado.set(false);
    this.form.controls.codigo.reset();
    this.aviso.set(`Te enviamos un código nuevo a ${this.desafio()?.correo_enmascarado ?? 'tu correo'}. El anterior ya no sirve.`);
    this.campo()?.enfocar();
  }

  protected alFallar(e: ErrorAcceso): void {
    this.aviso.set(null);
    if (e.codigo === 'contrasena_invalida') {
      this.erroresNueva.set(e.detalle?.mensajes?.length ? e.detalle.mensajes : [e.mensaje]);
      this.form.patchValue({ nueva: '', confirmacion: '' });
      setTimeout(() => document.getElementById('nueva')?.focus());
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

  protected volverARecuperar(): void {
    this.sesion.olvidarDesafio();
    this.router.navigateByUrl('/acceso/recuperar');
  }

  protected volver(): void {
    this.sesion.olvidarDesafio();
    this.router.navigateByUrl('/acceso');
  }
}
