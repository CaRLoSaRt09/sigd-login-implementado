import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { PanelDelDocente } from '../../components/panel-docente/panel-docente';
import { PanelDeJefatura } from '../../components/panel-jefatura/panel-jefatura';

/**
 * «Panel de control» del Informe (dp / dj del prototipo v3).
 * Quien tiene rol DOCENTE ve su panel de docente (también Luis, que además es jefe: su Jefatura está en
 * «Revisión de informes»); si no (Coordinación), el panel de Jefatura.
 */
@Component({
  selector: 'sigd-inf-panel',
  imports: [PanelDelDocente, PanelDeJefatura],
  templateUrl: './panel.page.html',
  styleUrl: './panel.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelPage {
  private sesion = inject(SesionService);
  protected esDocente = computed(() => this.sesion.perfil()?.roles.includes('DOCENTE') ?? false);
}
