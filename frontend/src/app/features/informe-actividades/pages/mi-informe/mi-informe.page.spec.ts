import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PASSWORD_DEMO, SesionMemoriaRepository, SesionRepository } from '../../../../core/sesion/sesion.repository';
import { SesionService } from '../../../../core/sesion/sesion.service';
import { AvisosService } from '../../comun/avisos';
import { InformeMemoriaRepository } from '../../data-access/informe.memoria.repository';
import { InformeRepository } from '../../data-access/informe.repository';
import { MiInformePage } from './mi-informe.page';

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
  const f = TestBed.createComponent(MiInformePage);
  const el = f.nativeElement as HTMLElement;
  const listo = async () => { f.detectChanges(); await f.whenStable(); f.detectChanges(); };
  await listo();
  const boton = (texto: string, dentro: ParentNode = el) =>
    [...dentro.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.replace(/\s+/g, ' ').trim().startsWith(texto))!;
  return { el, listo, boton, avisos: TestBed.inject(AvisosService) };
}

const texto = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const textos = (el: HTMLElement, sel: string) => [...el.querySelectorAll(sel)].map(texto);

describe('Editor del informe', () => {
  it('Luis: avance 8 de 9, A con 2 cursos y la justificación de Bases de Datos', async () => {
    const { el } = await montar('luis.lopez@unistmo.example');
    expect(texto(el.querySelector('h1'))).toBe('Informe 2026-2027 A Borrador');
    expect(texto(el.querySelector('.prog'))).toContain('89%');
    expect(texto(el.querySelector('.prog'))).toContain('(8 de 9 secciones completas)');
    expect(texto(el.querySelector('#inf-sec-titulo'))).toBe('A. Docencia');
    expect(el.querySelectorAll('.crs').length).toBe(2);
    expect(textos(el, '.pctb')).toEqual(['14.3%', '35.7%']);
    expect(el.querySelectorAll('.jbx').length).toBe(1);
    expect(textos(el, '.xi small')).toEqual(['2 cursos, justificada', 'Pendiente', ...Array(7).fill('Sin actividad')]);
    expect(texto(el.querySelector('.ob'))).toContain('Sin observaciones.');
  });

  it('B dibuja proyectos, artículos y los 5 apartados del catálogo; «Sin actividad» completa el avance', async () => {
    const { el, listo, boton, avisos } = await montar('luis.lopez@unistmo.example');
    boton('B. Investigación', el.querySelector('.idx')!).click();
    await listo();
    expect(textos(el, '.stab .t')).toEqual(['Proyectos', 'Artículos', 'Memorias de congreso', 'Ponencias en congresos, seminarios, foros o talleres', 'Publicación de carteles', 'Libro / capítulo de libro', 'Otro']);

    boton('Guardar sección').click();
    await listo();
    expect(avisos.mensaje()).toBe('Captura información o marca la sección como «Sin actividad».');

    boton('Marcar como sin actividad').click();
    await listo();
    expect(avisos.mensaje()).toBe('Sección marcada como «Sin actividad que reportar».');
    expect(texto(el.querySelector('.prog'))).toContain('(9 de 9 secciones completas)');
  });

  it('un registro nuevo en C se guarda con «Guardar sección»', async () => {
    const { el, listo, boton, avisos } = await montar('luis.lopez@unistmo.example');
    boton('C. Dirección de tesis', el.querySelector('.idx')!).click();
    await listo();
    boton('Agregar registro').click();
    await listo();
    const sustentante = el.querySelector<HTMLInputElement>('.rec input')!;
    sustentante.value = 'María Cruz';
    sustentante.dispatchEvent(new Event('input'));
    await listo();
    boton('Guardar sección').click();
    await listo();
    expect(avisos.mensaje()).toBe('Sección guardada.');
    expect(texto(el.querySelector('.sh small'))).toBe('Sección 3 de 9 · Completa');
  });

  it('Ana: abre en A con sus 2 observaciones y las marca como atendidas', async () => {
    const { el, listo, boton, avisos } = await montar('ana.ramirez@unistmo.example');
    expect(texto(el.querySelector('#inf-sec-titulo'))).toBe('A. Docencia');
    expect(textos(el, '.obl2 .otag')).toEqual(['A. Docencia', 'B. Investigación']);
    expect(el.querySelector('.obl2 li.cur')).not.toBeNull();

    boton('B. Investigación', el.querySelector('.obl2')!).click();
    await listo();
    expect(texto(el.querySelector('#inf-sec-titulo'))).toBe('B. Investigación');

    boton('Marcar como atendidas').click();
    await listo();
    expect(avisos.mensaje()).toBe('Observaciones marcadas como atendidas. Corrige y vuelve a enviar tu informe.');
    expect(el.querySelector('.obl2')).toBeNull();
  });

  it('Enviar a revisión queda para la etapa 2', async () => {
    const { boton, avisos } = await montar('luis.lopez@unistmo.example');
    boton('Enviar a revisión').click();
    expect(avisos.mensaje()).toBe('Disponible en la etapa 2.');
  });
});
