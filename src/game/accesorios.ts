import type { AccesoriosGuardados } from '../tipos';
import { compradoEl, type Mascota } from './mascotas';

/**
 * Lo que se le puede poner a una mascota encima: un accesorio por ranura.
 *
 * Las cuatro ranuras son independientes —gafas sin gorro, capa sin nada más,
 * todo a la vez o nada— y cada accesorio dice en cuál va. Añadir uno es sumar
 * aquí su entrada y su dibujo en `assets/mascotas/accesorios/dibujar.py`, que
 * escribe sus medidas y su `require`; la regla de Firestore tiene su propia
 * lista de ids, y sus precios, que hay que ampliar a la vez.
 *
 * No son gratis: cada uno se compra una vez por liga con puntos de la
 * despensa (`precio`, 1 punto = 1 ración) y desde entonces se pone y se quita
 * sin pagar.
 */
export type Ranura = 'cabeza' | 'ojos' | 'cuello' | 'espalda';

/** En el orden de la tienda. */
export const RANURAS: readonly Ranura[] = ['cabeza', 'ojos', 'cuello', 'espalda'];

/**
 * En el orden en que se pintan, de atrás adelante: la espalda va detrás del
 * bicho, y encima el cuello, el gorro y por último las gafas, que el ala de
 * un sombrero no las tape.
 */
export const ORDEN_DE_CAPAS: readonly Ranura[] = ['espalda', 'cuello', 'cabeza', 'ojos'];

export const NOMBRES_DE_RANURA: Record<Ranura, string> = {
  cabeza: 'Cabeza',
  ojos: 'Ojos',
  cuello: 'Cuello',
  espalda: 'Espalda',
};

export const ACCESORIOS = {
  gafas_sol: { ranura: 'ojos', nombre: 'Gafas de sol', emoji: '🕶️', precio: 1 },
  gorro_navidad: { ranura: 'cabeza', nombre: 'Gorro de Navidad', emoji: '🎅', precio: 3 },
  gafas_meme: { ranura: 'ojos', nombre: 'Gafas de meme', emoji: '😎', precio: 5 },
  gorra_atras: { ranura: 'cabeza', nombre: 'Gorra hacia atrás', emoji: '🧢', precio: 5 },
  boina: { ranura: 'cabeza', nombre: 'Boina francesa', emoji: '🥖', precio: 8 },
  sombrero_vaquero: { ranura: 'cabeza', nombre: 'Sombrero de vaquero', emoji: '🤠', precio: 15 },
  casco_vikingo: { ranura: 'cabeza', nombre: 'Casco vikingo', emoji: '🪓', precio: 30 },
  corona: { ranura: 'cabeza', nombre: 'Corona de oro', emoji: '👑', precio: 75 },
  gafas_3d: { ranura: 'ojos', nombre: 'Gafas 3D', emoji: '🎬', precio: 3 },
  parche_pirata: { ranura: 'ojos', nombre: 'Parche de pirata', emoji: '🏴‍☠️', precio: 10 },
  monoculo: { ranura: 'ojos', nombre: 'Monóculo dorado', emoji: '🧐', precio: 25 },
  panuelo_rojo: { ranura: 'cuello', nombre: 'Pañuelo rojo', emoji: '🧣', precio: 4 },
  pajarita: { ranura: 'cuello', nombre: 'Pajarita', emoji: '🎀', precio: 6 },
  bufanda_rayas: { ranura: 'cuello', nombre: 'Bufanda de rayas', emoji: '🧶', precio: 12 },
  cadena_oro: { ranura: 'cuello', nombre: 'Cadena de oro', emoji: '⛓️', precio: 40 },
  capa_roja: { ranura: 'espalda', nombre: 'Capa de superhéroe', emoji: '🦸', precio: 35 },
  alas_angel: { ranura: 'espalda', nombre: 'Alas de ángel', emoji: '👼', precio: 60 },
  aura_dorada: { ranura: 'espalda', nombre: 'Aura dorada', emoji: '✨', precio: 100 },
} as const satisfies Record<
  string,
  { ranura: Ranura; nombre: string; emoji: string; precio: number }
>;

export type IdAccesorio = keyof typeof ACCESORIOS;

/** Los de una ranura, o todos, del más barato al más caro. */
export function catalogo(ranura?: Ranura): IdAccesorio[] {
  return (Object.keys(ACCESORIOS) as IdAccesorio[])
    .filter((id) => !ranura || ACCESORIOS[id].ranura === ranura)
    .sort((a, b) => ACCESORIOS[a].precio - ACCESORIOS[b].precio || a.localeCompare(b));
}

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
 * Ponerle o quitarle uno, sin tocar las otras ranuras.
 *
 * Lo que se guarda lleva siempre las cuatro claves, con `null` en las vacías:
 * así quitar el gorro es escribir `cabeza: null`, que la regla entiende, en
 * vez de una clave que desaparece. Las de antes, con sólo `cabeza` y `ojos`,
 * se completan al tocarlas.
 */
export function conAccesorio(
  actual: unknown,
  ranura: Ranura,
  id: IdAccesorio | null,
  desbloqueados: readonly string[]
): AccesoriosGuardados {
  if (id !== null && !vaEn(ranura, id)) {
    throw new Error(`${id} no va en ${ranura}`);
  }
  if (id !== null && !desbloqueados.includes(id)) {
    throw new Error(`${id} no está comprado`);
  }
  const limpio = normalizarAccesorios(actual);
  const fuera = {} as Required<AccesoriosGuardados>;
  for (const r of RANURAS) fuera[r] = r === ranura ? id : (limpio[r] ?? null);
  return fuera;
}

/** Lo comprado, limpio: sólo ids que existen y sin repetir. */
export function desbloqueadosDe(mascota: { desbloqueados?: unknown }): IdAccesorio[] {
  const lista = Array.isArray(mascota.desbloqueados) ? mascota.desbloqueados : [];
  return [...new Set(lista.filter(esAccesorio))];
}

export type Compra =
  | { ok: true; mascota: Mascota }
  | { ok: false; motivo: 'no-existe' | 'ya-comprado' | 'sin-puntos' };

/**
 * Comprar un accesorio con puntos de la despensa, y ponérselo.
 *
 * Se paga como lo que se da a otras mascotas: sube `gastado` y se apunta en
 * `comprado` del día, que `despensaDe` descuenta. No es comida: ni el hambre,
 * ni el peso, ni el cierre del día se enteran.
 *
 * `despensa` es lo que queda ahora (`despensaDe`), que sólo sabe calcular el
 * cliente: la regla de Firestore no puede sumar el historial de la liga, así
 * que lo que comprueba allí es que `gastado` suba lo que vale.
 */
export function comprarAccesorio(
  mascota: Mascota,
  id: string,
  despensa: number,
  hoy: string
): Compra {
  if (!esAccesorio(id)) return { ok: false, motivo: 'no-existe' };
  const tiene = desbloqueadosDe(mascota);
  if (tiene.includes(id)) return { ok: false, motivo: 'ya-comprado' };
  const { precio, ranura } = ACCESORIOS[id];
  if (despensa < precio) return { ok: false, motivo: 'sin-puntos' };
  const desbloqueados = [...tiene, id];
  return {
    ok: true,
    mascota: {
      ...mascota,
      gastado: mascota.gastado + precio,
      comprado: { ...(mascota.comprado ?? {}), [hoy]: compradoEl(mascota, hoy) + precio },
      desbloqueados,
      accesorios: conAccesorio(mascota.accesorios, ranura, id, desbloqueados),
    },
  };
}
