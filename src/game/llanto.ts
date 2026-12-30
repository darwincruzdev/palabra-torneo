/**
 * Cuándo y cuánto llora una mascota.
 *
 * El llanto es la hoja `sad`. Antes, con la felicidad baja —o con el dueño
 * abajo en la tabla— se quedaba en esa cara de pie, y el llanto no paraba.
 * Ahora está de pie normal y llora de vez en cuando: más a menudo cuanto
 * menos feliz está, y nada cuando la barra está alta.
 *
 * El duelo y la envidia siguen usando `sad` por su cuenta: son un momento,
 * no el humor de la barra.
 */

/** A partir de aquí la barra está bien y deja de llorar. Igual que `animo` contenta. */
export const FELICIDAD_SIN_LLANTO = 75;

/**
 * Ganas de llorar, de 0 (bien) a 1 (nada feliz).
 *
 * Baja de forma continua al subir la felicidad, para que media barra llore
 * menos que una vacía y más que una casi llena.
 */
export function ganasDeLlorar(felicidad: number): number {
  const f = Math.max(0, Math.min(100, felicidad));
  if (f >= FELICIDAD_SIN_LLANTO) return 0;
  return (FELICIDAD_SIN_LLANTO - f) / FELICIDAD_SIN_LLANTO;
}

/** Peso del gesto `sad` en la rutina de casa. Cero si está bien. */
export function pesoLlanto(felicidad: number): number {
  return ganasDeLlorar(felicidad) * 6;
}

/**
 * Si en el parque, en un rato quieta o sentada, le toca llorar.
 *
 * No llega a 1 ni con la barra vacía: un llanto detrás de otro volvería a
 * parecer que no para.
 */
export function tocaLlorar(felicidad: number, dado: () => number): boolean {
  const ganas = ganasDeLlorar(felicidad);
  if (ganas <= 0) return false;
  return dado() < ganas * 0.55;
}
