import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { API } from '../../../core/http/api';
import { PadronApi } from '../models/vicerrectoria.model';
import { datosDesdePadron } from './simulacion';
import { VicerrectoriaRepository } from './vicerrectoria.repository';

/**
 * Datos mixtos: el padrón (docentes, campus, carreras y periodos) sale de Django;
 * horas del plan, cumplimiento, reprobación, SNII y evaluación se simulan (simulacion.ts)
 * hasta que Plan de Trabajo e Informe de Actividades guarden esa información.
 */
@Injectable()
export class VicerrectoriaHttpRepository extends VicerrectoriaRepository {
  private http = inject(HttpClient);
  private url = `${API}/reportes/padron/`;

  cargar() {
    return this.http.get<PadronApi>(this.url).pipe(map(datosDesdePadron));
  }
}
