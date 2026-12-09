import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output } from '@angular/core';
import { AvisosService } from '../../comun/avisos';
import { Apartado, aNumero, cursoNuevo } from '../../comun/editor';
import {
  MIN_JUSTIFICACION,
  alternarSinodal,
  errorCurso,
  porcentajeReprobacion,
  reprobados,
  requiereJustificacion,
  textoPorcentaje,
} from '../../comun/reglas';
import { TEXTO_SINODAL } from '../../comun/textos';
import { DatosGenerales, Docencia, PeriodoInforme, ResultadoCurso, SinodalExtraordinario } from '../../models/informe.model';
import { Pestanas } from '../pestanas/pestanas';

type CampoCurso = 'materia' | 'grupo' | 'inscritos' | 'aprobados' | 'justificacion';

/** Sección A (secA, courseCard y justBlock del prototipo v3). Emite la docencia completa en cada cambio. */
@Component({
  selector: 'sigd-inf-seccion-docencia',
  imports: [Pestanas],
  templateUrl: './seccion-docencia.html',
  styleUrl: './seccion-docencia.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionDocencia {
  private avisos = inject(AvisosService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  readonly docencia = input.required<Docencia>();
  readonly datos = input.required<DatosGenerales>();
  readonly periodo = input.required<PeriodoInforme>();
  readonly pestana = input(0);
  readonly cambio = output<Docencia>();
  readonly pestanaCambio = output<number>();

  protected readonly minimo = MIN_JUSTIFICACION;
  protected readonly opcionesSinodal = Object.entries(TEXTO_SINODAL) as [SinodalExtraordinario, string][];
  protected umbral = computed(() => this.periodo().umbral_reprobacion);
  protected apartados = computed<Apartado[]>(() => [
    { texto: 'Cursos impartidos y reprobación', cuenta: this.docencia().cursos.length || '' },
    { texto: 'Sinodal de examen extraordinario', cuenta: '' },
  ]);
  protected activa = computed(() => Math.min(this.pestana(), 1));

  // ── Cálculos de cada curso (los mismos de las reglas)
  protected reprobados = reprobados;
  protected pct = (c: ResultadoCurso) => porcentajeReprobacion(c);
  protected pctTexto = (c: ResultadoCurso) => textoPorcentaje(porcentajeReprobacion(c));
  protected requiere = (c: ResultadoCurso) => requiereJustificacion(c, this.umbral());
  /** Como el prototipo: el error se ve cuando ya hay materia y algún número. */
  protected error(c: ResultadoCurso): string {
    return (c.inscritos != null || c.aprobados != null) && c.materia.trim() ? errorCurso(c) : '';
  }

  protected escribir(i: number, campo: CampoCurso, ev: Event): void {
    const texto = (ev.target as HTMLInputElement).value;
    const valor = campo === 'inscritos' || campo === 'aprobados' ? aNumero(texto) : texto;
    const antes = this.docencia().cursos[i];
    const curso = { ...antes, [campo]: valor } as ResultadoCurso;
    this.emitir({ cursos: this.docencia().cursos.map((c, j) => (j === i ? curso : c)) });
    if (!this.requiere(antes) && this.requiere(curso)) {
      this.avisos.mostrar(`Se habilitó la justificación para ${curso.materia || 'el curso'} (${this.pctTexto(curso)} de reprobación).`);
    }
  }

  protected agregar(): void {
    this.emitir({ cursos: [...this.docencia().cursos, cursoNuevo()] });
    this.pestanaCambio.emit(0);
    afterNextRender(() => {
      const nombres = this.host.nativeElement.querySelectorAll<HTMLInputElement>('.crs .cn input');
      nombres[nombres.length - 1]?.focus();
    }, { injector: this.injector });
  }

  protected quitar(i: number): void {
    this.emitir({ cursos: this.docencia().cursos.filter((_, j) => j !== i) });
    this.avisos.mostrar('Curso quitado.');
  }

  protected sinodal(opcion: SinodalExtraordinario, ev: Event): void {
    const nuevo = alternarSinodal(this.docencia().sinodal, opcion);
    (ev.target as HTMLInputElement).checked = nuevo.includes(opcion);
    this.emitir({ sinodal: nuevo });
  }

  protected especificar(ev: Event): void {
    this.emitir({ sinodal_especificar: (ev.target as HTMLInputElement).value });
  }

  private emitir(cambio: Partial<Docencia>): void {
    this.cambio.emit({ ...this.docencia(), ...cambio });
  }
}
