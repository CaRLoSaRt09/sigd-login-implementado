import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Desafio, ErrorAcceso } from '../../../core/sesion/perfil.model';
import { SesionService } from '../../../core/sesion/sesion.service';
import { leerError } from './errores';
import { minutosEnPalabras, mmss, relojPorSegundo, segundosHasta } from './tiempo';

/**
 * Estado del desafío en curso: intentos restantes, cuenta regresiva hasta que vence el código y botón
 * «Reenviar código» (habilitado desde `reenviar_desde` y mientras queden reenvíos). Lo usa restablecer.
 */
@Component({
  selector: 'sigd-estado-desafio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'estado-desafio-host' },
  template: `
    @if (desafio(); as d) {
      <ul class="desafio-estado" aria-label="Estado del código">
        <li [class.alerta]="d.intentos_restantes <= 1">
          <i class="ti ti-target-arrow" aria-hidden="true"></i>
          <span>Intentos restantes: <b>{{ d.intentos_restantes }}</b> de 3</span>
        </li>
        <li [class.alerta]="vencido()">
          <i class="ti" [class.ti-clock]="!vencido()" [class.ti-clock-x]="vencido()" aria-hidden="true"></i>
          @if (vencido()) {
            <span><b>El código venció</b></span>
          } @else {
            <span>Vence en <b class="reloj" aria-hidden="true">{{ restante() }}</b><span class="sr">{{ restanteLeido() }}</span></span>
          }
        </li>
      </ul>
      <!-- Solo se anuncia cuando cambia el minuto (o al vencer), no cada segundo. -->
      <p class="sr" aria-live="polite" aria-atomic="true">{{ anuncio() }}</p>
      @if (!oculto()) {
        <div class="reenvio">
          <button type="button" class="btn" (click)="reenviar()" [disabled]="!puedeReenviar() || enviando()" [attr.aria-describedby]="'reenvio-nota'">
            <i class="ti ti-mail-forward" aria-hidden="true"></i> Reenviar código
          </button>
          <span id="reenvio-nota" class="ayuda">
            @if (d.reenvios_restantes <= 0) {
              Ya no quedan reenvíos para esta solicitud.
            } @else if (espera() > 0) {
              Podrás pedir otro cuando venza.
            } @else {
              Te quedan {{ d.reenvios_restantes }} {{ d.reenvios_restantes === 1 ? 'reenvío' : 'reenvíos' }}.
            }
          </span>
        </div>
      }
    }
  `,
})
export class EstadoDesafio {
  private sesion = inject(SesionService);
  private ahora = relojPorSegundo();
  /** Oculta el botón de reenvío (p. ej. cuando el desafío quedó bloqueado). */
  readonly oculto = input(false);
  readonly reenviado = output<Desafio>();
  readonly fallo = output<ErrorAcceso>();

  protected desafio = this.sesion.desafio;
  protected enviando = signal(false);
  private segundos = computed(() => segundosHasta(this.desafio()?.expira_en, this.ahora()));
  readonly vencido = computed(() => !!this.desafio() && this.segundos() <= 0);
  protected restante = computed(() => mmss(this.segundos()));
  protected restanteLeido = computed(() => minutosEnPalabras(this.segundos()));
  protected anuncio = computed(() =>
    this.vencido() ? 'El código venció. Puedes pedir uno nuevo o volver.' : `El código vence en ${minutosEnPalabras(this.segundos())}.`,
  );
  protected espera = computed(() => segundosHasta(this.desafio()?.reenviar_desde, this.ahora()));
  protected puedeReenviar = computed(() => (this.desafio()?.reenvios_restantes ?? 0) > 0 && this.espera() <= 0);

  protected reenviar(): void {
    if (!this.puedeReenviar() || this.enviando()) return;
    this.enviando.set(true);
    this.sesion.reenviarCodigo().subscribe({
      next: (d) => { this.enviando.set(false); this.reenviado.emit(d); },
      error: (e) => { this.enviando.set(false); this.fallo.emit(leerError(e)); },
    });
  }
}
