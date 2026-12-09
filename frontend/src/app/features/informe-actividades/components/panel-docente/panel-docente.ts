import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { EncabezadoPagina } from '../../../../shared/ui/encabezado-pagina/encabezado-pagina';
import { AvisosService } from '../../comun/avisos';
import { leerErrorInforme } from '../../comun/errores';
import { fecha } from '../../comun/fechas';
import { AccionFila, accionesFila, alertasDocente, informeActivo } from '../../comun/presentacion';
import { TEXTO_ESTADO } from '../../comun/textos';
import { InformeRepository } from '../../data-access/informe.repository';
import { PanelDocente, ResumenInforme } from '../../models/informe.model';
import { EstadoPill } from '../estado-pill/estado-pill';

/** Panel del docente (dp del prototipo v3): periodo, fecha límite, estado, «Mis informes» y alertas. */
@Component({
  selector: 'sigd-inf-panel-docente',
  imports: [EncabezadoPagina, EstadoPill],
  templateUrl: './panel-docente.html',
  styleUrl: './panel-docente.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelDelDocente {
  private repo = inject(InformeRepository);
  private sesion = inject(SesionService);
  private avisos = inject(AvisosService);
  private router = inject(Router);

  protected panel = signal<PanelDocente | null>(null);
  protected nombre = computed(() => this.sesion.perfil()?.nombre ?? '');
  protected periodo = computed(() => this.panel()?.periodo_activo.clave ?? '');
  protected activo = computed(() => { const p = this.panel(); return p ? informeActivo(p) : null; });
  protected alertas = computed(() => { const p = this.panel(); return p ? alertasDocente(p) : []; });
  protected estadoActual = computed(() => { const a = this.activo(); return a ? TEXTO_ESTADO[a.estado] : 'Sin informe'; });
  protected fecha = fecha;

  constructor() {
    this.cargar();
  }

  protected acciones(r: ResumenInforme): AccionFila[] {
    return accionesFila(r, this.periodo());
  }

  private cargar(): void {
    this.repo.panelDocente().subscribe({ next: (p) => this.panel.set(p), error: (e) => this.avisos.mostrar(leerErrorInforme(e).mensaje) });
  }

  /** Uno por periodo: si ya existe, el repositorio responde con el aviso y se abre el que hay (como el prototipo). */
  protected nuevo(): void {
    this.repo.crear().subscribe({
      next: () => { this.avisos.mostrar(`Informe ${this.periodo()} creado como borrador.`); this.router.navigate(['/informe/mi-informe']); },
      error: (e) => {
        const err = leerErrorInforme(e);
        this.avisos.mostrar(err.mensaje);
        if (err.codigo === 'regla_negocio') this.router.navigate(['/informe/mi-informe']);
      },
    });
  }

  protected editar(): void {
    this.router.navigate(['/informe/mi-informe']);
  }

  protected editarCerrado(): void {
    this.avisos.mostrar(`Periodo cerrado: solo se edita el periodo activo (${this.periodo()}).`);
  }

  protected eliminar(r: ResumenInforme): void {
    if (!confirm(`¿Eliminar el borrador ${r.periodo_clave}? Esta acción no se puede deshacer.`)) return;
    this.repo.eliminar(r.id).subscribe({
      next: () => { this.avisos.mostrar('Borrador eliminado.'); this.cargar(); },
      error: (e) => this.avisos.mostrar(leerErrorInforme(e).mensaje),
    });
  }

  protected consultar(r: ResumenInforme): void {
    this.router.navigate(['/informe/mi-informe/vista-previa'], { queryParams: { informe: r.id } });
  }

  protected descargarPdf(): void {
    this.avisos.pendiente(4);
  }
}
