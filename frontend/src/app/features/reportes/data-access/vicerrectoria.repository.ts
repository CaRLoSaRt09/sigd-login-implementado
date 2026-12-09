import { Observable } from 'rxjs';
import { DatosVicerrectoria } from '../models/vicerrectoria.model';

/** Contrato del repositorio de Vicerrectoría. El módulo solo conoce esta clase. */
export abstract class VicerrectoriaRepository {
  /** Todo lo que necesita el tablero: padrón, campus con carreras, periodos y métricas. */
  abstract cargar(): Observable<DatosVicerrectoria>;
}
