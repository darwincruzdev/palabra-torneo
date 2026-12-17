import type { AccesoriosGuardados } from '../tipos';

/**
 * Lo que se le puede poner a una mascota encima: un accesorio por ranura.
 *
 * Las ranuras son independientes —gafas sin gorro, gorro sin gafas, los dos o
 * ninguno— y cada accesorio dice en cuál va. Añadir uno es sumar aquí su
 * entrada, su dibujo en `assets/mascotas/accesorios/` y dónde se apoya en
 * `src/components/accesoriosMascota.ts`; la regla de Firestore tiene su propia
 * lista de ids, que hay que ampliar a la vez.
 */
export type Ranura = 'cabeza' | 'ojos';

export const RANURAS: readonly Ranura[] = ['cabeza', 'ojos'];

export const ACCESORIOS = {
  gorro_navidad: { ranura: 'cabeza', nombre: 'Gorro de Navidad', emoji: '🎅' },
  gafas_sol: { ranura: 'ojos', nombre: 'Gafas de sol', emoji: '🕶️' },
  gafas_meme: { ranura: 'ojos', nombre: 'Gafas de meme', emoji: '😎' },
} as const satisfies Record<string, { ranura: Ranura; nombre: string; emoji: string }>;

export type IdAccesorio = keyof typeof ACCESORIOS;

/** Lo que lleva puesto, ya comprobado: sólo ids que existen y en su ranura. */
export type AccesoriosMascota = Partial<Record<Ranura, IdAccesorio | null>>;

export function esAccesorio(id: unknown): id is IdAccesorio {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ACCESORIOS, id);
}

/** Si ese id puede ir en esa ranura. */
export function vaEn(ranura: Ranura, id: unknown): id is IdAccesorio {
  return esAccesorio(id) && ACCESORIOS[id].ranura === ranura;
}

/**
 * Lo guardado, limpio para pintar.
 *
 * Viene de Firestore, de una versión de la app que quizá tenía accesorios que
 * ésta no conoce: lo que no se entiende se ignora, sin romper nada. Devuelve
 * sólo las ranuras que llevan algo.
 */
export function normalizarAccesorios(crudo: unknown): AccesoriosMascota {
  if (!crudo || typeof crudo !== 'object') return {};
  const limpio: AccesoriosMascota = {};
  for (const ranura of RANURAS) {
    const id = (crudo as Record<string, unknown>)[ranura];
    if (vaEn(ranura, id)) limpio[ranura] = id;
  }
  return limpio;
}

/** Si lleva algo puesto. */
export function llevaAlgo(accesorios: AccesoriosMascota): boolean {
  return RANURAS.some((r) => Boolean(accesorios[r]));
}

/**
 * Ponerle o quitarle uno, sin tocar la otra ranura.
 *
 * Lo que se guarda lleva siempre las dos claves, con `null` en la vacía: así
 * quitar el gorro es escribir `cabeza: null`, que la regla entiende, en vez de
 * una clave que desaparece.
 */
export function conAccesorio(
  actual: unknown,
  ranura: Ranura,
  id: IdAccesorio | null
): AccesoriosGuardados {
  if (id !== null && !vaEn(ranura, id)) {
    throw new Error(`${id} no va en ${ranura}`);
  }
  const limpio = normalizarAccesorios(actual);
  return {
    cabeza: ranura === 'cabeza' ? id : (limpio.cabeza ?? null),
    ojos: ranura === 'ojos' ? id : (limpio.ojos ?? null),
  };
}
