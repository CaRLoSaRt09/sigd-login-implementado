import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../../core/sesion/sesion.repository';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { AvisosService } from '../../comun/avisos';
import { InformeMemoriaRepository } from '../../data-access/informe.memoria.repository';
import { InformeRepository } from '../../data-access/informe.repository';
import { PanelDelDocente } from './panel-docente';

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
  const f = TestBed.createComponent(PanelDelDocente);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

const textos = (el: HTMLElement, sel: string) => [...el.querySelectorAll(sel)].map((x) => x.textContent!.replace(/\s+/g, ' ').trim());

describe('Panel del docente', () => {
  it('Ana: 3 informes, su estado actual y la alerta de devuelto', async () => {
    const el = await montar('ana.ramirez@unistmo.example');
    expect(textos(el, 'h1')).toEqual(['Panel de control']);
    expect(el.querySelector('.hd p')?.textContent).toBe('Docente · Ana Ramírez');
    expect(textos(el, '.tile b')).toEqual(['2026-2027 A', '15/12/2026', 'Devuelto']);
    expect(textos(el, 'tbody tr td:first-child')).toEqual(['2026-2027 A', '2025-2026 B', '2025-2026 A']);
    expect(textos(el, 'tbody tr:first-child .btn')).toEqual(['Editar', 'Consultar']);
    expect(textos(el, '.al li')).toEqual([
      'Tu informe 2026-2027 A tiene observaciones pendientes.',
      'Tu informe 2025-2026 A tiene observaciones pendientes.',
    ]);
  });

  it('Luis: borrador con Editar y Eliminar', async () => {
    const el = await montar('luis.lopez@unistmo.example');
    expect(textos(el, 'tbody tr:first-child .btn')).toEqual(['Editar', 'Eliminar']);
    expect(textos(el, '.al li')[0]).toBe('El informe 2026-2027 A está en borrador, puedes enviarlo.');
  });
});
