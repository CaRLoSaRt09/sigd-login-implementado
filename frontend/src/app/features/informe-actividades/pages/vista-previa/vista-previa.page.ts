import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ContenidoSeccionVista } from '../../components/contenido-seccion/contenido-seccion';
import { AvisosService } from '../../comun/avisos';
import { contenidoSeccion, evidenciasAnexas } from '../../comun/bloques';
import { leerErrorInforme } from '../../comun/errores';
import { fecha } from '../../comun/fechas';
import { SECCIONES, TEXTO_ESTADO } from '../../comun/textos';
import { InformeRepository } from '../../data-access/informe.repository';
import { CatalogoInforme } from '../../models/catalogo.model';
import { CLAVES_SECCION, Informe } from '../../models/informe.model';

/**
 * Vista previa del informe (preview del prototipo v3): hoja con encabezado institucional, datos generales,
 * secciones A–I, evidencias anexas y firmas. Dos rutas la usan:
 * - `mi-informe/vista-previa` (docente): el informe actual, o `?informe=<id>` para consultar otro periodo;
 * - `revision/:id/vista-previa` (Jefatura).
 */
@Component({
  selector: 'sigd-inf-vista-previa',
  imports: [ContenidoSeccionVista],
  templateUrl: './vista-previa.page.html',
  styleUrl: './vista-previa.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VistaPreviaPage {
  private repo = inject(InformeRepository);
  private avisos = inject(AvisosService);
  private router = inject(Router);

  /** Parámetro `:id` de la ruta de Jefatura. */
  readonly id = input<string>();
  /** Parámetro `?informe=` de la ruta del docente. */
  readonly informe = input<string>();

  protected documento = signal<Informe | null>(null);
  protected catalogo = signal<CatalogoInforme | null>(null);
  protected sinInforme = signal(false);
  protected readonly hoy = fecha(new Date().toISOString());

  protected estado = computed(() => { const d = this.documento(); return d ? TEXTO_ESTADO[d.estado] : ''; });
  protected secciones = computed(() => {
    const d = this.documento();
    const c = this.catalogo();
    if (!d || !c) return [];
    return CLAVES_SECCION.map((k) => ({ clave: k, titulo: SECCIONES[k].titulo, contenido: contenidoSeccion(d, c, k) }));
  });
  protected evidencias = computed(() => {
    const d = this.documento();
    const c = this.catalogo();
    return d && c ? evidenciasAnexas(d, c) : [];
  });

  constructor() {
    effect(() => {
      const id = this.id() ?? this.informe();
      untracked(() => this.cargar(id ? this.repo.obtener(id) : this.repo.actual()));
    });
  }

  private cargar(origen: Observable<Informe | null>): void {
    origen.subscribe({
      next: (inf) => {
        this.documento.set(inf);
        this.sinInforme.set(!inf);
        if (inf) this.repo.catalogo(inf.periodo_id).subscribe((c) => this.catalogo.set(c));
      },
      error: (e) => this.avisos.mostrar(leerErrorInforme(e).mensaje),
    });
  }

  /** Vuelve a donde se abrió: la revisión, el panel (consulta de un periodo) o el editor. */
  protected volver(): void {
    const id = this.id();
    if (id) this.router.navigate(['/informe/revision', id]);
    else if (this.informe()) this.router.navigate(['/informe/panel']);
    else this.router.navigate(['/informe/mi-informe']);
  }

  protected imprimir(): void {
    try {
      window.print();
    } catch {
      this.avisos.mostrar('Usa Ctrl+P para imprimir.');
    }
  }

  protected descargarPdf(): void {
    this.avisos.pendiente(4);
  }
}
