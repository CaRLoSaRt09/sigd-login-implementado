import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Marco de las pantallas de acceso (prototipo v17): panel verde de identidad a la izquierda y tarjeta a la
 * derecha con la franja de color y la nota de seguridad. El contenido de la tarjeta se proyecta.
 */
@Component({
  selector: 'sigd-marco-acceso',
  templateUrl: './marco-acceso.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarcoAcceso {}
