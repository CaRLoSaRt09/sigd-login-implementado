// Prueba del ADAPTADOR HTTP de cuentas (src/modules/admin/repositorio/cuentas-http.js).
// Es la pieza que, al compilar con `npm run build:sigd`, lleva las cuentas a Django en lugar de localStorage
// (contrato: docs/USUARIOS_CONTRATO.md del SIGD, «Pantalla de usuarios conectada a la API»).
// Se usa con un fetch FALSO: no hace falta el backend. Compara valores escritos aquí, no imágenes.
import { test, expect } from '@playwright/test';

const CUENTA_API = {
  id: '0193b2c4-0000-7000-8000-000000000001', numero_empleado: '118', nombres: 'Luis', primer_apellido: 'López',
  segundo_apellido: '', nombre_completo: 'Luis López', correo: 'luis.lopez@unistmo.example', activo: true,
  pendiente_activacion: false, roles: ['DOCENTE', 'JEFE_CARRERA'], estado: 'activo',
  campus: { id: 'c-teh', nombre: 'Tehuantepec' }, carrera: { id: 'k-ind', nombre: 'Ingeniería Industrial' },
  categoria: { id: 'g-tb', nombre: 'Titular B' },
};

test('cuentas-http: traducción de cuentas y roles', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async (cuentaApi) => {
    const m = await import('/src/modules/admin/repositorio/cuentas-http.js');
    const conRoles = (roles, extra = {}) => m.cuentaDesdeApi({ ...cuentaApi, ...extra, roles }).role;
    return {
      cuenta: m.cuentaDesdeApi(cuentaApi),
      baja: (({ status, pendingActivation }) => ({ status, pendingActivation }))(m.cuentaDesdeApi({ ...cuentaApi, activo: false, pendiente_activacion: true })),
      rolMayor: conRoles(['ADMINISTRADOR', 'JEFE_CARRERA']),
      rolUnico: conRoles(['RECTORIA']),
      sinRol: conRoles([]),
      sinEtiqueta: conRoles(['SECRETARIA_ACADEMICA']),
      rolesDelAlta: m.ROLES_DEL_ALTA,
      cookie: [m.leerCsrf('sessionid=x; csrftoken=abc123; otra=1'), m.leerCsrf('')],
      institucional: (({ area, campusId, careerId, careerName, categoryId, categoryName }) => ({ area, campusId, careerId, careerName, categoryId, categoryName }))(
        m.cuentaDesdeApi({ ...cuentaApi, roles: ['RECTORIA'], campus: null, carrera: null, categoria: null })),
      academicoSinCampus: m.cuentaDesdeApi({ ...cuentaApi, campus: null, carrera: null, categoria: null }).area,
    };
  }, CUENTA_API);

  expect(r.cuenta).toEqual({
    // El id es el UUID de Django: no cambia aunque la lista cambie de orden.
    id: CUENTA_API.id, num: '118', name: 'Luis López', mail: 'luis.lopez@unistmo.example',
    role: 'Jefe de carrera', area: 'Tehuantepec', status: 'Activo', pendingActivation: false, history: [],
    // Para llenar el diálogo «Editar usuario» con el nombre en tres campos.
    nombres: 'Luis', primerApellido: 'López', segundoApellido: '',
    // Ficha institucional de hoy (ids de Django y nombres para la tabla).
    campusId: 'c-teh', careerId: 'k-ind', careerName: 'Ingeniería Industrial', categoryId: 'g-tb', categoryName: 'Titular B',
  });
  // Sin campus: Institucional; sin carrera ni categoría: vacíos.
  expect(r.institucional).toEqual({ area: 'Institucional', campusId: '', careerId: '', careerName: '', categoryId: '', categoryName: '' });
  // Un docente o jefe de carrera sin campus no es «Institucional»: le falta su adscripción.
  expect(r.academicoSinCampus).toBe('Sin adscripción');
  expect(r.baja).toEqual({ status: 'Inactivo', pendingActivation: true });
  expect(r.rolMayor).toBe('Administrador general');
  expect(r.rolUnico).toBe('Rectoría');
  expect(r.sinRol).toBe('Sin rol');
  expect(r.sinEtiqueta).toBe('SECRETARIA_ACADEMICA');
  // Los 8 roles del módulo tienen código en Django.
  expect(r.rolesDelAlta).toEqual(['Docente', 'Jefe de carrera', 'Rectoría', 'Vicerrectoría', 'Secretaría de Rectoría',
    'Secretaría de Vicerrectoría', 'Representante de distinciones', 'Administrador general']);
  expect(r.cookie).toEqual(['abc123', '']);
});

