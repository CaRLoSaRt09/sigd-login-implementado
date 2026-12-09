import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ContenidoSeccion } from '../../comun/bloques';

/** Una sección en solo lectura (secHTML del prototipo v3): «S/A», «pendiente de captura» o sus tablas. */
@Component({
  selector: 'sigd-inf-contenido-seccion',
  templateUrl: './contenido-seccion.html',
  styleUrl: './contenido-seccion.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContenidoSeccionVista {
  readonly contenido = input.required<ContenidoSeccion>();
}
