import { Injectable, signal } from '@angular/core';
import { disponibleEnEtapa } from './textos';

/** Aviso flotante del módulo (toast() del prototipo): un mensaje a la vez, se oculta a los 3.2 s. */
@Injectable()
export class AvisosService {
  private readonly _mensaje = signal('');
  private readonly _visible = signal(false);
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly mensaje = this._mensaje.asReadonly();
  readonly visible = this._visible.asReadonly();

  mostrar(mensaje: string): void {
    this._mensaje.set(mensaje);
    this._visible.set(true);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this._visible.set(false), 3200);
  }

  /** «Disponible en la etapa N.» para las acciones que aún no se conectan. */
  pendiente(etapa: number): void {
    this.mostrar(disponibleEnEtapa(etapa));
  }
}
