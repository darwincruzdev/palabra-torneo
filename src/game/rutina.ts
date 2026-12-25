import { animo, hechuraDe, type Estado, type Hechura } from './mascotas';

/**
 * Lo que hace tu mascota en su pantalla cuando nadie la toca.
 *
 * Antes repetía su cara sin parar: una bien cuidada ponía `happy`, que bota, y
 * se pasaba la vida dando saltitos. Ahora casi siempre está de pie a lo suyo
 * —respirando, parpadeando— y de vez en cuando hace algo un par de segundos.
 *
 * Qué hace depende de cómo esté, peso incluido. Una en su peso salta y juega;
 * una enclenque no tiene fuerzas más que para pedir comida o quejarse; una
 * gordita se acaricia la barriga y pide más. Eso es lo que hace que el peso se
 * lea también en lo que hace, y no sólo en el dibujo.
 *
 * Sin React a propósito: así se prueba con un dado fijo.
 */

/** Las poses que salen de aquí. Todas son hojas que existen. */
export type PoseRutina =
  | 'idle'
  | 'sick'
  | 'hungry'
  | 'sad'
  | 'happy'
  | 'jump'
  | 'play'
  | 'celebrate'
  | 'surprised'
  | 'pet'
  | 'angry';

/**
 * Lo que pone cuando está de pie sin hacer nada.
 *
 * Enferma, hambrienta o triste sigue con esa cara, que es el aviso de que hay
 * que hacer algo. Si no, de pie normal.
 */
export function reposoDe(estado: Estado): PoseRutina {
  const cara = animo(estado);
  return cara === 'happy' ? 'idle' : cara;
}

/** Cuánto se queda de pie entre gesto y gesto, según las fuerzas que tenga. */
export const REPOSO_MS: Record<Hechura, [number, number]> = {
  normal: [3500, 7500],
  flaca: [5000, 9500],
  gordita: [5500, 10_000],
  enclenque: [7000, 12_000],
};

type Tabla = Partial<Record<PoseRutina, number>>;

/**
 * Cómo le va a su dueño en la tabla del mes (ver `animoDelPuesto` en
 * `puesto.ts`): arriba se le contagia la alegría, abajo el bajón.
 */
export type AnimoDelPuesto = 'arriba' | 'abajo' | null;

/**
 * Lo que le apetece hacer de vez en cuando, con cuánta frecuencia.
 *
 * El puesto no trae tablas propias: tira de las de siempre. En su peso, ir
 * arriba le pone la tabla de contenta con más celebraciones, e ir abajo la de
 * triste. Con otras carnes, que ya mandan, sólo se le suma el gesto.
 */
function gestosDe(estado: Estado, hechura: Hechura, puesto: AnimoDelPuesto = null): Tabla {
  const tabla = gestosPorCarnes(estado, hechura, puesto);
  if (!puesto || Object.keys(tabla).length === 0 || hechura === 'normal') return tabla;
  if (puesto === 'arriba') return { ...tabla, celebrate: (tabla.celebrate ?? 0) + 1.5 };
  return { ...tabla, sad: (tabla.sad ?? 0) + 2.5 };
}

function gestosPorCarnes(estado: Estado, hechura: Hechura, puesto: AnimoDelPuesto): Tabla {
  const cara = animo(estado);
  // Enferma no hace nada más que estar enferma.
  if (cara === 'sick') return {};

  switch (hechura) {
    case 'enclenque':
      // Sin fuerzas: pide comida, se entristece, se marea.
      return { hungry: 5, sad: 3, sick: 1.5, surprised: 0.5 };
    case 'flaca':
      // Le falta energía y piensa en comer; alguna alegría todavía.
      return { hungry: 4, sad: 1.5, surprised: 1.5, happy: 1.2, play: 0.5 };
    case 'gordita':
      // Contenta y glotona, pero pesada: nada de saltos.
      return { happy: 3, pet: 2.5, hungry: 2, surprised: 1, play: 0.5 };
    case 'normal':
    default:
      if (cara === 'hungry') return { hungry: 4, sad: 1, surprised: 1 };
      if (cara === 'sad' || puesto === 'abajo') return { sad: 4, angry: 1, surprised: 0.5 };
      if (cara === 'happy' || puesto === 'arriba') {
        return {
          happy: 3,
          jump: puesto === 'arriba' ? 3 : 2,
          play: 2,
          celebrate: puesto === 'arriba' ? 3 : 1.2,
          surprised: 1,
        };
      }
      return { happy: 2.5, jump: 1.2, play: 1.5, surprised: 1.5, angry: 0.3 };
  }
}

/** El gesto que toca ahora, o null si hoy no le apetece nada. */
export function gestoDe(
  estado: Estado,
  dado: () => number,
  puesto: AnimoDelPuesto = null
): PoseRutina | null {
  const tabla = Object.entries(gestosDe(estado, hechuraDe(estado.peso, estado.flaca), puesto)) as [
    PoseRutina,
    number,
  ][];
  const total = tabla.reduce((suma, [, peso]) => suma + peso, 0);
  if (total <= 0) return null;
  let resto = dado() * total;
  for (const [pose, peso] of tabla) {
    resto -= peso;
    if (resto < 0) return pose;
  }
  return tabla[tabla.length - 1][0];
}

/**
 * Cuánto se queda de pie antes del siguiente gesto. Abajo en la tabla, más
 * rato parada: la mitad más.
 */
export function reposoMs(
  estado: Estado,
  dado: () => number,
  puesto: AnimoDelPuesto = null
): number {
  const [desde, hasta] = REPOSO_MS[hechuraDe(estado.peso, estado.flaca)];
  return (desde + (hasta - desde) * dado()) * (puesto === 'abajo' ? 1.5 : 1);
}

/* ------------------------------------------------------------- la siesta */

/** De noche duerme antes y más rato. */
function esDeNoche(hora: number): boolean {
  return hora >= 22 || hora < 7;
}

/**
 * Lo que tarda en irse a su cama, si tiene. La primera vez, pronto, que
 * quien ha comprado la cama la quiere ver usada.
 */
export function esperaSiesta(hora: number, dado: () => number, primera: boolean): number {
  const [desde, hasta] = esDeNoche(hora) || primera ? [8000, 14_000] : [30_000, 55_000];
  return desde + (hasta - desde) * dado();
}

/** Lo que duerme de una vez. */
export function duracionSiesta(hora: number, dado: () => number): number {
  const [desde, hasta] = esDeNoche(hora) ? [40_000, 70_000] : [14_000, 24_000];
  return desde + (hasta - desde) * dado();
}
