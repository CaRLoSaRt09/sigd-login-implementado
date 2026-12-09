import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SesionService } from '../../core/sesion/sesion.service';
import { errorDeCorreo, leerError } from './comun/errores';
import { MarcoAcceso } from './comun/marco-acceso';

/**
 * Activar cuenta, paso 1 de 2: el correo institucional. Si la cuenta fue dada de alta y todavía no tiene
 * contraseña, llega un código; el paso 2 (/acceso/activar/contrasena) pide el código y la contraseña.
 * La respuesta es la misma exista o no la cuenta.
 */
@Component({
  selector: 'sigd-activar',
  imports: [ReactiveFormsModule, RouterLink, MarcoAcceso],
  templateUrl: './activar.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivarPage {
  private sesion = inject(SesionService);
  private router = inject(Router);
  protected form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
  });
  protected enviando = signal(false);
  protected error = signal<string | null>(null);
  protected intentado = signal(false);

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
    if (c.invalid) return document.getElementById('correo')?.focus();
    this.enviando.set(true);
    this.sesion.solicitarActivacion(c.value).subscribe({
      // El correo viaja en el estado de la navegación (no en la URL) para la pantalla final.
      next: () => this.router.navigateByUrl('/acceso/activar/contrasena', { state: { correo: c.value } }),
      error: (e) => {
        this.enviando.set(false);
        this.error.set(leerError(e).mensaje);
      },
    });
  }
}
