/* Repositorio · almacén del MODO SIGD (ADR-006): envuelve a otro adaptador (almacen-local.js) y le quita las cuentas.
   En modo SIGD las cuentas son de Django (cuentas-http.js): no deben salir ni guardarse en localStorage, para que la
   pantalla nunca muestre las cuentas de ejemplo de la semilla ni guarde copias viejas. Lo demás (catálogos,
   solicitudes, periodos, permisos, bitácora) se carga y se guarda igual que siempre.
   - cargar(): lo del adaptador, con «users» vacío.
   - guardar(db): guarda todo menos las cuentas («users» vacío); la base en memoria no cambia. */
export function crearAlmacenSinCuentas(adaptador) {
  return {
    cargar: () => ({ ...adaptador.cargar(), users: [] }),
    guardar: (db) => adaptador.guardar({ ...db, users: [] }),
  };
}
