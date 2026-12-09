// Solo se carga explícitamente desde las pruebas; nunca desde el servidor o Docker.
const RealDate=Date;
globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-11-30T18:00:00Z']))}static now(){return RealDate.parse('2026-11-30T18:00:00Z')}};
