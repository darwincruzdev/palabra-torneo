import type { Edad } from './edad';
import { abandono, ganasDeFeliz, llantoConstante, pesoEnvidia, pesoLlanto, tramoDe } from './llanto';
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
  | 'envidia'
  | 'happy'
  | 'jump'
  | 'play'
  | 'celebrate'
  | 'surprised'
  | 'pet'
  | 'angry'
  | 'sit'
  | 'sniff'
  | 'trip'
  | 'feliz'
  | 'espera'
  | 'suspiro';

/**
 * Lo que pone cuando está de pie sin hacer nada.
 *
 * Enferma o hambrienta sigue con esa cara, que es el aviso de que hay que
 * hacer algo. Triste no se queda llorando: llora de vez en cuando, según la
 * felicidad, y el resto del rato está de pie normal.
 */
export function reposoDe(estado: Estado): PoseRutina {
  const cara = animo(estado);
  if (cara === 'sick' || cara === 'hungry') return cara;
  if (llantoConstante(estado.felicidad)) return 'sad';
  return 'idle';
}

/** Cuánto se queda de pie entre gesto y gesto, según las fuerzas que tenga. */
export const REPOSO_MS: Record<Hechura, [number, number]> = {
  normal: [3500, 7500],
  flaca: [5000, 9500],
  gordita: [5500, 10_000],
  enclenque: [7000, 12_000],
};

/** Lo que cambia la edad: la joven no para quieta y la vieja se toma su tiempo. */
const REPOSO_POR_EDAD: Record<Edad, number> = { cachorra: 0.75, joven: 0.6, adulta: 1, vieja: 1.5 };

type Tabla = Partial<Record<PoseRutina, number>>;

/** Cuánto le tiran sus gestos según la edad. */
const GESTOS_POR_EDAD: Record<Edad, Tabla> = {
  cachorra: { jump: 1.6, play: 1.6, surprised: 1.6 },
  joven: { jump: 1.8, play: 1.8, happy: 0.7 },
  adulta: {},
  vieja: { jump: 0.05, play: 0.2, celebrate: 0.3, happy: 0.8, feliz: 0.6 },
};

/** Y los que sólo hace a esa edad, si está bien. */
const PROPIOS_DE_EDAD: Record<Edad, Tabla> = {
  cachorra: { sniff: 2, trip: 1.2 },
  joven: {},
  adulta: {},
  vieja: { sit: 6 },
};

/**
 * Cómo le va a su dueño en la tabla del mes (ver `animoDelPuesto` en
 * `puesto.ts`): arriba se le contagia la alegría, abajo el bajón.
 */
export type AnimoDelPuesto = 'arriba' | 'abajo' | null;

/**
 * Lo que le apetece hacer de vez en cuando, con cuánta frecuencia.
 *
 * El puesto no trae tablas propias: tira de las de siempre. En su peso, ir
 * arriba le pone la tabla de contenta con más celebraciones. El llanto sale
 * de la felicidad: abajo en la tabla sólo suma un poco si la barra no está
 * alta. Con otras carnes, que ya mandan, el puesto de arriba suma celebrar.
 */
function gestosDe(estado: Estado, hechura: Hechura, puesto: AnimoDelPuesto = null): Tabla {
  const tabla = gestosPorCarnes(estado, hechura, puesto);
  if (Object.keys(tabla).length === 0) return tabla;
  const conPuesto =
    !puesto || hechura === 'normal'
      ? tabla
      : puesto === 'arriba'
        ? { ...tabla, celebrate: (tabla.celebrate ?? 0) + 1.5 }
        : tabla;
  const conTodo = conHumor(conPuesto, estado.felicidad, puesto);
  // Su gracia, sólo con la barra alta y sin hambre.
  const gracia = ganasDeFeliz(estado.felicidad) * (hechura === 'enclenque' ? 0.6 : 2.2);
  return gracia > 0 && animo(estado) !== 'hungry' ? { ...conTodo, feliz: gracia } : conTodo;
}

