/* Usuarios · VISTA DE DIÁLOGOS (ADR-006, MVC) · diálogo «Nuevo / Editar usuario» (antes usuarios/dialogo.js) y sus
   campos docentes (antes usuarios/docentes.js: v41TeachingOptions y v41UpdateTeaching).
   Solo pinta y lee el formulario; nunca toca la base ni el repositorio: la cuenta la recibe del controlador y las
   adscripciones, categorías y carreras que ofrece las pide a `datos` (el modelo). El HTML que genera es el mismo de antes.
   No usa el document global: `document` llega por env y es el del Shadow DOM del módulo. */
import { stateTag } from '../../../core/utilidades.js';

export function crearVistaDialogosUsuarios({ $, esc, input, select, openDialog, labelRoles, document, hoyLocal, datos }) {

  function selectInstitutionalArea(current=''){
   const {campuses,official}=datos.adscripcionesDisponibles(current);
   const options=[...campuses.map(x=>({value:x.name,label:x.name+(x.status==='Histórico'?' (histórico)':'')})),...official.map(x=>({value:x.name,label:x.name})),{value:'Institucional',label:'Institucional (servicios centrales)'}];
   if(current&&!options.some(x=>x.value===current))options.push({value:current,label:current+' (adscripción anterior)',legacy:true});
   const unique=[...new Map(options.map(x=>[x.value,x])).values()];
   return `<div class="form-field"><label class="required" for="m_area">Campus / adscripción</label><select id="m_area" name="area" required><option value="">Selecciona una adscripción</option>${unique.map(x=>`<option value="${esc(x.value)}" ${current===x.value?'selected':''}>${esc(x.label)}</option>`).join('')}</select></div>`;
  }

  function v36Assignments(user){
   if(!user)return '';
   const records=Array.isArray(user.assignmentHistory)?user.assignmentHistory:[];
   return `<details class="v36-assignment-history"><summary>Historial de adscripciones <span class="status neutral">${records.length} movimientos</span></summary><div class="v36-timeline">${records.length?records.slice().reverse().map(x=>`<div class="v36-event"><strong>${esc(x.from||'Alta inicial')} → ${esc(x.to)}</strong><small>${esc(x.when)} · ${esc(x.reason||'Actualización institucional')}</small></div>`).join(''):'<p class="muted">Los cambios de adscripción aparecerán aquí.</p>'}</div></details>`;
  }

  // ───── Campos docentes (categoría y carrera de adscripción) ─────
  function v41TeachingOptions(user){
   const categories=datos.categoriasDisponibles(user);
   const options=categories.map(x=>`<option value="${esc(x.code)}" ${x.code===user?.categoryCode?'selected':''}>${esc(x.name)}${x.status==='Histórico'?' (histórica)':''}</option>`).join('');
   return `<div class="v41-form-specific-fields" id="v41TeachingFields"><div class="form-field"><label class="required" for="v41Category">Categoría docente</label><select class="v41-reference-select" name="categoryCode" id="v41Category"><option value="">Seleccionar categoría</option>${options}</select></div><div class="form-field"><label class="required" for="v41Career">Carrera de adscripción</label><select class="v41-reference-select" name="careerCode" id="v41Career"><option value="">Seleccionar carrera</option></select></div></div>`;
  }
  function v41UpdateTeaching(user,reset=false){
   const role=document.querySelector('#editor [name="role"]')?.value;
   const area=document.querySelector('#editor [name="area"]')?.value;
   const container=$('v41TeachingFields'),career=$('v41Career'),category=$('v41Category');
   if(!container||!career||!category)return;
   const academic=datos.esAcademico(role);container.hidden=!academic;
   category.required=career.required=academic;
   if(!academic){category.value='';career.value='';return}
   const current=reset?'':career.value||user?.careerCode||'';
   const available=datos.carrerasDisponibles(area,current);
   career.innerHTML='<option value="">Seleccionar carrera</option>'+available.map(x=>`<option value="${esc(x.code)}" ${x.code===current?'selected':''}>${esc(x.name)}${x.status==='Histórico'?' (histórica)':''}</option>`).join('');
  }

  // Diálogo «Nuevo / Editar usuario»; u = la cuenta a editar, o undefined para una nueva. Antes eran 2 capas: la
  // base y una capa v41 que, después de abrir el diálogo, le agregaba los campos docentes. Aquí, una sola función.
  function abrirUsuario(u){
   // Paso 1 (base) · Datos de la cuenta, adscripción, historial de roles, fecha y motivo, historial de adscripciones.
   openDialog(u?'Editar usuario':'Nuevo usuario','USUARIOS Y PERMISOS',`<div class="fields">${input('num','Número de empleado',u?.num)}${input('name','Nombre completo',u?.name)}<div class="form-field span-all"><label class="required" for="m_mail">Correo institucional</label><input class="field" id="m_mail" name="mail" type="email" required value="${esc(u?.mail)}"></div>${select('role','Rol institucional',labelRoles,u?.role||'Docente')}${selectInstitutionalArea(u?.area)}${select('status','Estado',['Activo','Inactivo'],u?.status||'Activo')}</div>${u?`<div class="soft-divider"></div><h3>Historial de roles</h3><div class="list">${(u.history||[]).map(t=>`<div class="list-row"><div class="list-icon"><i class="ti ti-arrow-left-right"></i></div><div class="details"><strong>${esc(t)}</strong></div></div>`).join('')}</div>`:''}${u?`<div class="soft-divider"></div><div class="fields v37-reason-fields"><div class="form-field"><label for="v37_userDate">Fecha efectiva del movimiento</label><input id="v37_userDate" name="movementDate" type="date" class="field" value="${hoyLocal()}"></div><div class="form-field"><label for="v37_userReason">Motivo del cambio</label><input id="v37_userReason" name="movementReason" class="field" maxlength="180" placeholder="Ej. Reasignación institucional"></div></div>`:''}${v36Assignments(u)}`)
   // Paso 1b (fix/usuarios-rol-estado-anterior) · Un rol o un estado que ya no está en la lista (cuenta de una versión
   // anterior) se ofrece marcado «(anterior)» y queda elegido: guardar sin tocarlo lo conserva (el paso 6 del guardado lo
   // acepta) y se puede cambiar a uno válido. Antes el selector quedaba en la primera opción y la cuenta cambiaba sin aviso.
   for(const [campo,lista] of [['role',labelRoles],['status',['Activo','Inactivo']]]){
    const v=u?.[campo];if(!v||lista.includes(v))continue;
    const o=document.createElement('option');o.value=v;o.textContent=v+' (anterior)';
    const sel=document.querySelector(`#editor [name="${campo}"]`);sel.append(o);sel.value=v;
   }
   // Paso 2 (v41) · Campos docentes (categoría y carrera) e historial de carreras de adscripción.
   const user=u;
   const role=document.querySelector('#editor [name="role"]'),area=document.querySelector('#editor [name="area"]');
   const target=area?.closest('.form-field');if(!target)return;
   target.insertAdjacentHTML('afterend',v41TeachingOptions(user));
   v41UpdateTeaching(user);
   role.addEventListener('change',()=>v41UpdateTeaching(user));
   area.addEventListener('change',()=>v41UpdateTeaching(user,true));
   if(user){
    const changes=user.careerHistory||[];
    const block=document.createElement('details');block.className='v36-assignment-history';
    block.innerHTML=`<summary>Historial de carreras de adscripción <span class="status neutral">${changes.length} movimientos</span></summary><div class="v36-timeline">${changes.length?changes.slice().reverse().map(x=>`<div class="v36-event"><strong>${esc(x.from||'Sin asignación')} → ${esc(x.to||'Sin asignación')}</strong><small>${esc(x.when)} · ${esc(x.reason||'Cambio institucional')}</small></div>`).join(''):'<p class="muted">No hay movimientos registrados.</p>'}</div>`;
    $('modalContent').append(block);
   }
  }

  // Modo SIGD · diálogo «Nuevo usuario» para la API: nombres y apellidos por separado, los 8 roles, campus (con
  // «Institucional») y, para Docente y Jefe de carrera, categoría y carrera (solo las del campus elegido). Sin estado:
  // el alta siempre es activa. opciones = {campus, carreras, categorias} de la API.
  // Con u (la cuenta a editar) es «Editar usuario»: los mismos campos ya llenos, más el estado (así se da de baja),
  // fecha efectiva y motivo (aparecen solo cuando cambia algo que los pide) y los cuatro historiales (historial, de la
  // API). Un valor que ya no está en la lista (p. ej. «Sin rol» o un campus cerrado) se ofrece «(anterior)» y queda elegido.
  const TEXTO_INSTITUCIONAL='Institucional (servicios centrales)';
  function abrirAlta(rolesDelAlta,opciones,u,historial){
   // Una cuenta sin activar no se cambia a mano: pasa a «Activo» sola cuando la persona crea su contraseña. Se muestra
   // su estado sin poder elegirlo; el campo oculto manda el estado de siempre, así guardar otros cambios no lo toca.
   const sinActivar=`<div class="form-field" id="v42Estado"><label>Estado</label><div>${stateTag('Sin activar')}</div><small class="muted" id="v42EstadoNota">Pasará a «Activo» cuando la persona active su cuenta.</small><input type="hidden" name="status" value="${esc(u?.status??'')}"></div>`;
   const estado=!u?'':u.pendingActivation&&u.status==='Activo'?sinActivar:select('status','Estado',['Activo','Inactivo'],u.status);
   const opcion=(valor,texto,elegido)=>`<option value="${esc(valor)}" ${valor===elegido?'selected':''}>${esc(texto)}</option>`;
   const campus=[opcion('',TEXTO_INSTITUCIONAL,u?.campusId||''),...opciones.campus.map(c=>opcion(c.id,c.nombre,u?.campusId))];
   if(u?.campusId&&!opciones.campus.some(c=>c.id===u.campusId))campus.push(opcion(u.campusId,u.area+' (anterior)',u.campusId));
   const categorias=[opcion('','Seleccionar categoría',''),...opciones.categorias.map(c=>opcion(c.id,c.nombre,u?.categoryId))];
   if(u?.categoryId&&!opciones.categorias.some(c=>c.id===u.categoryId))categorias.push(opcion(u.categoryId,u.categoryName+' (anterior)',u.categoryId));
   const campo=(id,etiqueta,nombre,opcionesHtml)=>`<div class="form-field" id="${id}"><label class="required" for="m_${nombre}">${etiqueta}</label><select id="m_${nombre}" name="${nombre}">${opcionesHtml}</select></div>`;
   const movimiento=u?`<div class="form-field hidden" id="v42Fecha"><label for="m_movementDate">Fecha efectiva del movimiento</label><input id="m_movementDate" name="movementDate" type="date" class="field" value="${hoyLocal()}"></div><div class="form-field hidden" id="v42Motivo"><label for="m_movementReason">Motivo del cambio</label><input id="m_movementReason" name="movementReason" class="field" maxlength="180" placeholder="Ej. Reasignación institucional"></div>`:'';
   openDialog(u?'Editar usuario':'Nuevo usuario','USUARIOS Y PERMISOS',`<div class="fields">${input('num','Número de empleado',u?.num)}${input('nombres','Nombres',u?.nombres)}${input('primerApellido','Primer apellido',u?.primerApellido,!u||Boolean(String(u.primerApellido||'').trim()))}${input('segundoApellido','Segundo apellido',u?.segundoApellido,false)}<div class="form-field span-all"><label class="required" for="m_mail">Correo institucional</label><input class="field" id="m_mail" name="mail" type="email" required value="${esc(u?.mail??'')}"></div>${select('role','Rol institucional',rolesDelAlta,u?.role||'Docente')}${campo('v42Campus','Campus / adscripción','campusId',campus.join(''))}${campo('v42Categoria','Categoría docente','categoryId',categorias.join(''))}${campo('v42Carrera','Carrera de adscripción','careerId','')}${estado}${movimiento}</div>${u?historiales(historial||{}):''}`);
   document.querySelector('#editor label[for="m_role"]').classList.add('required');
   if(u?.role&&!rolesDelAlta.includes(u.role)){
    const o=document.createElement('option');o.value=u.role;o.textContent=u.role+' (anterior)';
    const sel=document.querySelector('#editor [name="role"]');sel.append(o);sel.value=u.role;
   }
   const $campo=(n)=>document.querySelector(`#editor [name="${n}"]`);
   // Carreras del campus elegido (y la actual de la cuenta si su campus no cambió).
   function pintarCarreras(elegida){
    const campusId=$campo('campusId').value;
    const lista=opciones.carreras.filter(c=>c.campus.includes(campusId));
    const actual=u?.careerId&&campusId===u.campusId&&!lista.some(c=>c.id===u.careerId)?[opcion(u.careerId,u.careerName+' (anterior)',elegida)]:[];
    $campo('careerId').innerHTML=[opcion('','Seleccionar carrera',''),...lista.map(c=>opcion(c.id,c.nombre,elegida)),...actual].join('');
   }
   // Muestra u oculta categoría y carrera (rol académico) y fecha y motivo (cambió algo que los pide).
   function actualizar(){
    const academico=datos.esAcademico($campo('role').value);
    for(const id of ['v42Categoria','v42Carrera'])$(id).classList.toggle('hidden',!academico);
    // Docente y Jefe de carrera necesitan campus: la opción vacía no es «Institucional», es «Seleccionar campus».
    $campo('campusId').options[0].textContent=academico?'Seleccionar campus':TEXTO_INSTITUCIONAL;
    if(!u)return;
    const igual=(a,b)=>(a||'')===(b||'');
    const cambia=$campo('role').value!==u.role||!igual($campo('campusId').value,u.campusId)||$campo('status').value!==u.status
     ||academico&&(!igual($campo('careerId').value,u.careerId)||!igual($campo('categoryId').value,u.categoryId));
    for(const id of ['v42Fecha','v42Motivo'])$(id).classList.toggle('hidden',!cambia);
   }
   pintarCarreras(u?.careerId||'');
   actualizar();
   $campo('role').addEventListener('change',actualizar);
   $campo('campusId').addEventListener('change',()=>{pintarCarreras('');actualizar()});
   for(const n of ['careerId','categoryId','status'])$campo(n)?.addEventListener('change',actualizar);
  }

  // Los cuatro historiales de la cuenta (de la API), cada tramo con sus fechas y su motivo; el más reciente primero.
  function historiales(h){
   const fecha=(f)=>f?f.split('-').reverse().join('/'):'';
   const bloque=(titulo,tramos=[])=>`<details class="v36-assignment-history"><summary>${titulo} <span class="status neutral">${tramos.length} ${tramos.length===1?'movimiento':'movimientos'}</span></summary><div class="v36-timeline">${tramos.length?tramos.map(t=>`<div class="v36-event"><strong>${esc(t.nombre)}</strong> <small>${esc(fecha(t.inicio)||'Sin fecha')} – ${esc(t.fin?fecha(t.fin):'vigente')} · ${esc(t.motivo||'Sin motivo registrado')}</small></div>`).join(''):'<p class="muted">No hay movimientos registrados.</p>'}</div></details>`;
   return bloque('Historial de roles',h.roles)+bloque('Historial de carreras',h.carreras)+bloque('Historial de categorías',h.categorias)+bloque('Historial de estados',h.estados);
  }

  // Pregunta de confirmación (dar de baja). Devuelve si la persona aceptó.
  const confirmar = (texto) => globalThis.confirm(texto);

  function cerrarDialogo(){ $('editor').close(); }

  return { abrirUsuario, abrirAlta, cerrarDialogo, confirmar };
}