test('cuentas-http: con npm run dev / npm test las cuentas siguen en localStorage', async ({ page }) => {
  await page.goto('/');
  const fuente = await page.evaluate(async () => (await import('/src/config/fuente-datos.js')).FUENTE_CUENTAS);
  expect(fuente).toBe('local');
});

test('cuentas-http: listar con GET y dar de alta con POST', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async (cuentaApi) => {
    const { crearCuentasHttp } = await import('/src/modules/admin/repositorio/cuentas-http.js');
    // fetch falso: anota cada llamada y responde lo que diga «respuesta».
    const llamadas = [];
    const responde = (estado, cuerpo) => async (url, opciones = {}) => {
      llamadas.push({ url, metodo: opciones.method || 'GET', credenciales: opciones.credentials, cabeceras: opciones.headers || {}, cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
      return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
    };
    const sinRed = async () => { throw new TypeError('Failed to fetch'); };
    const cuentas = (fetch) => crearCuentasHttp({ fetch, leerCookie: () => 'csrftoken=tok-1' });
    const alta = { num: '302', nombres: 'Elena', primerApellido: 'Martínez', segundoApellido: '', mail: 'elena@unistmo.example', role: 'Docente' };
    const atrapar = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };

    const lista = await cuentas(responde(200, [cuentaApi, { ...cuentaApi, id: 'uuid-209', numero_empleado: '209' }])).listar();
    const get = llamadas.shift();
    const altaBien = await cuentas(responde(201, { ...cuentaApi, numero_empleado: '302', invitacion_enviada: true })).darDeAlta(alta);
    const post = llamadas.shift();
    const altaSinInvitacion = await cuentas(responde(201, { ...cuentaApi, numero_empleado: '302', invitacion_enviada: false })).darDeAlta(alta);
    llamadas.shift();
    const rolSinCodigo = await cuentas(responde(201, cuentaApi)).darDeAlta({ ...alta, role: 'Rol inventado' });
    const llamadasTrasRolSinCodigo = llamadas.length;
    return {
      rolSinCodigo, llamadasTrasRolSinCodigo,
      lista: lista.map((u) => [u.id, u.num]), get,
      altaBien, post, altaSinInvitacion,
      alta422: await cuentas(responde(422, { codigo: 'regla_negocio', mensaje: 'El correo institucional ya está registrado.', detalle: { campo: 'correo' } })).darDeAlta(alta),
      alta400: await cuentas(responde(400, { codigo: 'datos_invalidos', mensaje: 'Revisa los datos enviados.', detalle: { campos: { correo: ['x'] } } })).darDeAlta(alta),
      alta403: await cuentas(responde(403, { detail: 'x' })).darDeAlta(alta),
      alta500: await cuentas(responde(500, undefined)).darDeAlta(alta),
      altaSinRed: await cuentas(sinRed).darDeAlta(alta),
      listar403: await atrapar(() => cuentas(responde(403, { detail: 'x' })).listar()),
      listarSinRed: await atrapar(() => cuentas(sinRed).listar()),
    };
  }, CUENTA_API);

  // Cada cuenta conserva el UUID que manda Django como id.
  expect(r.lista).toEqual([[CUENTA_API.id, '118'], ['uuid-209', '209']]);
  expect(r.get).toEqual({ url: '/api/identidad/usuarios/', metodo: 'GET', credenciales: 'same-origin', cabeceras: { Accept: 'application/json' }, cuerpo: null });

  expect(r.altaBien).toEqual({ ok: true, invitacionEnviada: true });
  // Si el correo de aviso no salió, la cuenta sí se creó: la pantalla lo dice a Administración.
  expect(r.altaSinInvitacion).toEqual({ ok: true, invitacionEnviada: false });
  expect(r.post).toEqual({
    url: '/api/identidad/usuarios/', metodo: 'POST', credenciales: 'same-origin',
    cabeceras: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRFToken': 'tok-1' },
    cuerpo: { numero_empleado: '302', nombres: 'Elena', primer_apellido: 'Martínez', segundo_apellido: '', correo: 'elena@unistmo.example', rol: 'DOCENTE',
      campus: null, carrera: null, categoria: null },
  });

  const SESION = 'Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.';
  const CONEXION = 'No se pudo conectar con el servidor. Intenta de nuevo.';
  expect(r.alta422).toEqual({ ok: false, mensaje: 'El correo institucional ya está registrado.', campo: 'correo' });
  expect(r.alta400).toEqual({ ok: false, mensaje: 'Revisa los datos enviados.', campo: null });
  expect(r.alta403).toEqual({ ok: false, mensaje: SESION, campo: null });
  expect(r.alta500).toEqual({ ok: false, mensaje: CONEXION, campo: null });
  expect(r.altaSinRed).toEqual({ ok: false, mensaje: CONEXION, campo: null });
  // Una etiqueta sin código ni siquiera llega al servidor.
  expect(r.rolSinCodigo).toEqual({ ok: false, mensaje: 'Selecciona un rol institucional válido.', campo: 'rol' });
  expect(r.llamadasTrasRolSinCodigo).toBe(0);
  expect(r.listar403).toBe(SESION);
  expect(r.listarSinRed).toBe(CONEXION);
});

