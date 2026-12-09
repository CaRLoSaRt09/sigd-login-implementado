import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { CampoCodigo, soloDigitos } from './campo-codigo';

describe('CampoCodigo', () => {
  it('soloDigitos limpia lo pegado y corta a 6', () => {
    expect(soloDigitos('Código: 246 810')).toBe('246810');
    expect(soloDigitos('12345678')).toBe('123456');
    expect(soloDigitos('abc')).toBe('');
  });

  it('al pegar deja solo los dígitos en el control y expone los atributos de un código de un solo uso', () => {
    const control = new FormControl('', { nonNullable: true });
    const f = TestBed.createComponent(CampoCodigo);
    f.componentRef.setInput('control', control);
    f.detectChanges();
    const input: HTMLInputElement = f.nativeElement.querySelector('input');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');

    const ev = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: { getData: () => ' 246-810 ' } });
    input.dispatchEvent(ev);
    expect(control.value).toBe('246810');
    expect(ev.defaultPrevented).toBe(true);
  });

  it('muestra el error ligado al campo', () => {
    const f = TestBed.createComponent(CampoCodigo);
    f.componentRef.setInput('control', new FormControl('', { nonNullable: true }));
    f.componentRef.setInput('error', 'El código no es correcto.');
    f.detectChanges();
    const input: HTMLInputElement = f.nativeElement.querySelector('input');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('codigo-error');
    expect(f.nativeElement.querySelector('#codigo-error').textContent).toContain('El código no es correcto.');
  });
});
