// Pantalla «Usuarios y permisos» en MODO SIGD: las cuentas salen de la API de Django, no de localStorage
// (contrato: docs/USUARIOS_CONTRATO.md del SIGD, «Pantalla de usuarios conectada a la API»).
// Usa el segundo servidor de playwright.config.mjs (puerto 4202, `vite --mode sigd`), que es como compila
// `npm run build:sigd`. La API se simula con page.route: no hace falta el backend.
// Compara TEXTO (no imágenes).
import { test, expect } from '@playwright/test';
import { CLAVE_BD, FECHA_FIJA, enviarAcceso, normalizar } from './ayudantes.mjs';

test.use({ baseURL: 'http://localhost:4202' });

const URL_API = '**/api/identidad/usuarios/';
const cuentaApi = (numero, nombre, correo, roles, extra = {}) => ({
  id: `uuid-${numero}`, numero_empleado: numero, nombres: nombre, primer_apellido: '', segundo_apellido: '',
  nombre_completo: nombre, correo, activo: true, pendiente_activacion: false, roles, ...extra,
});
const TEH = { id: 'c-teh', nombre: 'Tehuantepec' };
const IXT = { id: 'c-ixt', nombre: 'Ixtepec' };
const LISTA = [
  cuentaApi('001', 'Carlos Mendoza', 'administracion@unistmo.example', ['ADMINISTRADOR'], { estado: 'activo' }),
  cuentaApi('118', 'Luis López', 'luis.lopez@unistmo.example', ['DOCENTE', 'JEFE_CARRERA'], {
    estado: 'activo', campus: TEH, carrera: { id: 'k-ind', nombre: 'Ingeniería Industrial' }, categoria: { id: 'g-tb', nombre: 'Titular B' },
  }),
  cuentaApi('301', 'Diana Cruz', 'diana.cruz@unistmo.example', ['DOCENTE'], {
    pendiente_activacion: true, estado: 'sin_activar', campus: IXT, carrera: { id: 'k-der', nombre: 'Licenciatura en Derecho' },
    categoria: { id: 'g-ab', nombre: 'Asociado B' },
  }),
  cuentaApi('500', 'Cuenta Baja', 'baja@unistmo.example', [], { activo: false, estado: 'inactivo' }),
];
const ELENA = cuentaApi('302', 'Elena Martínez', 'elena.martinez@unistmo.example', ['DOCENTE'], {
  pendiente_activacion: true, estado: 'sin_activar', campus: TEH, carrera: { id: 'k-comp', nombre: 'Ingeniería en Computación' },
  categoria: { id: 'g-aa', nombre: 'Asociado A' },
});
// GET usuarios/opciones/ (lo activo, como lo ordena Django).
const OPCIONES = {
  roles: [],
  campus: [IXT, { id: 'c-juc', nombre: 'Juchitán' }, TEH],
  carreras: [
    { id: 'k-emp', clave: 'REF-IXT-08', nombre: 'Licenciatura en Ciencias Empresariales', campus: ['c-ixt'] },
    { id: 'k-com', clave: 'REF-IXT-11', nombre: 'Licenciatura en Comercio Exterior y Gestión de Aduanas', campus: ['c-ixt'] },
    { id: 'k-der', clave: 'REF-IXT-09', nombre: 'Licenciatura en Derecho', campus: ['c-ixt'] },
    { id: 'k-sof', clave: 'REF-IXT-10', nombre: 'Ingeniería en Desarrollo de Software y Sistemas Inteligentes', campus: ['c-ixt'] },
    { id: 'k-comp', clave: 'REF-TEH-04', nombre: 'Ingeniería en Computación', campus: ['c-teh'] },
    { id: 'k-ind', clave: 'REF-TEH-05', nombre: 'Ingeniería Industrial', campus: ['c-teh'] },
    { id: 'k-nut', clave: 'REF-JUC-12', nombre: 'Licenciatura en Nutrición', campus: ['c-juc'] },
  ],
  categorias: [{ id: 'g-aa', nombre: 'Asociado A' }, { id: 'g-ab', nombre: 'Asociado B' }, { id: 'g-ta', nombre: 'Titular A' }, { id: 'g-tb', nombre: 'Titular B' }],
};
const VACIO = { roles: [], carreras: [], categorias: [], estados: [] };
const HISTORIAL_LUIS = {
  roles: [
    { nombre: 'Docente · Tehuantepec', inicio: '2026-01-01', fin: null, motivo: 'Alta inicial' },
    { nombre: 'Jefe de carrera · Tehuantepec', inicio: '2026-01-01', fin: null, motivo: 'Alta inicial' },
  ],
  carreras: [{ nombre: 'Ingeniería Industrial', inicio: '2026-01-01', fin: null, motivo: 'Alta inicial' }],
  categorias: [
    { nombre: 'Titular B', inicio: '2026-03-01', fin: null, motivo: 'Promoción' },
    { nombre: 'Titular A', inicio: '2026-01-01', fin: '2026-02-28', motivo: 'Alta inicial' },
  ],
  estados: [{ nombre: 'Activo', inicio: '2026-01-01', fin: null, motivo: 'Alta inicial' }],
};

