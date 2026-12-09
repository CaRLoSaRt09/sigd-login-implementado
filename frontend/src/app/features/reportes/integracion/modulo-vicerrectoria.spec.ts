import { describe, expect, it } from 'vitest';
import { datosPrototipo } from '../data-access/vicerrectoria.memoria.datos';
import { rolDelTablero } from './modulo-vicerrectoria';
import { crearMotorVicerrectoria } from './motor/motor-vicerrectoria';

describe('rol del tablero según la sesión', () => {
  it('Vicerrectoría ve todo', () => {
    expect(rolDelTablero(['VICERRECTORIA'])).toBe('vicerrectoria');
  });
  it('Rectoría, secretarías y representante tienen su propio rol', () => {
    expect(rolDelTablero(['RECTORIA'])).toBe('rectoria');
    expect(rolDelTablero(['SECRETARIA_ACADEMICA'])).toBe('secretaria');
    expect(rolDelTablero(['REPRESENTANTE_INSTITUCIONAL'])).toBe('representante');
  });
});

describe('motor de Vicerrectoría', () => {
  function montar() {
    const motor = crearMotorVicerrectoria(datosPrototipo(), { rol: 'vicerrectoria' });
    const el = document.createElement('div');
    document.body.appendChild(el);
    motor.mount(el);
    return { motor, raiz: el.shadowRoot! };
  }

  it('calcula las cifras con los datos (no con texto fijo)', () => {
    const { raiz } = montar();
    expect(raiz.querySelector('#kpi-grid')!.textContent).toContain('4');
    expect(raiz.querySelector('#kpi-alertas .kpi-value')!.textContent).toBe('1'); // un docente crítico en el prototipo
    expect(raiz.querySelectorAll('#table-body-docentes tr')).toHaveLength(4);
  });

  it('cambia de pantalla y avisa a Angular', () => {
    const { motor } = montar();
    const vistas: string[] = [];
    motor.onChange = (s) => vistas.push(s);
    motor.navGo('reprobacion');
    expect(motor.active()).toBe('reprobacion');
    expect(vistas).toContain('reprobacion');
  });

  it('el expediente de un docente cuenta como Búsqueda', () => {
    const { motor, raiz } = montar();
    motor.navGo('busqueda');
    (raiz.querySelector('button.btn-audit') as HTMLButtonElement).click();
    expect(raiz.querySelector('#section-particular')!.classList).toContain('view-active');
    expect(motor.active()).toBe('busqueda');
  });
});
