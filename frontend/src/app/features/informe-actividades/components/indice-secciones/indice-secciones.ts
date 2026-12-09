import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ICONO_ESTADO, etiquetaSeccion } from '../../comun/editor';
import { estadoVisible } from '../../comun/reglas';
import { SECCIONES } from '../../comun/textos';
import { CLAVES_SECCION, ClaveSeccion, Informe } from '../../models/informe.model';

/**
 * Índice A–I del informe. En el prototipo v3 vive en el menú lateral del SIGD (idxItems); aquí se dibuja
 * dentro de la página con los estilos .xi del mismo prototipo, porque el menú lateral es del marco común.
 */
@Component({
  selector: 'sigd-inf-indice-secciones',
  templateUrl: './indice-secciones.html',
  styleUrl: './indice-secciones.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndiceSecciones {
  /** El informe con lo capturado en pantalla. */
  readonly informe = input.required<Informe>();
  readonly actual = input.required<ClaveSeccion>();
  /** Número junto a cada sección. Sin él: las observaciones no atendidas (editor). En la revisión: las nuevas. */
  readonly cuentas = input<Partial<Record<ClaveSeccion, number>> | null>(null);
  readonly elegir = output<ClaveSeccion>();

  protected items = computed(() => {
    const inf = this.informe();
    const cuentas = this.cuentas();
    return CLAVES_SECCION.map((k) => {
      const e = estadoVisible(inf, k);
      return {
        clave: k,
        nombre: `${k}. ${SECCIONES[k].nombre}`,
        etiqueta: etiquetaSeccion(inf, k),
        falta: e === 'FALTA_DATOS',
        observaciones: cuentas ? (cuentas[k] ?? 0) : inf.observaciones.filter((o) => !o.atendida_en && o.clave_seccion === k).length,
        ...ICONO_ESTADO[e],
      };
    });
  });
}
