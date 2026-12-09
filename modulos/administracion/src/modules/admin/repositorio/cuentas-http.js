/* Repositorio · adaptador HTTP de CUENTAS (ADR-006): las cuentas de la pantalla de usuarios salen de Django.
   Solo se usa al compilar con `npm run build:sigd` (ver config/fuente-datos.js); con `npm run dev` y `npm test` el
   módulo sigue con localStorage (almacen-local.js). Contrato: docs/USUARIOS_CONTRATO.md del SIGD, sección «Pantalla
   de usuarios conectada a la API».
   - listar(): GET /api/identidad/usuarios/ → cuentas con la forma del módulo ({id, num, name, mail, role, ...}).
     Si falla, lanza un Error con el mensaje para el aviso.
   - darDeAlta(f): POST con la cuenta nueva → {ok:true, invitacionEnviada} o {ok:false, mensaje, campo}. Nunca lanza.
   - editar(id, f): PATCH a la cuenta (editar, dar de baja o reactivar) → {ok:true, invitacionEnviada: true|false|null}
     o {ok:false, mensaje, campo}. Nunca lanza. invitacionEnviada es null si no hacía falta reenviar el aviso.
   - opciones(): GET …/usuarios/opciones/ → {ok:true, campus, carreras, categorias} (lo que ofrece el diálogo) o
     {ok:false, mensaje}. Nunca lanza.
   - detalle(id): GET …/usuarios/<id>/ → {ok:true, cuenta, historial} (historial de roles, carreras, categorías y
     estados, cada tramo {nombre, inicio, fin, motivo}) o {ok:false, mensaje}. Nunca lanza.
   El alta y la edición mandan la ficha (campus, carrera y categoría por id; campus vacío = Institucional) y la edición,
   además, la fecha efectiva y el motivo del movimiento o de la baja.
   Es la ÚNICA pieza que sabe de la API y la que lee la cookie csrftoken (del document GLOBAL: la cookie es de la
   página, no del Shadow DOM del módulo). fetch y la lectura de la cookie llegan por parámetro para poder probarlo
   sin backend. */

const URL_USUARIOS = '/api/identidad/usuarios/';

// Etiqueta del módulo ↔ código de rol en Django, en orden de prioridad: si una cuenta tiene varios roles, la tabla
// muestra el primero de esta lista que tenga.
const ROLES = [
  ['Administrador general', 'ADMINISTRADOR'],
  ['Rectoría', 'RECTORIA'],
  ['Vicerrectoría', 'VICERRECTORIA'],
  ['Secretaría de Rectoría', 'SECRETARIA_RECTORIA'],
  ['Secretaría de Vicerrectoría', 'SECRETARIA_VICERRECTORIA'],
  ['Representante de distinciones', 'REPRESENTANTE_INSTITUCIONAL'],
  ['Jefe de carrera', 'JEFE_CARRERA'],
  ['Docente', 'DOCENTE'],
];
const CODIGO_DE = new Map(ROLES);
const ETIQUETA_DE = new Map(ROLES.map(([etiqueta, codigo]) => [codigo, etiqueta]));

// Roles que ofrece «Nuevo usuario» en modo SIGD, en el orden de siempre (el de labelRoles en config/dominio.js).
export const ROLES_DEL_ALTA = ['Docente', 'Jefe de carrera', 'Rectoría', 'Vicerrectoría', 'Secretaría de Rectoría',
  'Secretaría de Vicerrectoría', 'Representante de distinciones', 'Administrador general'];

const MSJ_SESION = 'Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.';
const MSJ_CONEXION = 'No se pudo conectar con el servidor. Intenta de nuevo.';
const MSJ_DATOS = 'Revisa los datos enviados.';
const MSJ_ROL = 'Selecciona un rol institucional válido.';
const MSJ_NO_EXISTE = 'La cuenta ya no existe. Actualiza la lista.';

// Etiqueta que muestra la tabla: la de mayor prioridad; un código sin etiqueta, tal cual; sin roles, «Sin rol».
function etiquetaDeRoles(codigos) {
  const conocido = ROLES.find(([, codigo]) => codigos.includes(codigo));
  if (conocido) return conocido[0];
  return codigos[0] || 'Sin rol';
}

// Docente y Jefe de carrera necesitan campus: sin él no son «Institucional», les falta su adscripción.
const ROLES_ACADEMICOS = ['DOCENTE', 'JEFE_CARRERA'];

// Una cuenta de la API con la forma del módulo. El id es el UUID de Django: no cambia aunque la lista cambie de orden.
export function cuentaDesdeApi(u) {
  return {
    id: u.id,
    num: u.numero_empleado,
    name: u.nombre_completo,
    mail: u.correo,
    role: etiquetaDeRoles(u.roles || []),
    area: u.campus?.nombre || ((u.roles || []).some((c) => ROLES_ACADEMICOS.includes(c)) ? 'Sin adscripción' : 'Institucional'),
    status: u.activo ? 'Activo' : 'Inactivo',
    pendingActivation: Boolean(u.pendiente_activacion),
    history: [],
    // Para llenar el diálogo «Editar usuario» con el nombre en tres campos.
    nombres: u.nombres,
    primerApellido: u.primer_apellido,
    segundoApellido: u.segundo_apellido,
    // Ficha institucional de hoy (ids de Django y nombres para la tabla).
    campusId: u.campus?.id || '',
    careerId: u.carrera?.id || '',
    careerName: u.carrera?.nombre || '',
    categoryId: u.categoria?.id || '',
    categoryName: u.categoria?.nombre || '',
  };
}

