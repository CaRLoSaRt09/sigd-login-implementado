import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { AvisosService } from '../../comun/avisos';
import { Apartado, actividadesGenericas, etiquetaPestana } from '../../comun/editor';
import { fecha } from '../../comun/fechas';
import { errorArticulo, errorProyecto } from '../../comun/reglas';
import { ACTIVIDAD_ARTICULO, Actividad } from '../../models/catalogo.model';
import { Evidencia, Proyecto, RegistroActividad, ValorCampo } from '../../models/informe.model';
import { GrupoActividades } from '../grupo-actividades/grupo-actividades';
import { Pestanas } from '../pestanas/pestanas';

/** Captura de B que se guarda en cuanto se agrega (el proyecto necesita su id para ligar el registro). */
export interface ProyectoAgregado {
  proyecto: Omit<Proyecto, 'id'>;
  valores: Record<string, ValorCampo>;
  hecho: () => void;
}
export interface ArticuloAgregado {
  valores: Record<string, ValorCampo>;
  hecho: () => void;
}
export interface CapturaB {
  registros: RegistroActividad[];
  proyectos: Proyecto[];
}

type Casilla = [clave: string, texto: string];

/** Sección B (secB del prototipo v3): proyectos, artículos publicados y apartados del catálogo. */
@Component({
  selector: 'sigd-inf-seccion-investigacion',
  imports: [Pestanas, GrupoActividades],
  templateUrl: './seccion-investigacion.html',
  styleUrl: './seccion-investigacion.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionInvestigacion {
  private avisos = inject(AvisosService);

  readonly actividades = input.required<Actividad[]>();
  readonly registros = input.required<RegistroActividad[]>();
  readonly proyectos = input.required<Proyecto[]>();
  readonly evidencias = input<Evidencia[]>([]);
  readonly pestana = input(0);
  readonly cambio = output<CapturaB>();
  readonly pestanaCambio = output<number>();
  readonly agregarProyecto = output<ProyectoAgregado>();
  readonly agregarArticulo = output<ArticuloAgregado>();

  protected readonly financiamiento: Casilla[] = [['financiamiento_interno', 'Interno'], ['financiamiento_conacyt', 'Conacyt'], ['financiamiento_prodep', 'Prodep'], ['financiamiento_otro', 'Otro']];
  protected readonly participacion: Casilla[] = [['participacion_direccion', 'Dirección'], ['participacion_colaboracion', 'Colaboración']];
  protected readonly casillasArticulo: [titulo: string, casillas: Casilla[]][] = [
    ['Tipo', [['indexado', 'Indexado'], ['arbitrado', 'Arbitrado'], ['divulgacion', 'Divulgación']]],
    ['Estado', [['aceptado', 'Aceptado'], ['publicado', 'Publicado']]],
    ['Alcance', [['nacional', 'Nacional'], ['extranjero', 'Extranjero']]],
  ];
  protected readonly indiceArticulo: Casilla[] = [['indice_jcr', 'JCR'], ['indice_scopus', 'SCOPUS / Índice CONACYT']];

  /** Lo que se está escribiendo antes de «Agregar proyecto» / «Agregar artículo». */
  protected proyecto = signal<Record<string, ValorCampo>>({});
  protected articulo = signal<Record<string, ValorCampo>>({});
  protected fecha = fecha;

  protected genericas = computed(() => actividadesGenericas(this.actividades()));
  protected articulos = computed(() => this.registros().filter((r) => r.actividad_id === ACTIVIDAD_ARTICULO));
  protected apartados = computed<Apartado[]>(() => [
    { texto: 'Proyectos', cuenta: this.proyectos().length || '' },
    { texto: 'Artículos', cuenta: this.articulos().length || '' },
    ...this.genericas().map((a) => ({ texto: etiquetaPestana(a.nombre), cuenta: this.deActividad(a.id).length || ('' as const) })),
  ]);
  protected activa = computed(() => Math.min(this.pestana(), this.apartados().length - 1));
  protected grupo = computed(() => this.genericas()[this.activa() - 2] ?? null);

  protected deActividad(id: string): RegistroActividad[] {
    return this.registros().filter((r) => r.actividad_id === id);
  }

  protected evidenciaDe(r: RegistroActividad): string | null {
    return r.id ? (this.evidencias().find((e) => e.registro_id === r.id)?.nombre_archivo ?? null) : null;
  }

  protected texto(borrador: Record<string, ValorCampo>, clave: string): string {
    const v = borrador[clave];
    return v == null || typeof v === 'boolean' ? '' : String(v);
  }

  protected escribirProyecto(clave: string, ev: Event): void {
    const el = ev.target as HTMLInputElement;
    this.proyecto.update((p) => ({ ...p, [clave]: el.type === 'checkbox' ? el.checked : el.value }));
  }

  protected escribirArticulo(clave: string, ev: Event): void {
    const el = ev.target as HTMLInputElement;
    this.articulo.update((a) => ({ ...a, [clave]: el.type === 'checkbox' ? el.checked : el.value }));
  }

  protected agregarElProyecto(): void {
    const { nombre, clave, inicio, fin, ...valores } = this.proyecto();
    const p = { nombre: String(nombre ?? '').trim(), clave: String(clave ?? '').trim(), inicio: (inicio as string) || null, fin: (fin as string) || null };
    const error = errorProyecto(p);
    if (error) { this.avisos.mostrar(error); return; }
    this.agregarProyecto.emit({ proyecto: { ...p, financiamiento: '' }, valores, hecho: () => this.proyecto.set({}) });
  }

  protected agregarElArticulo(): void {
    const error = errorArticulo(this.articulo());
    if (error) { this.avisos.mostrar(error); return; }
    this.agregarArticulo.emit({ valores: this.articulo(), hecho: () => this.articulo.set({}) });
  }

  protected quitarProyecto(p: Proyecto): void {
    this.emitir(this.registros().filter((r) => r.proyecto_id !== p.id), this.proyectos().filter((x) => x !== p));
  }

  protected quitarArticulo(r: RegistroActividad): void {
    this.emitir(this.registros().filter((x) => x !== r), this.proyectos());
  }

  /** Cambio de un apartado genérico: se reemplazan solo los registros de esa actividad. */
  protected cambioGrupo(actividadId: string, nuevos: RegistroActividad[]): void {
    const otros = this.registros().filter((r) => r.actividad_id !== actividadId);
    this.emitir([...otros, ...nuevos], this.proyectos());
  }

  protected adjuntar(): void {
    this.avisos.pendiente(4);
  }

  /** Aviso si quedó un proyecto o artículo escrito sin agregar (ss del prototipo). */
  pendienteSinAgregar(): string | null {
    if (String(this.proyecto()['nombre'] ?? '').trim()) return 'Agrega el proyecto con «Agregar proyecto» antes de guardar.';
    if (String(this.articulo()['nombre'] ?? '').trim()) return 'Agrega el artículo con «Agregar artículo» antes de guardar.';
    return null;
  }

  private emitir(registros: RegistroActividad[], proyectos: Proyecto[]): void {
    this.cambio.emit({ registros, proyectos });
  }
}
