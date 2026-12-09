/* Usuarios y permisos · CONTROLADOR (ADR-006, MVC).
   - Lista: lee los filtros de la vista, le pide al modelo las cuentas y los conteos, y le dice a la vista qué pintar,
     en el mismo orden de antes: tarjetas, filas y botones. init() conecta la importación, los filtros y las opciones
     del filtro de rol, en ese orden.
   - Permisos por rol: recuerda el rol elegido mientras la página esté abierta (antes window._selectedPermissionRole)
     y, al marcar una casilla, le pide el cambio al modelo y avisa.
   - Importación: lee el archivo elegido y le pide al modelo que agregue las cuentas; luego guarda, repinta y avisa.
   - Diálogo y guardado: abre el diálogo (setModal antes de abrirlo) y guarda con el mismo orden de antes
     (usuarios/guardar.js): avisos, guardado, cierre del diálogo, repintado e historiales (pasos 10 y 11).
   - Modo SIGD (modelo.enSigd): la lista se pide a la API al arrancar y después de cada alta o edición; «Nuevo
     usuario» envía el alta y el lápiz, la edición (también dar de baja, con el estado «Inactivo», motivo y
     confirmación). El diálogo se abre con las opciones de campus, carreras y categorías y, al editar, con el historial
     de la cuenta; importar solo
     avisa, porque aún no tiene API. Todo pasa por el modelo: el controlador no conoce el adaptador HTTP. En modo
     local todo es como antes.
   Sin reglas de negocio ni acceso a datos. */
const MSJ_CARGANDO = 'Cargando cuentas…';
const MSJ_NO_CARGO = 'No se pudieron cargar las cuentas.';
const MSJ_GUARDADO = 'Usuario guardado correctamente';
const MSJ_AVISO_REENVIADO = 'Usuario guardado. Le enviamos otra vez el correo para activar su cuenta.';
const MSJ_AVISO_NO_SALIO = 'Usuario guardado, pero no se pudo enviar el correo de aviso. Pide a la persona que entre a «Activar mi cuenta».';
const MSJ_SIN_IMPORTACION = 'La importación todavía no está conectada al servidor.';

