import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, concat, last, switchMap, tap } from 'rxjs';
import { EstadoPill } from '../../components/estado-pill/estado-pill';
import { IndiceSecciones } from '../../components/indice-secciones/indice-secciones';
import { ObservacionesLaterales } from '../../components/observaciones-laterales/observaciones-laterales';
import { SeccionDocencia } from '../../components/seccion-docencia/seccion-docencia';
import { ArticuloAgregado, CapturaB, ProyectoAgregado, SeccionInvestigacion } from '../../components/seccion-investigacion/seccion-investigacion';
import { SeccionRegistros } from '../../components/seccion-registros/seccion-registros';
import { AvisosService } from '../../comun/avisos';
import { etiquetaSeccion, registroNuevo, seccionInicial, textoFinanciamiento, vecinas } from '../../comun/editor';
import { leerErrorInforme } from '../../comun/errores';
import { fechaHora } from '../../comun/fechas';
import { avance, editable } from '../../comun/reglas';
import { SECCIONES } from '../../comun/textos';
import { InformeRepository } from '../../data-access/informe.repository';
import { ACTIVIDAD_ARTICULO, ACTIVIDAD_PROYECTO, CatalogoInforme } from '../../models/catalogo.model';
import { CLAVES_SECCION, ClaveSeccion, Docencia, Informe, Proyecto, RegistroActividad } from '../../models/informe.model';

/**
 * «Mi informe»: editor de las secciones A–I (editor, sec y obAside del prototipo v3). Solo DOCENTE.
 * Lo capturado vive en pantalla hasta «Guardar borrador» o «Guardar sección»; el progreso y el índice
 * ya lo toman en cuenta. Sin encapsulación (limitado a .inf-mod) para dar a sus hijos los estilos de campos.
 */
