import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Desafio } from '../../core/sesion/perfil.model';
import { SesionService } from '../../core/sesion/sesion.service';
import { CrearContrasenaPage } from './crear-contrasena.page';

/** El contador de la pantalla es la vigencia del código: al llegar a cero vence y aparece «Reenviar código». */
describe('CrearContrasenaPage · contador del código', () => {
  const ahora = Date.now();
  const iso = (seg: number) => new Date(ahora + seg * 1000).toISOString();
  const base: Desafio = { desafio_id: 'x', proposito: 'ACTIVACION', correo_enmascarado: 'di***@u.mx', expira_en: iso(300), intentos_restantes: 3, reenviar_desde: iso(300), reenvios_restantes: 3 };

  function montar(d: Desafio) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SesionService, useValue: { desafio: signal(d) } }],
    });
    const f = TestBed.createComponent(CrearContrasenaPage);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }
  const reenviar = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Reenviar código'));

  it('mientras el código sirve, muestra cuánto le queda y no ofrece reenviar', () => {
    const el = montar(base);
    expect(el.textContent).toMatch(/El código vence en [45]:\d\d/);
    expect(reenviar(el)).toBeUndefined();
  });

  it('al vencer lo dice y ofrece «Reenviar código»', () => {
    const el = montar({ ...base, expira_en: iso(-1), reenviar_desde: iso(-1) });
    expect(el.textContent).toContain('El código venció.');
    expect(reenviar(el)).toBeDefined();
  });

  it('si ya no quedan reenvíos, al vencer pide volver a empezar', () => {
    const el = montar({ ...base, expira_en: iso(-1), reenviar_desde: iso(-1), reenvios_restantes: 0 });
    expect(el.textContent).toContain('Vuelve para pedir uno nuevo');
    expect(reenviar(el)).toBeUndefined();
  });
});
