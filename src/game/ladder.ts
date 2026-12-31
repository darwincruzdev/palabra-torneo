import type { RecordArcade } from '../tipos';
import { esBaremoActual, totalDe } from './arcade';
import { mesSiguiente, primerDiaDelMes } from './temporada';

/**
 * El ladder de arcade: la carrera mensual de cada liga.
 *
 * Cada cual juega sus rondas donde quiera —el arcade no es de ninguna liga— y
 * lo que compite es su mejor ronda del mes, que es lo que queda apuntado en
 * `usuarios/{uid}/arcadeMeses/{mes}`. Aquí sólo se ordenan marcas: no se
 * guarda ningún ranking, igual que no se guarda la tabla del mes.
 *
 * Al cerrarse el mes el ladder paga comida, y la paga sin que nadie cierre
 * nada: el premio se deriva de las marcas, se fecha el día 1 del mes siguiente
 * y entra en la despensa como una jornada más. No hay cobro que pueda quedarse
 * a medias ni que se pueda cobrar dos veces.
 */

/** Cuántas plazas cobran al cerrarse el mes. */
export const PLAZAS_CON_PREMIO = 10;

/**
 * Desde cuándo hay ladder.
 *
 * Antes de diciembre de 2026 nadie apuntaba su marca por meses, así que no hay
 * nada que ordenar y no se piden documentos que no existen. Las marcas de
 * antes siguen donde estaban, en el récord de siempre.
 */
export const LADDER_DESDE = '2026-12';

/** Lo que cobra cada puesto: 10 el primero, 9 el segundo… y nada del 11 en adelante. */
export function premioDe(puesto: number): number {
  if (puesto < 1 || puesto > PLAZAS_CON_PREMIO) return 0;
  return PLAZAS_CON_PREMIO + 1 - puesto;
}

export type FilaLadder = {
  uid: string;
  marca: RecordArcade;
  /** Los puntos con los que compite, ya en el baremo nuevo. */
  total: number;
  /** 1, 2, 3… Dos marcas idénticas comparten puesto y se comen el siguiente. */
  puesto: number;
  /** La comida que cobra al cerrarse el mes. */
  premio: number;
};

/** ¿Están estas dos marcas empatadas en todo lo que se sabe comparar? */
function mismoPuesto(una: RecordArcade, otra: RecordArcade): boolean {
  return (
    totalDe(una) === totalDe(otra) &&
    una.acertadas === otra.acertadas &&
    una.segundos === otra.segundos &&
    una.fecha === otra.fecha
  );
}

/**
 * El ladder de un mes, de más a menos.
 *
 * Se desempata por puntos, luego por palabras acertadas, luego por tiempo y
 * por último por quién llegó antes a esa marca: entre dos rondas iguales, la
 * que se hizo primero. Lo que no se usa es el alfabeto; para pintar una fila
 * vale, para repartir comida sería un sorteo con otro nombre.
 *
 * Sólo entran los miembros de la liga y sólo las marcas del baremo nuevo: las
 * de antes salían de otra fórmula y no se pueden poner en la misma tabla.
 */
export function ladder(
  marcas: Record<string, RecordArcade>,
  miembros: string[]
): FilaLadder[] {
  const enLiza = miembros
    .map((uid) => ({ uid, marca: marcas[uid] }))
    .filter((cada): cada is { uid: string; marca: RecordArcade } =>
      Boolean(cada.marca && esBaremoActual(cada.marca))
    )
    .map(({ uid, marca }) => ({ uid, marca, total: totalDe(marca) }));

  enLiza.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.marca.acertadas !== a.marca.acertadas) return b.marca.acertadas - a.marca.acertadas;
    if (a.marca.segundos !== b.marca.segundos) return a.marca.segundos - b.marca.segundos;
    return a.marca.fecha.localeCompare(b.marca.fecha);
  });

  const filas: FilaLadder[] = [];
  for (let i = 0; i < enLiza.length; i += 1) {
    const anterior = filas[i - 1];
    // Un empate absoluto comparte puesto; el siguiente se salta los ocupados.
    const puesto =
      anterior && mismoPuesto(enLiza[i].marca, enLiza[i - 1].marca) ? anterior.puesto : i + 1;
    filas.push({ ...enLiza[i], puesto, premio: premioDe(puesto) });
  }
  return filas;
}

/** Lo que cobra cada uno de un ladder ya ordenado. */
export function premiosDelLadder(filas: FilaLadder[]): Record<string, number> {
  const premios: Record<string, number> = {};
  for (const fila of filas) {
    if (fila.premio > 0) premios[fila.uid] = fila.premio;
  }
  return premios;
}

/**
 * El día en que se cobra el mes: el 1 del siguiente.
 *
 * Es la fecha con la que entra en la despensa, y por eso importa: la despensa
 * se recorre día a día y tiene tope, así que la comida de diciembre tiene que
 * caer en enero y no amontonarse en el 31.
 */
export function diaDelPremio(mes: string): string {
  return primerDiaDelMes(mesSiguiente(mes));
}

/**
 * Lo que paga un mes cerrado a alguien, listo para la despensa.
 *
 * Devuelve el mapa fecha → comida que espera `despensaDe`, con una sola
 * entrada o ninguna.
 */
export function comidaDelLadder(
  mes: string,
  filas: FilaLadder[],
  uid: string
): Record<string, number> {
  const premio = premiosDelLadder(filas)[uid] ?? 0;
  return premio > 0 ? { [diaDelPremio(mes)]: premio } : {};
}

/** Mi puesto en un ladder, o null si no competí ese mes. */
export function miPuesto(filas: FilaLadder[], uid: string | null): FilaLadder | null {
  if (!uid) return null;
  return filas.find((f) => f.uid === uid) ?? null;
}
