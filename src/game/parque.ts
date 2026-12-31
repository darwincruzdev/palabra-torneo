import { abandono, FELICIDAD_LLANTO_CONSTANTE, ganasDeFeliz } from './llanto';
import type { Edad } from './edad';
import type { Especie, Estado, Hechura } from './mascotas';

/**
 * El cerebro de las mascotas del parque.
 *
 * Aquí no hay nada de React ni de React Native: sólo decisiones. Qué le
 * apetece hacer a cada una, adónde va, con quién se cruza y qué pasa cuando se
 * cruzan. La pantalla se limita a obedecer y a pintar.
 *
 * Está separado por lo de siempre —se puede probar sin montar nada— y por una
 * razón más: es la parte que se va a tocar mucho. Que un bicho se mueva raro
 * se arregla cambiando un peso de esta tabla, no destripando la pantalla.
 *
 * **Nada de esto se guarda.** El parque es decoración: lo que una mascota haga
 * mientras la miras no deja rastro en Firestore ni cambia sus barras. Por eso
 * puede permitirse ser caprichoso.
 */

/* ----------------------------------------------------------------- el azar */

/**
 * Un dado por mascota, no uno para todas.
 *
 * Con `Math.random()` compartido, doce bichos preguntando a la vez se
 * reparten la misma racha y acaban sincronizándose a ojo: todos quietos, todos
 * andando. Con una semilla propia cada uno lleva su propia suerte y el parque
 * parece lo que tiene que parecer, doce bichos a lo suyo.
 */
