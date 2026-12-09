import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../../core/sesion/sesion.repository';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { AvisosService } from '../../comun/avisos';
import { InformeMemoriaRepository } from '../../data-access/informe.memoria.repository';
import { InformeRepository } from '../../data-access/informe.repository';
import { RevisionPage } from './revision.page';

async function montar(id: string) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: SesionRepository, useClass: SesionMemoriaRepository },
      { provide: InformeRepository, useClass: InformeMemoriaRepository },
      AvisosService,
    ],
  });
  await firstValueFrom(TestBed.inject(SesionService).iniciarAcceso({ correo: 'luis.lopez@unistmo.example', password: PASSWORD_DEMO }));
  const f = TestBed.createComponent(RevisionPage);
  f.componentRef.setInput('id', id);
  const el = f.nativeElement as HTMLElement;
  const listo = async () => { f.detectChanges(); await f.whenStable(); f.detectChanges(); };
  await listo();
  const boton = (texto: string, dentro: ParentNode = el) =>
    [...dentro.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.replace(/\s+/g, ' ').trim().startsWith(texto))!;
  return { el, listo, boton, avisos: TestBed.inject(AvisosService) };
}

const texto = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const textos = (el: HTMLElement, sel: string) => [...el.querySelectorAll(sel)].map(texto);

describe('Revisión del jefe', () => {
  it('Luis revisa a Laura: datos del envío y A en solo lectura con la reprobación marcada', async () => {
    const { el } = await montar('inf-laura-2026A');
    expect(texto(el.querySelector('h1'))).toBe('Revisión de informe En revisión');
    expect(texto(el.querySelector('.hd p'))).toBe('Docente: Laura Pérez Santiago · Periodo 2026-2027 A · Enviado 20/10/2026');
    expect(textos(el, '.pvb h5')).toEqual(['Cursos impartidos', 'Sinodal de examen extraordinario']);
    expect(el.querySelectorAll('.pvt tr.bad').length).toBe(2); // la fila de Redes y su nota de justificación
    expect(texto(el.querySelector('.pvt tr.nt2'))).toBe('Justificación: Alta inasistencia durante el semestre.');
  });

  it('navega por las secciones: D con tutorías y C sin actividad', async () => {
    const { el, listo, boton } = await montar('inf-laura-2026A');
    boton('D. Tutorías', el.querySelector('.idx')!).click();
    await listo();
    expect(texto(el.querySelector('#inf-rev-titulo'))).toBe('D. Tutorías');
    expect(textos(el, '.pvt tbody tr td:first-child')).toEqual(['Ana López Ruiz', 'Luis Pérez Gómez']);
    boton('Anterior: C. Dirección de tesis').click();
    await listo();
    expect(texto(el.querySelector('.sa'))).toBe('Sin actividad que reportar (S/A).');
  });

  it('devolver y aprobar quedan para la etapa 3; evidencias para la 4', async () => {
    const { boton, avisos } = await montar('inf-laura-2026A');
    boton('Aprobar informe').click();
    expect(avisos.mensaje()).toBe('Disponible en la etapa 3.');
    boton('Ver evidencias').click();
    expect(avisos.mensaje()).toBe('Disponible en la etapa 4.');
  });

  it('un informe ya revisado se muestra solo para consulta', async () => {
    const { el, boton } = await montar('inf-mendez-2026A');
    expect(texto(el.querySelector('.lockb'))).toContain('solo para consulta');
    expect(boton('Aprobar informe').disabled).toBe(true);
  });
});