@Component({
  selector: 'sigd-inf-mi-informe',
  imports: [EstadoPill, IndiceSecciones, ObservacionesLaterales, SeccionDocencia, SeccionInvestigacion, SeccionRegistros],
  templateUrl: './mi-informe.page.html',
  styleUrl: './mi-informe.page.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MiInformePage {
  private repo = inject(InformeRepository);
  private avisos = inject(AvisosService);
  private router = inject(Router);
  private investigacion = viewChild(SeccionInvestigacion);

  protected cargando = signal(true);
  protected periodoActivo = signal('');
  protected informe = signal<Informe | null>(null);
  protected catalogo = signal<CatalogoInforme | null>(null);
  // Lo capturado en pantalla (sin guardar todavía).
  protected docencia = signal<Docencia>({ cursos: [], sinodal: ['NO_APLICA'], sinodal_especificar: '' });
  protected registros = signal<RegistroActividad[]>([]);
  protected proyectos = signal<Proyecto[]>([]);
  private sucias = new Set<ClaveSeccion>();

  protected actual = signal<ClaveSeccion>('A');
  private pestanas = signal<Partial<Record<ClaveSeccion, number>>>({});

  /** El informe con lo capturado en pantalla: de aquí salen progreso, índice y etiquetas. */
  protected vista = computed<Informe | null>(() => {
    const i = this.informe();
    return i && { ...i, docencia: this.docencia(), registros: this.registros(), proyectos: this.proyectos() };
  });
  protected bloqueado = computed(() => { const i = this.informe(); return !!i && !editable(i.estado); });
  protected hechas = computed(() => { const v = this.vista(); return v ? avance(v) : 0; });
  protected porcentaje = computed(() => Math.round((this.hechas() / 9) * 100));
  protected modificado = computed(() => fechaHora(this.informe()?.actualizado_en ?? null));
  protected pendientes = computed(() => this.informe()?.observaciones.filter((o) => !o.atendida_en) ?? []);
  protected seccion = computed(() => SECCIONES[this.actual()]);
  protected posicion = computed(() => CLAVES_SECCION.indexOf(this.actual()) + 1);
  protected etiqueta = computed(() => { const v = this.vista(); return v ? etiquetaSeccion(v, this.actual()) : ''; });
  protected rubro = computed(() => this.catalogo()?.rubros.find((r) => r.clave === this.actual()) ?? null);
  protected registrosDe = computed(() => this.registros().filter((r) => r.clave_seccion === this.actual()));
  protected pestana = computed(() => this.pestanas()[this.actual()] ?? 0);
  protected pager = computed(() => {
    const v = vecinas(this.actual());
    const it = (k: ClaveSeccion | null) => k && { clave: k, texto: `${k}. ${SECCIONES[k].nombre}` };
    return { anterior: it(v.anterior), siguiente: it(v.siguiente) };
  });

  constructor() {
    this.cargar();
  }

  private cargar(): void {
    this.repo.actual().subscribe({
      next: (inf) => {
        this.cargando.set(false);
        if (!inf) {
          this.informe.set(null);
          this.repo.panelDocente().subscribe((p) => this.periodoActivo.set(p.periodo_activo.clave));
          return;
        }
        this.aplicar(inf);
        this.actual.set(seccionInicial(inf));
        this.repo.catalogo(inf.periodo_id).subscribe((c) => this.catalogo.set(c));
      },
      error: (e) => { this.cargando.set(false); this.error(e); },
    });
  }

  /** Toma lo guardado como nuevo punto de partida de la captura. */
  private aplicar(inf: Informe): void {
    this.informe.set(inf);
    this.docencia.set(inf.docencia);
    this.registros.set(inf.registros);
    this.proyectos.set(inf.proyectos);
    this.sucias.clear();
  }

  /** Igual que `aplicar`, pero solo para B: lo capturado en otras secciones se conserva. */
  private aplicarB(inf: Informe): void {
    this.informe.set(inf);
    this.registros.update((todos) => [...todos.filter((r) => r.clave_seccion !== 'B'), ...inf.registros.filter((r) => r.clave_seccion === 'B')]);
    this.proyectos.set(inf.proyectos);
    this.sucias.delete('B');
  }

  private error(e: unknown): void {
    this.avisos.mostrar(leerErrorInforme(e).mensaje);
  }

  private get id(): string {
    return this.informe()!.id;
  }

  // ─────────────────────────────────────────── Navegación

  protected irA(k: ClaveSeccion): void {
    this.actual.set(k);
  }

  protected cambioPestana(n: number): void {
    this.pestanas.update((p) => ({ ...p, [this.actual()]: n }));
  }

  protected volver(): void {
    this.router.navigate(['/informe/panel']);
  }

  protected vistaPrevia(): void {
    this.router.navigate(['/informe/mi-informe/vista-previa']);
  }

  // ─────────────────────────────────────────── Captura en pantalla

  protected cambioDocencia(d: Docencia): void {
    this.docencia.set(d);
    this.sucias.add('A');
  }

  protected cambioRegistros(k: ClaveSeccion, regs: RegistroActividad[]): void {
    this.registros.update((todos) => [...todos.filter((r) => r.clave_seccion !== k), ...regs]);
    this.sucias.add(k);
  }

  protected cambioB(c: CapturaB): void {
    this.cambioRegistros('B', c.registros);
    this.proyectos.set(c.proyectos);
  }

  // ─────────────────────────────────────────── Guardar

  /** Guarda la sección actual y las que tengan cambios; responde con el informe del último guardado. */
  private guardarCambios(): Observable<Informe> {
    const claves = CLAVES_SECCION.filter((k) => k === this.actual() || this.sucias.has(k));
    return concat(...claves.map((k) => this.guardarUna(k))).pipe(last());
  }

  private guardarUna(k: ClaveSeccion): Observable<Informe> {
    if (k === 'A') return this.repo.guardarDocencia(this.id, this.docencia());
    const registros = this.registros().filter((r) => r.clave_seccion === k);
    return this.repo.guardarSeccion(this.id, k, k === 'B' ? { registros, proyectos: this.proyectos() } : { registros });
  }

  protected guardarBorrador(): void {
    this.guardarCambios().subscribe({
      next: (inf) => { this.aplicar(inf); this.avisos.mostrar('Borrador guardado. Puedes continuar después.'); },
      error: (e) => this.error(e),
    });
  }

  /** Guarda y confirma la sección; si una regla lo impide, el repositorio responde con el mensaje. */
  protected guardarSeccion(): void {
    const k = this.actual();
    const pendiente = k === 'B' ? this.investigacion()?.pendienteSinAgregar() : null;
    if (pendiente) { this.avisos.mostrar(pendiente); return; }
    this.guardarCambios().pipe(
      tap((inf) => this.aplicar(inf)),
      switchMap(() => this.repo.confirmarSeccion(this.id, k)),
    ).subscribe({
      next: (inf) => { this.aplicar(inf); this.avisos.mostrar(k === 'A' ? 'Sección Docencia guardada.' : 'Sección guardada.'); },
      error: (e) => this.error(e),
    });
  }

  protected sinActividad(): void {
    this.repo.marcarSinActividad(this.id, this.actual()).subscribe({
      next: (inf) => { this.informe.set(inf); this.avisos.mostrar('Sección marcada como «Sin actividad que reportar».'); },
      error: (e) => this.error(e),
    });
  }

  protected atender(): void {
    this.repo.atenderObservaciones(this.id).subscribe({
      next: (inf) => { this.informe.set(inf); this.avisos.mostrar('Observaciones marcadas como atendidas. Corrige y vuelve a enviar tu informe.'); },
      error: (e) => this.error(e),
    });
  }

  /** El proyecto se guarda primero para tener su id; luego su registro de B.PROYECTO lo referencia. */
  protected agregarProyecto(e: ProyectoAgregado): void {
    const antes = new Set(this.proyectos().map((p) => p.id));
    const nuevo: Proyecto = { id: '', ...e.proyecto, financiamiento: textoFinanciamiento(e.valores) };
    const deB = (inf: Informe) => inf.registros.filter((r) => r.clave_seccion === 'B');
    this.repo.guardarSeccion(this.id, 'B', { registros: this.registrosDe(), proyectos: [...this.proyectos(), nuevo] }).pipe(
      switchMap((inf) => {
        const p = inf.proyectos.find((x) => !antes.has(x.id))!;
        const registro = { ...registroNuevo('B', ACTIVIDAD_PROYECTO, e.valores), proyecto_id: p.id };
        return this.repo.guardarSeccion(this.id, 'B', { registros: [...deB(inf), registro], proyectos: inf.proyectos });
      }),
    ).subscribe({
      next: (inf) => { this.aplicarB(inf); e.hecho(); this.avisos.mostrar('Proyecto agregado.'); },
      error: (err) => this.error(err),
    });
  }

  protected agregarArticulo(e: ArticuloAgregado): void {
    const registros = [...this.registrosDe(), registroNuevo('B', ACTIVIDAD_ARTICULO, e.valores)];
    this.repo.guardarSeccion(this.id, 'B', { registros, proyectos: this.proyectos() }).subscribe({
      next: (inf) => { this.aplicarB(inf); e.hecho(); this.avisos.mostrar('Artículo agregado.'); },
      error: (err) => this.error(err),
    });
  }

  protected nuevo(): void {
    this.repo.crear().subscribe({
      next: (inf) => { this.avisos.mostrar(`Informe ${inf.periodo.clave} creado como borrador.`); this.cargar(); },
      error: (e) => this.error(e),
    });
  }

  // ─────────────────────────────────────────── Etapas siguientes

  protected enviar(): void {
    this.avisos.pendiente(2);
  }

  protected descargarPdf(): void {
    this.avisos.pendiente(4);
  }
}
