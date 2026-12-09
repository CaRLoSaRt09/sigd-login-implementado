import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SesionMemoriaRepository, SesionRepository } from '../sesion/sesion.repository';
import { erroresInterceptor, esRutaDelAcceso } from './errores.interceptor';

describe('erroresInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([erroresInterceptor])),
        provideHttpClientTesting(),
        { provide: SesionRepository, useClass: SesionMemoriaRepository },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  it('reconoce las rutas del flujo de acceso', () => {
    expect(esRutaDelAcceso('/api/identidad/acceso/verificar/')).toBe(true);
    expect(esRutaDelAcceso('http://localhost:4200/api/identidad/recuperacion/restablecer/')).toBe(true);
    expect(esRutaDelAcceso('/api/plan-trabajo/planes/')).toBe(false);
  });

  it('un 4xx del flujo de acceso no manda a /acceso', async () => {
    const p = firstValueFrom(http.post('/api/identidad/acceso/verificar/', {}));
    ctrl.expectOne('/api/identidad/acceso/verificar/').flush({ codigo: 'intentos_agotados' }, { status: 429, statusText: 'x' });
    await expect(p).rejects.toBeTruthy();
    const q = firstValueFrom(http.post('/api/identidad/acceso/', {}));
    ctrl.expectOne('/api/identidad/acceso/').flush({ codigo: 'csrf' }, { status: 403, statusText: 'x' });
    await expect(q).rejects.toBeTruthy();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('un 401 de otro módulo limpia la sesión y vuelve al acceso', async () => {
    const p = firstValueFrom(http.get('/api/plan-trabajo/planes/'));
    ctrl.expectOne('/api/plan-trabajo/planes/').flush({}, { status: 401, statusText: 'x' });
    await expect(p).rejects.toBeTruthy();
    expect(navegar).toHaveBeenCalledWith('/acceso');
  });
});
