import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SesionService } from '../../core/sesion/sesion.service';
import { errorDeCorreo, leerError } from './comun/errores';
import { MarcoAcceso } from './comun/marco-acceso';

/** Recuperar contraseña, paso 1: pedir el correo. La respuesta es la misma exista o no la cuenta. */
@Component({
  selector: 'sigd-recuperar',
  imports: [ReactiveFormsModule, RouterLink, MarcoAcceso],
  templateUrl: './recuperar.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecuperarPage {
  private sesion = inject(SesionService);
  private router = inject(Router);
  protected form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
  });
  protected enviando = signal(false);
  protected error = signal<string | null>(null);
  private intentado = signal(false);

  constructor() {
    this.sesion.olvidarDesafio();
    afterNextRender(() => document.getElementById('correo')?.focus());
  }

  protected errorCorreo(): string | null {
    return errorDeCorreo(this.form.controls.correo, this.intentado());
  }

  enviar(): void {
    this.intentado.set(true);
    this.error.set(null);
    const c = this.form.controls.correo;
    c.setValue(c.value.trim());
    if (c.invalid) { document.getElementById('correo')?.focus(); return; }
    this.enviando.set(true);
    this.sesion.solicitarRecuperacion(c.value).subscribe({
      next: () => this.router.navigateByUrl('/acceso/restablecer'),
      error: (e) => {
        this.enviando.set(false);
        this.error.set(leerError(e).mensaje);
      },
    });
  }
}
