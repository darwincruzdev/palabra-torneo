import type { Especie } from './mascotas';

/**
 * Qué mascotas se pueden tener, y cuándo.
 *
 * Las doce especies están repartidas en cuatro niveles. Se empieza en el
 * primero y se sube uno cada vez que se jubila a una mascota adulta, que es
 * una vez al mes como pronto (`EDAD_ADULTA`). El unicornio, que es el único
 * del cuarto, pide tres meses de cuidar bien a tres mascotas seguidas.
 *
 * El nivel no se guarda: sale de `jubiladas`, que es lo único que hay en el
 * documento. Derivar en vez de guardar es lo mismo que se hace con la tabla,
 * las copas y la muerte, y por el mismo motivo: dos números que tienen que
 * cuadrar acaban no cuadrando.
 */

export const NIVELES = [1, 2, 3, 4] as const;
export type Nivel = (typeof NIVELES)[number];

/** El nivel más alto que existe. Jubilar más veces ya no desbloquea nada. */
export const NIVEL_MAXIMO = 4;

/**
 * Las especies de cada nivel.
 *
 * El orden de dentro es el de la tienda y el del corral de adopción: se ven
 * así de izquierda a derecha, y no se ordenan por nombre a propósito, que
 * los iguales (conejo, gatito, hámster) quedan juntos.
 */
export const POR_NIVEL: Record<Nivel, readonly Especie[]> = {
  1: ['conejo', 'gatito', 'hamster', 'panda', 'rana'],
  2: ['perro', 'pinguino', 'zorro'],
  3: ['tortuga', 'ninfa', 'dinosaurio'],
  4: ['unicornio'],
};

/** En qué nivel está cada especie. */
export const NIVEL_DE: Record<Especie, Nivel> = {
  conejo: 1,
  gatito: 1,
  hamster: 1,
  panda: 1,
  rana: 1,
  perro: 2,
  pinguino: 2,
  zorro: 2,
  tortuga: 3,
  ninfa: 3,
  dinosaurio: 3,
  unicornio: 4,
};

/** Cómo se llama cada una para quien la lee. */
export const NOMBRE_ESPECIE: Record<Especie, string> = {
  conejo: 'Conejo',
  gatito: 'Gato',
  hamster: 'Hámster',
  panda: 'Panda',
  rana: 'Rana',
  perro: 'Perro',
  pinguino: 'Pingüino',
  zorro: 'Zorro',
  tortuga: 'Tortuga',
  ninfa: 'Ninfa',
  dinosaurio: 'Dinosaurio',
  unicornio: 'Unicornio',
};

/**
 * Hasta qué nivel llega quien ha jubilado a tantas.
 *
 * Una jubilación, un nivel, y el cuarto es el techo: jubilar la cuarta vez
 * no desbloquea nada nuevo, pero tampoco se pierde nada, que la cuenta sigue
 * subiendo y así no hay que acordarse de dónde paró.
 */
export function nivelDesbloqueado(jubiladas = 0): Nivel {
  const n = 1 + Math.max(0, Math.floor(jubiladas));
  return (n >= NIVEL_MAXIMO ? NIVEL_MAXIMO : n) as Nivel;
}

/** Si esa especie está a su alcance ahora mismo. */
export function estaDesbloqueada(especie: Especie, jubiladas = 0): boolean {
  return NIVEL_DE[especie] <= nivelDesbloqueado(jubiladas);
}

/** Las que puede elegir ahora, en el orden de la tienda. */
export function desbloqueadasPara(jubiladas = 0): Especie[] {
  const tope = nivelDesbloqueado(jubiladas);
  return NIVELES.filter((n) => n <= tope).flatMap((n) => [...POR_NIVEL[n]]);
}

/**
 * Qué hace falta para llegar a ese nivel, dicho para quien lo lee.
 *
 * Las jubilaciones son el requisito de verdad; los meses son lo que tardan,
 * porque jubilar pide treinta días. Se dicen las dos cosas porque con sólo
 * una el jugador no sabe si le falta tiempo o le falta hacer algo.
 */
export function requisitoDe(nivel: Nivel): string {
  if (nivel === 1) return 'Desde el principio';
  const n = nivel - 1;
  return n === 1 ? '1 mascota jubilada · 1 mes' : `${n} mascotas jubiladas · ${n} meses`;
}

/** El rótulo del grupo en la tienda. */
export function nombreDeNivel(nivel: Nivel): string {
  return `Nivel ${nivel}`;
}