// API falsa: GET responde «lista» (o «falloGet»); POST responde «respuestaPost» y, si es 201, agrega la cuenta.
// PATCH (editar y dar de baja) responde «respuestaPatch»; si es 200, aplica el cambio a la cuenta de la lista.
function apiFalsa(page) {
  const api = { lista: [...LISTA], gets: 0, posts: [], patches: [], detalles: [], respuestaPost: { status: 201 }, respuestaPatch: { status: 200 }, falloGet: null, retenerGet: null };
  page.route('**/api/identidad/usuarios/*/', async (route) => {
    const req = route.request();
    const id = decodeURIComponent(req.url().split('/').at(-2));
    if (id === 'opciones') return route.fulfill({ status: 200, json: OPCIONES });
    if (req.method() === 'GET') {
      api.detalles.push(id);
      const cuenta = api.lista.find((u) => u.id === id);
      return route.fulfill({ status: 200, json: { ...cuenta, historial: id === 'uuid-118' ? HISTORIAL_LUIS : VACIO } });
    }
    const cuerpo = req.postDataJSON();
    api.patches.push({ id, metodo: req.method(), cuerpo, csrf: req.headers()['x-csrftoken'] ?? null });
    const r = api.respuestaPatch;
    if (r.status !== 200) return route.fulfill({ status: r.status, json: r.json ?? {} });
    const i = api.lista.findIndex((u) => u.id === id);
    const cuenta = { ...api.lista[i], correo: cuerpo.correo, numero_empleado: cuerpo.numero_empleado, activo: cuerpo.activo };
    api.lista = api.lista.map((u, j) => (j === i ? cuenta : u));
    return route.fulfill({ status: 200, json: { ...cuenta, ...(r.json ?? {}) } });
  });
  page.route(URL_API, async (route) => {
    const req = route.request();
    if (req.method() === 'GET') {
      api.gets++;
      if (api.retenerGet) await api.retenerGet;
      if (api.falloGet) return route.fulfill({ status: api.falloGet, json: { detail: 'x' } });
      return route.fulfill({ status: 200, json: api.lista });
    }
    api.posts.push({ cuerpo: req.postDataJSON(), csrf: req.headers()['x-csrftoken'] ?? null });
    const r = api.respuestaPost;
    if (r.status === 201) api.lista = [...api.lista, ELENA];
    return route.fulfill({ status: r.status, json: r.json ?? ELENA });
  });
  return api;
}

async function preparar(page) {
  const errores = [];
  page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(`console.error: ${m.text()}`); });
  await page.clock.setFixedTime(FECHA_FIJA);
  await page.context().addCookies([{ name: 'csrftoken', value: 'tok-prueba', url: 'http://localhost:4202' }]);
  return errores;
}
const limpio = (t) => normalizar(String(t).replace(/\s+/g, ' ').trim());
const textos = async (page, sel) => (await page.locator(sel).allInnerTexts()).map(limpio);
const avisos = async (page) => (await page.locator('#toasts .toast').allInnerTexts()).map(limpio);
const sinAvisos = (page) => page.locator('#toasts .toast').evaluateAll((els) => els.forEach((e) => e.remove()));
async function entrarAUsuarios(page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await enviarAcceso(page);
  await expect(page.locator('#app')).toBeVisible();
  await page.locator('#ni .ni', { hasText: 'Usuarios' }).click();
}

