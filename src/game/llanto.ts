/**
 * Llanto y envidia según la barra de felicidad.
 *
 * Tres tramos, iguales en casa y en el parque:
 * - 59 a 100: nunca llora. Puede poner cara de envidia, más a menudo cuanto
 *   más baja la barra, y casi nunca al 100 si no tiene envidia de verdad.
 * - 40 a 58: puede llorar o envidiar, y hacia 40 lo hace mucho más.
 * - 39 o menos: sólo llora, y de pie no deja de hacerlo.
 */

export const FELICIDAD_SIN_LLANTO = 59;
export const FELICIDAD_LLANTO_CONSTANTE = 39;

export type TramoAnimo = 'bien' | 'mixto' | 'llanto';

export function tramoDe(felicidad: number): TramoAnimo {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f <= FELICIDAD_LLANTO_CONSTANTE) return 'llanto';
  if (f < FELICIDAD_SIN_LLANTO) return 'mixto';
  return 'bien';
}

/** Si la barra deja llorar. De 59 para arriba, no. */
export function puedeLlorarPorFelicidad(felicidad: number): boolean {
  return tramoDe(felicidad) !== 'bien';
}

/** Si de pie se queda llorando, sin volver a la pose neutra. */
export function llantoConstante(felicidad: number): boolean {
  return tramoDe(felicidad) === 'llanto';
}

/**
 * Ganas de llorar, de 0 a 1.
 * En el tramo mixto sube al acercarse a 40. Por debajo, todo.
 */
export function ganasDeLlorar(felicidad: number): number {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f >= FELICIDAD_SIN_LLANTO) return 0;
  if (f <= FELICIDAD_LLANTO_CONSTANTE) return 1;
  return (58 - f) / 18;
}

/**
 * Ganas de envidia, de 0 a 1.
 * De 59 a 100 crece al bajar; de 40 a 58 acompaña al llanto; por debajo, nada.
 * `conEnvidia` es la del parque (ropa ajena): al 100, sin ella, casi no sale.
 */
export function ganasDeEnvidia(felicidad: number, conEnvidia = false): number {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f <= FELICIDAD_LLANTO_CONSTANTE) return 0;
  if (f < FELICIDAD_SIN_LLANTO) return 0.35 + ((58 - f) / 18) * 0.65;
  const base = (100 - f) / 41;
  if (conEnvidia) return Math.min(1, 0.25 + base * 0.75);
  return base * 0.35;
}

/** Peso del gesto `sad` en la rutina de casa. */
export function pesoLlanto(felicidad: number): number {
  if (llantoConstante(felicidad)) return 20;
  return ganasDeLlorar(felicidad) * 8;
}

/** Peso del gesto `envidia` en la rutina de casa. */
export function pesoEnvidia(felicidad: number, conEnvidia = false): number {
  return ganasDeEnvidia(felicidad, conEnvidia) * 6;
}

/**
 * Ganas de hacer sus gracias, de 0 a 1: desde 59, y más cuanto más contenta.
 * Son las hojas `feliz` y `juntas`.
 */
export function ganasDeFeliz(felicidad: number): number {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f < FELICIDAD_SIN_LLANTO) return 0;
  return 0.2 + ((f - FELICIDAD_SIN_LLANTO) / (100 - FELICIDAD_SIN_LLANTO)) * 0.8;
}

/**
 * Cuánto se le nota que la tienen abandonada, de 0 a 1: un suspiro suelto
 * cerca de 40 y, por debajo, cada vez más. Son `espera`, `suspiro` y `rincon`.
 */
export function abandono(felicidad: number): number {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f >= FELICIDAD_SIN_LLANTO) return 0;
  if (f > FELICIDAD_LLANTO_CONSTANTE) return ganasDeLlorar(f) * 0.3;
  return 0.7 + ((FELICIDAD_LLANTO_CONSTANTE - f) / FELICIDAD_LLANTO_CONSTANTE) * 0.3;
}

/**
 * Qué gesto de humor toca en un rato quieta o sentada del parque.
 * Null si sigue a lo suyo.
 */
export function gestoDeHumor(
  felicidad: number,
  dado: () => number,
  conEnvidia = false
): 'sad' | 'envidia' | null {
  const tramo = tramoDe(felicidad);
  if (tramo === 'llanto') return 'sad';
  if (tramo === 'mixto') {
    const ganas = Math.max(ganasDeLlorar(felicidad), ganasDeEnvidia(felicidad, conEnvidia));
    if (dado() >= 0.25 + ganas * 0.7) return null;
    return dado() < 0.5 ? 'sad' : 'envidia';
  }
  const envidia = ganasDeEnvidia(felicidad, conEnvidia);
  if (envidia <= 0) return null;
  return dado() < envidia * 0.55 ? 'envidia' : null;
}

/** Compatibilidad con lo que ya preguntaba si tocaba llorar. */
export function tocaLlorar(felicidad: number, dado: () => number): boolean {
  return gestoDeHumor(felicidad, dado) === 'sad';
}
