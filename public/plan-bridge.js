/* Plan original, misma sesión canónica. Angular es dueño del enrutamiento entre módulos. */
(() => {
  if (window.parent === window) return;
  const send = (type, data = {}) => parent.postMessage({ type, ...data }, location.origin);
  const route = new URLSearchParams(location.search).get('pantalla') || 'mi-plan';
  const pages = { 'mi-plan': 'home', historial: 'history', bandeja: 'inbox', notificaciones: 'notes', ayuda: 'help' };
  const originalOpen = open;
  open = function (mod) {
    if (route === 'clave') { send('sigd:clave-actualizada'); return; }
    if (mod !== 'plan') { send('sigd:modulo', { modulo: mod }); return; }
    originalOpen(mod);
    if (pages[route] && route !== 'mi-plan') { PT.navGo(pages[route]); nav(); }
  };
  $('out').onclick = async () => {
    try { await PT.settle(); await SIGD.request('/logout', 'POST', {}); send('sigd:sesion-cerrada'); }
    catch (error) { alert(error.message); }
  };
  if (U) open(U.mods.includes('plan') ? 'plan' : U.mods[0]);
  // Si expira la sesión, el marco de Angular vuelve al acceso; el iframe no muestra un segundo login.
  const request = SIGD.request.bind(SIGD);
  SIGD.request = async (...args) => {
    try { return await request(...args); }
    catch (error) { if (error.status === 401) send('sigd:sesion-cerrada'); throw error; }
  };
})();
