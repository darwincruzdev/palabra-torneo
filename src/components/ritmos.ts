import type { Edad } from '../game/edad';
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
  | 'andarLigero'
  | 'andarLento'
  | 'correr'
  | 'correrPesado'
  | 'correrLigero';

/**
 * Lo que tarda cada ritmo en pasar los seis fotogramas.
 *
 * Puestas en milisegundos y no en fotogramas por segundo porque es lo que
 * pide `timing`, pero la cuenta es `6000 / fps`: andar a ocho, correr a doce
 * y los pesados un punto por debajo, que una gordita no mueve las patas tan
 * deprisa. `normal` es la de estar a lo suyo —respirar, parpadear, poner
 * caras—, `pausado` la misma para las que no están en su peso, que les falta
 * fuelle, y `lento` la de dormir. La joven mueve las patas más deprisa que
 * nadie y la vieja las arrastra: por eso llevan los suyos.
 */
export const DURACION: Record<Ritmo, number> = {
  lento: 1800,
  pausado: 1450,
  normal: 1000,
  andar: 750,
  andarPesado: 1000,
  andarLigero: 600,
  andarLento: 1300,
  correr: 500,
  correrPesado: 640,
  correrLigero: 400,
};

/** Las de descansar: tumbarse, dormir, desperezarse y estar sentada. */
const DE_DESCANSO: readonly EstadoSprite[] = ['sleep', 'sleeping', 'wake', 'stretch', 'sit'];

/** Las de abandonada, y las caricias que recibe así: sin ganas de nada. */
const DE_PENA: readonly EstadoSprite[] = ['espera', 'suspiro', 'rincon', 'triste_cabeza', 'triste_barriga', 'triste_pies'];

/** Las gracias, que cuentan algo en seis fotogramas: que dé tiempo a verlo. */
const DE_GRACIA: readonly EstadoSprite[] = ['feliz', 'juntas'];

/**
 * A qué velocidad pasa los fotogramas en el parque.
 *
 * Andar y correr tienen su propio reloj para que el ciclo de patas cuadre con
 * lo que se desplaza: a seis por segundo parecía que patinaba. Las gorditas
 * van por el suyo, más lento, que es parte de que se les note el peso.
 */
export function ritmoDe(pose: EstadoSprite, hechura: Hechura, edad: Edad = 'adulta'): Ritmo {
  // A la enclenque le pesan las patas por lo contrario que a la gordita.
  const pesada = hechura === 'gordita' || hechura === 'enclenque';
  if (pose.startsWith('run')) {
    if (pesada || edad === 'vieja') return 'correrPesado';
    return edad === 'joven' ? 'correrLigero' : 'correr';
  }
  if (pose.startsWith('walk')) {
    if (edad === 'vieja') return 'andarLento';
    if (pesada) return 'andarPesado';
    return edad === 'joven' ? 'andarLigero' : 'andar';
  }
  if (DE_DESCANSO.includes(pose) || DE_PENA.includes(pose)) return 'lento';
  if (DE_GRACIA.includes(pose)) return 'pausado';
  // Al bailar, todas al mismo compás: si no, la pareja se descuadra.
  if (pose === 'baile') return 'normal';
  // Fuera de su peso le falta fuelle hasta para respirar o poner caras.
  return hechura === 'normal' && edad !== 'vieja' ? 'normal' : 'pausado';
}

/** Lo que dura la hoja entera de una pose, `veces` seguidas. */
export function vueltas(
  pose: EstadoSprite,
  hechura: Hechura,
  veces = 1,
  edad: Edad = 'adulta'
): number {
  return DURACION[ritmoDe(pose, hechura, edad)] * veces;
}
