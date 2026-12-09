/** Semáforo de cumplimiento del plan de trabajo. */
export type EstadoCumplimiento = 'cumplido' | 'incompleto' | 'critico' | 'extraordinario';

/** Rol dentro del módulo (el prototipo los usa para ocultar pantallas o acciones). */
export type RolVicerrectoria = 'vicerrectoria' | 'rectoria' | 'secretaria' | 'representante';

export interface ActividadComprometida {
  nombre: string;
  cumplida: boolean;
}

export interface TrabajoInvestigacion {
  a: number;
  t: string;
  tipo: string;
  campus: string;
}

/** Un docente como lo pinta el tablero (los nombres de campo son los del prototipo). */
export interface DocenteVR {
  /** Número de empleado. */
  id: string;
  nombre: string;
  carrera: string;
  campus: string;
  semestre: string;
  planHoras: number;
  realHoras: number;
  estado: EstadoCumplimiento;
  perfilDeseable: boolean;
  actividadesDetalle: ActividadComprometida[];
  actividadesExtra?: string[];
  sni: boolean;
  sniNivel?: string;
  puntosAcreditados?: number;
  justificacion?: string;
  ingreso?: number;
  evalEst?: number;
  inv?: TrabajoInvestigacion[];
  distinciones?: number;
  /** Viene del SIGD (cuenta real); sus métricas siguen siendo de simulación hasta que existan Plan e Informe. */
  real?: boolean;
}

export interface DatosVicerrectoria {
  docentes: DocenteVR[];
  /** Campus → carreras que ofrece. */
  campus: Record<string, string[]>;
  /** Del más reciente al más antiguo; siempre al menos dos (para comparar contra el anterior). */
  periodos: string[];
  /** Evaluación estudiantil promedio por carrera (1 a 5). */
  evalCarrera: Record<string, number>;
  /** Aviso que se muestra junto a los filtros (de dónde salen los datos). */
  nota: string;
}

/** Respuesta de GET /api/reportes/padron/ (docs/REPORTES_CONTRATO.md). */
export interface PadronApi {
  docentes: {
    id: string;
    numero_empleado: string;
    nombre: string;
    correo: string;
    estado: 'activo' | 'sin_activar';
    roles: string[];
    campus: string | null;
    carrera: string | null;
    categoria: string | null;
    es_investigador: boolean;
    fecha_ingreso: string | null;
  }[];
  campus: { nombre: string; carreras: string[] }[];
  periodos: string[];
}

export interface OpcionesMotor {
  rol?: RolVicerrectoria;
}

export interface MotorVicerrectoria {
  mount(el: HTMLElement): void;
  navGo(seccion: string): void;
  /** Pantalla activa (el expediente de un docente cuenta como «busqueda»). */
  active(): string;
  reset(): void;
  setRolDebug(rol: RolVicerrectoria | null): void;
  rol(): RolVicerrectoria;
  onChange: (seccion: string) => void;
}
