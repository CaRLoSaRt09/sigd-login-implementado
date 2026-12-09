import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../../core/sesion/sesion.repository';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { AvisosService } from '../../comun/avisos';
import { InformeMemoriaRepository } from '../../data-access/informe.memoria.repository';
import { InformeRepository } from '../../data-access/informe.repository';
import { PanelDeJefatura } from './panel-jefatura';

async function montar(correo: string) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: SesionRepository, useClass: SesionMemoriaRepository },
      { provide: InformeRepository, useClass: InformeMemoriaRepository },
      AvisosService,
    ],
  });
  await firstValueFrom(TestBed.inject(SesionService).iniciarAcceso({ correo, password: PASSWORD_DEMO }));
  const f = TestBed.createComponent(PanelDeJefatura);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

const textos = (el: HTMLElement, sel: string) => [...el.querySelectorAll(sel)].map((x) => x.textContent!.replace(/\s+/g, ' ').trim());

describe('Panel de Jefatura', () => {
  it('Luis: 2 pendientes y 3 revisados, con sus contadores', async () => {
    const el = await montar('luis.lopez@unistmo.example');
    expect(textos(el, 'h1')).toEqual(['Panel de control']);
    expect(textos(el, '.tile b')).toEqual(['2', '2', '1']);
    expect(textos(el, '.pendientes tbody tr td:first-child')).toEqual(['L.PL. Pérez', 'J.LJ. López']);
    expect(textos(el, '.pendientes tbody tr td:nth-child(3)')).toEqual(['20/10/2026', '10/05/2026']);
    expect(el.querySelectorAll('.revisados tbody tr').length).toBe(3);
    expect(textos(el, '.revisados tbody tr:first-child td:first-child')).toEqual(['A.RA. Ramírez']);
  });

  it('Revisar abre la revisión; Consultar avisa que ya se revisó', async () => {
    const el = await montar('coordinacion.sigd@unistmo.example');
    const router = TestBed.inject(Router);
    const ir = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('.pendientes tbody tr:first-child .btn')!.click();
    expect(ir).toHaveBeenCalledWith(['/informe/revision', 'inf-laura-2026A']);
    el.querySelector<HTMLButtonElement>('.revisados tbody tr:first-child .btn')!.click();
    expect(TestBed.inject(AvisosService).mensaje()).toBe('Informe de A. Ramírez ya revisado.');
  });
});
