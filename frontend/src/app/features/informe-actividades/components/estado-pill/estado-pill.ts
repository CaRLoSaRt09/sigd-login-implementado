import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PILDORA_ESTADO, TEXTO_ESTADO } from '../../comun/textos';
import { EstadoDocumento } from '../../models/informe.model';

/** Píldora de estado del documento (pill() del prototipo). Estilos `.pill` en informe-modulo.scss. */
@Component({
  selector: 'sigd-inf-estado-pill',
  template: `<span class="pill {{ estilo().clase }}"><i class="ti ti-{{ estilo().icono }}" aria-hidden="true"></i>{{ texto() }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoPill {
  estado = input.required<EstadoDocumento>();
  protected estilo = computed(() => PILDORA_ESTADO[this.estado()]);
  protected texto = computed(() => TEXTO_ESTADO[this.estado()]);
}
