import { LOGROS, type Medida, type Rareza } from './logros';

/**
 * Qué spray proponer al terminar la palabra del día.
 *
 * El selector sale con uno ya puesto para que poner pegatina cueste un toque y
 * no una decisión. Acertar siempre es imposible —es una pegatina, no hay
 * respuesta correcta—, así que basta con que no desentone: que celebre cuando
 * hay algo que celebrar y no salga 😎 EZ el día que fallas.
 *
 * Esto no sabe nada de logros ni los calcula: recibe lo que ya está medido y
 * elige. Va aparte de `logros.ts` a propósito, que ahí vive la verdad de lo
 * desbloqueado y esto son ganas de adivinar.
 */

/** De menos a más raro, para poder quedarse con el mejor que tenga. */
const ESCALERA: Rareza[] = [
  'comun',
  'raro',
  'epico',
  'legendario',
  'legendarioVivo',
  'mitico',
];

/** Para una buena partida, por orden de preferencia. */
const CELEBRACION = ['ez', 'cerebrito', 'brujo', 'mejor', 'gg'];

/** Para una mala, o para no acertar. */
const SUFRIMIENTO = ['f', 'conchaSufrida', 'infarto', 'fallos', 'gg'];

/** Acertar en dos o menos da para presumir. */
const BUENA = 2;

/** De cinco en adelante se ha sufrido, se acierte o no. */
const MALA = 5;

function rareza(id: string): number {
  const logro = LOGROS.find((l) => l.id === id);
  return logro ? ESCALERA.indexOf(logro.rareza) : -1;
}

/** Los que se han conseguido hoy mismo, que son los que apetece enseñar. */
export function logrosDeHoy(medido: Map<string, Medida>, hoy: string): string[] {
  const hoyMismo: string[] = [];
  for (const [id, medida] of medido) {
    if (medida.desbloqueado && medida.fecha === hoy) hoyMismo.push(id);
  }
  return hoyMismo;
}

/** El más raro de una lista. Empate: el que viniera antes. */
function elMasRaro(ids: string[]): string | null {
  let mejor: string | null = null;
  for (const id of ids) {
    if (mejor === null || rareza(id) > rareza(mejor)) mejor = id;
  }
  return mejor;
}

export function sprayRecomendado(
  /** Lo que tiene desbloqueado en esa liga. */
  desbloqueados: string[],
  partida: { intentos: number; acertada: boolean },
  /** Logros conseguidos hoy, ya filtrados por `logrosDeHoy`. */
  logradosHoy: string[] = []
): string | null {
  if (desbloqueados.length === 0) return null;
  const tiene = new Set(desbloqueados);

  // Lo de hoy manda: estrenar pegatina el día que se gana es la gracia.
  const estrenos = logradosHoy.filter((id) => tiene.has(id));
  if (estrenos.length > 0) return elMasRaro(estrenos);

  const lista =
    !partida.acertada || partida.intentos >= MALA
      ? SUFRIMIENTO
      : partida.intentos <= BUENA
        ? CELEBRACION
        : null;

  // Entre 3 y 4 no hay nada que contar, así que se va a lo de siempre.
  if (lista) {
    const acorde = lista.find((id) => tiene.has(id));
    if (acorde) return acorde;
  }

  return elMasRaro(desbloqueados);
}
