import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, output, signal, viewChild } from '@angular/core';
import { Apartado } from '../../comun/editor';

/**
 * Pestañas de los apartados de una sección (tabify del prototipo v3): un apartado visible a la vez.
 * El apartado activo se proyecta entre la barra de pestañas y «Apartado n de N». Con un solo apartado no
 * dibuja pestañas. Flechas ← → Inicio Fin cambian de pestaña.
 */
@Component({
  selector: 'sigd-inf-pestanas',
  templateUrl: './pestanas.html',
  styleUrl: './pestanas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pestanas {
  readonly seccion = input.required<string>();
  readonly apartados = input.required<Apartado[]>();
  readonly activa = input(0);
  readonly elegir = output<number>();

  protected varias = computed(() => this.apartados().length > 1);
  protected siguiente = computed(() => this.apartados()[this.activa() + 1] ?? null);
  protected hayIzquierda = signal(false);
  protected hayDerecha = signal(false);
  private lista = viewChild<ElementRef<HTMLElement>>('lista');
  private enfocar = false;

  constructor() {
    // Tras dibujar: que la pestaña activa quede a la vista y, si se llegó con el teclado, enfocada.
    afterRenderEffect(() => {
      const el = this.lista()?.nativeElement;
      const n = this.activa();
      if (!el) return;
      const sel = el.children[n] as HTMLElement | undefined;
      if (sel) {
        const izq = sel.offsetLeft - 40;
        const der = sel.offsetLeft + sel.offsetWidth + 40;
        if (izq < el.scrollLeft) el.scrollLeft = izq;
        else if (der > el.scrollLeft + el.clientWidth) el.scrollLeft = der - el.clientWidth;
        if (this.enfocar) { sel.focus(); this.enfocar = false; }
      }
      this.medir();
    });
  }

  protected medir(): void {
    const el = this.lista()?.nativeElement;
    if (!el) return;
    const desborda = el.scrollWidth > el.clientWidth + 2;
    this.hayIzquierda.set(desborda && el.scrollLeft > 4);
    this.hayDerecha.set(desborda && el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  protected desplazar(sentido: 1 | -1): void {
    const el = this.lista()?.nativeElement;
    el?.scrollBy?.({ left: sentido * el.clientWidth * 0.7, behavior: 'smooth' });
  }

  protected teclas(ev: KeyboardEvent): void {
    const paso: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 };
    const d = paso[ev.key];
    if (!d) return;
    ev.preventDefault();
    const n = Math.max(0, Math.min(this.apartados().length - 1, this.activa() + d));
    this.enfocar = true;
    this.elegir.emit(n);
  }
}
