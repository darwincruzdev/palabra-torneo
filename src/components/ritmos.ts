import type { Hechura } from '../game/mascotas';
import type { EstadoSprite } from './hojasMascota';

/**
 * A qué compás va cada pose. Aparte de `SpriteMascota` y sin nada de React
 * para que lo que decide el parque pueda contar en vueltas enteras de una hoja
 * y se pueda probar en Node.
 */
export type Ritmo =
  | 'lento'
  | 'pausado'
  | 'normal'
  | 'andar'
  | 'andarPesado'
  | 'correr'
  | 'correrPesado';

/**
 * Lo que tarda cada ritmo en pasar los seis fotogramas.
 *
 * Puestas en milisegundos y no en fotogramas por segundo porque es lo que
 * pide `timing`, pero la cuenta es `6000 / fps`: andar a ocho, correr a doce
 * y los pesados un punto por debajo, que una gordita no mueve las patas tan
 * deprisa. `normal` es la de estar a lo suyo —respirar, parpadear, poner
 * caras—, `pausado` la misma para las que no están en su peso, que les falta
 * fuelle, y `lento` la de dormir.
 */
export const DURACION: Record<Ritmo, number> = {
  lento: 1800,
  pausado: 1450,
  normal: 1000,
  andar: 750,
  andarPesado: 1000,
  correr: 500,
  correrPesado: 640,
};

/** Las de descansar: tumbarse, dormir, desperezarse y estar sentada. */
const DE_DESCANSO: readonly EstadoSprite[] = ['sleep', 'sleeping', 'wake', 'stretch', 'sit'];

/**
 * A qué velocidad pasa los fotogramas en el parque.
 *
 * Andar y correr tienen su propio reloj para que el ciclo de patas cuadre con
 * lo que se desplaza: a seis por segundo parecía que patinaba. Las gorditas
 * van por el suyo, más lento, que es parte de que se les note el peso.
 */
export function ritmoDe(pose: EstadoSprite, hechura: Hechura): Ritmo {
  // A la enclenque le pesan las patas por lo contrario que a la gordita.
  const pesada = hechura === 'gordita' || hechura === 'enclenque';
  if (pose.startsWith('run')) return pesada ? 'correrPesado' : 'correr';
  if (pose.startsWith('walk')) return pesada ? 'andarPesado' : 'andar';
  if (DE_DESCANSO.includes(pose)) return 'lento';
  // Fuera de su peso le falta fuelle hasta para respirar o poner caras.
  return hechura === 'normal' ? 'normal' : 'pausado';
}

/** Lo que dura la hoja entera de una pose, `veces` seguidas. */
export function vueltas(pose: EstadoSprite, hechura: Hechura, veces = 1): number {
  return DURACION[ritmoDe(pose, hechura)] * veces;
}
