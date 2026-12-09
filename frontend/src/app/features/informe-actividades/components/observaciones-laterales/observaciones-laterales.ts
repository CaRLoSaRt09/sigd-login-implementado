import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SECCIONES } from '../../comun/textos';
import { ClaveSeccion, Observacion } from '../../models/informe.model';

/** Observaciones de Jefatura junto a la sección (obAside del prototipo v3). Solo las no atendidas. */
@Component({
  selector: 'sigd-inf-observaciones-laterales',
  templateUrl: './observaciones-laterales.html',
  styleUrl: './observaciones-laterales.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObservacionesLaterales {
  readonly observaciones = input.required<Observacion[]>();
  readonly actual = input.required<ClaveSeccion>();
  readonly bloqueado = input(false);
  readonly ir = output<ClaveSeccion>();
  readonly atender = output<void>();

  protected nombre(k: ClaveSeccion | null): string {
    return k ? `${k}. ${SECCIONES[k].nombre}` : 'General';
  }
}
