import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AvisosService } from '../../comun/avisos';

/** #toast del prototipo. Estilos `.toast` en informe-modulo.scss. */
@Component({
  selector: 'sigd-inf-aviso-flotante',
  template: `<div class="toast" [class.on]="avisos.visible()" role="status" aria-live="polite">{{ avisos.mensaje() }}</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvisoFlotante {
  protected avisos = inject(AvisosService);
}
