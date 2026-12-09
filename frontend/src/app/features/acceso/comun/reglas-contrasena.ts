import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { REGLAS_CONTRASENA } from '../../../core/sesion/reglas-contrasena';

/**
 * Lista de requisitos bajo «Contraseña nueva». Cada regla se marca ✓ en cuanto se cumple; mientras no, lleva
 * un punto gris, y después de intentar enviar (`revisar`) las que faltan se ven en rojo («Falta una mayúscula»).
 */
@Component({
  selector: 'sigd-reglas-contrasena',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="reglas" [id]="id()" aria-label="Requisitos de la contraseña">
      @for (r of estado(); track r.id) {
        <li [class.ok]="r.cumple" [class.falta]="!r.cumple && revisar()">
          <i class="ti" [class.ti-check]="r.cumple" [class.ti-x]="!r.cumple && revisar()" [class.ti-point]="!r.cumple && !revisar()" aria-hidden="true"></i>
          <span>{{ !r.cumple && revisar() ? r.falta : r.texto }}</span>
          <span class="sr-only">{{ r.cumple ? '(cumple)' : '(no cumple)' }}</span>
        </li>
      }
    </ul>
  `,
})
export class ReglasContrasena {
  readonly password = input('');
  /** `true` después de intentar enviar: las reglas que faltan se marcan en rojo. */
  readonly revisar = input(false);
  readonly id = input('reglas-contrasena');
  protected estado = computed(() => REGLAS_CONTRASENA.map((r) => ({ id: r.id, texto: r.texto, falta: r.falta, cumple: r.cumple(this.password() ?? '') })));
}
