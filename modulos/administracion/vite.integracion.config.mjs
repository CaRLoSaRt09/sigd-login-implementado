// Compila el módulo para integrarlo en el SIGD (Angular).
// Genera un solo script, ../../frontend/public/modulos/administracion/administracion.js,
// que expone window.SigdAdministracion.NX (mount, go, active, onChange).
// Uso: npm run build:sigd
import { defineConfig } from 'vite';

export default defineConfig({
  // Modo «sigd»: las cuentas salen de la API de Django (src/config/fuente-datos.js).
  mode: 'sigd',
  build: {
    lib: {
      entry: 'src/modules/admin/host.js',
      name: 'SigdAdministracion',
      formats: ['iife'],
      fileName: () => 'administracion.js',
    },
    outDir: '../../frontend/public/modulos/administracion',
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
