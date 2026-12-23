import type { AccesoriosGuardados } from '../tipos';
import type { Gama } from './casa';
import { compradoEl, type Mascota } from './mascotas';

/**
 * Lo que se le puede poner a una mascota encima: un accesorio por ranura.
 *
 * Las cuatro ranuras son independientes —gafas sin gorro, capa sin nada más,
 * todo a la vez o nada— y cada accesorio dice en cuál va. Añadir uno es sumar
 * aquí su entrada y su dibujo en `assets/mascotas/accesorios/`, que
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
  gorro_navidad: { ranura: 'cabeza', nombre: 'Gorro de Navidad', emoji: '🎅', precio: 2 },
  cinta_deportiva: { ranura: 'cabeza', nombre: 'Cinta deportiva', emoji: '🏃', precio: 2 },
  gorra_atras: { ranura: 'cabeza', nombre: 'Gorra hacia atrás', emoji: '🧢', precio: 3 },
  gorro_lana: { ranura: 'cabeza', nombre: 'Gorro de lana', emoji: '🧶', precio: 3 },
  flor_cabeza: { ranura: 'cabeza', nombre: 'Flor en la cabeza', emoji: '🌸', precio: 3 },
  boina: { ranura: 'cabeza', nombre: 'Boina francesa', emoji: '🥖', precio: 4 },
  visera_playa: { ranura: 'cabeza', nombre: 'Visera de playa', emoji: '🏖️', precio: 4 },
  sombrero_paja: { ranura: 'cabeza', nombre: 'Sombrero de paja', emoji: '👒', precio: 7 },
  sombrero_vaquero: { ranura: 'cabeza', nombre: 'Sombrero de vaquero', emoji: '🤠', precio: 8 },
  auriculares_gamer: { ranura: 'cabeza', nombre: 'Auriculares gamer', emoji: '🎧', precio: 10 },
  sombrero_mago: { ranura: 'cabeza', nombre: 'Sombrero de mago', emoji: '🧙', precio: 12 },
  casco_vikingo: { ranura: 'cabeza', nombre: 'Casco vikingo', emoji: '🪓', precio: 15 },
  corona: { ranura: 'cabeza', nombre: 'Corona de oro', emoji: '👑', precio: 38 },
  corona_cristal: { ranura: 'cabeza', nombre: 'Corona de cristal', emoji: '💎', precio: 42 },

  gafas_sol: { ranura: 'ojos', nombre: 'Gafas de sol', emoji: '🕶️', precio: 1 },
  gafas_3d: { ranura: 'ojos', nombre: 'Gafas 3D', emoji: '🎬', precio: 2 },
  gafas_redondas: { ranura: 'ojos', nombre: 'Gafas redondas', emoji: '🤓', precio: 2 },
  gafas_meme: { ranura: 'ojos', nombre: 'Gafas de meme', emoji: '😎', precio: 3 },
  gafas_corazon: { ranura: 'ojos', nombre: 'Gafas de corazón', emoji: '💕', precio: 3 },
  antifaz_heroe: { ranura: 'ojos', nombre: 'Antifaz de héroe', emoji: '🦸', precio: 4 },
  gafas_buceo: { ranura: 'ojos', nombre: 'Gafas de buceo', emoji: '🤿', precio: 4 },
  parche_pirata: { ranura: 'ojos', nombre: 'Parche de pirata', emoji: '🏴‍☠️', precio: 5 },
  gafas_aviador: { ranura: 'ojos', nombre: 'Gafas de aviador', emoji: '🛩️', precio: 7 },
  gafas_neon: { ranura: 'ojos', nombre: 'Gafas pixeladas neón', emoji: '👾', precio: 9 },
  visor_futurista: { ranura: 'ojos', nombre: 'Visor futurista', emoji: '🤖', precio: 11 },
  monoculo: { ranura: 'ojos', nombre: 'Monóculo dorado', emoji: '🧐', precio: 12 },
  gafas_estrella: { ranura: 'ojos', nombre: 'Gafas de estrella', emoji: '🌟', precio: 35 },

  panuelo_rojo: { ranura: 'cuello', nombre: 'Pañuelo rojo', emoji: '🧣', precio: 2 },
  collar_cascabel: { ranura: 'cuello', nombre: 'Collar con cascabel', emoji: '🔔', precio: 2 },
  pajarita: { ranura: 'cuello', nombre: 'Pajarita', emoji: '🎀', precio: 3 },
  collar_flores: { ranura: 'cuello', nombre: 'Collar hawaiano', emoji: '🌺', precio: 3 },
  babero: { ranura: 'cuello', nombre: 'Babero gracioso', emoji: '🍼', precio: 3 },
  corbata: { ranura: 'cuello', nombre: 'Corbata', emoji: '👔', precio: 5 },
  bufanda_rayas: { ranura: 'cuello', nombre: 'Bufanda de rayas', emoji: '🧶', precio: 6 },
  panuelo_pirata: { ranura: 'cuello', nombre: 'Pañuelo pirata', emoji: '☠️', precio: 7 },
  bufanda_invierno: { ranura: 'cuello', nombre: 'Bufanda de invierno', emoji: '❄️', precio: 10 },
  medalla_campeon: { ranura: 'cuello', nombre: 'Medalla de campeón', emoji: '🥇', precio: 12 },
  cadena_oro: { ranura: 'cuello', nombre: 'Cadena de oro', emoji: '⛓️', precio: 20 },
  collar_diamantes: { ranura: 'cuello', nombre: 'Collar de diamantes', emoji: '💎', precio: 38 },

  mochila_escolar: { ranura: 'espalda', nombre: 'Mochilita escolar', emoji: '🎒', precio: 3 },
  lazo_gigante: { ranura: 'espalda', nombre: 'Lazo gigante', emoji: '🎀', precio: 4 },
  flotador_patito: { ranura: 'espalda', nombre: 'Flotador de patito', emoji: '🦆', precio: 5 },
  capa_lluvia: { ranura: 'espalda', nombre: 'Capa de lluvia', emoji: '🌧️', precio: 5 },
  espada_madera: { ranura: 'espalda', nombre: 'Espada de madera', emoji: '🗡️', precio: 9 },
  guitarra: { ranura: 'espalda', nombre: 'Guitarra acústica', emoji: '🎸', precio: 13 },
  capa_roja: { ranura: 'espalda', nombre: 'Capa de superhéroe', emoji: '🦸', precio: 18 },
  alas_mariposa: { ranura: 'espalda', nombre: 'Alas de mariposa', emoji: '🦋', precio: 18 },
  alas_angel: { ranura: 'espalda', nombre: 'Alas de ángel', emoji: '👼', precio: 30 },
  aura_dorada: { ranura: 'espalda', nombre: 'Aura dorada', emoji: '✨', precio: 50 },
  alas_dragon: { ranura: 'espalda', nombre: 'Alas de dragón', emoji: '🐉', precio: 55 },
} as const satisfies Record<
  string,
  { ranura: Ranura; nombre: string; emoji: string; precio: number }
>;

export type IdAccesorio = keyof typeof ACCESORIOS;

/** Hasta 5, un capricho; hasta 18, de ahorrar algo; de ahí en adelante, lo caro. */
export function gamaDe(id: IdAccesorio): Gama {
  const { precio } = ACCESORIOS[id];
  return precio <= 5 ? 'humilde' : precio < 20 ? 'media' : 'alta';
}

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