test('usuarios en modo SIGD: lista desde la API, «sin activar» e importación sin API', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  let soltar; api.retenerGet = new Promise((r) => { soltar = r; });
  await entrarAUsuarios(page);

  // Mientras llega la respuesta, la tabla avisa que está cargando (nunca muestra las cuentas de ejemplo).
  await expect(page.locator('#userRows')).toContainText('Cargando cuentas…');
  soltar();
  await expect(page.locator('#userRows tr')).toHaveCount(4);
  expect(await textos(page, '#userRows tr')).toEqual([
    'Carlos Mendoza administracion@unistmo.example 001 Administrador general Institucional Activo',
    'Luis López luis.lopez@unistmo.example 118 Jefe de carrera Tehuantepec Activo',
    'Diana Cruz diana.cruz@unistmo.example 301 Docente Ixtepec Sin activar',
    'Cuenta Baja baja@unistmo.example 500 Sin rol Institucional Inactivo',
  ]);
  expect(api.gets).toBe(1);
  // Las tarjetas cuentan las cuentas activas de la API; Diana (docente sin activar) no cuenta como activa.
  expect(await textos(page, '#userRoleStats .user-stat-value')).toEqual(['0', '1', '0', '1']);
  // Las cuentas de ejemplo de localStorage no se guardan en modo SIGD.
  expect(JSON.parse(await page.evaluate((k) => localStorage.getItem(k), CLAVE_BD)).users).toEqual([]);

  // Cada lápiz lleva el UUID de su cuenta (no su posición en la lista).
  expect(await page.locator('#userRows [data-user]').evaluateAll((bs) => bs.map((b) => b.dataset.user)))
    .toEqual(['uuid-001', 'uuid-118', 'uuid-301', 'uuid-500']);
  // Importar todavía no tiene API: avisa sin abrir el selector de archivo.
  let abrioSelector = false;
  page.once('filechooser', () => { abrioSelector = true; });
  await page.locator('#importUsers').click();
  expect(await avisos(page)).toEqual(['La importación todavía no está conectada al servidor.']);
  expect(abrioSelector).toBe(false);

  // Inicio: «Usuarios activos» tampoco cuenta las cuentas sin activar ni las bajas (Carlos y Luis).
  await page.locator('#ni .ni', { hasText: 'Inicio' }).click();
  await expect(page.locator('#view-inicio')).toContainText('Usuarios activos');
  expect(await page.locator('#view-inicio .home-indicator', { hasText: 'Usuarios activos' }).locator('.home-indicator-number').innerText()).toBe('2');

  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: «Nuevo usuario» envía el alta a la API', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  await entrarAUsuarios(page);
  await expect(page.locator('#userRows tr')).toHaveCount(4);

  // Diálogo de alta: nombres y apellidos por separado, los 8 roles, campus y, para Docente, categoría y carrera; sin estado.
  await page.locator('#newUser').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  // El texto de ayuda dice lo que de verdad pasa en el SIGD (el alta aún no deja historial en la cuenta).
  expect(await textos(page, '#modalContent .modal-intro')).toEqual([
    'La cuenta se crea sin contraseña. A la persona le llega un correo para activarla con «Activar mi cuenta».',
  ]);
  expect(await textos(page, '#modalContent label')).toEqual([
    'Número de empleado', 'Nombres', 'Primer apellido', 'Segundo apellido', 'Correo institucional', 'Rol institucional',
    'Campus / adscripción', 'Categoría docente', 'Carrera de adscripción',
  ]);
  expect(await textos(page, '#modalContent [name="role"] option')).toEqual(['Docente', 'Jefe de carrera', 'Rectoría', 'Vicerrectoría',
    'Secretaría de Rectoría', 'Secretaría de Vicerrectoría', 'Representante de distinciones', 'Administrador general']);
  // Primer apellido obligatorio (asterisco); el segundo, no.
  expect(await textos(page, '#modalContent label.required')).toEqual([
    'Número de empleado', 'Nombres', 'Primer apellido', 'Correo institucional', 'Rol institucional',
    'Campus / adscripción', 'Categoría docente', 'Carrera de adscripción',
  ]);
  // Docente y Jefe de carrera necesitan campus: la lista empieza en «Seleccionar campus», no en Institucional.
  expect(await textos(page, '#modalContent [name="campusId"] option')).toEqual(['Seleccionar campus', 'Ixtepec', 'Juchitán', 'Tehuantepec']);
  await page.locator('#modalContent [name="role"]').selectOption('Rectoría');
  expect(await textos(page, '#modalContent [name="campusId"] option')).toEqual(['Institucional (servicios centrales)', 'Ixtepec', 'Juchitán', 'Tehuantepec']);
  await page.locator('#modalContent [name="role"]').selectOption('Docente');
  expect(await page.locator('#modalContent [name="area"], #modalContent [name="status"], #modalContent [name="name"], #modalContent [name="movementReason"]').count()).toBe(0);

  const llenar = async (datos) => { for (const [campo, valor] of Object.entries(datos)) await page.locator(`#modalContent [name="${campo}"]`).fill(valor); };
  const enviar = async () => { await page.locator('#submitModal').click(); await page.waitForTimeout(150); };
  await llenar({ num: '30a', nombres: 'Elena', primerApellido: 'Martínez', mail: 'elena.martinez@unistmo.example' });

  // Revisión local antes de enviar: no llega al servidor.
  await enviar();
  expect(await avisos(page)).toEqual(['El número de empleado debe contener solo dígitos']);
  expect(api.posts).toEqual([]);
  await sinAvisos(page);

  // Nombre, apellidos y correo: mismas reglas que Django, en el mismo orden.
  for (const [datos, aviso] of [
    [{ num: '302', nombres: '   ' }, 'Escribe el nombre o los nombres'],
    [{ nombres: 'Elena2' }, 'El nombre y los apellidos solo pueden llevar letras, espacios, guiones y apóstrofos'],
    [{ nombres: 'Elena', primerApellido: ' ' }, 'Escribe el primer apellido'],
    [{ primerApellido: 'Martínez', segundoApellido: 'R2' }, 'El nombre y los apellidos solo pueden llevar letras, espacios, guiones y apóstrofos'],
    [{ segundoApellido: '', mail: 'elena@unistmo' }, 'Escribe un correo válido, por ejemplo nombre@unistmo.edu.mx'],
  ]) {
    await llenar(datos);
    await enviar();
    expect(await avisos(page)).toEqual([aviso]);
    await sinAvisos(page);
  }
  expect(api.posts).toEqual([]);
  await llenar({ mail: 'elena.martinez@unistmo.example' });

  // Docente sin campus: aviso local, sin llegar al servidor.
  await llenar({ num: '302' });
  await enviar();
  expect(await avisos(page)).toEqual(['Selecciona una adscripción institucional vigente']);
  expect(api.posts).toEqual([]);
  await sinAvisos(page);
  const elegir = (campo, v) => page.locator(`#modalContent [name="${campo}"]`).selectOption(v);
  await elegir('campusId', 'c-teh');
  await elegir('categoryId', 'g-aa');
  await elegir('careerId', 'k-comp');

  // El servidor rechaza (422): se muestra su mensaje y el diálogo sigue abierto.
  api.respuestaPost = { status: 422, json: { codigo: 'regla_negocio', mensaje: 'El correo institucional ya está registrado.', detalle: { campo: 'correo' } } };
  await enviar();
  await expect.poll(() => avisos(page)).toEqual(['El correo institucional ya está registrado.']);
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await sinAvisos(page);

  // Alta correcta: cierra, avisa y vuelve a pedir la lista.
  api.respuestaPost = { status: 201 };
  await enviar();
  await expect(page.locator('#userRows tr')).toHaveCount(5);
  expect(await avisos(page)).toEqual(['Usuario guardado. Le enviamos un correo para activar su cuenta.']);
  await expect(page.locator('#editor')).not.toHaveAttribute('open', '');
  expect(api.posts.at(-1)).toEqual({
    cuerpo: { numero_empleado: '302', nombres: 'Elena', primer_apellido: 'Martínez', segundo_apellido: '', correo: 'elena.martinez@unistmo.example', rol: 'DOCENTE',
      campus: 'c-teh', carrera: 'k-comp', categoria: 'g-aa' },
    csrf: 'tok-prueba',
  });
  expect(api.gets).toBe(3); // al arrancar, al entrar a Usuarios y después de guardar
  expect(await textos(page, '#userRows tr:last-child')).toEqual(['Elena Martínez elena.martinez@unistmo.example 302 Docente Tehuantepec Sin activar']);
  await sinAvisos(page);

  // Si el correo de aviso no salió, la cuenta igual se creó: se le dice a Administración qué hacer.
  await page.locator('#newUser').click();
  await llenar({ num: '303', nombres: 'Raúl', primerApellido: 'Vera', mail: 'raul.vera@unistmo.example' });
  await elegir('role', 'Rectoría');
  api.respuestaPost = { status: 201, json: { ...ELENA, invitacion_enviada: false } };
  await enviar();
  await expect.poll(() => avisos(page)).toEqual(['Usuario guardado, pero no se pudo enviar el correo de aviso. Pide a la persona que entre a «Activar mi cuenta».']);
  await expect(page.locator('#editor')).not.toHaveAttribute('open', '');

  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: si la lista no carga, avisa y no muestra cuentas', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  api.falloGet = 403;
  await entrarAUsuarios(page);
  await expect(page.locator('#userRows')).toContainText('No se pudieron cargar las cuentas.');
  expect(await page.locator('#userRows [data-user]').count()).toBe(0);
  expect(await avisos(page)).toEqual(['Tu sesión terminó o no tienes permiso. Vuelve a iniciar sesión.']);
  // Si el servidor vuelve (p. ej. se estaba reiniciando), al regresar a la pestaña lo intenta otra vez.
  await sinAvisos(page);
  api.falloGet = 503;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(() => api.gets).toBe(2);
  await page.waitForTimeout(150);
  expect(await avisos(page), 'un reintento fallido no repite el aviso').toEqual([]);
  api.falloGet = null;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#userRows [data-user]')).not.toHaveCount(0);
  expect(await avisos(page)).toEqual([]);
  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: el lápiz edita y da de baja con la API', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  await entrarAUsuarios(page);
  await expect(page.locator('#userRows tr')).toHaveCount(4);
  // El diálogo se abre después de pedir opciones e historial: espera a que esté abierto.
  const lapiz = async (id) => {
    await page.locator(`#userRows [data-user="${id}"]`).click();
    await expect(page.locator('#editor')).toHaveAttribute('open', '');
  };
  const valor = (campo) => page.locator(`#modalContent [name="${campo}"]`).inputValue();
  const llenar = async (datos) => { for (const [campo, v] of Object.entries(datos)) await page.locator(`#modalContent [name="${campo}"]`).fill(v); };
  const elegir = (campo, v) => page.locator(`#modalContent [name="${campo}"]`).selectOption(v);
  const enviar = async () => { await page.locator('#submitModal').click(); await page.waitForTimeout(150); };

  // Diálogo «Editar usuario»: los mismos campos del alta, ya llenos, más el estado (así se da de baja).
  await lapiz('uuid-301');
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  expect(await textos(page, '#modalTitle')).toEqual(['Editar usuario']);
  expect(await textos(page, '#modalContent .modal-intro')).toEqual([
    'Los cambios se guardan en el SIGD. Si cambias el estado a «Inactivo», la persona ya no podrá entrar.',
  ]);
  // Fecha efectiva y motivo existen pero quedan ocultos hasta que cambie algo que los pida.
  expect(await textos(page, '#modalContent label:visible')).toEqual([
    'Número de empleado', 'Nombres', 'Primer apellido', 'Segundo apellido', 'Correo institucional', 'Rol institucional',
    'Campus / adscripción', 'Categoría docente', 'Carrera de adscripción', 'Estado',
  ]);
  await expect(page.locator('#m_movementDate')).toBeHidden();
  // Rol es obligatorio: su etiqueta lleva el asterisco, como los demás campos obligatorios.
  await expect(page.locator('#modalContent label[for="m_role"]')).toHaveClass(/required/);
  await expect(page.locator('#m_movementReason')).toBeHidden();
  expect([await valor('num'), await valor('nombres'), await valor('mail'), await valor('role'), await valor('status'),
    await valor('campusId'), await valor('categoryId'), await valor('careerId')])
    .toEqual(['301', 'Diana Cruz', 'diana.cruz@unistmo.example', 'Docente', 'Activo', 'c-ixt', 'g-ab', 'k-der']);

  // Revisión local antes de enviar: no llega al servidor.
  await llenar({ num: '001' });
  await enviar();
  expect(await avisos(page)).toEqual(['El número de empleado ya está asignado']);
  expect(api.patches).toEqual([]);
  await sinAvisos(page);

  // Corregir el correo de una cuenta sin activar: Django vuelve a mandar el aviso.
  await llenar({ num: '301', mail: 'diana.c@unistmo.example' });
  api.respuestaPatch = { status: 200, json: { invitacion_enviada: true } };
  await enviar();
  expect(await avisos(page)).toEqual(['Usuario guardado. Le enviamos otra vez el correo para activar su cuenta.']);
  await expect(page.locator('#editor')).not.toHaveAttribute('open', '');
  expect(api.patches.at(-1)).toEqual({
    id: 'uuid-301', metodo: 'PATCH', csrf: 'tok-prueba',
    cuerpo: { numero_empleado: '301', nombres: 'Diana Cruz', primer_apellido: '', segundo_apellido: '', correo: 'diana.c@unistmo.example', rol: 'DOCENTE', activo: true,
      campus: 'c-ixt', carrera: 'k-der', categoria: 'g-ab', fecha_efectiva: '2026-11-02', motivo: '' },
  });
  await expect(page.locator('#userRows')).toContainText('diana.c@unistmo.example');
  expect(api.gets).toBe(3); // al arrancar, al entrar a Usuarios y después de guardar
  await sinAvisos(page);

  // La única administración activa no se da de baja (revisión local, sin llamar al servidor).
  const antes = api.patches.length;
  await lapiz('uuid-001');
  await elegir('status', 'Inactivo');
  await enviar();
  expect(await avisos(page)).toEqual(['Debe mantenerse una cuenta de administración general activa']);
  expect(api.patches.length).toBe(antes);
  await page.locator('#cancelModal').click();
  await sinAvisos(page);

  // Dar de baja: pide motivo y confirmación; cancelar no envía; al aceptar, la tabla lo muestra «Inactivo».
  api.respuestaPatch = { status: 200 };
  await lapiz('uuid-118');
  expect(await valor('role')).toBe('Jefe de carrera');
  await elegir('status', 'Inactivo');
  await enviar();
  expect(await avisos(page)).toEqual(['Indica el motivo de la baja o la reactivación']);
  await sinAvisos(page);
  await llenar({ movementReason: 'Renuncia' });
  const preguntas = [];
  page.once('dialog', (d) => { preguntas.push(d.message()); d.dismiss(); });
  const enviadas = api.patches.length;
  await enviar();
  expect(preguntas).toEqual(['¿Dar de baja a Luis López? Ya no podrá entrar al SIGD.']);
  expect(api.patches.length).toBe(enviadas);
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  page.once('dialog', (d) => d.accept());
  await enviar();
  expect(await avisos(page)).toEqual(['Usuario guardado correctamente']);
  expect(api.patches.at(-1).cuerpo).toMatchObject({ rol: 'JEFE_CARRERA', activo: false, motivo: 'Renuncia' });
  expect(await textos(page, '#userRows tr:nth-child(2)')).toEqual(['Luis López luis.lopez@unistmo.example 118 Jefe de carrera Tehuantepec Inactivo']);
  await sinAvisos(page);

  // Si el servidor la rechaza (422), se muestra su mensaje y el diálogo sigue abierto.
  await lapiz('uuid-118');
  api.respuestaPatch = { status: 422, json: { codigo: 'regla_negocio', mensaje: 'El correo institucional ya está registrado.', detalle: { campo: 'correo' } } };
  await enviar();
  await expect.poll(() => avisos(page)).toEqual(['El correo institucional ya está registrado.']);
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await page.locator('#cancelModal').click();
  await sinAvisos(page);

  // Una cuenta sin rol conserva «Sin rol (anterior)»: guardarla así no cambia sus roles (no se envía «rol»).
  api.respuestaPatch = { status: 200 };
  await lapiz('uuid-500');
  expect(await valor('role')).toBe('Sin rol');
  await elegir('status', 'Activo');
  await enviar();
  await llenar({ movementReason: 'Reingreso' });
  page.once('dialog', (d) => d.accept());
  await enviar();
  expect(api.patches.at(-1).cuerpo).toEqual({
    numero_empleado: '500', nombres: 'Cuenta Baja', primer_apellido: '', segundo_apellido: '', correo: 'baja@unistmo.example', activo: true,
    campus: null, carrera: null, categoria: null, fecha_efectiva: '2026-11-02', motivo: 'Reingreso',
  });

  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: campos que aparecen, carreras por campus, movimientos, historiales y filtro', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  await entrarAUsuarios(page);
  await expect(page.locator('#userRows tr')).toHaveCount(4);
  const elegir = (campo, v) => page.locator(`#modalContent [name="${campo}"]`).selectOption(v);
  const visible = (campo) => page.locator(`#modalContent [name="${campo}"]`).isVisible();
  const enviar = async () => { await page.locator('#submitModal').click(); await page.waitForTimeout(150); };

  // «Sin activar» en el filtro de estado: solo Diana.
  await page.locator('#userStatusChips button', { hasText: 'Sin activar' }).click();
  expect(await textos(page, '#userRows tr')).toEqual(['Diana Cruz diana.cruz@unistmo.example 301 Docente Ixtepec Sin activar']);
  await page.locator('#userStatusChips button', { hasText: /^\s*Activos\s*$/ }).click();
  expect((await textos(page, '#userRows tr')).map((t) => t.split(' ')[0])).toEqual(['Carlos', 'Luis']);
  await page.locator('#userStatusChips button', { hasText: 'Todos los estados' }).click();

  // Alta: con Rectoría desaparecen categoría y carrera; con Docente vuelven. Ixtepec ofrece solo sus 4 carreras.
  await page.locator('#newUser').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  expect([await visible('categoryId'), await visible('careerId')]).toEqual([true, true]);
  await elegir('role', 'Rectoría');
  expect([await visible('categoryId'), await visible('careerId')]).toEqual([false, false]);
  await elegir('role', 'Docente');
  await elegir('campusId', 'c-ixt');
  expect(await textos(page, '#modalContent [name="careerId"] option')).toEqual(['Seleccionar carrera',
    'Licenciatura en Ciencias Empresariales', 'Licenciatura en Comercio Exterior y Gestión de Aduanas', 'Licenciatura en Derecho',
    'Ingeniería en Desarrollo de Software y Sistemas Inteligentes']);

  // Carrera de otro campus forzada en el selector: aviso local, sin POST.
  for (const [campo, v] of Object.entries({ num: '310', nombres: 'Mara', primerApellido: 'Luna', mail: 'mara@unistmo.example' })) await page.locator(`#modalContent [name="${campo}"]`).fill(v);
  await elegir('categoryId', 'g-aa');
  await page.locator('#modalContent [name="careerId"]').evaluate((sel) => { sel.add(new Option('Ingeniería Industrial', 'k-ind')); sel.value = 'k-ind'; });
  await enviar();
  expect(await avisos(page)).toEqual(['Selecciona una carrera vigente del campus indicado']);
  expect(api.posts).toEqual([]);
  await page.locator('#cancelModal').click();
  await sinAvisos(page);

  // Editar a Luis: los cuatro historiales salen de GET usuarios/<id>/; fecha y motivo solo aparecen al cambiar algo institucional.
  await page.locator('#userRows [data-user="uuid-118"]').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  expect(api.detalles).toEqual(['uuid-118']);
  expect(await textos(page, '#modalContent details summary')).toEqual([
    'Historial de roles 2 movimientos', 'Historial de carreras 1 movimiento', 'Historial de categorías 2 movimientos', 'Historial de estados 1 movimiento',
  ]);
  expect(await page.locator('#modalContent details').nth(2).locator('.v36-event').allTextContents().then((t) => t.map(limpio))).toEqual([
    'Titular B 01/03/2026 – vigente · Promoción', 'Titular A 01/01/2026 – 28/02/2026 · Alta inicial',
  ]);
  expect([await visible('movementDate'), await visible('movementReason')]).toEqual([false, false]);
  await elegir('categoryId', 'g-ta');
  expect([await visible('movementDate'), await visible('movementReason')]).toEqual([true, true]);
  expect(await page.locator('#modalContent [name="movementDate"]').inputValue()).toBe('2026-11-02');
  await enviar();
  expect(await avisos(page)).toEqual(['Indica la fecha efectiva y el motivo del movimiento']);
  expect(api.patches).toEqual([]);
  await sinAvisos(page);
  await page.locator('#modalContent [name="movementReason"]').fill('Promoción');
  await enviar();
  expect(api.patches.at(-1).cuerpo).toMatchObject({ categoria: 'g-ta', fecha_efectiva: '2026-11-02', motivo: 'Promoción' });

  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: en una pantalla baja, el diálogo se desplaza hasta «Estado» y los botones', async ({ page }) => {
  await preparar(page);
  apiFalsa(page);
  await entrarAUsuarios(page);
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.locator('#userRows [data-user="uuid-118"]').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  // El diálogo es más alto que la pantalla: con la rueda del ratón se llega a «Estado» (no queda cortado).
  // (Se usa la rueda y no scrollIntoView: un contenedor con overflow:hidden se mueve por código, pero no a mano.)
  const estado = page.locator('#modalContent [name="status"]');
  await page.locator('#modalContent [name="num"]').hover();
  await page.mouse.wheel(0, 2000);
  await expect(estado).toBeInViewport({ ratio: 1 });
  await estado.selectOption('Inactivo');
  await expect(estado).toHaveValue('Inactivo');
  // «Guardar» sigue a la vista mientras se desplaza.
  await expect(page.locator('#submitModal')).toBeInViewport({ ratio: 1 });
});

