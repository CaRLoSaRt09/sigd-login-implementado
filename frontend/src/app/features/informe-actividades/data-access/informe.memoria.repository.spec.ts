import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import { ErrorApi } from '../../../core/http/api';
import { CODIGO_DEMO, PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../core/sesion/sesion.repository';
import { SesionService } from '../../../core/sesion/sesion.service';
import { InformeMemoriaRepository, TIPO_EVIDENCIA_PDF } from './informe.memoria.repository';

const ANA = 'ana.ramirez@unistmo.example';
const LUIS = 'luis.lopez@unistmo.example';
const DIANA = 'diana.cruz@unistmo.example';
const COORDINACION = 'coordinacion.sigd@unistmo.example';

/** Espera que falle y devuelve `{status, codigo, mensaje, detalle}`. */
async function error(o: Observable<unknown>): Promise<ErrorApi & { status: number }> {
  try {
    await firstValueFrom(o);
  } catch (e) {
    const h = e as HttpErrorResponse;
    return { ...(h.error as ErrorApi), status: h.status };
  }
  throw new Error('Se esperaba un error');
}

describe('InformeMemoriaRepository', () => {
  let sesion: SesionService;
  let repo: InformeMemoriaRepository;
  const v = <T>(o: Observable<T>) => firstValueFrom(o);

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: SesionRepository, useClass: SesionMemoriaRepository }, InformeMemoriaRepository],
    });
    sesion = TestBed.inject(SesionService);
    repo = TestBed.inject(InformeMemoriaRepository);
    repo.ahora = () => '2026-12-06T18:00:00.000Z';
  });

  async function entrar(correo: string) {
    if (sesion.autenticado()) await sesion.cerrar();
    await v(sesion.iniciarAcceso({ correo, password: PASSWORD_DEMO }));
  }

  describe('docente', () => {
    it('Ana: informe DEVUELTO con 2 observaciones y su historial', async () => {
      await entrar(ANA);
      const inf = (await v(repo.actual()))!;
      expect(inf.estado).toBe('DEVUELTO');
      expect(inf.datos_generales).toEqual({ nombre: 'Ana Ramírez', categoria: 'Profesor-Investigador Titular A', carrera: 'Ingeniería en Computación', numero_empleado: '209', campus: 'Tehuantepec' });
      expect(inf.observaciones.map((o) => [o.clave_seccion, o.atendida_en])).toEqual([['A', null], ['B', null]]);
      expect(inf.docencia.cursos.map((c) => c.materia)).toEqual(['Programación Web', 'Bases de Datos']);

      const panel = await v(repo.panelDocente());
      expect(panel.periodo_activo).toMatchObject({ clave: '2026-2027 A', fecha_limite: '2026-12-15', umbral_reprobacion: 30 });
      expect(panel.informes.map((i) => [i.periodo_clave, i.estado, i.editable])).toEqual([
        ['2026-2027 A', 'DEVUELTO', true],
        ['2025-2026 B', 'APROBADO', false],
        ['2025-2026 A', 'DEVUELTO', false],
      ]);
    });

    it('Luis: borrador sin observaciones; no puede crear un segundo informe del periodo', async () => {
      await entrar(LUIS);
      const inf = (await v(repo.actual()))!;
      expect(inf.estado).toBe('BORRADOR');
      expect(inf.observaciones).toEqual([]);
      const e = await error(repo.crear());
      expect(e).toMatchObject({ status: 422, codigo: 'regla_negocio', mensaje: 'Ya tienes un informe activo para 2026-2027 A.' });
    });

    it('Diana (ya activada) no tiene informe y puede crearlo vacío', async () => {
      const d = await v(sesion.solicitarActivacion(DIANA));
      await v(sesion.activarCuenta(d.codigo_demo ?? CODIGO_DEMO, PASSWORD_DEMO));
      await entrar(DIANA);
      expect(await v(repo.actual())).toBeNull();
      const inf = await v(repo.crear());
      expect(inf.estado).toBe('BORRADOR');
      expect(inf.secciones.every((s) => s.estado === 'PENDIENTE')).toBe(true);
      expect(inf.docencia).toEqual({ cursos: [], sinodal: ['NO_APLICA'], sinodal_especificar: '' });
      expect((await v(repo.actual()))!.id).toBe(inf.id);
    });

    it('solo se elimina un borrador', async () => {
      await entrar(ANA);
      const ana = (await v(repo.actual()))!;
      expect(await error(repo.eliminar(ana.id))).toMatchObject({ status: 422, mensaje: 'Solo se puede eliminar un informe en borrador.' });
      await entrar(LUIS);
      const luis = (await v(repo.actual()))!;
      await v(repo.eliminar(luis.id));
      expect(await v(repo.actual())).toBeNull();
    });

    it('no se puede tocar el informe de otro docente ni uno de un periodo cerrado', async () => {
      await entrar(LUIS);
      expect((await error(repo.marcarSinActividad('inf-ana-2026A', 'B'))).status).toBe(403);
      expect(await error(repo.marcarSinActividad('inf-luis-2025A', 'B'))).toMatchObject({
        status: 422, mensaje: 'Periodo cerrado: solo se edita el periodo activo (2026-2027 A).',
      });
    });

    it('guardar y confirmar una sección B–I valida que tenga datos', async () => {
      await entrar(LUIS);
      const id = (await v(repo.actual()))!.id;
      expect(await error(repo.confirmarSeccion(id, 'D'))).toMatchObject({ status: 422, detalle: { seccion: 'D' } });
      const reg = { id: '', clave_seccion: 'D' as const, actividad_id: 'D.TUTORIAS', proyecto_id: null, origen_id: null, minutos_semanales: 0, valores: { tutorado: 'Ana López Ruiz' } };
      let inf = await v(repo.guardarSeccion(id, 'D', { registros: [reg] }));
      expect(inf.registros).toHaveLength(1);
      expect(inf.registros[0].id).not.toBe('');
      inf = await v(repo.confirmarSeccion(id, 'D'));
      expect(inf.secciones.find((s) => s.clave === 'D')!.estado).toBe('CONFIRMADA');
    });

    it('la sección A no se confirma con un curso sin justificar', async () => {
      await entrar(LUIS);
      const inf = (await v(repo.actual()))!;
      inf.docencia.cursos[1].justificacion = 'corta';
      await v(repo.guardarDocencia(inf.id, inf.docencia));
      expect(await error(repo.confirmarSeccion(inf.id, 'A'))).toMatchObject({
        status: 422, mensaje: 'Justifica la reprobación de Bases de Datos (35.7%), mínimo 10 caracteres.', detalle: { seccion: 'A', curso: 1 },
      });
    });

    it('evidencias: solo PDF de hasta 5 MB, con el tipo por defecto', async () => {
      await entrar(LUIS);
      const id = (await v(repo.actual()))!.id;
      const png = new File(['x'], 'foto.png', { type: 'image/png' });
      expect(await error(repo.subirEvidencia(id, png, null))).toMatchObject({ status: 422, mensaje: 'El archivo debe ser PDF de hasta 5 MB.' });
      const ev = await v(repo.subirEvidencia(id, new File(['%PDF'], 'constancia.pdf', { type: 'application/pdf' }), null));
      expect(ev).toMatchObject({ nombre_archivo: 'constancia.pdf', tipo_id: TIPO_EVIDENCIA_PDF });
      expect((await v(repo.obtener(id))).evidencias).toHaveLength(1);
      await v(repo.eliminarEvidencia(id, ev.id));
      expect((await v(repo.obtener(id))).evidencias).toHaveLength(0);
    });

    it('Coordinación no es docente: no tiene panel de docente', async () => {
      await entrar(COORDINACION);
      expect((await error(repo.panelDocente())).status).toBe(403);
    });
  });

  describe('flujo devuelto → enviado → devuelto / aprobado', () => {
    it('Ana atiende, completa y reenvía; Luis lo ve pendiente (nunca el suyo) y lo devuelve', async () => {
      await entrar(ANA);
      const id = (await v(repo.actual()))!.id;

      expect(await error(repo.enviar(id))).toMatchObject({ status: 422, codigo: 'regla_negocio', detalle: { seccion: 'B' } });

      let inf = await v(repo.atenderObservaciones(id));
      expect(inf.observaciones.every((o) => o.atendida_en)).toBe(true);
      await v(repo.marcarSinActividad(id, 'B'));
      inf = await v(repo.enviar(id));
      expect(inf).toMatchObject({ estado: 'ENVIADO', version: 2 });
      expect(inf.enviado_en).not.toBeNull();
      expect((await error(repo.guardarDocencia(id, inf.docencia))).mensaje).toBe('El informe está bloqueado: ya se envió a revisión o está aprobado.');

      await entrar(LUIS);
      const panel = await v(repo.panelJefatura());
      expect(panel.pendientes.map((p) => p.docente_nombre)).toEqual(['Ana Ramírez', 'Laura Pérez Santiago', 'Jorge López Martínez']);
      expect(panel.pendientes.some((p) => p.docente_nombre === 'Luis López')).toBe(false);
      expect(panel.revisados.map((r) => [r.docente_nombre, r.estado])).toEqual([['R. Méndez', 'APROBADO'], ['S. Gómez', 'DEVUELTO']]);

      expect(await error(repo.devolver(id, { comentario: '', observaciones: [{ clave_seccion: 'A', texto: '  ' }] }))).toMatchObject({
        status: 422, mensaje: 'Agrega al menos una observación para devolver el informe.',
      });
      inf = await v(repo.devolver(id, { comentario: '', observaciones: [{ clave_seccion: 'B', texto: 'Falta el proyecto de robótica.' }] }));
      expect(inf).toMatchObject({ estado: 'DEVUELTO', revision: 2 });
      expect((await v(repo.panelJefatura())).revisados[0]).toMatchObject({ docente_nombre: 'Ana Ramírez', estado: 'DEVUELTO' });

      await entrar(ANA);
      const pendientes = (await v(repo.actual()))!.observaciones.filter((o) => !o.atendida_en);
      expect(pendientes.map((o) => [o.clave_seccion, o.texto])).toEqual([['B', 'Falta el proyecto de robótica.']]);
    });

    it('Luis aprueba el informe de Laura y queda bloqueado', async () => {
      await entrar(LUIS);
      const inf = await v(repo.aprobar('inf-laura-2026A', { comentario: 'Bien', observaciones: [] }));
      expect(inf.estado).toBe('APROBADO');
      expect(inf.aprobado_en).not.toBeNull();
      const panel = await v(repo.panelJefatura());
      expect(panel.pendientes.map((p) => p.id)).not.toContain('inf-laura-2026A');
      expect(panel.revisados[0]).toMatchObject({ id: 'inf-laura-2026A', estado: 'APROBADO' });
      expect(await error(repo.devolver('inf-laura-2026A', { comentario: '', observaciones: [{ clave_seccion: 'A', texto: 'x' }] }))).toMatchObject({
        status: 422, mensaje: 'El informe no está en revisión.',
      });
    });

    it('un docente no ejecuta acciones de Jefatura', async () => {
      await entrar(ANA);
      expect((await error(repo.panelJefatura())).status).toBe(403);
      expect((await error(repo.aprobar('inf-laura-2026A', { comentario: '', observaciones: [] }))).status).toBe(403);
    });
  });
});
