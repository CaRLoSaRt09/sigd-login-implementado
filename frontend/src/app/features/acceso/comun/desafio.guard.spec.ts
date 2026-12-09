import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Desafio } from '../../../core/sesion/perfil.model';
import { SesionService } from '../../../core/sesion/sesion.service';
import { desafioGuard } from './desafio.guard';

describe('desafioGuard', () => {
  const desafio = signal<Desafio | null>(null);
  const ejecutar = (p: Desafio['proposito']) => TestBed.runInInjectionContext(() => desafioGuard(p)({} as never, {} as never));
  const ruta = (r: unknown) => TestBed.inject(Router).serializeUrl(r as UrlTree);

  beforeEach(() => {
    desafio.set(null);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: SesionService, useValue: { desafio } }] });
  });

  it('sin desafío regresa a /acceso', () => {
    expect(ruta(ejecutar('ACTIVACION'))).toBe('/acceso');
  });

  it('deja pasar con un desafío del propósito correcto y rechaza el de otro propósito', () => {
    desafio.set({ desafio_id: 'x', proposito: 'RECUPERACION', correo_enmascarado: 'an***@u.mx', expira_en: '', intentos_restantes: 3, reenviar_desde: '', reenvios_restantes: 3 });
    expect(ejecutar('RECUPERACION')).toBe(true);
    expect(ruta(ejecutar('ACTIVACION'))).toBe('/acceso');
  });
});
