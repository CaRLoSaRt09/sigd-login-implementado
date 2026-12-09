import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../../core/sesion/sesion.repository';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { AvisosService } from '../../comun/avisos';
import { InformeMemoriaRepository } from '../../data-access/informe.memoria.repository';
import { InformeRepository } from '../../data-access/informe.repository';
import { VistaPreviaPage } from './vista-previa.page';

async function montar(correo: string, entradas: { id?: string; informe?: string } = {}) {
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
  const f = TestBed.createComponent(VistaPreviaPage);
  for (const [k, v] of Object.entries(entradas)) f.componentRef.setInput(k, v);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

const texto = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const textos = (el: HTMLElement, sel: string) => [...el.querySelectorAll(sel)].map(texto);

describe('Vista previa', () => {
  it('Luis (docente): su informe actual con encabezado, datos, A–I y firmas', async () => {
    const el = await montar('luis.lopez@unistmo.example');
    expect(texto(el.querySelector('.pvh b'))).toBe('INFORME INDIVIDUAL DE ACTIVIDADES');
    expect(texto(el.querySelector('.pvh span'))).toBe('Universidad del Istmo · Campus Tehuantepec · Semestre 2026-2027 A');
    expect(texto(el.querySelector('.pvh em'))).toBe('Borrador');
    expect(textos(el, '.pvd small')).toEqual(['Docente', 'Categoría', 'Carrera de adscripción', '# de nómina', 'Fecha de elaboración', 'Estado']);
    expect(textos(el, '.pvs h3')).toEqual(['ADOCENCIA', 'BINVESTIGACIÓN', 'CDIRECCIÓN DE TESIS', 'DTUTORÍAS', 'EVINCULACIÓN', 'FDIFUSIÓN DE LA CULTURA', 'GGESTIÓN', 'HDISTINCIONES', 'IPROMOCIÓN AL DESARROLLO']);
    expect(textos(el, '.sa')).toEqual(['Sección pendiente de captura.', ...Array(7).fill('Sin actividad que reportar (S/A).')]);
    expect(texto(el.querySelector('.sig'))).toContain('Luis López');
  });

  it('Jefatura: el informe de Laura por su id y «Volver» regresa a la revisión', async () => {
    const el = await montar('luis.lopez@unistmo.example', { id: 'inf-laura-2026A' });
    expect(texto(el.querySelector('.pvd p'))).toBe('DocenteLaura Pérez Santiago');
    expect(texto(el.querySelector('.pvh em'))).toBe('En revisión');
    const ir = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('.pbar .btn')!.click();
    expect(ir).toHaveBeenCalledWith(['/informe/revision', 'inf-laura-2026A']);
  });

  it('Descargar PDF queda para la etapa 4', async () => {
    const el = await montar('ana.ramirez@unistmo.example', { informe: 'inf-ana-2025B' });
    expect(texto(el.querySelector('.pvh em'))).toBe('Aprobado');
    el.querySelector<HTMLButtonElement>('.pbar .btn.primary')!.click();
    expect(TestBed.inject(AvisosService).mensaje()).toBe('Disponible en la etapa 4.');
  });
});
