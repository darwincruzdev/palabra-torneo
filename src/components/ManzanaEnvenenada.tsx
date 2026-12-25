import { memo } from 'react';
import { Pixelado } from './Pixelado';

/**
 * La manzana envenenada, en píxeles.
 *
 * Las otras tres comidas son emojis del sistema y van a seguir siéndolo: son
 * comida, y el emoji lo pinta cada móvil a su manera sin que importe. Ésta no
 * es comida, es un arma de ocho puntos, y tenía que verse que no es una de
 * ellas aunque se coja de la misma bandeja. Por eso va dibujada a mano, como
 * lo de la tienda: una manzana verde con la calavera encima, que no se
 * confunde con la roja ni de lejos.
 *
 * Catorce píxeles de lado. A `pixel` 2 son veintiocho puntos, que es lo que
 * mide una ración en la bandeja.
 */
const FILAS = [
  '......tt......',
  '.....hhtt.....',
  '...oaaaaaao...',
  '..oaaabbaaaao.',
  '.oaaaaabaaaaao',
  '.oaaaaaaaaaaao',
  '.oaakkkkkkkaao',
  '.oaaknnknnkaao',
  '.oaaknnknnkaao',
  '.oaakkknkkkaao',
  '.oaaaknknkaaao',
  '..oaaakkkaaao.',
  '...ooaaaaaoo..',
  '.....oooo.....',
] as const;

/**
 * Verde de manzana ácida, no de hoja: tenía que cantar al lado del 🍎 rojo.
 * El hueso en hueso roto y los huecos casi negros, que a este tamaño es lo
 * único que hace que la calavera se lea como una calavera.
 */
const TINTAS = {
  t: '#6B4A2A',
  h: '#3DA35D',
  a: '#7FB23F',
  o: '#4A7A24',
  b: '#B6DD79',
  k: '#EFF3E6',
  n: '#1B2A10',
} as const;

export const ManzanaEnvenenada = memo(function ManzanaEnvenenada({
  lado = 28,
}: {
  /** Lo que mide de lado, en puntos. Se reparte entre los catorce píxeles. */
  lado?: number;
}) {
  return <Pixelado filas={FILAS} tintas={TINTAS} pixel={lado / FILAS.length} />;
});
