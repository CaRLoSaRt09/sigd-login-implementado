import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/** Deja solo dígitos y como máximo 6 («Código: 246 810» → «246810»). */
export function soloDigitos(texto: string): string {
  return (texto ?? '').replace(/\D/g, '').slice(0, 6);
}

/**
 * Campo del código de 6 dígitos. Un solo `<input>` (mejor para lectores de pantalla y para el autollenado
 * de `one-time-code`); acepta pegar el código aunque venga con espacios o texto alrededor.
 */
@Component({
  selector: 'sigd-campo-codigo',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'campo-codigo' },
  template: `
    <div class="fld codigo">
      <label class="fl" [for]="campoId()">{{ etiqueta() }}</label>
      <div class="fw"><i class="ti" [class]="'ti ' + icono()" aria-hidden="true"></i><input #campo class="fc" [id]="campoId()" type="text"
        [formControl]="control()" [class.bad]="!!error()" [attr.aria-invalid]="!!error()"
        [attr.aria-describedby]="(ayuda() ? campoId() + '-ayuda ' : '') + (error() ? campoId() + '-error' : '')"
        inputmode="numeric" autocomplete="one-time-code" maxlength="6" spellcheck="false" placeholder="000000"
        (input)="limpiar()" (paste)="pegar($event)" /></div>
      @if (ayuda()) { <span class="ayuda" [id]="campoId() + '-ayuda'">{{ ayuda() }}</span> }
      <span class="fe" [id]="campoId() + '-error'" aria-live="assertive">@if (error()) {<i class="ti ti-alert-circle" aria-hidden="true"></i> {{ error() }}}</span>
    </div>
  `,
})
export class CampoCodigo {
  readonly control = input.required<FormControl<string>>();
  readonly error = input<string | null>(null);
  readonly campoId = input('codigo');
  readonly etiqueta = input('Código de verificación');
  /** Texto de ayuda bajo el campo; `null` para no mostrarlo. */
  readonly ayuda = input<string | null>('6 dígitos, sin espacios.');
  readonly icono = input('ti-shield-lock');
  private campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  enfocar(): void {
    this.campo().nativeElement.focus();
    this.campo().nativeElement.select();
  }

  protected limpiar(): void {
    const v = this.control().value;
    const limpio = soloDigitos(v);
    if (limpio !== v) this.control().setValue(limpio);
  }

  protected pegar(ev: ClipboardEvent): void {
    const texto = ev.clipboardData?.getData('text') ?? '';
    ev.preventDefault();
    this.control().setValue(soloDigitos(texto));
    this.control().markAsDirty();
  }
}
