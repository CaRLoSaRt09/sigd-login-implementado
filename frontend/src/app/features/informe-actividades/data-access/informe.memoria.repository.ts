import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, of, throwError } from 'rxjs';
import { Perfil } from '../../../core/sesion/perfil.model';
import { SesionService } from '../../../core/sesion/sesion.service';
import { editable, errorConfirmarSeccion, errorDocencia, errorEnvio, errorEvidencia } from '../comun/reglas';
import { CatalogoInforme } from '../models/catalogo.model';
import {
  CapturaSeccion,
  ClaveSeccion,
  DatosGenerales,
  Docencia,
  Evidencia,
  Informe,
  PanelDocente,
  PanelJefatura,
  ResultadoDeRevision,
  ResumenRevision,
} from '../models/informe.model';
import { CATALOGO_MEMORIA } from './catalogo.memoria';
import { AlmacenInforme, DOCENTES_DEMO, PERIODO_ACTIVO, datosIniciales, informeVacio } from './informe.memoria.datos';
import { InformeRepository } from './informe.repository';

/** Tipo de evidencia por defecto (evidence.type_id es obligatorio y el Informe no lo elige). */
export const TIPO_EVIDENCIA_PDF = 'ev-tipo-pdf';

const copia = <T>(x: T): T => (x === undefined ? x : (JSON.parse(JSON.stringify(x)) as T));

/** Más reciente primero. Compara instantes (las fechas pueden traer distinta zona horaria). */
const recientes = (a: string | null, b: string | null) => (b ? Date.parse(b) : 0) - (a ? Date.parse(a) : 0);

function fallo(status: number, codigo: string, mensaje: string, detalle: Record<string, unknown> = {}): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: { codigo, mensaje, detalle } }));
}

/** Error de regla dentro de una operación; `ejecutar` lo convierte en respuesta 4xx. */
class Rechazo {
  constructor(readonly status: number, readonly codigo: string, readonly mensaje: string, readonly detalle: Record<string, unknown> = {}) {}
}
const regla = (mensaje: string, detalle: Record<string, unknown> = {}) => new Rechazo(422, 'regla_negocio', mensaje, detalle);

/**
 * Repositorio del Informe para `npm run start:demo` y las pruebas. Replica las reglas que tendrá el backend.
 * Los datos viven mientras la app esté abierta: se puede entrar como Ana, enviar, salir y revisar como Luis.
 * Al recargar la página vuelven a los datos de ejemplo.
 */
@Injectable()
export class InformeMemoriaRepository extends InformeRepository {
  private sesion = inject(SesionService);
  private datos: AlmacenInforme = datosIniciales();
  private siguiente = 1;
  /** Se puede fijar en pruebas. */
  ahora = (): string => new Date().toISOString();

  // ─────────────────────────────────────────── Paneles

  panelDocente() {
    return this.ejecutar(() => {
      const yo = this.docente();
      const informes = this.datos.informes
        .filter((i) => i.docente_id === yo.docente_id)
        .sort((a, b) => b.periodo.clave.localeCompare(a.periodo.clave))
        .map((i) => ({
          id: i.id,
          periodo_clave: i.periodo.clave,
          estado: i.estado,
          enviado_en: i.enviado_en,
          aprobado_en: i.aprobado_en,
          editable: i.periodo_id === PERIODO_ACTIVO.id && editable(i.estado),
        }));
      return { periodo_activo: { ...PERIODO_ACTIVO }, informes } satisfies PanelDocente;
    });
  }

  panelJefatura() {
    return this.ejecutar(() => {
      const yo = this.jefe();
      const ajenos = this.datos.informes.filter((i) => i.docente_id !== this.docenteIdDe(yo));
      const pendientes = ajenos
        .filter((i) => i.estado === 'ENVIADO')
        .sort((a, b) => recientes(a.enviado_en, b.enviado_en))
        .map((i) => this.resumenRevision(i));
      const revisados = ajenos
        .filter((i) => i.periodo_id === PERIODO_ACTIVO.id && (i.estado === 'APROBADO' || i.estado === 'DEVUELTO'))
        .map((i) => this.resumenRevision(i))
        .filter((r) => r.revisado_en)
        .sort((a, b) => recientes(a.revisado_en, b.revisado_en));
      return { pendientes, revisados } satisfies PanelJefatura;
    });
  }

