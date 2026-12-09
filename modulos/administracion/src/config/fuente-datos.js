/* De dónde salen las CUENTAS de la pantalla de usuarios, elegido AL COMPILAR (como environment.fuenteDatos de Angular).
   - 'local': localStorage (almacen-local.js). Con `npm run dev`, `npm test` y `npm run build`: el módulo solo, sin backend.
   - 'http':  la API de Django (repositorio/cuentas-http.js). Con `npm run build:sigd`, que compila en modo «sigd»
     (vite.integracion.config.mjs): es lo que carga el SIGD.
   Lo demás (catálogos, solicitudes, periodos, permisos, bitácora) sigue en localStorage en los dos modos. */
export const FUENTE_CUENTAS = import.meta.env.MODE === 'sigd' ? 'http' : 'local';
