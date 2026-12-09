import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PanelDeJefatura } from '../../components/panel-jefatura/panel-jefatura';

/** «Revisión de informes»: panel de Jefatura (dj del prototipo v3). Solo JEFE_CARRERA. */
@Component({
  selector: 'sigd-inf-revision-lista',
  imports: [PanelDeJefatura],
  templateUrl: './revision-lista.page.html',
  styleUrl: './revision-lista.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionListaPage {}
