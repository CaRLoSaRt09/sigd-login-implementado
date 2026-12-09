import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, of, throwError } from 'rxjs';
import { API } from '../../../core/http/api';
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
import { InformeRepository } from './informe.repository';

/** API de Django (apps/informe). Endpoints propuestos en docs/INFORME_CONTRATO.md. */
@Injectable()
export class InformeHttpRepository extends InformeRepository {
  private http = inject(HttpClient);
  private base = `${API}/informe`;
  private informe = (id: string) => `${this.base}/informes/${id}`;

  panelDocente() {
    return this.http.get<PanelDocente>(`${this.base}/panel/docente/`);
  }
  panelJefatura() {
    return this.http.get<PanelJefatura>(`${this.base}/panel/jefatura/`);
  }
  catalogo(periodoId: string) {
    return this.http.get<CatalogoInforme>(`${this.base}/catalogo/`, { params: { periodo: periodoId } });
  }
  /** 404 = el docente aún no tiene informe del periodo activo. */
  actual() {
    return this.http.get<Informe>(`${this.base}/informes/actual/`).pipe(
      catchError((e: HttpErrorResponse) => (e.status === 404 ? of(null) : throwError(() => e))),
    );
  }
  obtener(id: string) {
    return this.http.get<Informe>(`${this.informe(id)}/`);
  }
  crear() {
    return this.http.post<Informe>(`${this.base}/informes/`, {});
  }
  eliminar(id: string) {
    return this.http.delete<void>(`${this.informe(id)}/`).pipe(map(() => undefined));
  }
  guardarDocencia(id: string, docencia: Docencia) {
    return this.http.put<Informe>(`${this.informe(id)}/docencia/`, docencia);
  }
  guardarSeccion(id: string, clave: ClaveSeccion, captura: CapturaSeccion) {
    return this.http.put<Informe>(`${this.informe(id)}/secciones/${clave}/`, captura);
  }
  confirmarSeccion(id: string, clave: ClaveSeccion) {
    return this.http.post<Informe>(`${this.informe(id)}/secciones/${clave}/confirmar/`, {});
  }
  marcarSinActividad(id: string, clave: ClaveSeccion) {
    return this.http.post<Informe>(`${this.informe(id)}/secciones/${clave}/sin-actividad/`, {});
  }
  subirEvidencia(id: string, archivo: File, registroId: string | null) {
    const datos = new FormData();
    datos.append('archivo', archivo);
    if (registroId) datos.append('registro_id', registroId);
    return this.http.post<Evidencia>(`${this.informe(id)}/evidencias/`, datos);
  }
  eliminarEvidencia(id: string, evidenciaId: string) {
    return this.http.delete<void>(`${this.informe(id)}/evidencias/${evidenciaId}/`).pipe(map(() => undefined));
  }
  enviar(id: string) {
    return this.http.post<Informe>(`${this.informe(id)}/enviar/`, {});
  }
  atenderObservaciones(id: string) {
    return this.http.post<Informe>(`${this.informe(id)}/observaciones/atender/`, {});
  }
  devolver(id: string, resultado: ResultadoDeRevision) {
    return this.http.post<Informe>(`${this.informe(id)}/devolver/`, resultado);
  }
  aprobar(id: string, resultado: ResultadoDeRevision) {
    return this.http.post<Informe>(`${this.informe(id)}/aprobar/`, resultado);
  }
}
