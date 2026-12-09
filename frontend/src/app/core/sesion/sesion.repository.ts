import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of, throwError } from 'rxjs';
import { reglasQueFaltan } from './reglas-contrasena';
import { API } from '../http/api';
import { CredencialesAcceso, Desafio, ErrorAcceso, Perfil } from './perfil.model';

/**
 * Contrato de la sesión, el acceso por correo y los códigos de activación y recuperación (docs/LOGIN_CONTRATO.md).
 * El servicio y las pantallas dependen de esta clase, no de las implementaciones.
 * Los errores llegan como `HttpErrorResponse` con `error = {codigo, mensaje, detalle}`.
 */
export abstract class SesionRepository {
  /** Perfil de la sesión abierta (cookie) o `null`. */
  abstract actual(): Observable<Perfil | null>;
  /** Correo + contraseña correctos → sesión iniciada y perfil. Sin código. */
  abstract iniciarAcceso(c: CredencialesAcceso): Observable<Perfil>;
  /** Código nuevo para el desafío (de activación o de recuperación, según `desafio.proposito`). */
  abstract reenviarCodigo(desafio: Desafio): Observable<Desafio>;
  /** Responde igual exista o no la cuenta. */
  abstract solicitarRecuperacion(correo: string): Observable<Desafio>;
  abstract restablecerContrasena(desafioId: string, codigo: string, passwordNueva: string): Observable<void>;
  /** Activar cuenta, paso 1: correo → desafío (el código llega al correo). Responde igual exista o no la cuenta. */
  abstract solicitarActivacion(correo: string): Observable<Desafio>;
  /** Activar cuenta, paso 2: código + contraseña nueva. No inicia sesión. */
  abstract activarCuenta(desafioId: string, codigo: string, password: string): Observable<void>;
  abstract cerrar(): Observable<void>;
}

// ─────────────────────────────────────────────────────────────── HTTP (Django)

@Injectable()
export class SesionHttpRepository extends SesionRepository {
  private http = inject(HttpClient);
  private base = `${API}/identidad`;

  actual() {
    return this.http
      .get<Perfil | null>(`${this.base}/sesion/`, { observe: 'response' })
      .pipe(map((r) => (r.status === 204 ? null : r.body)));
  }
  iniciarAcceso(c: CredencialesAcceso) {
    return this.http.post<Perfil>(`${this.base}/acceso/`, { correo: c.correo.trim(), password: c.password });
  }
  reenviarCodigo(desafio: Desafio) {
    const ruta = desafio.proposito === 'ACTIVACION' ? 'activacion' : 'recuperacion';
    return this.http.post<Desafio>(`${this.base}/${ruta}/reenviar/`, { desafio_id: desafio.desafio_id });
  }
  solicitarRecuperacion(correo: string) {
    return this.http.post<Desafio>(`${this.base}/recuperacion/`, { correo: correo.trim() });
  }
  restablecerContrasena(desafioId: string, codigo: string, passwordNueva: string) {
    return this.http
      .post<void>(`${this.base}/recuperacion/restablecer/`, { desafio_id: desafioId, codigo: codigo.trim(), password_nueva: passwordNueva })
      .pipe(map(() => undefined));
  }
  solicitarActivacion(correo: string) {
    return this.http.post<Desafio>(`${this.base}/activacion/`, { correo: correo.trim() });
  }
  activarCuenta(desafioId: string, codigo: string, password: string) {
    return this.http
      .post<void>(`${this.base}/activacion/activar/`, { desafio_id: desafioId, codigo: codigo.trim(), password })
      .pipe(map(() => undefined));
  }
  cerrar() {
    return this.http.delete<void>(`${this.base}/sesion/`);
  }
}

// ─────────────────────────────────────────────── Memoria (npm run start:demo)

/** Contraseña de todas las cuentas demo (las ya activadas) y código fijo del modo demostración. */
export const PASSWORD_DEMO = 'Unistmo#2026';
export const CODIGO_DEMO = '246810';

const MINUTO = 60_000;
const DURACION_CODIGO = 5 * MINUTO;
const INTENTOS_MAXIMOS = 3;
/** Se puede pedir otro código justo cuando vence el anterior (igual que el backend). */
const ESPERA_REENVIO = DURACION_CODIGO;
const REENVIOS_MAXIMOS = 3;

