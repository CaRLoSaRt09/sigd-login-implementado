import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../core/sesion/sesion.repository';
import { SesionService } from '../../../core/sesion/sesion.service';
import { RolInforme, rolInformeGuard } from './permisos';

async function entrar(correo: string) {
  await firstValueFrom(TestBed.inject(SesionService).iniciarAcceso({ correo, password: PASSWORD_DEMO }));
}

const correr = (rol: RolInforme) =>
  TestBed.runInInjectionContext(() => rolInformeGuard(rol)({} as never, {} as never) as Promise<boolean | UrlTree>);

describe('rolInformeGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: SesionRepository, useClass: SesionMemoriaRepository }] });
  });

  it('Coordinación (sin rol docente) que pide «Mi informe» vuelve al panel', async () => {
    await entrar('coordinacion.sigd@unistmo.example');
    const r = await correr('DOCENTE');
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/informe/panel');
    expect(await correr('JEFE_CARRERA')).toBe(true);
  });

  it('un docente sin jefatura no entra a la revisión', async () => {
    await entrar('ana.ramirez@unistmo.example');
    expect(await correr('DOCENTE')).toBe(true);
    const r = await correr('JEFE_CARRERA');
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/informe/panel');
  });

  it('Luis tiene los dos roles', async () => {
    await entrar('luis.lopez@unistmo.example');
    expect(await correr('DOCENTE')).toBe(true);
    expect(await correr('JEFE_CARRERA')).toBe(true);
  });
});
