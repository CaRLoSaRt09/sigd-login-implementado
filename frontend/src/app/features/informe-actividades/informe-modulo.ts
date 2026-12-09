import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoFlotante } from './components/aviso-flotante/aviso-flotante';

/**
 * Raíz de las pantallas del Informe. Envuelve todas en `.inf-mod`, donde viven los estilos base del
 * prototipo v3 (INFCSS): botones, mosaicos, tarjetas, tablas, píldoras, campos y aviso flotante.
 * Sin encapsulación pero limitados a `.inf-mod`: no salen del módulo. Lo propio de cada pantalla
 * va en el .scss de su componente.
 */
@Component({
  selector: 'sigd-inf-modulo',
  imports: [RouterOutlet, AvisoFlotante],
  templateUrl: './informe-modulo.html',
  styleUrl: './informe-modulo.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InformeModulo {}