test('cuentas-http: editar y dar de baja con PATCH', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async (cuentaApi) => {
    const { crearCuentasHttp } = await import('/src/modules/admin/repositorio/cuentas-http.js');
    const llamadas = [];
    const responde = (estado, cuerpo) => async (url, opciones = {}) => {
      llamadas.push({ url, metodo: opciones.method || 'GET', cabeceras: opciones.headers || {}, cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
      return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
    };
    const cuentas = (fetch) => crearCuentasHttp({ fetch, leerCookie: () => 'csrftoken=tok-1' });
    const f = { num: ' 118 ', nombres: 'Luis', primerApellido: 'López', segundoApellido: 'Cruz', mail: 'luis.lopez@unistmo.example', role: 'Docente', status: 'Inactivo' };

    const bien = await cuentas(responde(200, cuentaApi)).editar(cuentaApi.id, f);
    const patch = llamadas.shift();
    const conAviso = await cuentas(responde(200, { ...cuentaApi, invitacion_enviada: true })).editar(cuentaApi.id, f);
    const avisoFallido = await cuentas(responde(200, { ...cuentaApi, invitacion_enviada: false })).editar(cuentaApi.id, f);
    llamadas.length = 0;
    // Un rol sin código (p. ej. una cuenta «Sin rol» que se deja igual) no se envía: sus roles no cambian.
    await cuentas(responde(200, cuentaApi)).editar(cuentaApi.id, { ...f, role: 'Sin rol', status: 'Activo' });
    const sinRol = llamadas.shift().cuerpo;
    return {
      bien, patch, conAviso, avisoFallido, sinRol,
      e422: await cuentas(responde(422, { codigo: 'regla_negocio', mensaje: 'Debe mantenerse una cuenta de administración general activa.', detalle: { campo: 'activo' } })).editar('x', f),
      e404: await cuentas(responde(404, { codigo: 'no_encontrado', mensaje: 'La cuenta no existe.' })).editar('x', f),
      e403: await cuentas(responde(403, { detail: 'x' })).editar('x', f),
      sinRed: await cuentas(async () => { throw new TypeError('Failed to fetch'); }).editar('x', f),
    };
  }, CUENTA_API);

  expect(r.bien).toEqual({ ok: true, invitacionEnviada: null });
  expect(r.patch).toEqual({
    url: `/api/identidad/usuarios/${CUENTA_API.id}/`, metodo: 'PATCH',
    cabeceras: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRFToken': 'tok-1' },
    cuerpo: { numero_empleado: '118', nombres: 'Luis', primer_apellido: 'López', segundo_apellido: 'Cruz', correo: 'luis.lopez@unistmo.example', rol: 'DOCENTE', activo: false,
      campus: null, carrera: null, categoria: null, fecha_efectiva: null, motivo: '' },
  });
  // Si se corrigió el correo de una cuenta sin activar, Django vuelve a mandar el aviso y dice si salió.
  expect(r.conAviso).toEqual({ ok: true, invitacionEnviada: true });
  expect(r.avisoFallido).toEqual({ ok: true, invitacionEnviada: false });
  expect(r.sinRol).toEqual({ numero_empleado: '118', nombres: 'Luis', primer_apellido: 'López', segundo_apellido: 'Cruz', correo: 'luis.lopez@unistmo.example', activo: true,
    campus: null, carrera: null, categoria: null, fecha_efectiva: null, motivo: '' });
  expect(r.e422).toEqual({ ok: false, mensaje: 'Debe mantenerse una cuenta de administración general activa.', campo: 'activo' });
  expect(r.e404).toEqual({ ok: false, mensaje: 'La cuenta ya no existe. Actualiza la lista.', campo: null });
  expect(r.e403).toEqual({ ok: false, mensaje: 'Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.', campo: null });
  expect(r.sinRed).toEqual({ ok: false, mensaje: 'No se pudo conectar con el servidor. Intenta de nuevo.', campo: null });
});

