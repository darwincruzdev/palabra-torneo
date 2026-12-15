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

/** Lo que le apetece hacer de vez en cuando, con cuánta frecuencia. */
function gestosDe(estado: Estado, hechura: Hechura): Tabla {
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
      if (cara === 'sad') return { sad: 4, angry: 1, surprised: 0.5 };
      if (cara === 'happy') {
        return { happy: 3, jump: 2, play: 2, celebrate: 1.2, surprised: 1 };
      }
      return { happy: 2.5, jump: 1.2, play: 1.5, surprised: 1.5, angry: 0.3 };
  }
}

/** El gesto que toca ahora, o null si hoy no le apetece nada. */
export function gestoDe(estado: Estado, dado: () => number): PoseRutina | null {
  const tabla = Object.entries(gestosDe(estado, hechuraDe(estado.peso))) as [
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

/** Cuánto se queda de pie antes del siguiente gesto. */
export function reposoMs(estado: Estado, dado: () => number): number {
  const [desde, hasta] = REPOSO_MS[hechuraDe(estado.peso)];
  return desde + (hasta - desde) * dado();
}