  // ─────────────────────────────────────────── Catálogo

  /** En memoria hay un solo catálogo (el del periodo activo), sin importar el periodo pedido. */
  catalogo(_periodoId: string): Observable<CatalogoInforme> {
    return of(copia(CATALOGO_MEMORIA));
  }

  // ─────────────────────────────────────────── Informe del docente

  actual() {
    return this.ejecutar(() => this.delPeriodoActivo(this.docente().docente_id) ?? null);
  }

  obtener(id: string) {
    return this.ejecutar(() => {
      const perfil = this.perfil();
      const inf = this.buscar(id);
      const propio = inf.docente_id === this.docenteIdDe(perfil);
      if (!propio && !perfil.roles.includes('JEFE_CARRERA')) throw new Rechazo(403, 'sin_permiso', 'No tienes permiso para ver este informe.');
      return inf;
    });
  }

  crear() {
    return this.ejecutar(() => {
      const yo = this.docente();
      if (this.delPeriodoActivo(yo.docente_id)) throw regla(`Ya tienes un informe activo para ${PERIODO_ACTIVO.clave}.`);
      const inf = informeVacio(this.nuevoId('inf'), yo, this.ahora());
      this.datos.informes.push(inf);
      return inf;
    });
  }

  eliminar(id: string) {
    return this.ejecutar(() => {
      const inf = this.propio(id);
      if (inf.estado !== 'BORRADOR') throw regla('Solo se puede eliminar un informe en borrador.');
      this.datos.informes = this.datos.informes.filter((i) => i !== inf);
      return undefined;
    });
  }

  // ─────────────────────────────────────────── Captura

