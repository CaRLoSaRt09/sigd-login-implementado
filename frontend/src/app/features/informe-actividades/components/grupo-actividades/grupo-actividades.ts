import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { AvisosService } from '../../comun/avisos';
import { registroNuevo } from '../../comun/editor';
import { Actividad } from '../../models/catalogo.model';
import { ClaveSeccion, Evidencia, RegistroActividad, ValorCampo } from '../../models/informe.model';
import { CampoCatalogo } from '../campo-catalogo/campo-catalogo';

/**
 * Un apartado de registros (grp del prototipo v3): una tarjeta por registro con los campos de la actividad,
 * su evidencia y «Quitar»; al final, «Agregar registro». Emite la lista completa de registros de la actividad.
 */
@Component({
  selector: 'sigd-inf-grupo-actividades',
  imports: [CampoCatalogo],
  templateUrl: './grupo-actividades.html',
  styleUrl: './grupo-actividades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GrupoActividades {
  private avisos = inject(AvisosService);

  readonly seccion = input.required<ClaveSeccion>();
  readonly actividad = input.required<Actividad>();
  readonly registros = input.required<RegistroActividad[]>();
  readonly evidencias = input<Evidencia[]>([]);
  readonly cambio = output<RegistroActividad[]>();

  protected evidenciaDe(r: RegistroActividad): string | null {
    return r.id ? (this.evidencias().find((e) => e.registro_id === r.id)?.nombre_archivo ?? null) : null;
  }

  protected escribir(i: number, clave: string, valor: ValorCampo): void {
    this.cambio.emit(this.registros().map((r, j) => (j === i ? { ...r, valores: { ...r.valores, [clave]: valor } } : r)));
  }

  protected agregar(): void {
    this.cambio.emit([...this.registros(), registroNuevo(this.seccion(), this.actividad().id)]);
  }

  protected quitar(i: number): void {
    this.cambio.emit(this.registros().filter((_, j) => j !== i));
  }

  protected adjuntar(): void {
    this.avisos.pendiente(4);
  }
}