/** Llanto y envidia según la barra. De 59 para arriba no entra `sad`. */
function conHumor(tabla: Tabla, felicidad: number, puesto: AnimoDelPuesto): Tabla {
  // Abandonada: llora, suspira y te busca con la mirada. Nada más.
  if (tramoDe(felicidad) === 'llanto') return { sad: 8, espera: 7, suspiro: 5 };
  const llanto = pesoLlanto(felicidad);
  const envidia = pesoEnvidia(felicidad, puesto === 'abajo');
  const siguiente = { ...tabla };
  if (llanto > 0) siguiente.sad = (siguiente.sad ?? 0) + llanto + (puesto === 'abajo' ? 1.5 : 0);
  const sola = abandono(felicidad);
  if (sola > 0) Object.assign(siguiente, { espera: sola * 4, suspiro: sola * 4 });
  if (envidia > 0) siguiente.envidia = (siguiente.envidia ?? 0) + envidia;
  return siguiente;
}

function gestosPorCarnes(estado: Estado, hechura: Hechura, puesto: AnimoDelPuesto): Tabla {
  const cara = animo(estado);
  // Enferma no hace nada más que estar enferma.
  if (cara === 'sick') return {};

  switch (hechura) {
    case 'enclenque':
      // Sin fuerzas: pide comida y se marea. El llanto lo pone la felicidad.
      return { hungry: 5, sick: 1.5, surprised: 0.5 };
    case 'flaca':
      // Le falta energía y piensa en comer; alguna alegría todavía.
      return { hungry: 4, surprised: 1.5, happy: 1.2, play: 0.5 };
    case 'gordita':
      // Contenta y glotona, pero pesada: nada de saltos.
      return { happy: 3, pet: 2.5, hungry: 2, surprised: 1, play: 0.5 };
    case 'normal':
    default:
      if (cara === 'hungry') return { hungry: 4, surprised: 1 };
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
  puesto: AnimoDelPuesto = null,
  edad: Edad = 'adulta'
): PoseRutina | null {
  const suyos = gestosDe(estado, hechuraDe(estado.peso, estado.flaca), puesto);
  if (Object.keys(suyos).length === 0) return null;
  const cara = animo(estado);
  const bien = cara !== 'hungry' && cara !== 'sad';
  const tabla = (
    Object.entries(bien ? { ...suyos, ...PROPIOS_DE_EDAD[edad] } : suyos) as [PoseRutina, number][]
  ).map(([pose, peso]): [PoseRutina, number] => [pose, peso * (GESTOS_POR_EDAD[edad][pose] ?? 1)]);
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
  puesto: AnimoDelPuesto = null,
  edad: Edad = 'adulta'
): number {
  const [desde, hasta] = REPOSO_MS[hechuraDe(estado.peso, estado.flaca)];
  return (desde + (hasta - desde) * dado()) * (puesto === 'abajo' ? 1.5 : 1) * REPOSO_POR_EDAD[edad];
}

/* ------------------------------------------------------------- la siesta */

/** Cada cuánto se duerme y cuánto le dura: la cachorra, muchas y cortas. */
const SIESTAS_POR_EDAD: Record<Edad, { espera: number; dura: number }> = {
  cachorra: { espera: 0.5, dura: 0.6 },
  joven: { espera: 1.8, dura: 0.7 },
  adulta: { espera: 1, dura: 1 },
  vieja: { espera: 0.6, dura: 1.6 },
};

/** De noche duerme antes y más rato. */
function esDeNoche(hora: number): boolean {
  return hora >= 22 || hora < 7;
}

/**
 * Lo que tarda en irse a su cama, si tiene. La primera vez, pronto, que
 * quien ha comprado la cama la quiere ver usada.
 */
export function esperaSiesta(
  hora: number,
  dado: () => number,
  primera: boolean,
  edad: Edad = 'adulta'
): number {
  const [desde, hasta] = esDeNoche(hora) || primera ? [8000, 14_000] : [30_000, 55_000];
  return (desde + (hasta - desde) * dado()) * (primera ? 1 : SIESTAS_POR_EDAD[edad].espera);
}

/** Lo que duerme de una vez. */
export function duracionSiesta(
  hora: number,
  dado: () => number,
  edad: Edad = 'adulta'
): number {
  const [desde, hasta] = esDeNoche(hora) ? [40_000, 70_000] : [14_000, 24_000];
  return (desde + (hasta - desde) * dado()) * SIESTAS_POR_EDAD[edad].dura;
}