  guardarDocencia(id: string, docencia: Docencia) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      inf.docencia = copia(docencia);
      inf.docencia.cursos.forEach((c) => (c.id ||= this.nuevoId('cur')));
      return this.tocar(inf, 'A');
    });
  }

  guardarSeccion(id: string, clave: ClaveSeccion, captura: CapturaSeccion) {
    return this.ejecutar(() => {
      if (clave === 'A') throw regla('La sección A se guarda con «guardarDocencia».', { seccion: clave });
      const inf = this.editable(id);
      const nuevos = copia(captura.registros).map((r) => ({ ...r, id: r.id || this.nuevoId('reg'), clave_seccion: clave, minutos_semanales: r.minutos_semanales ?? 0 }));
      inf.registros = [...inf.registros.filter((r) => r.clave_seccion !== clave), ...nuevos];
      if (captura.proyectos) inf.proyectos = copia(captura.proyectos).map((p) => ({ ...p, id: p.id || this.nuevoId('pro') }));
      // Las evidencias de registros que ya no existen se quitan con ellos.
      const vivos = new Set(inf.registros.map((r) => r.id));
      inf.evidencias = inf.evidencias.filter((e) => !e.registro_id || vivos.has(e.registro_id));
      return this.tocar(inf, clave);
    });
  }

  confirmarSeccion(id: string, clave: ClaveSeccion) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      const error = errorConfirmarSeccion(inf, clave);
      if (error) {
        const curso = clave === 'A' ? errorDocencia(inf.docencia, inf.periodo.umbral_reprobacion)?.curso : undefined;
        throw regla(error, curso == null ? { seccion: clave } : { seccion: clave, curso });
      }
      return this.marcar(inf, clave, 'CONFIRMADA');
    });
  }

  marcarSinActividad(id: string, clave: ClaveSeccion) {
    return this.ejecutar(() => this.marcar(this.editable(id), clave, 'SIN_ACTIVIDAD'));
  }

  subirEvidencia(id: string, archivo: File, registroId: string | null) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      const error = errorEvidencia(archivo);
      if (error) throw regla(error, { campo: 'archivo' });
      if (registroId && !inf.registros.some((r) => r.id === registroId)) throw new Rechazo(404, 'no_encontrado', 'No existe el registro de la evidencia.');
      const ev: Evidencia = {
        id: this.nuevoId('evi'), registro_id: registroId, tipo_id: TIPO_EVIDENCIA_PDF,
        nombre_archivo: archivo.name, tipo_mime: archivo.type, bytes: archivo.size, subido_en: this.ahora(),
      };
      inf.evidencias.push(ev);
      inf.actualizado_en = ev.subido_en;
      return ev;
    });
  }

  eliminarEvidencia(id: string, evidenciaId: string) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      if (!inf.evidencias.some((e) => e.id === evidenciaId)) throw new Rechazo(404, 'no_encontrado', 'No existe la evidencia.');
      inf.evidencias = inf.evidencias.filter((e) => e.id !== evidenciaId);
      return undefined;
    });
  }

  // ─────────────────────────────────────────── Flujo

  enviar(id: string) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      const error = errorEnvio(inf);
      if (error) throw regla(error.mensaje, { seccion: error.seccion });
      const t = this.ahora();
      inf.estado = 'ENVIADO';
      inf.enviado_en = t;
      inf.actualizado_en = t;
      inf.version += 1;
      // Como el prototipo (confS): al enviar, las observaciones anteriores quedan atendidas.
      inf.observaciones.forEach((o) => (o.atendida_en ??= t));
      return inf;
    });
  }

  atenderObservaciones(id: string) {
    return this.ejecutar(() => {
      const inf = this.editable(id);
      const t = this.ahora();
      inf.observaciones.forEach((o) => (o.atendida_en ??= t));
      inf.actualizado_en = t;
      return inf;
    });
  }

  devolver(id: string, resultado: ResultadoDeRevision) {
    return this.ejecutar(() => {
      const observaciones = resultado.observaciones.filter((o) => o.texto.trim());
      if (!observaciones.length) throw regla('Agrega al menos una observación para devolver el informe.');
      return this.revisar(id, 'DEVUELTO', resultado.comentario, observaciones);
    });
  }

  aprobar(id: string, resultado: ResultadoDeRevision) {
    return this.ejecutar(() =>
      this.revisar(id, 'APROBADO', resultado.comentario, resultado.observaciones.filter((o) => o.texto.trim())),
    );
  }

  // ─────────────────────────────────────────── Ayudantes

  /** Corre la operación al suscribirse; los `Rechazo` salen como HttpErrorResponse y el resultado como copia. */
  private ejecutar<T>(fn: () => T): Observable<T> {
    return defer(() => {
      try {
        return of(copia(fn()));
      } catch (e) {
        if (e instanceof Rechazo) return fallo(e.status, e.codigo, e.mensaje, e.detalle);
        throw e;
      }
    });
  }

  private perfil(): Perfil {
    const p = this.sesion.perfil();
    if (!p) throw new Rechazo(401, 'sin_sesion', 'Inicia sesión para continuar.');
    return p;
  }

  private docenteIdDe(p: Perfil): string {
    return DOCENTES_DEMO[p.numero_empleado]?.docente_id ?? `doc-${p.numero_empleado}`;
  }

  /** Docente de la sesión (y sus datos generales, que en el sistema vienen de Administración). */
  private docente(): { docente_id: string; datos: DatosGenerales } {
    const p = this.perfil();
    if (!p.roles.includes('DOCENTE')) throw new Rechazo(403, 'sin_permiso', 'Esta acción es solo para docentes.');
    return DOCENTES_DEMO[p.numero_empleado] ?? {
      docente_id: this.docenteIdDe(p),
      datos: { nombre: p.nombre, categoria: '', carrera: '', numero_empleado: p.numero_empleado, campus: '' },
    };
  }

  private jefe(): Perfil {
    const p = this.perfil();
    if (!p.roles.includes('JEFE_CARRERA')) throw new Rechazo(403, 'sin_permiso', 'Esta acción es solo para Jefatura de carrera.');
    return p;
  }

  private buscar(id: string): Informe {
    const inf = this.datos.informes.find((i) => i.id === id);
    if (!inf) throw new Rechazo(404, 'no_encontrado', 'No existe el informe.');
    return inf;
  }

  private propio(id: string): Informe {
    const inf = this.buscar(id);
    if (inf.docente_id !== this.docente().docente_id) throw new Rechazo(403, 'sin_permiso', 'Solo el docente puede modificar su informe.');
    return inf;
  }

  /** Solo el del periodo activo, y no en ENVIADO ni APROBADO. */
  private editable(id: string): Informe {
    const inf = this.propio(id);
    if (inf.periodo_id !== PERIODO_ACTIVO.id) throw regla(`Periodo cerrado: solo se edita el periodo activo (${PERIODO_ACTIVO.clave}).`);
    if (!editable(inf.estado)) throw regla('El informe está bloqueado: ya se envió a revisión o está aprobado.');
    return inf;
  }

  private delPeriodoActivo(docenteId: string): Informe | undefined {
    return this.datos.informes.find((i) => i.docente_id === docenteId && i.periodo_id === PERIODO_ACTIVO.id);
  }

  private tocar(inf: Informe, clave: ClaveSeccion): Informe {
    inf.actualizado_en = this.ahora();
    inf.seccion_actual = clave;
    return inf;
  }

  private marcar(inf: Informe, clave: ClaveSeccion, estado: 'CONFIRMADA' | 'SIN_ACTIVIDAD'): Informe {
    const s = inf.secciones.find((x) => x.clave === clave);
    if (!s) throw new Rechazo(404, 'no_encontrado', 'No existe la sección.');
    s.estado = estado;
    s.confirmada_en = this.ahora();
    return this.tocar(inf, clave);
  }

  private revisar(id: string, resultado: 'APROBADO' | 'DEVUELTO', comentario: string, observaciones: ResultadoDeRevision['observaciones']): Informe {
    const yo = this.jefe();
    const inf = this.buscar(id);
    if (inf.docente_id === this.docenteIdDe(yo)) throw new Rechazo(403, 'sin_permiso', 'No puedes revisar tu propio informe.');
    if (inf.estado !== 'ENVIADO') throw regla('El informe no está en revisión.');
    const t = this.ahora();
    const revision = { id: this.nuevoId('rev'), informe_id: inf.id, revisor_id: yo.id, resultado, comentario, fecha: t };
    this.datos.revisiones.push(revision);
    inf.observaciones.push(
      ...observaciones.map((o) => ({
        id: this.nuevoId('obs'), revision_id: revision.id, clave_seccion: o.clave_seccion, registro_id: null, texto: o.texto.trim(), atendida_en: null,
      })),
    );
    inf.estado = resultado;
    inf.revision += 1;
    inf.actualizado_en = t;
    if (resultado === 'APROBADO') inf.aprobado_en = t;
    return inf;
  }

  private resumenRevision(i: Informe): ResumenRevision {
    const ultima = this.datos.revisiones
      .filter((r) => r.informe_id === i.id)
      .sort((a, b) => recientes(a.fecha, b.fecha))[0];
    return {
      id: i.id,
      docente_nombre: i.datos_generales.nombre,
      periodo_clave: i.periodo.clave,
      estado: i.estado,
      enviado_en: i.enviado_en,
      revisado_en: i.estado === 'ENVIADO' ? null : (ultima?.fecha ?? i.aprobado_en),
    };
  }

  private nuevoId(prefijo: string): string {
    return `${prefijo}-m${this.siguiente++}`;
  }
}
