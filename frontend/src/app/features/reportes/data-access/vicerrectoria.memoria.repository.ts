import { Injectable } from '@angular/core';
import { of } from 'rxjs';
import { datosPrototipo } from './vicerrectoria.memoria.datos';
import { VicerrectoriaRepository } from './vicerrectoria.repository';

/** Datos del prototipo, sin backend (`npm run start:demo`). */
@Injectable()
export class VicerrectoriaMemoriaRepository extends VicerrectoriaRepository {
  cargar() {
    return of(datosPrototipo());
  }
}