/** Cuentas sintéticas del prototipo v17 (contraseña Unistmo#2026). Solo para `start:demo`. Se entra por correo. */
const DEMO: Perfil[] = [
  { id: 'u209', nombre: 'Ana Ramírez', correo: 'ana.ramirez@unistmo.example', numero_empleado: '209', roles: ['DOCENTE'], modulos: ['plan', 'informe'] },
  { id: 'u118', nombre: 'Luis López', correo: 'luis.lopez@unistmo.example', numero_empleado: '118', roles: ['DOCENTE', 'JEFE_CARRERA'], modulos: ['plan', 'informe'] },
  { id: 'u100', nombre: 'Vicerrectoría', correo: 'vicerrectoria@unistmo.example', numero_empleado: '100', roles: ['VICERRECTORIA'], modulos: ['reportes'] },
  { id: 'u001', nombre: 'Carlos Mendoza', correo: 'administracion@unistmo.example', numero_empleado: '001', roles: ['ADMINISTRADOR'], modulos: ['admin'] },
  { id: 'u000', nombre: 'Coordinación SIGD', correo: 'coordinacion.sigd@unistmo.example', numero_empleado: '000', roles: ['ADMINISTRADOR', 'JEFE_CARRERA'], modulos: ['admin', 'plan', 'informe'] },
  // Dada de alta pero sin contraseña: sirve para probar «Activar cuenta».
  { id: 'u301', nombre: 'Diana Cruz', correo: 'diana.cruz@unistmo.example', numero_empleado: '301', roles: ['DOCENTE'], modulos: ['plan', 'informe'] },
];
/** Cuentas que todavía no eligen contraseña. */
const PENDIENTES_DEMO = new Set(['u301']);

interface DesafioDemo {
  id: string;
  proposito: Desafio['proposito'];
  correo: string;
  cuentaId: string | null; // null: correo inexistente o cuenta que no aplica (nunca acepta código)
  enviadoEn: number;
  expiraEn: number;
  intentos: number;
  reenvios: number;
  usado: boolean;
}

/** Mismo texto de enmascarado que el backend: `ana.ramirez@x` → `an***@x`. */
export function enmascararCorreo(correo: string): string {
  const [local, dominio] = correo.split('@');
  if (dominio === undefined) return '***';
  return `${local.length > 2 ? local.slice(0, 2) : local.slice(0, 1)}***@${dominio}`;
}

function fallo(status: number, codigo: string, mensaje: string, detalle: ErrorAcceso['detalle'] = {}): Observable<never> {
  const error: ErrorAcceso = { codigo, mensaje, detalle };
  return throwError(() => new HttpErrorResponse({ status, error }));
}

/**
 * Simulación completa en el navegador: acceso con contraseña y, para activar o recuperar, código con
 * 3 intentos, 15 min y reenvío tras 60 s (máx. 3).
 * El código siempre es `246810` y se devuelve en `codigo_demo` para que la pantalla lo muestre.
 */
@Injectable()
export class SesionMemoriaRepository extends SesionRepository {
  private clave = 'sigd-demo-sesion';
  private desafios = new Map<string, DesafioDemo>();
  private passwords = new Map<string, string>(DEMO.filter((p) => !PENDIENTES_DEMO.has(p.id)).map((p) => [p.id, PASSWORD_DEMO]));
  private secuencia = 0;
  /** Reloj inyectable para las pruebas. */
  ahora: () => number = () => Date.now();

  actual() {
    let id: string | null = null;
    try { id = sessionStorage.getItem(this.clave); } catch { /* almacenamiento no disponible */ }
    return of(DEMO.find((p) => p.id === id) ?? null);
  }

  iniciarAcceso({ correo, password }: CredencialesAcceso) {
    return defer(() => {
      const p = this.cuenta(correo);
      // Una cuenta sin activar no tiene contraseña: responde igual que unas credenciales incorrectas.
      if (!p || !this.passwords.has(p.id) || this.passwords.get(p.id) !== password) {
        return fallo(400, 'credenciales', 'Correo o contraseña incorrectos.');
      }
      try { sessionStorage.setItem(this.clave, p.id); } catch { /* sin persistencia */ }
      return of(p);
    });
  }

  reenviarCodigo(desafio: Desafio) {
    return defer(() => {
      const d = this.desafios.get(desafio.desafio_id);
      if (!d || d.usado || d.proposito !== desafio.proposito) return fallo(400, 'desafio_invalido', 'La solicitud ya no es válida. Vuelve a empezar.');
      if (d.intentos <= 0) return fallo(429, 'intentos_agotados', 'Agotaste los intentos. Vuelve a empezar.');
      if (d.reenvios <= 0) return fallo(429, 'reenvio_no_permitido', 'Ya no puedes pedir más códigos para esta solicitud. Vuelve a empezar.', { segundos: 0 });
      const espera = d.enviadoEn + ESPERA_REENVIO - this.ahora();
      if (espera > 0) {
        const segundos = Math.ceil(espera / 1000);
        return fallo(429, 'reenvio_no_permitido', `Espera ${segundos} segundos para pedir otro código.`, { segundos });
      }
      d.reenvios -= 1;
      this.preparar(d);
      return of(this.emitido(d));
    });
  }

  solicitarRecuperacion(correo: string) {
    return defer(() => {
      const p = this.cuenta(correo);
      return of(this.emitir('RECUPERACION', p?.correo ?? correo.trim().toLowerCase(), p));
    });
  }

  restablecerContrasena(desafioId: string, codigo: string, passwordNueva: string) {
    return this.cambiarContrasena(desafioId, codigo, passwordNueva, 'RECUPERACION');
  }

  solicitarActivacion(correo: string) {
    return defer(() => {
      const p = this.cuenta(correo);
      // Igual que el backend: si no existe o ya está activada, misma respuesta y ningún código sirve.
      const pendiente = p && !this.passwords.has(p.id) ? p : undefined;
      return of(this.emitir('ACTIVACION', p?.correo ?? correo.trim().toLowerCase(), pendiente));
    });
  }

