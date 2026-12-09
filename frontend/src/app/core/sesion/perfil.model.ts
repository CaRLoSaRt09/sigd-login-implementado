import { ModuloId } from '../modulos/modulo.model';

/** Respuesta de GET /api/identidad/sesion/ (apps/identidad/servicios.py · PerfilSesion). */
export interface Perfil {
  id: string;
  nombre: string;
  correo: string;
  numero_empleado: string;
  roles: string[];
  modulos: ModuloId[];
}

/** Iniciar sesión: correo institucional y contraseña (docs/LOGIN_CONTRATO.md). Sin código. */
export interface CredencialesAcceso {
  correo: string;
  password: string;
}

/** Código enviado al correo para activar la cuenta o recuperar la contraseña. */
export interface Desafio {
  desafio_id: string;
  proposito: 'RECUPERACION' | 'ACTIVACION';
  correo_enmascarado: string;
  expira_en: string; // ISO 8601
  intentos_restantes: number;
  reenviar_desde: string; // ISO 8601
  reenvios_restantes: number;
  /** Solo lo llena el repositorio en memoria (modo demostración). */
  codigo_demo?: string;
}

/** Cuerpo de error uniforme del backend. */
export interface ErrorAcceso {
  codigo:
    | 'credenciales'
    | 'desafio_invalido'
    | 'codigo_incorrecto'
    | 'codigo_expirado'
    | 'intentos_agotados'
    | 'reenvio_no_permitido'
    | 'contrasena_invalida'
    | string;
  mensaje: string;
  detalle?: { intentos_restantes?: number; segundos?: number; mensajes?: string[] };
}
