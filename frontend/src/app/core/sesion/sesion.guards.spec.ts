import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { invitadoGuard, moduloGuard } from './sesion.guards';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from './sesion.repository';
import { SesionService } from './sesion.service';

async function entrar(correo: string) {
  const s = TestBed.inject(SesionService);
  await firstValueFrom(s.iniciarAcceso({ correo, password: PASSWORD_DEMO }));
}

describe('moduloGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: SesionRepository, useClass: SesionMemoriaRepository }] });
  });

  it('un docente que pide Administración vuelve a su primer módulo', async () => {
    await entrar('ana.ramirez@unistmo.example');
    const r = await TestBed.runInInjectionContext(() => moduloGuard('admin')({} as never, [], {} as never) as Promise<boolean | UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/plan');
  });

  it('al recargar, una sesión sin módulos se trata como invitado (puede ver el acceso, sin ciclo)', async () => {
    const repo = TestBed.inject(SesionRepository);
    vi.spyOn(repo, 'actual').mockReturnValue(of({ id: 'u9', nombre: 'Sin roles', correo: 'x@unistmo.example', numero_empleado: '9', roles: [], modulos: [] }));
    expect(await TestBed.runInInjectionContext(() => invitadoGuard({} as never, {} as never))).toBe(true);
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
  });

  it('deja pasar a un módulo del perfil', async () => {
    await entrar('ana.ramirez@unistmo.example');
    expect(await TestBed.runInInjectionContext(() => moduloGuard('plan')({} as never, [], {} as never))).toBe(true);
  });
});