test('usuarios en modo SIGD: una cuenta sin activar muestra su estado y no ofrece Activo ni Inactivo', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  await entrarAUsuarios(page);
  await page.locator('#userRows [data-user="uuid-301"]').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  // En lugar del selector Activo/Inactivo: «Sin activar» como etiqueta (no una caja de texto) y el porqué.
  await expect(page.locator('#modalContent select[name="status"]')).toHaveCount(0);
  await expect(page.locator('#modalContent input:not([type="hidden"])[id*="status"]')).toHaveCount(0);
  expect(await textos(page, '#v42Estado .status')).toEqual(['Sin activar']);
  expect(await textos(page, '#modalContent #v42EstadoNota')).toEqual(['Pasará a «Activo» cuando la persona active su cuenta.']);
  // Guardar otros cambios no toca su estado.
  await page.locator('#modalContent [name="nombres"]').fill('Diana Isabel Cruz');
  await page.locator('#submitModal').click();
  await expect(page.locator('#editor')).not.toHaveAttribute('open', '');
  expect(api.patches.at(-1).cuerpo).toMatchObject({ nombres: 'Diana Isabel Cruz', activo: true });
  // Una cuenta activa sí conserva el selector.
  await page.locator('#userRows [data-user="uuid-118"]').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await expect(page.locator('#modalContent select[name="status"] option')).toHaveText(['Activo', 'Inactivo']);
  expect(errores, 'errores de consola').toEqual([]);
});

test('usuarios en modo SIGD: la lista se actualiza al volver a la pestaña y al entrar a Usuarios', async ({ page }) => {
  const errores = await preparar(page);
  const api = apiFalsa(page);
  await entrarAUsuarios(page);
  const fila = page.locator('#userRows tr', { hasText: 'Diana Cruz' });
  await expect(fila).toContainText('Sin activar');
  // Diana activa su cuenta en otra pestaña o en otra computadora.
  const activar = () => { api.lista = api.lista.map((u) => (u.id === 'uuid-301' ? { ...u, pendiente_activacion: false, estado: 'activo' } : u)); };
  activar();
  // Al volver a la pestaña del navegador, la lista se pide otra vez.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(fila).toContainText('Activo');
  await expect(fila).not.toContainText('Sin activar');
  // Al entrar a Usuarios desde otra sección también.
  const antes = api.gets;
  await page.locator('#ni .ni', { hasText: 'Inicio' }).click();
  await page.locator('#ni .ni', { hasText: 'Usuarios' }).click();
  await expect.poll(() => api.gets).toBeGreaterThan(antes);
  expect(errores, 'errores de consola').toEqual([]);
});
