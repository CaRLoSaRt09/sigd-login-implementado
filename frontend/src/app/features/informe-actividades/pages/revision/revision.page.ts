import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ContenidoSeccionVista } from '../../components/contenido-seccion/contenido-seccion';
import { EstadoPill } from '../../components/estado-pill/estado-pill';
import { IndiceSecciones } from '../../components/indice-secciones/indice-secciones';
import { AvisosService } from '../../comun/avisos';
import { contenidoSeccion } from '../../comun/bloques';
import { vecinas } from '../../comun/editor';
import { leerErrorInforme } from '../../comun/errores';
import { fecha } from '../../comun/fechas';
import { SECCIONES } from '../../comun/textos';
import { InformeRepository } from '../../data-access/informe.repository';
import { CatalogoInforme } from '../../models/catalogo.model';
import { CLAVES_SECCION, ClaveSeccion, Informe } from '../../models/informe.model';

/**
 * Revisión de un informe por Jefatura (review del prototipo v3). Solo JEFE_CARRERA.
 * Secciones A–I en solo lectura, con su índice y Anterior/Siguiente. Agregar observaciones, devolver y aprobar
 * llegan en la etapa 3; evidencias y PDF, en la 4. Sin encapsulación (limitado a .inf-mod) por los campos.
 */
@Component({
  selector: 'sigd-inf-revision',
  imports: [EstadoPill, IndiceSecciones, ContenidoSeccionVista],
  templateUrl: './revision.page.html',
  styleUrl: './revision.page.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionPage {
  private repo = inject(InformeRepository);
  private avisos = inject(AvisosService);
  private router = inject(Router);

  /** Parámetro `:id` de la ruta. */
  readonly id = input.required<string>();

  protected informe = signal<Informe | null>(null);
  protected catalogo = signal<CatalogoInforme | null>(null);
  protected actual = signal<ClaveSeccion>('A');
  protected readonly secciones = CLAVES_SECCION.map((k) => ({ clave: k, texto: `${k}. ${SECCIONES[k].nombre}` }));
  /** Observaciones nuevas por sección (se capturan en la etapa 3). */
  protected readonly nuevas: Partial<Record<ClaveSeccion, number>> = {};
  protected fecha = fecha;

  protected enRevision = computed(() => this.informe()?.estado === 'ENVIADO');
  protected seccion = computed(() => SECCIONES[this.actual()]);
  protected posicion = computed(() => CLAVES_SECCION.indexOf(this.actual()) + 1);
  protected contenido = computed(() => {
    const inf = this.informe();
    const cat = this.catalogo();
    return inf && cat ? contenidoSeccion(inf, cat, this.actual()) : null;
  });
  protected pager = computed(() => {
    const v = vecinas(this.actual());
    const it = (k: ClaveSeccion | null) => k && { clave: k, texto: `${k}. ${SECCIONES[k].nombre}` };
    return { anterior: it(v.anterior), siguiente: it(v.siguiente) };
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.cargar(id));
    });
  }

  private cargar(id: string): void {
    this.repo.obtener(id).subscribe({
      next: (inf) => {
        this.informe.set(inf);
        this.actual.set('A');
        this.repo.catalogo(inf.periodo_id).subscribe((c) => this.catalogo.set(c));
      },
      error: (e) => { this.avisos.mostrar(leerErrorInforme(e).mensaje); this.volver(); },
    });
  }

  protected irA(k: ClaveSeccion): void {
    this.actual.set(k);
  }

  protected volver(): void {
    this.router.navigate(['/informe/revision']);
  }

  protected vistaPrevia(): void {
    this.router.navigate(['/informe/revision', this.id(), 'vista-previa']);
  }

  /** Agregar observación, devolver y aprobar: etapa 3. Evidencias y PDF: etapa 4. */
  protected pendiente(etapa: number): void {
    this.avisos.pendiente(etapa);
  }
}