export function dadoDe(semilla: string): () => number {
  let a = 0;
  for (let i = 0; i < semilla.length; i += 1) {
    a = (a * 31 + semilla.charCodeAt(i)) >>> 0;
  }
  // mulberry32: corto, rápido y de sobra para esto.
  return function dado() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un número entre los dos, con el dado que le toque. */
export function entre(dado: () => number, min: number, max: number): number {
  return min + dado() * (max - min);
}

/* ---------------------------------------------------------------- el humor */

/**
 * Cómo está de ánimo, que es lo que tuerce todo lo demás.
 *
 * El orden es el mismo que el de los sprites: lo que peor está manda. Una
 * mascota enferma y sucia se comporta como enferma, porque es lo gordo.
 */
export type Humor =
  | 'muerta'
  | 'agonia'
  | 'enferma'
  | 'hambrienta'
  | 'sucia'
  | 'triste'
  | 'radiante'
  | 'normal';

export function humorDe(
  estado: Estado,
  reluciente: boolean,
  puesto: 'arriba' | 'abajo' | null = null
): Humor {
  // Lo primero de todo: un cadáver no tiene humor, y una que se está
  // muriendo tampoco anda persiguiendo pelotas.
  if (estado.muerta) return 'muerta';
  if (estado.agonia) return 'agonia';
  if (estado.enferma) return 'enferma';
  if (estado.hambre < 25) return 'hambrienta';
  if (estado.limpieza < 35) return 'sucia';
  if (estado.felicidad < 25) return 'triste';
  // Cómo le va a su dueño en la tabla del mes se le contagia: los pesos son
  // los mismos de `POR_HUMOR`, no hay otros. Lo de arriba sólo pasa por
  // encima de lo normal; abajo, aunque esté reluciente, anda alicaída.
  if (puesto === 'abajo') return 'triste';
  if (reluciente || puesto === 'arriba') return 'radiante';
  return 'normal';
}

/* --------------------------------------------------------- lo que hace sola */

export type Accion =
  | 'quieta'
  | 'deambular'
  | 'olisquear'
  | 'saltar'
  | 'correr'
  | 'jugar'
  | 'siesta'
  | 'rascarse'
  | 'celebrar'
  /** Sentarse a ver pasar a las demás. */
  | 'sentarse'
  | 'acicalarse'
  /** Su voz: canta, ladra, ruge. */
  | 'cantar'
  /** Lo que sólo hace su especie. Ver `MANIA`. */
  | 'mania'
  /** Su gracia de cuando está contenta de verdad: la hoja `feliz`. */
  | 'feliz'
  /** Apartarse, suspirar o buscar a su dueño con la mirada. */
  | 'abandono';

export const ACCIONES: readonly Accion[] = [
  'quieta',
  'deambular',
  'olisquear',
  'saltar',
  'correr',
  'jugar',
  'siesta',
  'rascarse',
  'celebrar',
  'sentarse',
  'acicalarse',
  'cantar',
  'mania',
  'feliz',
  'abandono',
];

/**
 * Lo que haría una mascota sin nada que la condicione.
 *
 * Estar quieta pesa tanto como pasear a propósito. Con menos, el parque era un
 * no parar —saltos, carreras, caras— y un bicho de verdad pasa mucho rato de
 * pie sin hacer nada. Con bastante más, parecían pasmadas.
 */
const BASE: Record<Accion, number> = {
  quieta: 40,
  deambular: 38,
  olisquear: 10,
  saltar: 6,
  correr: 8,
  jugar: 8,
  siesta: 3,
  rascarse: 0,
  celebrar: 0,
  sentarse: 9,
  acicalarse: 6,
  cantar: 2,
  mania: 12,
  // Estas dos salen de la barra de felicidad, en `pesosDe`.
  feliz: 0,
  abandono: 0,
};

/**
 * Lo que cambia según cómo esté.
 *
 * Multiplicadores, no valores: así una rana enferma sigue siendo más saltarina
 * que un panda enfermo. Lo que no está puesto se queda como estaba.
 */
const POR_HUMOR: Record<Humor, Partial<Record<Accion, number>>> = {
  // Un cadáver se queda donde cayó. Es lo único que hace, y apestar.
  muerta: {
    quieta: 1,
    deambular: 0,
    olisquear: 0,
    saltar: 0,
    correr: 0,
    jugar: 0,
    siesta: 0,
    rascarse: 0,
    celebrar: 0,
    sentarse: 0,
    acicalarse: 0,
    cantar: 0,
    mania: 0,
  },
  // A punto de irse: tirada, y poco más. Se tiene que notar desde lejos.
  agonia: {
    correr: 0,
    saltar: 0,
    jugar: 0,
    celebrar: 0,
    deambular: 0.1,
    olisquear: 0.2,
    quieta: 3,
    siesta: 3,
    sentarse: 0.5,
    acicalarse: 0,
    cantar: 0,
    mania: 0,
  },
  // Se mueve poco y se sienta. Correr y saltar, ni de broma.
  enferma: { correr: 0, saltar: 0, celebrar: 0, deambular: 0.35, quieta: 2.6, siesta: 2.6, sentarse: 2, acicalarse: 0.3, cantar: 0, mania: 0 },
  // Busca comida: husmea mucho más y gasta mucho menos.
  hambrienta: { olisquear: 2.6, deambular: 0.6, correr: 0.3, jugar: 0.4, quieta: 1.6, cantar: 0.3, mania: 0.4 },
  // Se rasca, que es lo único que puede hacer al respecto.
  sucia: { rascarse: 16, acicalarse: 2.5, jugar: 0.6 },
  triste: { siesta: 2.2, jugar: 0.25, correr: 0.5, celebrar: 0, quieta: 1.5, sentarse: 1.8, cantar: 0, mania: 0.35 },
  // Bien cuidada: más activa, y a veces lo celebra porque sí.
  radiante: { correr: 1.5, saltar: 1.6, jugar: 1.5, celebrar: 5, siesta: 0.4, cantar: 2, mania: 1.4 },
  normal: {},
};

/**
 * Y lo que cambian las carnes.
 *
 * Las puntas se mueven menos que una mascota en su peso, pero por motivos
 * distintos: la flaca no tiene fuerza y la gordita no tiene ganas. Por eso la
 * flaca husmea mucho —busca comida— y la gordita se sienta y da cabezadas.
 *
 * La enclenque es la flaca llevada al límite: no le queda para correr ni para
 * saltar, apenas juega, se pasa el rato buscando algo que comer y, cuando no,
 * descansa. Que se vea apagada es el aviso de que hay que darle de comer.
 */
const POR_HECHURA: Record<Hechura, Partial<Record<Accion, number>>> = {
  enclenque: {
    correr: 0,
    saltar: 0.12,
    celebrar: 0.2,
    jugar: 0.3,
    deambular: 0.55,
    olisquear: 2.6,
    quieta: 1.5,
    siesta: 2.2,
    sentarse: 1.8,
    cantar: 0.3,
    mania: 0.25,
  },
  flaca: { correr: 0.5, saltar: 0.6, olisquear: 2, quieta: 1.35, jugar: 0.7, siesta: 1.3, mania: 0.7 },
  gordita: {
    correr: 0.3,
    saltar: 0.35,
    deambular: 0.8,
    quieta: 1.6,
    jugar: 0.7,
    celebrar: 0.6,
    siesta: 1.8,
    sentarse: 1.9,
    mania: 0.7,
  },
  normal: {},
};

/** Y lo que cambia según qué bicho sea. */
const POR_ESPECIE: Record<Especie, Partial<Record<Accion, number>>> = {
  rana: { saltar: 3.2, deambular: 0.7, correr: 0.6, cantar: 2, acicalarse: 0.3 },
  conejo: { saltar: 2.4, correr: 1.3, acicalarse: 1.5, cantar: 0 },
  hamster: { correr: 2.4, quieta: 0.6, olisquear: 1.5, acicalarse: 1.6, sentarse: 0.6 },
  panda: { correr: 0.3, quieta: 1.7, deambular: 0.9, saltar: 0.4, sentarse: 2.6, siesta: 1.5 },
  gatito: { quieta: 1.7, correr: 1.7, jugar: 1.4, sentarse: 1.7, acicalarse: 2.2 },
  perro: { jugar: 1.8, olisquear: 1.8, correr: 1.4, quieta: 0.7, cantar: 1.5 },
  pinguino: { deambular: 1.4, saltar: 0.7, correr: 0.6, mania: 1.4 },
  unicornio: { correr: 1.4, saltar: 1.4, celebrar: 1.3 },
  dinosaurio: { deambular: 1.3, jugar: 1.2, saltar: 0.7, cantar: 0.5 },
  zorro: { olisquear: 1.7, correr: 1.6, quieta: 1.2 },
  tortuga: { quieta: 1.8, deambular: 1.2, correr: 0.2, saltar: 0.3, sentarse: 2.4, siesta: 1.6 },
  ninfa: { saltar: 2, celebrar: 1.4, correr: 0.7, cantar: 5, acicalarse: 1.6 },
};

/**
 * Y lo que cambia la edad. La adulta es la de siempre.
 *
 * La cachorra lo quiere oler todo, juega a ratos y se queda frita en cualquier
 * sitio; la joven no para; la vieja mira pasar el parque sentada, o dormida.
 */
const POR_EDAD: Record<Edad, Partial<Record<Accion, number>>> = {
  cachorra: {
    olisquear: 1.7,
    saltar: 2.2,
    jugar: 1.7,
    correr: 1.3,
    deambular: 1.1,
    quieta: 0.7,
    siesta: 3.2,
    acicalarse: 0.5,
    mania: 0.6,
  },
  joven: {
    correr: 2.4,
    jugar: 1.8,
    saltar: 1.5,
    mania: 1.3,
    quieta: 0.45,
    sentarse: 0.4,
    acicalarse: 0.6,
    siesta: 0.25,
  },
  adulta: {},
  vieja: {
    correr: 0.05,
    saltar: 0.08,
    jugar: 0.25,
    celebrar: 0.4,
    deambular: 0.5,
    mania: 0.35,
    quieta: 1.3,
    sentarse: 3,
    acicalarse: 1.2,
    siesta: 3,
  },
};

/** Cuánto le duran las ganas de moverse y los ratos de calma. */
const FASE_POR_EDAD: Record<Edad, Record<FaseVida, number>> = {
  cachorra: { activa: 0.6, calma: 0.6 },
  joven: { activa: 1.7, calma: 0.5 },
  adulta: { activa: 1, calma: 1 },
  vieja: { activa: 0.5, calma: 1.7 },
};

/** Lo que se queda de pie entre una cosa y la siguiente. */
export const PAUSA_POR_EDAD: Record<Edad, number> = {
  cachorra: 0.7,
  joven: 0.5,
  adulta: 1,
  vieja: 1.7,
};

/** Lo que duerme de una vez: la cachorra, muchas siestas y cortas. */
export const SIESTA_POR_EDAD: Record<Edad, number> = {
  cachorra: 0.45,
  joven: 0.7,
  adulta: 1,
  vieja: 1.5,
};

/** Lo que se fija en lo que pasa alrededor. */
export const CURIOSIDAD_POR_EDAD: Record<Edad, number> = {
  cachorra: 1.6,
  joven: 1.2,
  adulta: 1,
  vieja: 0.4,
};

/** Cuánto tarda en apetecerle otra vez compañía. */
export const SOLEDAD_POR_EDAD: Record<Edad, number> = {
  cachorra: 0.6,
  joven: 0.55,
  adulta: 1,
  vieja: 1.4,
};

/** De cada tramo que corretea una cachorra, los que acaban en el suelo. */
export const TROPIEZA = 0.3;

/** Y de cada carrera tras la pelota, las que se tropieza a medio camino. */
export const TROPIEZA_CON_LA_PELOTA = 0.35;

/** Lo que la vieja se lo piensa antes de echar a andar. */
export const ARRANQUE_VIEJA_MS: [number, number] = [700, 1500];

/* --------------------------------------------------------------- las fases */

/**
 * El ritmo del día: ratos de moverse y ratos de calma.
 *
 * Con una tabla fija, cada decisión sale independiente de la anterior y lo que
 * se ve es ruido: corre, se sienta, corre, bosteza. Con fases, durante medio
 * minuto le apetecen cosas parecidas, y se la ve primero trastear y luego
 * recogerse.
 */
export type FaseVida = 'activa' | 'calma';

const POR_FASE: Record<FaseVida, Partial<Record<Accion, number>>> = {
  activa: { quieta: 0.6, sentarse: 0.25, siesta: 0.12, acicalarse: 0.5, mania: 1.7, correr: 1.2, jugar: 1.2 },
  calma: {
    quieta: 1.2,
    deambular: 0.45,
    correr: 0.08,
    saltar: 0.2,
    jugar: 0.2,
    celebrar: 0.4,
    mania: 0.35,
    sentarse: 3.4,
    acicalarse: 2.6,
    siesta: 4,
  },
};

/**
 * El carácter de cada especie: cuánto le duran las ganas y cuánto la calma,
 * lo que se fija en lo que pasa alrededor y cómo se toma un susto.
 */
export type Caracter = {
  activa: [number, number];
  calma: [number, number];
  /** De 0 a 1: si va a mirar lo que hacen las demás, o la mariposa. */
  curiosa: number;
  asustadiza: boolean;
  /** Dónde le gusta tumbarse. */
  prefiere: 'sol' | 'sombra';
};

const S = 1000;
export const CARACTER: Record<Especie, Caracter> = {
  perro: { activa: [26 * S, 48 * S], calma: [12 * S, 22 * S], curiosa: 0.8, asustadiza: false, prefiere: 'sol' },
  zorro: { activa: [22 * S, 42 * S], calma: [16 * S, 28 * S], curiosa: 0.7, asustadiza: false, prefiere: 'sombra' },
  gatito: { activa: [16 * S, 30 * S], calma: [24 * S, 45 * S], curiosa: 0.75, asustadiza: true, prefiere: 'sol' },
  hamster: { activa: [24 * S, 40 * S], calma: [9 * S, 18 * S], curiosa: 0.5, asustadiza: true, prefiere: 'sombra' },
  tortuga: { activa: [14 * S, 26 * S], calma: [30 * S, 60 * S], curiosa: 0.3, asustadiza: true, prefiere: 'sol' },
  panda: { activa: [12 * S, 24 * S], calma: [30 * S, 55 * S], curiosa: 0.35, asustadiza: false, prefiere: 'sombra' },
  ninfa: { activa: [22 * S, 40 * S], calma: [12 * S, 24 * S], curiosa: 0.95, asustadiza: true, prefiere: 'sol' },
  dinosaurio: { activa: [22 * S, 40 * S], calma: [16 * S, 30 * S], curiosa: 0.5, asustadiza: false, prefiere: 'sol' },
  unicornio: { activa: [24 * S, 42 * S], calma: [14 * S, 26 * S], curiosa: 0.45, asustadiza: false, prefiere: 'sol' },
  pinguino: { activa: [20 * S, 38 * S], calma: [16 * S, 30 * S], curiosa: 0.85, asustadiza: true, prefiere: 'sombra' },
  conejo: { activa: [18 * S, 34 * S], calma: [16 * S, 28 * S], curiosa: 0.5, asustadiza: true, prefiere: 'sombra' },
  rana: { activa: [16 * S, 30 * S], calma: [18 * S, 34 * S], curiosa: 0.55, asustadiza: true, prefiere: 'sombra' },
};

/** Cuánto le dura la fase: como sea ella, y como esté. */
export function duraLaFase(
  fase: FaseVida,
  especie: Especie,
  humor: Humor,
  hechura: Hechura,
  dado: () => number,
  edad: Edad = 'adulta'
): number {
  const [corta, larga] = CARACTER[especie][fase];
  const pocasGanas =
    humor === 'enferma' || humor === 'agonia' || humor === 'triste' || hechura === 'enclenque';
  const factor =
    fase === 'activa'
      ? (pocasGanas ? 0.4 : humor === 'radiante' ? 1.4 : 1) * (hechura === 'gordita' ? 0.7 : 1)
      : pocasGanas
        ? 1.6
        : humor === 'radiante'
          ? 0.6
          : 1;
  return entre(dado, corta, larga) * factor * FASE_POR_EDAD[edad][fase];
}

type Circunstancias = {
  humor: Humor;
  especie: Especie;
  hechura: Hechura;
  edad?: Edad;
  estado: Estado;
  /** Si no, el peso de la siesta se pone a cero: ya duermen bastantes. */
  puedeDormir: boolean;
  /** Hoy ha quedado arriba en la jornada. */
  destacada: boolean;
  /** De qué rato está. Sin ella, ni una cosa ni la otra. */
  fase?: FaseVida;
};

/** De todo lo que hace estando al 100, lo que es su gracia; y a 0, lo de abandonada. */
const PARTE_FELIZ = 0.11;
const PARTE_ABANDONO = 0.4;
/** Fuera de su peso no está tan bien cuidada como dice la barra. */
const FUELLE_FELIZ: Record<Hechura, number> = { normal: 1, flaca: 0.6, gordita: 0.7, enclenque: 0.3 };

export function pesosDe(c: Circunstancias): Record<Accion, number> {
  const pesos = { ...BASE };
  for (const [accion, factor] of Object.entries(POR_HUMOR[c.humor])) {
    pesos[accion as Accion] =
      accion === 'rascarse' || accion === 'celebrar'
        ? (factor as number)
        : pesos[accion as Accion] * (factor as number);
  }
  for (const [accion, factor] of Object.entries(POR_ESPECIE[c.especie])) {
    pesos[accion as Accion] *= factor as number;
  }
  for (const [accion, factor] of Object.entries(POR_EDAD[c.edad ?? 'adulta'])) {
    pesos[accion as Accion] *= factor as number;
  }
  for (const [accion, factor] of Object.entries(POR_HECHURA[c.hechura])) {
    pesos[accion as Accion] *= factor as number;
  }

  /**
   * Cuanto peor está, más duerme. Es la forma de que un parque de bichos
   * descuidados se vea apagado sin tener que decirlo con un cartel.
   */
  pesos.siesta *=
    1 + (100 - c.estado.felicidad) / 55 + (100 - c.estado.salud) / 55;
  if (c.fase) {
    for (const [accion, factor] of Object.entries(POR_FASE[c.fase])) {
      pesos[accion as Accion] *= factor as number;
    }
  }
  if (!c.puedeDormir) pesos.siesta = 0;

  if (c.destacada) pesos.celebrar += 7;

  // Una parte de lo que hace, no un peso fijo: así sale igual de a menudo en
  // un panda, que casi todo lo hace sentado, que en un hámster.
  const cuerpo = c.humor !== 'enferma' && c.humor !== 'agonia' && c.humor !== 'muerta';
  if (cuerpo) {
    const total = Object.values(pesos).reduce((suma, p) => suma + p, 0);
    const parte = (p: number) => (total * p) / (1 - p);
    if (c.humor !== 'hambrienta') {
      const fuelle = FUELLE_FELIZ[c.hechura] * (c.edad === 'vieja' ? 0.6 : 1);
      const suya = PARTE_FELIZ * ganasDeFeliz(c.estado.felicidad) * fuelle;
      pesos.feliz = parte(suya);
      // Lo que se lleva su gracia no sale de los ratos de pie, que son los que descansan la vista.
      pesos.quieta /= 1 - suya;
    }
    pesos.abandono = parte(PARTE_ABANDONO * abandono(c.estado.felicidad));
  }

  for (const accion of ACCIONES) {
    if (!Number.isFinite(pesos[accion]) || pesos[accion] < 0) pesos[accion] = 0;
  }
  return pesos;
}

/**
 * Elige una de la tabla, con la probabilidad que le toque a cada una.
 *
 * `sorteo` va de 0 a 1 y entra desde fuera para que las pruebas puedan fijar
 * el resultado en vez de tirar el dado y cruzar los dedos.
 */
export function elegirPorPeso<T extends string>(
  pesos: Record<T, number>,
  sorteo: number
): T {
  const entradas = (Object.entries(pesos) as [T, number][]).filter(
    ([, peso]) => peso > 0
  );
  if (entradas.length === 0) throw new Error('No hay nada que elegir');

  const total = entradas.reduce((suma, [, peso]) => suma + peso, 0);
  let resto = Math.min(Math.max(sorteo, 0), 0.999999) * total;
  for (const [cual, peso] of entradas) {
    resto -= peso;
    if (resto < 0) return cual;
  }
  return entradas[entradas.length - 1][0];
}

/* --------------------------------------------------------------- la siesta */

/**
 * Cuántas pueden estar dormidas a la vez.
 *
 * Como mucho un tercio: si no, llegas al parque y te lo encuentras apagado,
 * que es justo lo contrario de lo que tiene que dar. El mínimo de una es a
 * propósito —en una liga de dos nadie echaría una cabezada nunca, y perder la
 * siesta por ser pocos no tiene sentido—.
 */
export function topeDormidas(total: number): number {
  if (total <= 0) return 0;
  return Math.max(1, Math.floor(total / 3));
}

export function cabeOtraDormida(dormidas: number, total: number): boolean {
  return dormidas < topeDormidas(total);
}

export const SIESTA_MS = { min: 20_000, max: 60_000 };

/* ---------------------------------------------------- cómo anda cada especie */

export type Estilo = 'normal' | 'brincos' | 'tirones' | 'torpe' | 'acecho';

export const ESTILO: Record<Especie, Estilo> = {
  rana: 'brincos',
  conejo: 'brincos',
  hamster: 'tirones',
  panda: 'torpe',
  gatito: 'acecho',
  perro: 'normal',
  pinguino: 'torpe',
  unicornio: 'normal',
  dinosaurio: 'torpe',
  zorro: 'acecho',
  tortuga: 'torpe',
  ninfa: 'brincos',
};

/** Puntos por segundo andando. Correr multiplica. */
export const VELOCIDAD: Record<Especie, number> = {
  panda: 17,
  conejo: 30,
  gatito: 26,
  hamster: 34,
  rana: 22,
  perro: 29,
  pinguino: 18,
  unicornio: 30,
  dinosaurio: 20,
  zorro: 28,
  tortuga: 14,
  ninfa: 23,
};

export const CORRIENDO = 2.8;

/**
 * Lo que la frena el peso.
 *
 * Las dos puntas van más lentas: una porque le falta fuerza y la otra porque
 * le sobra lastre. Es lo que hace que el peso se note desde lejos sin tener
 * que mirarle la silueta.
 */
export const POR_CARNES: Record<Hechura, number> = {
  enclenque: 0.5,
  flaca: 0.72,
  normal: 1,
  gordita: 0.66,
};

/** Y lo que cambia la edad: la joven es la que más corre, y la vieja, la que menos. */
export const VELOCIDAD_EDAD: Record<Edad, number> = {
  cachorra: 0.85,
  joven: 1.35,
  adulta: 1,
  vieja: 0.55,
};

export function velocidadDe(especie: Especie, hechura: Hechura, edad: Edad = 'adulta'): number {
  return VELOCIDAD[especie] * POR_CARNES[hechura] * VELOCIDAD_EDAD[edad];
}

/**
 * Lo que corre cuando va a por la pelota.
 *
 * Mucho más que paseando: ir a por la pelota se hace con ganas, hasta un
 * panda espabila. Va acotada por los dos lados porque las velocidades de
 * paseo, multiplicadas, se vuelven absurdas: sin suelo una partida con un
 * panda gordito se hace eterna, y sin techo el hámster cruza el parque antes
 * de que la pelota toque el suelo. Dentro de la horquilla cada especie y cada
 * peso siguen notándose. La edad va aparte, por encima de la horquilla: si no,
 * un panda viejo correría lo mismo que uno adulto.
 */
export function velocidadTrasLaPelota(
  especie: Especie,
  hechura: Hechura,
  edad: Edad = 'adulta'
): number {
  return Math.min(190, Math.max(70, velocidadDe(especie, hechura) * 5)) * VELOCIDAD_EDAD[edad];
}

/** Cómo se contonea al andar. */
export function meneoDe(hechura: Hechura): 'ninguno' | 'tambaleo' | 'pato' {
  if (hechura === 'flaca' || hechura === 'enclenque') return 'tambaleo';
  if (hechura === 'gordita') return 'pato';
  return 'ninguno';
}

/** Lo alto que salta: la gordita y la enclenque, poco; la vieja, menos. */
export function altoDelSalto(hechura: Hechura, edad: Edad = 'adulta'): number {
  const suyo = hechura === 'gordita' ? 7 : hechura === 'enclenque' ? 6 : hechura === 'flaca' ? 14 : 17;
  return suyo * { cachorra: 0.7, joven: 1.25, adulta: 1, vieja: 0.4 }[edad];
}

/** Lo que se queda resoplando después de una carrera. 0 si no le hace falta. */
export const JADEO_MS = 2400;

export function jadeaTrasCorrer(hechura: Hechura): number {
  return hechura === 'gordita' ? JADEO_MS : 0;
}

/**
 * Lo que descansa al llegar después de un paseo largo. 0 si no le hace falta.
 *
 * A una mascota en su peso o flaca un paseo no le cuesta. A la gordita la
 * cansa el lastre y a la enclenque la falta de fuerzas: las dos se paran a
 * coger aire en cuanto el paseo pasa de unos pasos.
 */
export function descansoTrasAndar(hechura: Hechura, msAndando: number): number {
  if (msAndando < 2500) return 0;
  if (hechura === 'gordita') return 1600;
  if (hechura === 'enclenque') return 2000;
  return 0;
}

/**
 * Si ahora mismo le suenan las tripas.
 *
 * Sólo a una flaca, y sólo con el estómago bajo: es la señal de que hay que
 * darle de comer, y si sonara siempre dejaría de serlo.
 */
export function leRugenLasTripas(
  hechura: Hechura,
  hambre: number,
  dado: () => number
): boolean {
  // La enclenque tiene hambre atrasada: le suenan aunque haya comido algo.
  if (hechura === 'enclenque') return hambre <= 80 && dado() < 0.5;
  if (hechura !== 'flaca') return false;
  if (hambre > 55) return false;
  return dado() < 0.3;
}

/** Lo que recorre de una tirada, y lo que descansa entre tirada y tirada. */
export const TRAMO: Record<Estilo, [number, number]> = {
  normal: [60, 170],
  // A saltos: tiradas cortas y muchas paradas.
  brincos: [35, 85],
  // A tirones: arranca, corre un poco y se para.
  tirones: [28, 75],
  // Lento y torpe: pocas tiradas y largas.
  torpe: [85, 210],
  // Acecha y se lanza: se queda parado y luego cruce largo.
  acecho: [50, 150],
};

/**
 * Lo que se queda de pie entre una cosa y la siguiente.
 *
 * Es el rato de no hacer nada, y tiene que notarse: con medio segundo parecía
 * que encadenaban una cosa con otra sin respirar.
 */
export const PAUSA: Record<Estilo, [number, number]> = {
  normal: [900, 2600],
  brincos: [600, 1700],
  tirones: [450, 1300],
  torpe: [1500, 3800],
  acecho: [1200, 3400],
};

/**
 * Lo que dura un "quieta" elegido a propósito: más que una pausa, para que se
 * le vea de pie a lo suyo, respirando, unos segundos seguidos.
 */
export const QUIETA_MS: [number, number] = [2800, 6500];

/* ----------------------------------------------------------- moverse en 2D */

export type Punto = { x: number; y: number };

/** El trozo de parque por el que se puede pisar. */
export type Suelo = { x0: number; y0: number; x1: number; y1: number };

export function dentroDelSuelo(punto: Punto, suelo: Suelo): Punto {
  return {
    x: Math.min(suelo.x1, Math.max(suelo.x0, punto.x)),
    y: Math.min(suelo.y1, Math.max(suelo.y0, punto.y)),
  };
}

/**
 * Hacia qué lado mira mientras va de un punto a otro.
 *
 * Si va casi en vertical no hay lado al que mirar, así que conserva el
 * anterior. Sin esto, una mascota subiendo en línea recta se da la vuelta en
 * cada tramo por culpa de un píxel de diferencia. Pero sólo si va en vertical:
 * un paso corto hacia un lado, mirando al otro, es andar de espaldas.
 */
export function direccionHacia(
  desde: Punto,
  hasta: Punto,
  ultima: 'izq' | 'der'
): 'izq' | 'der' {
  const dx = hasta.x - desde.x;
  const dy = hasta.y - desde.y;
  if (dx === 0 || (Math.abs(dx) < 6 && Math.abs(dy) > Math.abs(dx) * 3)) return ultima;
  return dx > 0 ? 'der' : 'izq';
}

/** Hacia dónde corre: de lado, alejándose o viniendo. */
export type Rumbo = 'izq' | 'der' | 'arriba' | 'abajo';

/** La pose de correr hacia cada lado. */
export const CORRER_HACIA = {
  izq: 'run_left',
  der: 'run_right',
  arriba: 'run_up',
  abajo: 'run',
} as const satisfies Record<Rumbo, string>;

/**
 * El rumbo de una carrera de un punto a otro.
 *
 * Es de espaldas o de frente cuando sube o baja más de lo que se desplaza de
 * lado. En una persecución se reapunta dos veces por segundo, y justo en la
 * diagonal cambiaría de vista a cada paso: por eso la que ya lleva tira un
 * poco para sí.
 */
export function rumboHacia(desde: Punto, hasta: Punto, ultimo: Rumbo | null = null): Rumbo {
  const dx = hasta.x - desde.x;
  const dy = hasta.y - desde.y;
  if (dx === 0 && dy === 0) return ultimo ?? 'der';
  const liston =
    ultimo === null ? 1 : ultimo === 'arriba' || ultimo === 'abajo' ? 0.75 : 1.33;
  if (Math.abs(dy) > Math.abs(dx) * liston) return dy < 0 ? 'arriba' : 'abajo';
  return dx >= 0 ? 'der' : 'izq';
}

export function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Un destino al que ir, del largo que acostumbre esa especie. */
export function destinoDesde(
  desde: Punto,
  estilo: Estilo,
  suelo: Suelo,
  dado: () => number
): Punto {
  const [corto, largo] = TRAMO[estilo];
  const avance = entre(dado, corto, largo);
  const angulo = dado() * Math.PI * 2;
  // El suelo se ve en escorzo, así que moverse en vertical cunde menos que en
  // horizontal: sin achatarlo, cruzarlo de arriba abajo parece teletransporte.
  return dentroDelSuelo(
    {
      x: desde.x + Math.cos(angulo) * avance,
      y: desde.y + Math.sin(angulo) * avance * 0.55,
    },
    suelo
  );
}

/**
 * Lo mismo, pero sin plantarse encima de otra.
 *
 * Se prueban unos cuantos destinos y se coge el primero libre; si ninguno lo
 * está, el que más lejos quede del estorbo. Nunca devuelve nada: quedarse sin
 * destino dejaría al bicho clavado hasta que cambiara el parque entero.
 *
 * Y si está metida en un corrillo, no prueba suerte: se aparta. Esto hace
 * falta porque las interacciones sólo saben juntar —saludarse, seguirse,
 * dormir al lado— y sin nada que empuje en el otro sentido el parque entero
 * acaba apelotonado en una esquina y el resto del suelo vacío.
 */
export function destinoLibre(
  desde: Punto,
  estilo: Estilo,
  suelo: Suelo,
  ocupados: Punto[],
  dado: () => number,
  separacion = 42
): Punto {
  const [corto, largo] = TRAMO[estilo];

  const corrillo = ocupados.filter((otra) => distancia(desde, otra) < separacion * 1.7);
  if (corrillo.length >= 2) {
    const centro = {
      x: corrillo.reduce((s, o) => s + o.x, 0) / corrillo.length,
      y: corrillo.reduce((s, o) => s + o.y, 0) / corrillo.length,
    };
    const dx = desde.x - centro.x;
    const dy = desde.y - centro.y;
    const fuerza = Math.hypot(dx, dy);
    // Justo en el centro del corrillo no hay hacia dónde huir: se tira para
    // un lado cualquiera, que ya se irá despejando.
    const angulo = fuerza < 1 ? dado() * Math.PI * 2 : Math.atan2(dy, dx);
    const avance = entre(dado, corto, largo) * 1.6;
    return dentroDelSuelo(
      {
        x: desde.x + Math.cos(angulo) * avance,
        y: desde.y + Math.sin(angulo) * avance * 0.55,
      },
      suelo
    );
  }

  let mejor: Punto | null = null;
  let mejorHueco = -1;

  for (let intento = 0; intento < 6; intento += 1) {
    const candidato = destinoDesde(desde, estilo, suelo, dado);
    const hueco = ocupados.length
      ? Math.min(...ocupados.map((otro) => distancia(candidato, otro)))
      : Infinity;
    if (hueco >= separacion) return candidato;
    if (hueco > mejorHueco) {
      mejorHueco = hueco;
      mejor = candidato;
    }
  }
  return mejor ?? desde;
}

/**
 * Lo lejos que se ve una mascota, de 0 (al fondo) a 1 (delante del todo).
 *
 * De aquí salen a la vez el tamaño y el orden de pintado, que es lo que hace
 * que el suelo parezca tener profundidad en vez de ser una pared.
 */
export function cercania(y: number, suelo: Suelo): number {
  if (suelo.y1 <= suelo.y0) return 1;
  return Math.min(1, Math.max(0, (y - suelo.y0) / (suelo.y1 - suelo.y0)));
}

export const ESCALA = { fondo: 0.62, frente: 1.1 };

export function escalaPorCercania(cerca: number): number {
  return ESCALA.fondo + cerca * (ESCALA.frente - ESCALA.fondo);
}

/* ------------------------------------------------------ lo que hacen juntas */

export type Interaccion =
  | 'saludar'
  | 'pillar'
  | 'huir'
  | 'jugarJuntas'
  | 'seguir'
  | 'dormirJunto'
  | 'enfadarse'
  /** Lo que hace su especie con una amiga: la hoja `juntas`. */
  | 'mimarse'
  /** Las dos contentas: cada una su baile, a la vez. */
  | 'bailar'
  /** Una al lado de la otra, viendo pasar el parque. */
  | 'sentarseJuntas';

/** De los encuentros de una al 100, los que acaban en mimos. */
const PARTE_MIMOS = 0.4;
/** Y los de dos al 100 que acaban en baile. */
const PARTE_BAILE = 0.25;

/** Lo lejos que se fijan la una en la otra. */
export const RADIO_ENCUENTRO = 120;

export type Candidata = {
  uid: string;
  punto: Punto;
  humor: Humor;
  durmiendo: boolean;
  /** Ya está a lo suyo con otra, o la está cuidando su dueño. */
  ocupada: boolean;
  especie: Especie;
  edad?: Edad;
  /** Su barra. Sin ella, no hay mimos entre las dos. */
  felicidad?: number;
  /** Si está en un rato tranquilo: entonces ni persigue ni la persiguen. */
  fase?: FaseVida;
};

/**
 * Qué pasa cuando estas dos se encuentran.
 *
 * El orden de las comprobaciones es el de lo que pesa más: dormir manda sobre
 * todo —a una dormida no se la saluda—, y dos amargadas que se cruzan se
 * enfadan antes que ponerse a jugar.
 */
export function queHacenJuntas(
  una: Candidata,
  otra: Candidata,
  dado: () => number
): Interaccion | null {
  if (una.uid === otra.uid) return null;
  if (una.ocupada || otra.ocupada) return null;

  // A una que duerme sólo se la acompaña.
  // Y sólo si le apetece: la que está en plena juerga pasa de largo.
  if (otra.durmiendo) return una.durmiendo || una.fase === 'activa' ? null : 'dormirJunto';
  if (una.durmiendo) return null;

  const amargadas = esAmarga(una.humor) && esAmarga(otra.humor);
  if (amargadas) return dado() < 0.45 ? 'enfadarse' : null;

  // Enferma o hambrienta no está para correr detrás de nadie.
  const flojas = esFloja(una.humor) || esFloja(otra.humor);
  if (flojas) return dado() < 0.6 ? 'saludar' : null;

  // Para bailar hacen falta dos bien cuidadas: manda la menos contenta.
  const baile = Math.min(ganasDeFeliz(una.felicidad ?? 0), ganasDeFeliz(otra.felicidad ?? 0)) * PARTE_BAILE;
  if (baile > 0 && dado() < baile) return 'bailar';

  // La que está contenta busca a otra que no esté hundida.
  const mimos = ganasDeFeliz(una.felicidad ?? 0) * PARTE_MIMOS;
  if (mimos > 0 && (otra.felicidad ?? 0) > FELICIDAD_LLANTO_CONSTANTE && dado() < mimos) return 'mimarse';

  const suerte = dado();
  const hayVieja = una.edad === 'vieja' || otra.edad === 'vieja';
  if (una.fase === 'calma' || otra.fase === 'calma' || hayVieja) {
    if (suerte < 0.3) return 'saludar';
    return suerte < 0.65 ? 'sentarseJuntas' : null;
  }
  // La cachorra se va detrás de cualquiera, y la joven quiere que la persigan.
  if (una.edad === 'cachorra') {
    if (suerte < 0.15) return 'saludar';
    if (suerte < 0.35) return 'jugarJuntas';
    return suerte < 0.5 ? 'pillar' : 'seguir';
  }
  if (una.edad === 'joven' || otra.edad === 'joven') {
    if (suerte < 0.12) return 'saludar';
    if (suerte < 0.42) return 'jugarJuntas';
    return suerte < 0.92 ? 'pillar' : 'seguir';
  }
  if (suerte < 0.3) return 'saludar';
  if (suerte < 0.55) return 'jugarJuntas';
  if (suerte < 0.8) return 'pillar';
  return 'seguir';
}

function esAmarga(humor: Humor): boolean {
  return humor === 'triste';
}

function esFloja(humor: Humor): boolean {
  return humor === 'enferma' || humor === 'hambrienta';
}

export type Pareja = {
  una: string;
  otra: string;
  que: Interaccion;
};

/**
 * Empareja a las que estén cerca, cada una con una sola.
 *
 * Se recorre en orden y las ya emparejadas se apartan, así que nadie acaba
 * saludando a dos a la vez ni persiguiéndose a sí misma. Devuelve parejas, no
 * las modifica: quien decide qué hacer con ellas es la pantalla.
 */
export function emparejar(
  candidatas: Candidata[],
  dado: () => number,
  radio = RADIO_ENCUENTRO,
  /** Se han visto y no ha pasado nada. */
  alIgnorarse?: (una: string, otra: string) => void
): Pareja[] {
  const cogidas = new Set<string>();
  const parejas: Pareja[] = [];

  for (let i = 0; i < candidatas.length; i += 1) {
    const primera = candidatas[i];
    if (cogidas.has(primera.uid) || primera.ocupada) continue;

    for (let j = i + 1; j < candidatas.length; j += 1) {
      const segunda = candidatas[j];
      if (cogidas.has(segunda.uid) || segunda.ocupada) continue;
      if (distancia(primera.punto, segunda.punto) > radio) continue;

      // La que duerme va siempre de segunda: es la otra la que se acerca. Y si
      // hay una cachorra, es ella la que va detrás.
      const alReves =
        primera.durmiendo !== segunda.durmiendo
          ? primera.durmiendo
          : segunda.edad === 'cachorra' && primera.edad !== 'cachorra';
      const [una, otra] = alReves ? [segunda, primera] : [primera, segunda];
      const que = queHacenJuntas(una, otra, dado);
      if (!que) {
        alIgnorarse?.(una.uid, otra.uid);
        continue;
      }

      cogidas.add(una.uid);
      cogidas.add(otra.uid);
      parejas.push({ una: una.uid, otra: otra.uid, que });
      break;
    }
  }
  return parejas;
}

/* ------------------------------------------------------------------ iconos */

/**
 * Lo que se le ve encima de la cabeza, de vez en cuando: un dibujito de pocos
 * píxeles, sin letras. Los pinta `IconoParque.tsx`.
 */
export type Icono =
  | 'corazon'
  | 'sorpresa'
  | 'nota'
  | 'zzz'
  | 'huella'
  | 'destello'
  | 'manzana'
  | 'enfado'
  | 'gota'
  /** El bocadillo de la que mira de reojo lo que lleva otra. */
  | 'envidia';

/**
 * Lo que se le pasa por la cabeza.
 *
 * Sale poco a propósito: doce iconos a la vez tapan el parque y dejan de
 * contar nada. Devuelve null casi siempre, y eso está bien.
 */
export function iconoDe(
  humor: Humor,
  accion: Accion | Interaccion,
  dado: () => number,
  hechura: Hechura = 'normal'
): Icono | null {
  if (accion === 'siesta' || accion === 'dormirJunto') return 'zzz';
  if (accion === 'jugarJuntas' || accion === 'mimarse') return 'corazon';
  if (accion === 'bailar') return 'nota';
  if (accion === 'feliz' || accion === 'abandono') return null;
  if (accion === 'enfadarse') return 'enfado';

  // Una flaca piensa en comer mucho más a menudo que las demás, y una
  // enclenque casi no piensa en otra cosa.
  if (hechura === 'enclenque' && dado() < 0.55) return 'manzana';
  if (hechura === 'flaca' && dado() < 0.4) return 'manzana';

  // Lo demás, sólo a ratos.
  if (dado() > 0.22) return null;
  if (humor === 'hambrienta') return 'manzana';
  if (humor === 'radiante') return 'destello';
  return null;
}
