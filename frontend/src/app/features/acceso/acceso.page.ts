import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SesionService } from '../../core/sesion/sesion.service';
import { MarcoAcceso } from './comun/marco-acceso';
import { errorDeCorreo, leerError } from './comun/errores';

/** Iniciar sesión: correo institucional y contraseña. Si son correctos, entra directo (sin código). */
@Component({
  selector: 'sigd-acceso',
  imports: [ReactiveFormsModule, RouterLink, MarcoAcceso],
  templateUrl: './acceso.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesoPage {
  private sesion = inject(SesionService);
  private router = inject(Router);
  protected form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected verClave = signal(false);
  protected error = signal<string | null>(null);
  protected enviando = signal(false);
  private intentado = signal(false);
  /** Viene de /acceso/restablecer con ?aviso=contrasena-actualizada. */
  protected avisoExito = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('aviso') === 'contrasena-actualizada');

  constructor() {
    // Si el usuario regresó aquí con un desafío a medias, se descarta: empieza de nuevo.
    this.sesion.olvidarDesafio();
    // Al terminar de activar la cuenta, «Iniciar sesión» trae el correo para no volver a escribirlo.
    const correo = (history.state as { correo?: unknown } | null)?.correo;
    if (typeof correo === 'string') this.form.controls.correo.setValue(correo);
    // El aviso se muestra una vez: se quita el query param de la barra de direcciones sin volver a navegar.
    if (this.avisoExito()) inject(Location).replaceState('/acceso');
  }

  protected falta(campo: 'correo' | 'password') {
    return this.intentado() && this.form.controls[campo].invalid;
  }

  protected errorCorreo(): string | null {
    return errorDeCorreo(this.form.controls.correo, this.intentado());
  }

  entrar() {
    this.intentado.set(true);
    this.error.set(null);
    const c = this.form.controls;
    c.correo.setValue(c.correo.value.trim());
    if (c.correo.invalid) return document.getElementById('correo')?.focus();
    if (c.password.invalid) return document.getElementById('pw')?.focus();
    this.enviando.set(true);
    this.avisoExito.set(false);
    this.sesion.iniciarAcceso(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.sesion.rutaInicial()),
      error: (e) => {
        this.error.set(leerError(e).mensaje);
        c.password.reset();
        this.intentado.set(false);
        this.enviando.set(false);
        setTimeout(() => document.getElementById('pw')?.focus());
      },
    });
  }
}