  activarCuenta(desafioId: string, codigo: string, password: string) {
    return this.cambiarContrasena(desafioId, codigo, password, 'ACTIVACION');
  }

  cerrar() {
    try { sessionStorage.removeItem(this.clave); } catch { /* nada */ }
    return of(undefined);
  }

  // ─────────────────────────────────────────────────────────── internos

  /** Activación o recuperación: código correcto + contraseña válida → la guarda (mismo orden que el backend). */
  private cambiarContrasena(desafioId: string, codigo: string, password: string, proposito: Desafio['proposito']): Observable<void> {
    return defer(() => {
      const r = this.comprobar(desafioId, codigo, proposito);
      if (!('cuenta' in r)) return r;
      if (proposito === 'ACTIVACION' && this.passwords.has(r.cuenta.id)) return fallo(400, 'desafio_invalido', 'La solicitud ya no es válida. Vuelve a empezar.');
      const mensajes = this.validarPassword(password, r.cuenta);
      if (mensajes.length) return fallo(422, 'contrasena_invalida', 'La contraseña no cumple los requisitos.', { mensajes });
      r.desafio.usado = true;
      this.passwords.set(r.cuenta.id, password);
      // Igual que el backend: cualquier otro código pendiente de la cuenta deja de servir.
      for (const d of this.desafios.values()) if (d.cuentaId === r.cuenta.id) d.usado = true;
      return of(undefined);
    });
  }

  private cuenta(correo: string): Perfil | undefined {
    const v = (correo ?? '').trim().toLowerCase();
    return DEMO.find((x) => x.correo === v);
  }

  private emitir(proposito: Desafio['proposito'], correo: string, p: Perfil | undefined): Desafio {
    if (p) for (const d of this.desafios.values()) if (d.cuentaId === p.id && d.proposito === proposito) d.usado = true;
    const d: DesafioDemo = {
      id: `demo-${++this.secuencia}-${Math.random().toString(36).slice(2, 8)}`,
      proposito,
      correo,
      cuentaId: p?.id ?? null,
      enviadoEn: 0,
      expiraEn: 0,
      intentos: INTENTOS_MAXIMOS,
      reenvios: REENVIOS_MAXIMOS,
      usado: false,
    };
    this.preparar(d);
    this.desafios.set(d.id, d);
    return this.emitido(d);
  }

  private preparar(d: DesafioDemo): void {
    const ahora = this.ahora();
    d.enviadoEn = ahora;
    d.expiraEn = ahora + DURACION_CODIGO;
    d.intentos = INTENTOS_MAXIMOS;
  }

  private emitido(d: DesafioDemo): Desafio {
    const r: Desafio = {
      desafio_id: d.id,
      proposito: d.proposito,
      correo_enmascarado: enmascararCorreo(d.correo),
      expira_en: new Date(d.expiraEn).toISOString(),
      intentos_restantes: d.intentos,
      reenviar_desde: new Date(d.enviadoEn + ESPERA_REENVIO).toISOString(),
      reenvios_restantes: d.reenvios,
    };
    // Solo cuando hay cuenta: un desafío "vacío" nunca acepta código.
    if (d.cuentaId) r.codigo_demo = CODIGO_DEMO;
    return r;
  }

  /** Mismas reglas y mismo orden que ServicioAcceso._comprobar_codigo del backend. */
  private comprobar(desafioId: string, codigo: string, proposito: Desafio['proposito']): Observable<never> | { desafio: DesafioDemo; cuenta: Perfil } {
    const d = this.desafios.get(desafioId);
    if (!d || d.usado || d.proposito !== proposito) return fallo(400, 'desafio_invalido', 'La solicitud ya no es válida. Vuelve a empezar.');
    if (d.intentos <= 0) return fallo(429, 'intentos_agotados', 'Agotaste los intentos. Vuelve a empezar.');
    if (this.ahora() >= d.expiraEn) return fallo(410, 'codigo_expirado', 'El código venció. Pide uno nuevo.');
    const cuenta = d.cuentaId ? DEMO.find((p) => p.id === d.cuentaId) : undefined;
    if (!cuenta || (codigo ?? '').trim() !== CODIGO_DEMO) {
      d.intentos -= 1;
      if (d.intentos <= 0) return fallo(429, 'intentos_agotados', 'Agotaste los intentos. Vuelve a empezar.');
      const n = d.intentos;
      return fallo(400, 'codigo_incorrecto', `El código no es correcto. Te ${n === 1 ? 'queda' : 'quedan'} ${n} ${n === 1 ? 'intento' : 'intentos'}.`, { intentos_restantes: n });
    }
    return { desafio: d, cuenta };
  }

  /** Mismas reglas que la pantalla y que el backend (validadores de Django + ComposicionValidator). */
  private validarPassword(password: string, p: Pick<Perfil, 'correo'>): string[] {
    const m = reglasQueFaltan(password).map((r) => r.falta);
    if (password.toLowerCase().includes(p.correo.split('@')[0].toLowerCase())) m.push('La contraseña es muy similar al correo.');
    return m;
  }
}
