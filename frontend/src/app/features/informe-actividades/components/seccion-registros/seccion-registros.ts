import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Apartado, actividadesGenericas, etiquetaPestana } from '../../comun/editor';
import { Rubro } from '../../models/catalogo.model';
import { Evidencia, RegistroActividad } from '../../models/informe.model';
import { GrupoActividades } from '../grupo-actividades/grupo-actividades';
import { Pestanas } from '../pestanas/pestanas';

/** Secciones C–I: un apartado por actividad del catálogo (grp del prototipo v3), en pestañas si hay varios. */
@Component({
  selector: 'sigd-inf-seccion-registros',
  imports: [Pestanas, GrupoActividades],
  template: `
    <sigd-inf-pestanas [seccion]="rubro().clave" [apartados]="apartados()" [activa]="activa()" (elegir)="pestanaCambio.emit($event)">
      @if (actividad(); as a) {
        <sigd-inf-grupo-actividades [seccion]="rubro().clave" [actividad]="a" [registros]="deActividad(a.id)" [evidencias]="evidencias()"
                                    (cambio)="cambioGrupo(a.id, $event)" />
      }
    </sigd-inf-pestanas>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionRegistros {
  readonly rubro = input.required<Rubro>();
  readonly registros = input.required<RegistroActividad[]>();
  readonly evidencias = input<Evidencia[]>([]);
  readonly pestana = input(0);
  readonly cambio = output<RegistroActividad[]>();
  readonly pestanaCambio = output<number>();

  protected actividades = computed(() => actividadesGenericas(this.rubro().actividades));
  protected apartados = computed<Apartado[]>(() =>
    this.actividades().map((a) => ({ texto: etiquetaPestana(a.nombre), cuenta: this.deActividad(a.id).length || ('' as const) })),
  );
  protected activa = computed(() => Math.min(this.pestana(), Math.max(0, this.actividades().length - 1)));
  protected actividad = computed(() => this.actividades()[this.activa()] ?? null);

  protected deActividad(id: string): RegistroActividad[] {
    return this.registros().filter((r) => r.actividad_id === id);
  }

  protected cambioGrupo(actividadId: string, nuevos: RegistroActividad[]): void {
    this.cambio.emit([...this.registros().filter((r) => r.actividad_id !== actividadId), ...nuevos]);
  }
}
