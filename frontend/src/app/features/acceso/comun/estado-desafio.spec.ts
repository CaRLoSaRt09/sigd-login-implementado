import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Desafio } from '../../../core/sesion/perfil.model';
import { SesionService } from '../../../core/sesion/sesion.service';
import { EstadoDesafio } from './estado-desafio';

describe('EstadoDesafio', () => {
  const ahora = Date.now();
  const iso = (seg: number) => new Date(ahora + seg * 1000).toISOString();
  const base: Desafio = { desafio_id: 'x', proposito: 'RECUPERACION', correo_enmascarado: 'an***@u.mx', expira_en: iso(300), intentos_restantes: 3, reenviar_desde: iso(300), reenvios_restantes: 3 };

  function montar(d: Desafio) {
    TestBed.configureTestingModule({ providers: [{ provide: SesionService, useValue: { desafio: signal(d) } }] });
    const f = TestBed.createComponent(EstadoDesafio);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('muestra intentos, cuenta regresiva y espera para reenviar', () => {
    const el = montar(base);
    expect(el.textContent).toContain('Intentos restantes: 3 de 3');
    expect(el.querySelector('.reloj')?.textContent).toMatch(/^[45]:\d\d$/);
    expect(el.textContent).toContain('Podrás pedir otro cuando venza.');
    expect(el.querySelector<HTMLButtonElement>('.reenvio button')!.disabled).toBe(true);
  });

  it('habilita el reenvío cuando ya pasó reenviar_desde y quedan reenvíos', () => {
    const el = montar({ ...base, reenviar_desde: iso(-1) });
    expect(el.querySelector<HTMLButtonElement>('.reenvio button')!.disabled).toBe(false);
  });

  it('sin reenvíos restantes lo dice y no deja reenviar', () => {
    const el = montar({ ...base, reenviar_desde: iso(-1), reenvios_restantes: 0 });
    expect(el.textContent).toContain('Ya no quedan reenvíos');
    expect(el.querySelector<HTMLButtonElement>('.reenvio button')!.disabled).toBe(true);
  });

  it('al vencer lo indica con texto', () => {
    const el = montar({ ...base, expira_en: iso(-5) });
    expect(el.textContent).toContain('El código venció');
  });
});