test('cuentas-http: ficha en el alta y la edición, opciones y detalle', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(async (cuentaApi) => {
    const { crearCuentasHttp } = await import('/src/modules/admin/repositorio/cuentas-http.js');
    const llamadas = [];
    const responde = (estado, cuerpo) => async (url, opciones = {}) => {
      llamadas.push({ url, metodo: opciones.method || 'GET', cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
      return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
    };
    const sinRed = async () => { throw new TypeError('Failed to fetch'); };
    const cuentas = (fetch) => crearCuentasHttp({ fetch, leerCookie: () => 'csrftoken=tok-1' });
    const ficha = { campusId: 'c-teh', careerId: 'k-ind', categoryId: 'g-tb' };
    const f = { num: '118', nombres: 'Luis', primerApellido: 'López', segundoApellido: '', mail: 'luis@unistmo.example', role: 'Jefe de carrera', status: 'Activo', ...ficha };

    await cuentas(responde(201, cuentaApi)).darDeAlta(f);
    const post = llamadas.shift().cuerpo;
    await cuentas(responde(200, cuentaApi)).editar('u1', { ...f, movementDate: '2026-11-15', movementReason: '  Traslado  ' });
    const patch = llamadas.shift().cuerpo;
    // «Institucional» = campus vacío → null.
    await cuentas(responde(200, cuentaApi)).editar('u1', { ...f, role: 'Rectoría', campusId: '', careerId: '', categoryId: '' });
    const institucional = llamadas.shift().cuerpo;

    const OPCIONES = {
      roles: [{ codigo: 'DOCENTE', nombre: 'Docente' }], campus: [{ id: 'c-teh', nombre: 'Tehuantepec' }],
      carreras: [{ id: 'k-ind', clave: 'REF-TEH-05', nombre: 'Ingeniería Industrial', campus: ['c-teh'] }],
      categorias: [{ id: 'g-tb', nombre: 'Titular B' }],
    };
    const opciones = await cuentas(responde(200, OPCIONES)).opciones();
    const urlOpciones = llamadas.shift().url;
    const HISTORIAL = { roles: [{ nombre: 'Docente · Tehuantepec', inicio: '2026-01-01', fin: null, motivo: 'Alta inicial' }], carreras: [], categorias: [], estados: [] };
    const detalle = await cuentas(responde(200, { ...cuentaApi, historial: HISTORIAL })).detalle('u1');
    const urlDetalle = llamadas.shift().url;
    return {
      post, patch, institucional, opciones, urlOpciones, urlDetalle,
      detalle: { ok: detalle.ok, area: detalle.cuenta?.area, historial: detalle.historial },
      opciones403: await cuentas(responde(403, { detail: 'x' })).opciones(),
      opcionesSinRed: await cuentas(sinRed).opciones(),
      detalle404: await cuentas(responde(404, { codigo: 'no_encontrado' })).detalle('x'),
      detalleSinRed: await cuentas(sinRed).detalle('x'),
      HISTORIAL,
    };
  }, CUENTA_API);

  expect(r.post).toMatchObject({ rol: 'JEFE_CARRERA', campus: 'c-teh', carrera: 'k-ind', categoria: 'g-tb' });
  expect(r.patch).toMatchObject({ rol: 'JEFE_CARRERA', campus: 'c-teh', carrera: 'k-ind', categoria: 'g-tb', fecha_efectiva: '2026-11-15', motivo: 'Traslado', activo: true });
  expect(r.institucional).toMatchObject({ rol: 'RECTORIA', campus: null, carrera: null, categoria: null });
  expect(r.urlOpciones).toBe('/api/identidad/usuarios/opciones/');
  expect(r.opciones).toEqual({
    ok: true, campus: [{ id: 'c-teh', nombre: 'Tehuantepec' }],
    carreras: [{ id: 'k-ind', clave: 'REF-TEH-05', nombre: 'Ingeniería Industrial', campus: ['c-teh'] }],
    categorias: [{ id: 'g-tb', nombre: 'Titular B' }],
  });
  expect(r.urlDetalle).toBe('/api/identidad/usuarios/u1/');
  expect(r.detalle).toEqual({ ok: true, area: 'Tehuantepec', historial: r.HISTORIAL });
  const SESION = 'Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.';
  const CONEXION = 'No se pudo conectar con el servidor. Intenta de nuevo.';
  expect(r.opciones403).toEqual({ ok: false, mensaje: SESION });
  expect(r.opcionesSinRed).toEqual({ ok: false, mensaje: CONEXION });
  expect(r.detalle404).toEqual({ ok: false, mensaje: 'La cuenta ya no existe. Actualiza la lista.' });
  expect(r.detalleSinRed).toEqual({ ok: false, mensaje: CONEXION });
});
