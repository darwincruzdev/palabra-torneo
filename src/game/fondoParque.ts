import { indiceDia } from './fecha';
import type { Suelo } from './parque';

/**
 * Qué fondo toca en el parque: el sitio cambia cada semana y la luz, con la
 * hora. Y cómo se encaja el dibujo en la pantalla.
 *
 * Los dibujos los hace `assets/parque/fondos.py`, y las medidas de aquí son las
 * suyas: van en píxeles del dibujo.
 */

export const SITIOS = ['cerezos', 'prado', 'lago'] as const;
export type Sitio = (typeof SITIOS)[number];

export type HoraParque = 'amanecer' | 'dia' | 'atardecer' | 'noche';

/** Un lunes en el que tocan los cerezos. */
const PRIMER_LUNES = '2026-12-28';

/** El de esa semana, de lunes a domingo y el mismo para todo el mundo. */
export function sitioDeLaSemana(fecha: string): Sitio {
  const semana = Math.floor((indiceDia(fecha) - indiceDia(PRIMER_LUNES)) / 7);
  return SITIOS[((semana % SITIOS.length) + SITIOS.length) % SITIOS.length];
}

/**
 * A qué hora sale y se pone el sol cada mes, de enero a diciembre: la de Madrid
 * a mediados, en horas con decimales y ya con el cambio de hora.
 */
const SOL: readonly (readonly [number, number])[] = [
  [8.6, 18.2],
  [8.1, 18.8],
  [7.4, 19.4],
  [7.6, 20.9],
  [6.9, 21.4],
  [6.7, 21.8],
  [6.9, 21.7],
  [7.4, 21.1],
  [7.9, 20.3],
  [8.4, 19.5],
  [7.9, 18.0],
  [8.5, 17.8],
];

/** Con la hora del teléfono: de noche es cuando es de noche donde estás tú. */
export function horaDelParque(momento: Date): HoraParque {
  const hora = momento.getHours() + momento.getMinutes() / 60;
  const [sale, sePone] = SOL[momento.getMonth()];
  if (hora < sale - 0.5 || hora >= sePone + 0.75) return 'noche';
  if (hora < sale + 1.5) return 'amanecer';
  return hora < sePone - 1.25 ? 'dia' : 'atardecer';
}

/* ------------------------------------------------------------------ el encaje */

export const DIBUJO = {
  ancho: 246,
  /** Lo que hay por encima del cero. */
  arriba: 104,
  /** Y por debajo. */
  abajo: 500,
  /** Lo que ocupa el cielo, desde arriba del todo. */
  cielo: 191,
  /** Donde empieza a pisarse: va en el borde de arriba del suelo. */
  pie: 97,
} as const;

export type Encuadre = {
  /** Lo que mide en pantalla un píxel del dibujo. */
  pixel: number;
  /** Dónde cae el cero del dibujo. */
  x: number;
  y: number;
};

/** Que llene el escenario entero, con su suelo encima del de las mascotas. */
export function encuadreDe(suelo: Suelo): Encuadre {
  // El suelo deja el mismo margen a los dos lados.
  const ancho = suelo.x0 + suelo.x1;
  const pixel = Math.max(
    ancho / DIBUJO.ancho,
    suelo.y0 / (DIBUJO.arriba + DIBUJO.pie),
    // Por debajo, el escenario sigue un poco más que el suelo.
    (suelo.y1 - suelo.y0 + 12) / (DIBUJO.abajo - DIBUJO.pie)
  );
  return { pixel, x: (ancho - DIBUJO.ancho * pixel) / 2, y: suelo.y0 - DIBUJO.pie * pixel };
}