// Valor de la cookie csrftoken ('' si no está).
export function leerCsrf(cookies) {
  const par = String(cookies || '').split(';').map((x) => x.trim()).find((x) => x.startsWith('csrftoken='));
  return par ? decodeURIComponent(par.slice('csrftoken='.length)) : '';
}

export function crearCuentasHttp({ fetch = (...a) => globalThis.fetch(...a), leerCookie = () => globalThis.document.cookie } = {}) {
  async function listar() {
    let r;
    try {
      r = await fetch(URL_USUARIOS, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    } catch { throw new Error(MSJ_CONEXION); }
    if (r.status === 401 || r.status === 403) throw new Error(MSJ_SESION);
    if (!r.ok) throw new Error(MSJ_CONEXION);
    const lista = await r.json();
    return lista.map((u) => cuentaDesdeApi(u));
  }

  // Datos de la cuenta del formulario, con los nombres de la API (sin rol ni estado).
  const datosDe = (f) => ({
    numero_empleado: String(f.num || '').trim(),
    nombres: String(f.nombres || '').trim(),
    primer_apellido: String(f.primerApellido || '').trim(),
    segundo_apellido: String(f.segundoApellido || '').trim(),
    correo: String(f.mail || '').trim(),
  });
  // Ficha del formulario (ids; vacío = sin campus / sin carrera / sin categoría).
  const fichaDe = (f) => ({ campus: f.campusId || null, carrera: f.careerId || null, categoria: f.categoryId || null });

  // GET de solo lectura → {ok:true, cuerpo} o {ok:false, mensaje}.
  async function leer(url) {
    let r;
    try {
      r = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    } catch { return { ok: false, mensaje: MSJ_CONEXION }; }
    if (r.status === 401 || r.status === 403) return { ok: false, mensaje: MSJ_SESION };
    if (r.status === 404) return { ok: false, mensaje: MSJ_NO_EXISTE };
    if (!r.ok) return { ok: false, mensaje: MSJ_CONEXION };
    try { return { ok: true, cuerpo: await r.json() }; } catch { return { ok: false, mensaje: MSJ_CONEXION }; }
  }

  async function opciones() {
    const r = await leer(`${URL_USUARIOS}opciones/`);
    if (!r.ok) return r;
    const { campus = [], carreras = [], categorias = [] } = r.cuerpo || {};
    return { ok: true, campus, carreras, categorias };
  }

  async function detalle(id) {
    const r = await leer(`${URL_USUARIOS}${encodeURIComponent(id)}/`);
    if (!r.ok) return r;
    return { ok: true, cuenta: cuentaDesdeApi(r.cuerpo), historial: r.cuerpo.historial || {} };
  }

  // Envía el cuerpo con la cookie de sesión y el token CSRF → la respuesta, o null si no hubo conexión.
  async function enviar(metodo, url, cuerpo) {
    try {
      return await fetch(url, {
        method: metodo,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRFToken': leerCsrf(leerCookie()) },
        body: JSON.stringify(cuerpo),
      });
    } catch { return null; }
  }

  // Respuesta que no salió bien → {ok:false, mensaje, campo} con el aviso para la pantalla.
  async function fallo(r) {
    if (!r) return { ok: false, mensaje: MSJ_CONEXION, campo: null };
    if (r.status === 401 || r.status === 403) return { ok: false, mensaje: MSJ_SESION, campo: null };
    if (r.status === 400) return { ok: false, mensaje: MSJ_DATOS, campo: null };
    if (r.status === 404) return { ok: false, mensaje: MSJ_NO_EXISTE, campo: null };
    if (r.status === 422) {
      const error = await r.json().catch(() => ({}));
      return { ok: false, mensaje: error.mensaje || MSJ_DATOS, campo: error.detalle?.campo ?? null };
    }
    return { ok: false, mensaje: MSJ_CONEXION, campo: null };
  }

  // f: {num, nombres, primerApellido, segundoApellido, mail, role (etiqueta)}.
  async function darDeAlta(f) {
    const rol = CODIGO_DE.get(f.role);
    if (!rol) return { ok: false, mensaje: MSJ_ROL, campo: 'rol' };
    const r = await enviar('POST', URL_USUARIOS, { ...datosDe(f), rol, ...fichaDe(f) });
    if (r?.status === 201) {
      // invitacion_enviada: si salió el correo que avisa a la persona (docs/USUARIOS_CONTRATO.md). Solo un false
      // explícito cuenta como fallo: la cuenta ya quedó creada y no hay que alarmar sin motivo.
      const cuenta = await r.json().catch(() => ({}));
      return { ok: true, invitacionEnviada: cuenta?.invitacion_enviada !== false };
    }
    return fallo(r);
  }

  // f: lo mismo que el alta más status ('Activo' / 'Inactivo'). Un rol sin código en Django (p. ej. «Sin rol», o
  // un código que la tabla muestra tal cual) es el que la cuenta ya tenía: no se envía y sus roles no cambian.
  async function editar(id, f) {
    const rol = CODIGO_DE.get(f.role);
    const cuerpo = {
      ...datosDe(f), ...(rol ? { rol } : {}), activo: f.status === 'Activo', ...fichaDe(f),
      fecha_efectiva: f.movementDate || null, motivo: String(f.movementReason || '').trim(),
    };
    const r = await enviar('PATCH', `${URL_USUARIOS}${encodeURIComponent(id)}/`, cuerpo);
    if (r?.status === 200) {
      const cuenta = await r.json().catch(() => ({}));
      return { ok: true, invitacionEnviada: typeof cuenta?.invitacion_enviada === 'boolean' ? cuenta.invitacion_enviada : null };
    }
    return fallo(r);
  }

  return { listar, darDeAlta, editar, opciones, detalle };
}
