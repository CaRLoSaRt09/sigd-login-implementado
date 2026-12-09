import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { aNumero } from '../../comun/editor';
import { DefinicionCampo } from '../../models/catalogo.model';
import { ValorCampo } from '../../models/informe.model';

/**
 * Un campo de captura dibujado desde su definición del catálogo (field() del prototipo v3).
 * El host es la celda de la rejilla: ocupa dos columnas si el catálogo pide ancho completo.
 */
@Component({
  selector: 'sigd-inf-campo',
  templateUrl: './campo-catalogo.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.w2]': 'campo().restricciones.ancho_completo === true' },
})
export class CampoCatalogo {
  readonly campo = input.required<DefinicionCampo>();
  readonly valor = input<ValorCampo>(null);
  readonly cambio = output<ValorCampo>();

  protected texto = computed(() => {
    const v = this.valor();
    return v == null || typeof v === 'boolean' ? '' : String(v);
  });

  protected tipoInput = computed(() => {
    const t = this.campo().tipo;
    return t === 'integer' || t === 'decimal' ? 'number' : t === 'date' ? 'date' : t === 'url' ? 'url' : 'text';
  });

  protected escrito(ev: Event): void {
    const v = (ev.target as HTMLInputElement).value;
    const t = this.campo().tipo;
    this.cambio.emit(t === 'integer' || t === 'decimal' ? aNumero(v) : v);
  }

  protected marcado(ev: Event): void {
    this.cambio.emit((ev.target as HTMLInputElement).checked);
  }
}
