import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { EncabezadoPagina } from '../../../../shared/ui/encabezado-pagina/encabezado-pagina';
import { AvisosService } from '../../comun/avisos';
import { leerErrorInforme } from '../../comun/errores';
import { fecha } from '../../comun/fechas';
import { iniciales, nombreCorto } from '../../comun/reglas';
import { InformeRepository } from '../../data-access/informe.repository';
import { PanelJefatura, ResumenRevision } from '../../models/informe.model';
import { EstadoPill } from '../estado-pill/estado-pill';

/**
 * Panel de Jefatura (dj del prototipo v3): contadores, informes pendientes de revisión y revisados recientemente.
 * Lo ven Coordinación en «Panel de control» y Luis en «Revisión de informes».
 */
@Component({
  selector: 'sigd-inf-panel-jefatura',
  imports: [EncabezadoPagina, EstadoPill],
  templateUrl: './panel-jefatura.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelDeJefatura {
  private repo = inject(InformeRepository);
  private sesion = inject(SesionService);
  private avisos = inject(AvisosService);
  private router = inject(Router);

  readonly titulo = input('Panel de control');

  protected panel = signal<PanelJefatura | null>(null);
  /** El prototipo muestra la carrera; aquí va el nombre hasta que Administración asigne la carrera al rol. */
  protected subtitulo = computed(() => `Jefatura de carrera · ${this.sesion.perfil()?.nombre ?? ''}`);
  protected devueltos = computed(() => this.panel()?.revisados.filter((r) => r.estado === 'DEVUELTO').length ?? 0);
  protected aprobados = computed(() => this.panel()?.revisados.filter((r) => r.estado === 'APROBADO').length ?? 0);
  protected fecha = fecha;
  protected iniciales = iniciales;
  protected nombreCorto = nombreCorto;

  constructor() {
    this.repo.panelJefatura().subscribe({ next: (p) => this.panel.set(p), error: (e) => this.avisos.mostrar(leerErrorInforme(e).mensaje) });
  }

  protected revisar(r: ResumenRevision): void {
    this.router.navigate(['/informe/revision', r.id]);
  }

  /** Como el prototipo (vrev): el revisado solo se consulta. */
  protected consultar(r: ResumenRevision): void {
    this.avisos.mostrar(`Informe de ${nombreCorto(r.docente_nombre)} ya revisado.`);
  }
}
