import { Observable } from 'rxjs';
import { CatalogoInforme } from '../models/catalogo.model';
import {
  CapturaSeccion,
  ClaveSeccion,
  Docencia,
  Evidencia,
  Informe,
  PanelDocente,
  PanelJefatura,
  ResultadoDeRevision,
} from '../models/informe.model';

/**
 * Contrato del repositorio del Informe de Actividades (docs/INFORME_CONTRATO.md).
 * Las páginas solo conocen esta clase. Las operaciones que cambian el informe devuelven el `Informe`
 * completo. Los errores llegan como `HttpErrorResponse` con `error = {codigo, mensaje, detalle}`.
 */
export abstract class InformeRepository {
  // ── Paneles
  /** Periodo activo y «Mis informes» del docente de la sesión. */
  abstract panelDocente(): Observable<PanelDocente>;
  /** Informes por revisar y revisados recientemente (Jefatura). */
  abstract panelJefatura(): Observable<PanelJefatura>;

  // ── Catálogo
  abstract catalogo(periodoId: string): Observable<CatalogoInforme>;

  // ── Informe del docente
  /** Informe del periodo activo del docente de la sesión, o `null` si aún no lo crea. */
  abstract actual(): Observable<Informe | null>;
  abstract obtener(id: string): Observable<Informe>;
  /** Crea el borrador del periodo activo. Uno por docente y periodo. */
  abstract crear(): Observable<Informe>;
  /** Solo un borrador. */
  abstract eliminar(id: string): Observable<void>;

  // ── Captura
  abstract guardarDocencia(id: string, docencia: Docencia): Observable<Informe>;
  /** Guarda lo capturado de una sección B–I sin validar («Guardar borrador»). */
  abstract guardarSeccion(id: string, clave: ClaveSeccion, captura: CapturaSeccion): Observable<Informe>;
  /** Valida y marca la sección como CONFIRMADA («Guardar sección»). */
  abstract confirmarSeccion(id: string, clave: ClaveSeccion): Observable<Informe>;
  abstract marcarSinActividad(id: string, clave: ClaveSeccion): Observable<Informe>;
  /** Solo PDF de hasta 5 MB. */
  abstract subirEvidencia(id: string, archivo: File, registroId: string | null): Observable<Evidencia>;
  abstract eliminarEvidencia(id: string, evidenciaId: string): Observable<void>;

  // ── Flujo
  /** BORRADOR/DEVUELTO → ENVIADO. Falla si queda una sección pendiente (`detalle.seccion`). */
  abstract enviar(id: string): Observable<Informe>;
  abstract atenderObservaciones(id: string): Observable<Informe>;
  /** Jefatura: ENVIADO → DEVUELTO. Requiere al menos una observación. */
  abstract devolver(id: string, resultado: ResultadoDeRevision): Observable<Informe>;
  /** Jefatura: ENVIADO → APROBADO. */
  abstract aprobar(id: string, resultado: ResultadoDeRevision): Observable<Informe>;
}