export function crearControladorUsuarios({ modelo, vista, dialogos, vistaPermisos, labelRoles, getModal, setModal, notify, renderTodo }) {
  let rolElegido;
  const enSigd = modelo.enSigd;
  // Modo SIGD: 'cargando' hasta que llega la lista, 'error' si no llegó, 'lista' cuando ya está.
  let estadoLista = enSigd ? 'cargando' : 'lista';
  let enviando = false;

  // ───── Lista ─────
  function render() {
    vista.pintarTarjetas(modelo.activosPorGrupo());
    if (estadoLista === 'cargando') { vista.pintarAvisoLista(MSJ_CARGANDO); return; }
    if (estadoLista === 'error') { vista.pintarAvisoLista(MSJ_NO_CARGO); return; }
    const { q, r, s } = vista.leerFiltros();
    vista.pintarLista(modelo.filtrar(q, r, s), abrir);
  }

  function init() {
    if (enSigd) vista.alPulsarImportar(() => notify(MSJ_SIN_IMPORTACION));
    else vista.alImportar(importar);
    vista.alFiltrar(render);
    vista.agregarRoles(labelRoles);
    if (enSigd) { vista.agregarEstadoSinActivar(); recargar(); }
  }

  // Modo SIGD · al entrar a Usuarios o al volver a la pestaña del navegador se pide la lista otra vez: una cuenta pudo
  // activarse (o cambiar) mientras la pantalla estaba abierta. Sin aviso de «cargando»: la tabla se actualiza sola.
  let recargando = false;
  // Si la lista no había cargado (p. ej. el servidor se estaba reiniciando), lo intenta otra vez, sin repetir el aviso
  // de error: ya se mostró una vez.
  async function alMostrar() {
    if (!enSigd || estadoLista === 'cargando' || recargando) return;
    recargando = true;
    try { await recargar({ avisarError: estadoLista !== 'error' }); } finally { recargando = false; }
  }

  // Modo SIGD · pide la lista a la API, la pone en el repositorio y repinta todo (también los conteos de Inicio).
  async function recargar({ avisarError = true } = {}) {
    try {
      await modelo.cargarDelServidor();
      estadoLista = 'lista';
    } catch (err) {
      estadoLista = 'error';
      if (avisarError) notify(err.message);
    }
    renderTodo();
  }

  // ───── Permisos por rol ─────
  function renderPermisos() {
    if (!vistaPermisos.pintarPanel(rolElegido, (rol) => { rolElegido = rol; dibujarPermisos(); })) return;
    dibujarPermisos();
  }
  function dibujarPermisos() {
    const role = vistaPermisos.rolActual(); if (!role) return;
    vistaPermisos.pintarCasillas(modelo.permisosDe(role), (cap, marcado) => { modelo.cambiarPermiso(role, cap, marcado); notify('Permisos del rol actualizados'); });
  }

  // ───── Importación desde CSV ─────
  async function importar(file) {
    try {
      const { added, skipped } = modelo.importarCSV(await file.text());
      if (added) { modelo.guardar(); renderTodo(); }
      notify(added + ' usuario(s) importados · ' + skipped + ' omitidos');
    } catch (err) { notify('No se pudo importar: ' + err.message) }
  }

  // ───── Diálogo ─────
  // Modo SIGD: antes de abrir pide las opciones del diálogo y, al editar, el historial de la cuenta; si no llegan, avisa
  // y no abre.
  async function abrir(id) {
    const u = modelo.cuenta(id);
    if (enSigd) {
      const opciones = await modelo.cargarOpciones();
      if (!opciones.ok) { notify(opciones.mensaje); return }
      let historial = null;
      if (u) {
        const detalle = await modelo.cargarDetalle(u.id);
        if (!detalle.ok) { notify(detalle.mensaje); return }
        historial = detalle.historial;
      }
      setModal('user', u?.id ?? null);
      dialogos.abrirAlta(modelo.rolesDelAlta(), opciones, u, historial);
      return;
    }
    setModal('user', u?.id || null);
    dialogos.abrirUsuario(u);
  }

  // ───── Guardado (lo llama formulario/index.js con la acción 'user') ─────
  // Modo SIGD · revisión local, alta en la API y, si salió bien, aviso, cierre y lista nueva. Si el servidor la
  // rechaza, muestra su mensaje y deja el diálogo abierto. «enviando» evita mandar dos veces con doble clic.
  // Con una cuenta en el diálogo (getModal().item) es una edición: PATCH en lugar de POST.
  async function guardarEnSigd(f) {
    if (enviando) return;
    const id = getModal().item;
    const aviso = id ? modelo.revisarEdicion(f, id) : modelo.revisarAlta(f); if (aviso) { notify(aviso); return }
    // Dar de baja pide confirmación: cancelar no envía nada y deja el diálogo abierto.
    const pregunta = id ? modelo.preguntaDeBaja(f, id) : null;
    if (pregunta && !dialogos.confirmar(pregunta)) return;
    enviando = true;
    try {
      const r = id ? await modelo.editarEnServidor(id, f) : await modelo.darDeAltaEnServidor(f);
      if (!r.ok) { notify(r.mensaje); return }
      if (!id) notify(r.invitacionEnviada ? 'Usuario guardado. Le enviamos un correo para activar su cuenta.' : MSJ_AVISO_NO_SALIO);
      // Edición: solo hay aviso de correo si se corrigió el de una cuenta sin activar (invitacionEnviada no es null).
      else notify(r.invitacionEnviada === true ? MSJ_AVISO_REENVIADO : r.invitacionEnviada === false ? MSJ_AVISO_NO_SALIO : MSJ_GUARDADO);
      dialogos.cerrarDialogo();
      await recargar();
    } finally { enviando = false; }
  }

  function guardar(f) {
    if (enSigd) return guardarEnSigd(f);
    const modalItem = getModal().item;
    // Paso 1 · Categoría y carrera de docentes; motivo del cambio de carrera.
    let aviso = modelo.revisarDocente(f, modalItem); if (aviso) { notify(aviso); return }
    // Paso 4 · Fecha y motivo de los movimientos.
    aviso = modelo.revisarMovimiento(f, modalItem); if (aviso) { notify(aviso); return }
    // Paso 5 · Anotar el estado anterior para los historiales de los pasos 10 y 11.
    const antes = modelo.anotar(modalItem);
    // Pasos 6 y 7 · Administración general, número, correo, adscripción, vigencia y motivo.
    aviso = modelo.revisar(f, modalItem); if (aviso) { notify(aviso); return }
    // Paso 9 · Guardar la cuenta (ya no tiene avisos: los da el paso 6).
    modelo.guardarCuenta(f, modalItem);
    notify(MSJ_GUARDADO); dialogos.cerrarDialogo(); renderTodo();
    // Pasos 10 y 11 · Historiales de adscripción y de carrera, y la base se guarda una vez.
    // Antes corrían «si la bitácora creció» y guardaban la base hasta tres veces; el paso 9 siempre la hace crecer.
    modelo.historialAdscripcion(f, antes);
    modelo.historialCarrera(f, modalItem, antes);
    modelo.guardar();
  }

  return { render, init, abrir, guardar, renderPermisos, alMostrar };
}
