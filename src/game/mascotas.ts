import type { AccesoriosGuardados, DiaTorneo } from '../tipos';
import type { IdAccesorio } from './accesorios';
import { normalizarColores, type ColoresMascota } from './colores';
import { sumarDias } from './fecha';

/**
 * La mascota de cada uno: adoptar, cuidar y verla crecer.
 *
 * Todo lo de aquí es cálculo puro y se deriva de dos cosas: el historial de la
 * liga (la comida que se ha ganado) y la marca de tiempo de la última acción
 * (lo que han bajado las barras desde entonces). No hay ningún proceso que
 * corra en el servidor ni nada que "tique": si abres la app tras una semana,
 * la bajada de esa semana se calcula de una vez al pintarla.
 *
 * Es la misma idea que el resto del juego —la tabla, las copas y los logros
 * también se derivan— y por el mismo motivo: no hay Cloud Functions, así que
 * cualquier cosa que dependa de que algo se ejecute a su hora acabaría mal.
 *
 * La mascota **nunca se muere**. Puede ponerse enferma, flaca o sucia, y eso se
 * nota en cómo se la ve, pero no hay forma de perderla. Dejarla una semana sin
 * mirar cuesta la racha, no la mascota.
 */

export type Especie =
  | 'conejo'
  | 'gatito'
  | 'hamster'
  | 'panda'
  | 'rana'
  | 'perro'
  | 'pinguino'
  | 'unicornio'
  | 'dinosaurio'
  | 'zorro'
  | 'tortuga'
  | 'ninfa';

export const ESPECIES: readonly Especie[] = [
  'conejo',
  'gatito',
  'hamster',
  'panda',
  'rana',
  'perro',
  'pinguino',
  'unicornio',
  'dinosaurio',
  'zorro',
  'tortuga',
  'ninfa',
];

export const LARGO_NOMBRE = 12;

/** Lo que se guarda en `torneos/{id}/mascotas/{uid}`. */
export type Mascota = {
  especie: Especie;
  nombre: string;
  /** Cuándo se adoptó, en ms. Sólo para enseñar la edad. */
  adoptada: number;

  /**
   * Las barras **tal y como estaban en `medida`**, no como están ahora.
   *
   * Lo que se pinta sale de `estadoAhora`, que les descuenta el tiempo pasado.
   * Guardar el valor ya bajado sería mentir: obligaría a escribir en Firestore
   * cada vez que alguien abre la pantalla, sólo para que el número envejezca.
   */
  hambre: number;
  limpieza: number;
  felicidad: number;
  salud: number;
  /** 100 es su peso normal. Por debajo está flaca y por encima gordita. */
  peso: number;
  /** Ms de la última acción: el ancla desde la que se cuenta la bajada. */
  medida: number;

  /** Comida gastada en toda su vida. Nunca baja; ver `saldo`. */
  gastado: number;

  /**
   * El día en que se adoptó, AAAA-MM-DD.
   *
   * La comida se cuenta desde aquí y no desde la primera jornada de la liga:
   * lo que hiciste antes de tener mascota no era comida para nadie, y
   * regalarle de golpe el historial entero le daría meses de despensa el
   * primer día.
   */
  desde: string;

  /**
   * Lo que ha comido cada día, AAAA-MM-DD → raciones.
   *
   * Es el historial del que salen el cierre del día, el crecimiento y lo que
   * queda en la despensa. Se poda a los últimos días (`DIAS_QUE_SE_RECUERDAN`)
   * porque el crecimiento ya va acumulado en `crecimiento`: lo viejo no hace
   * falta para nada y un documento que crece sin fin acaba siendo un problema.
   */
  comido: Record<string, number>;

  /** Lo grande que se ha hecho, de `CACHORRO` a `TOPE_CRECIMIENTO`. */
  crecimiento: number;

  /**
   * El último día ya cerrado.
   *
   * No hay servidor que cierre nada a medianoche, así que el cierre se hace
   * al abrir: se recorren los días que hayan pasado desde éste y se aplican
   * de una vez. Ver `cerrarDias`.
   */
  cerrado: string;

  /** Días seguidos comiendo menos de lo que necesita. */
  ayunos: number;

  /** Última fecha (AAAA-MM-DD) en que se le hizo algo. */
  ultimoDia: string;
  /** Días seguidos cuidándola, contando `ultimoDia`. */
  racha: number;
  /**
   * La etapa a la que ha llegado. **No baja nunca.**
   *
   * Crecer es crecer: perder la racha cuesta volver a empezarla, pero no
   * encoge a una mascota que ya era mayor. Si bajara, faltar un día tras tres
   * meses de racha sería un castigo tan desproporcionado que lo razonable
   * sería no jugar más.
   */
  etapa: number;

  /**
   * Lo que le han dado otros, AAAA-MM-DD → raciones.
   *
   * Aparte de `comido` porque no sale de tu despensa: si se sumara ahí, que
   * otro le diera de comer a la tuya te vaciaría la despensa a ti. Para el
   * cierre del día cuenta igual —comido es comido—, y por eso se puede cebar
   * a la de otro a traición o sacar de un apuro a una que pasa hambre.
   */
  regalado?: Record<string, number>;

  /**
   * Lo que su dueño ha dado a mascotas ajenas, AAAA-MM-DD → raciones.
   *
   * Sale de su despensa como si se lo hubiera comido ella, pero no cuenta
   * para su cierre: ella no se lo ha comido.
   */
  donado?: Record<string, number>;

  /**
   * Lo que su dueño ha gastado en la tienda, AAAA-MM-DD → puntos.
   *
   * Como `donado`: sale de la despensa, pero ni es comida ni cuenta para el
   * cierre del día ni para el peso.
   */
  comprado?: Record<string, number>;

  /**
   * Los accesorios que su dueño ya ha comprado en esta liga. Sólo crece:
   * lo comprado se queda, se lleve puesto o no. Ver `comprarAccesorio`.
   */
  desbloqueados?: IdAccesorio[];

  /** La última vez que alguien que no es su dueño le hizo algo. */
  visita?: Visita;

  /**
   * El último día (AAAA-MM-DD) en que la curaron con una manzana.
   *
   * La mala suerte de ir abajo en la tabla (ver `puesto.ts`) no se guarda: se
   * tira el dado del día cada vez. Lo único que hay que guardar es que ese
   * día ya la han curado, para que el dado no la vuelva a poner mala.
   */
  curadaEl?: string;

  /**
   * Lo que lleva puesto: gafas, gorro… Uno por ranura. Sólo lo cambia su
   * dueño. Ver `src/game/accesorios.ts`.
   */
  accesorios?: AccesoriosGuardados;

  /**
   * Sus colores, uno por zona (`#RRGGBB`). Se eligen al adoptarla y ya no
   * cambian; las de antes, que no los tienen, se pueden pintar una vez desde
   * su casa. Sin ellos se ve con los clásicos. Ver `colores.ts`.
   */
  colores?: ColoresMascota;

  /**
   * En qué ronda de pintado se fijaron. Las que no lo tienen son de la
   * primera (`1`) y se pueden repintar una vez más; con `RONDA_COLORES` ya
   * no se tocan. Las adoptadas ya nacen en la ronda actual.
   */
  coloresV?: number;
};

/** La ronda de pintado en curso: subirla da a todas una ocasión más. */
export const RONDA_COLORES = 2;

/** Si se puede pintar (una vez) desde su casa. */
export function puedePintarse(m: Pick<Mascota, 'colores' | 'coloresV'>): boolean {
  return !normalizarColores(m.colores) || (m.coloresV ?? 1) < RONDA_COLORES;
}

/** Quién le hizo qué, y cuándo. */
export type Visita = { quien: string; que: Accion; cuando: number; dia: string };

// ------------------------------------------------------------------ comida

/** Comida por punto de la jornada. Un día bueno da 7, uno flojo 1. */
export const COMIDA_POR_PUNTO = 1;

/** Lo que cuesta un bocado, sea del sabor que sea. */
export const COSTE_RACION = 1;

/**
 * Lo que necesita comer al día para estar sana.
 *
 * Tres bocados salen de una jornada de tres puntos, que es una jornada
 * mediana: acertar la palabra da de sobra para el día, fallarla no. Eso es
 * todo el enganche entre jugar bien y tener la mascota sana.
 */
export const NECESIDAD_DIARIA = 3;

/** Comiendo esto o más en un día, engorda. */
export const EMPACHO = 6;

/**
 * Lo que se puede guardar de un día para otro.
 *
 * Con tope, porque sin él bastaría con no darle de comer un mes para tener
 * doscientas raciones y no volver a depender de jugar. Quince cubren tres
 * días malos seguidos, que es para lo que tiene que servir una despensa.
 */
export const TOPE_DESPENSA = 15;

/** Días seguidos comiendo de menos tras los que cae enferma. */
export const DIAS_PARA_ENFERMAR = 2;

/** Los días de `comido` que se guardan. */
export const DIAS_QUE_SE_RECUERDAN = 30;

/* --------------------------------------------------------------- crecer */

/**
 * El tamaño con el que nacen todas.
 *
 * Crecer es lo que se gana jugando bien, así que hay que verlas empezar
 * pequeñas: una cría que al cabo de una semana es casi el doble de grande
 * cuenta la historia mucho mejor que un número en una ficha.
 */
export const CACHORRO = 0.6;

/** Lo más grande que llega a ponerse. */
export const TOPE_CRECIMIENTO = 1.3;

/** Hasta aquí es cría y crece deprisa; a partir de aquí, despacio. */
const FIN_DE_LA_CRIA = 1;

/** Lo que crece al día una cría bien comida: de 0,6 a 1 en una semana. */
const PASO_CRIA = (FIN_DE_LA_CRIA - CACHORRO) / 7;

/** Y una ya crecida: de 1 a 1,3 en dos semanas más. */
const PASO_ADULTA = (TOPE_CRECIMIENTO - FIN_DE_LA_CRIA) / 14;

/**
 * Lo que crece un día que come algo pero no lo que necesita.
 *
 * Un cuarto, que es lo que hace que una semana mal comida la deje en 0,7 —
 * pequeña a ojo al lado de la que llegó a 1— sin dejarla clavada del todo:
 * comer poco no es no comer.
 */
const PASO_A_MEDIAS = 0.25;

/** Lo que encoge un día de ayuno, pasados unos cuantos seguidos. */
const ENCOGE = 0.01;

/** Días seguidos sin probar bocado tras los que empieza a encoger. */
const DIAS_PARA_ENCOGER = 3;

/**
 * Lo que se le puede dar de comer.
 *
 * Tres cosas y no una, porque dar de comer tiene que ser una decisión y no un
 * botón. Todas cuestan lo mismo —un bocado es un bocado, y es lo que cuenta
 * para la necesidad del día—; lo que cambia es lo que hacen. La manzana llena
 * menos pero no engorda jamás: es lo que le das a una que ya va gordita. La
 * tarta alegra como nada y engorda el doble y medio: el capricho se paga en
 * cintura, no en despensa.
 */
export type Alimento = 'manzana' | 'galleta' | 'tarta';

export type Comida = {
  nombre: string;
  emoji: string;
  coste: number;
  /** Lo que sube el hambre. */
  llena: number;
  /** Lo que sube la felicidad. */
  alegra: number;
  /** Multiplica lo que engordaría una ración. Cero es no engordar nunca. */
  engorda: number;
};

export const COMIDAS: Record<Alimento, Comida> = {
  manzana: { nombre: 'Manzana', emoji: '🍎', coste: COSTE_RACION, llena: 45, alegra: 3, engorda: 0 },
  galleta: { nombre: 'Galleta', emoji: '🍪', coste: COSTE_RACION, llena: 60, alegra: 12, engorda: 1 },
  tarta: { nombre: 'Tarta', emoji: '🍰', coste: COSTE_RACION, llena: 55, alegra: 30, engorda: 2.5 },
};

export const ALIMENTOS: readonly Alimento[] = ['manzana', 'galleta', 'tarta'];

/**
 * Por encima de aquí ya no le cabe nada.
 *
 * Insistir con una mascota llena no la engorda: la escupe y no cuesta comida.
 * Cebarla tiene que costar varias visitas, no una sentada dándole al botón.
 */
export const UMBRAL_LLENA = 92;

export function estaLlena(estado: Estado): boolean {
  return estado.hambre >= UMBRAL_LLENA;
}

/**
 * La comida que da una jornada.
 *
 * Un punto, una ración. Las jornadas en negativo no restan: el menos uno por
 * faltar es un castigo de la tabla, y cobrárselo además al animal sería
 * castigar dos veces lo mismo.
 */
export function comidaDelDia(dia: DiaTorneo | undefined, uid: string): number {
  const puntos = dia?.resultados?.[uid]?.puntos ?? 0;
  return puntos > 0 ? puntos * COMIDA_POR_PUNTO : 0;
}

/** Lo que ha comido ese día de la despensa de su dueño. */
export function comidoEl(mascota: Mascota, fecha: string): number {
  return mascota.comido?.[fecha] ?? 0;
}

/** Lo que le han dado otros ese día. */
export function regaladoEl(mascota: Mascota, fecha: string): number {
  return mascota.regalado?.[fecha] ?? 0;
}

/** Lo que ha comido ese día, venga de quien venga: es lo que cuenta al cerrarlo. */
export function comioEl(mascota: Mascota, fecha: string): number {
  return comidoEl(mascota, fecha) + regaladoEl(mascota, fecha);
}

/** Lo que su dueño ha dado ese día a mascotas ajenas. */
export function donadoEl(mascota: Mascota, fecha: string): number {
  return mascota.donado?.[fecha] ?? 0;
}

/** Lo que su dueño ha gastado ese día en la tienda. */
export function compradoEl(mascota: Mascota, fecha: string): number {
  return mascota.comprado?.[fecha] ?? 0;
}

/**
 * Lo que le queda en la despensa.
 *
 * Se recorre día a día desde que se adoptó, y no se resta un total de otro,
 * porque el tope sólo tiene sentido día a día: con un simple
 * `ganada - gastado` acotado a quince, quien se hubiera ganado doscientas
 * tendría quince, las gastaría, y volvería a tener quince al instante. Comida
 * infinita. Así lo que sobra de un día entra en el siguiente hasta el tope, y
 * lo que pase de ahí se pierde, que es lo que obliga a jugar cada día en vez
 * de una vez al mes.
 *
 * Dentro del propio día sí puede haber más del tope: quince guardados más los
 * siete de una jornada redonda son veintidós, y se pueden gastar hoy. Lo que
 * se recorta es lo que cruza la medianoche.
 *
 * Nunca baja de cero. A una mascota de las de antes, que gastó con las reglas
 * viejas, el cambio no le quita nada: se queda a cero y a partir de ahí suma.
 */
export function despensaDe(
  ganadoPorDia: Record<string, number>,
  mascota: Mascota,
  hoy: string
): number {
  let despensa = 0;
  let fecha = mascota.desde;
  // Un tope de vueltas por si llega una fecha rota: nunca una mascota de un
  // año debe poder colgar la pantalla con un bucle sin fin.
  for (let n = 0; n < 1200 && fecha <= hoy; n += 1) {
    despensa = Math.min(TOPE_DESPENSA, despensa);
    despensa += ganadoPorDia[fecha] ?? 0;
    // Lo que le dio a la suya, lo que dio a las de otros y lo que compró en
    // la tienda sale de lo mismo.
    despensa -= comidoEl(mascota, fecha) + donadoEl(mascota, fecha) + compradoEl(mascota, fecha);
    despensa = Math.max(0, despensa);
    fecha = sumarDias(fecha, 1);
  }
  return despensa;
}

/** Lo que dio cada jornada, listo para `despensaDe`. */
export function ganadoPorDia(dias: DiaTorneo[], uid: string): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const dia of dias) {
    const gana = comidaDelDia(dia, uid);
    if (gana > 0) mapa[dia.fecha] = gana;
  }
  return mapa;
}

// ------------------------------------------------------- bajada con el tiempo

const HORA = 3600_000;

/**
 * Horas que tarda cada barra en vaciarse del todo si no la tocas.
 *
 * Están puestas para que **una visita al día baste**. El hambre, que es la que
 * aprieta, tarda el doble de un día en vaciarse: quien juega la palabra y de
 * paso le echa de comer la deja en cien y veinticuatro horas después sigue por
 * la mitad, lejos del rojo. Saltarse un día se nota; saltarse tres, mucho.
 */
const VACIA_EN = { hambre: 48, limpieza: 72, felicidad: 48 };

/** Por debajo de aquí la barra cuenta como "mal". */
export const UMBRAL_MAL = 25;

/** Por debajo de aquí está enferma. */
export const UMBRAL_ENFERMA = 45;

/**
 * Lo que gana o pierde de salud por hora, según esté bien o mal atendida.
 *
 * Se recupera más deprisa de lo que se estropea a propósito. Volver y
 * encontrarte un bicho enfermo tiene que tener arreglo en una tarde, no en una
 * semana: si recuperarse costara más que descuidarla, lo sensato sería dejarla.
 */
const SALUD_POR_HORA_BUENA = 2.5;
const SALUD_POR_HORA_MALA = 2.2;

export const PESO_NORMAL = 100;
const PESO_MIN = 55;
const PESO_MAX = 150;
/** Lo que se acerca el peso a lo normal por hora, cuidándola o no. */
const PESO_VUELVE = 0.12;
/** Lo que adelgaza por cada hora con el estómago ya vacío del todo. */
const PESO_ADELGAZA = 0.6;

function entre(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

/** Las barras como están ahora mismo. */
export type Estado = {
  hambre: number;
  limpieza: number;
  felicidad: number;
  salud: number;
  peso: number;
  enferma: boolean;
};

/**
 * Las horas que una barra tarda en caer por debajo del umbral.
 *
 * Como baja en línea recta, no hace falta simular hora a hora: sale de una
 * resta. Eso es lo que permite que abrir la app tras un mes cueste lo mismo
 * que abrirla tras un minuto.
 */
function horasHastaMal(valor: number, vaciaEn: number): number {
  if (valor <= UMBRAL_MAL) return 0;
  return ((valor - UMBRAL_MAL) * vaciaEn) / 100;
}

/**
 * Lo que el puesto en la tabla le hace a la mascota (ver `puesto.ts`).
 *
 * Entra desde fuera porque el puesto sale de la clasificación de la liga, que
 * aquí no se ve. Sin ella, ni ensucia de más ni está mala: como siempre.
 */
export type Suerte = {
  /** Cuántas veces más deprisa se ensucia. 1 es lo normal. */
  ensucia: number;
  /** Si hoy le ha tocado estar mala y nadie la ha curado. */
  mala: boolean;
};

export const SIN_SUERTE: Suerte = { ensucia: 1, mala: false };

/** La salud que enseña el día que le toca estar mala, como mucho. */
export const SALUD_MALA = 35;

/** Cómo la deja una manzana si estaba enferma. */
export const SALUD_CURADA = 80;

export function estadoAhora(
  mascota: Mascota,
  ahora: number,
  suerte: Suerte = SIN_SUERTE
): Estado {
  const natural = barrasAhora(mascota, ahora, suerte.ensucia);
  if (!suerte.mala) return natural;
  return { ...natural, salud: Math.min(natural.salud, SALUD_MALA), enferma: true };
}

/**
 * Las barras como las deja el reloj, sin el dado del día.
 *
 * Es lo que se guarda: el día que le toca estar mala no se apunta en la
 * salud, porque se vuelve a tirar cada vez. Si se guardara, ponerse mala un
 * día la dejaría tocada los siguientes, y una visita —que no puede bajarle
 * la salud— no podría escribirla.
 */
function barrasAhora(mascota: Mascota, ahora: number, ensucia: number): Estado {
  const horas = Math.max(0, (ahora - mascota.medida) / HORA);
  const vaciaLimpieza = VACIA_EN.limpieza / Math.max(1, ensucia);

  const hambre = entre(mascota.hambre - (horas * 100) / VACIA_EN.hambre, 0, 100);
  const limpieza = entre(
    mascota.limpieza - (horas * 100) / vaciaLimpieza,
    0,
    100
  );
  const felicidad = entre(
    mascota.felicidad - (horas * 100) / VACIA_EN.felicidad,
    0,
    100
  );

  // La salud no baja con el reloj: baja con el descuido. Desde que la primera
  // de las dos barras que importan se pone en rojo, cuentan horas malas; antes
  // de eso, buenas. Como las dos bajan en línea recta, el momento en que
  // empieza lo malo es un número, no una simulación.
  const buenas = Math.min(
    horas,
    horasHastaMal(mascota.hambre, VACIA_EN.hambre),
    horasHastaMal(mascota.limpieza, vaciaLimpieza)
  );
  const malas = horas - buenas;
  // En dos pasos, y no en una resta: las horas buenas van siempre delante de
  // las malas, y la recuperación topa en cien. De un tirón, una semana bien
  // cuidada le dejaría crédito de sobra para aguantar la siguiente sin comer.
  const recuperada = entre(mascota.salud + buenas * SALUD_POR_HORA_BUENA, 0, 100);
  const salud = entre(recuperada - malas * SALUD_POR_HORA_MALA, 0, 100);

  // El peso tira siempre hacia lo normal, y el hambre de verdad —el estómago
  // vacío del todo, no la barra a medias— tira hacia abajo. Cuidándola bien
  // gana la primera fuerza, que es lo que la devuelve a su sitio.
  const vacioDesde = (mascota.hambre * VACIA_EN.hambre) / 100;
  const sinComer = Math.max(0, horas - vacioDesde);
  const haciaNormal = Math.min(
    horas * PESO_VUELVE,
    Math.abs(PESO_NORMAL - mascota.peso)
  );
  const peso = entre(
    mascota.peso +
      Math.sign(PESO_NORMAL - mascota.peso) * haciaNormal -
      sinComer * PESO_ADELGAZA,
    PESO_MIN,
    PESO_MAX
  );

  return {
    hambre,
    limpieza,
    felicidad,
    salud,
    peso,
    enferma: salud < UMBRAL_ENFERMA,
  };
}

// ------------------------------------------------------------------ acciones

export type Accion = 'alimentar' | 'banar' | 'jugar' | 'acariciar';

/**
 * Cómo ha ido la acción, que ya no es un sí o un no.
 *
 * Los minijuegos no dan todos lo mismo: no es igual una partida de pelota en
 * la que la ha traído seis veces que una en la que se cansó a la segunda. Esto
 * es lo que trae el resultado desde la pantalla hasta las barras.
 */
export type Detalle = {
  /** Qué le has dado. Si no se dice, una galleta. */
  alimento?: Alimento;
  /** Veces que ha traído la pelota. */
  cobros?: number;
  /** Segundos seguidos de mimo. */
  mimo?: number;
};

/** Cada cuántos cobros seguidos hay premio. */
export const RACHA_PELOTA = 3;
const FELICIDAD_POR_COBRO = 12;
const PREMIO_RACHA = 18;

/**
 * Segundos de mimo a partir de los cuales ya se cansa.
 *
 * Mimarla es bueno, pero insistir sin parar no: pasado el tope deja de sumar y
 * empieza a restar, que es lo que justifica que en la pantalla se aparte.
 */
export const MIMO_TOPE = 6;
const FELICIDAD_POR_MIMO = 3;

/** Lo que cuesta. Sólo se paga la comida, y cada una lo suyo. */
export function costeDe(accion: Accion, detalle: Detalle = {}): number {
  if (accion !== 'alimentar') return 0;
  return COMIDAS[detalle.alimento ?? 'galleta'].coste;
}

/**
 * Lo que engorda una ración, según el hambre que tuviera.
 *
 * Darle de comer con el estómago vacío no engorda: eso es alimentarla. Lo que
 * engorda es insistir cuando ya está llena, que es justo lo que hace quien
 * pulsa el botón por pulsar.
 */
function engordaPorRacion(hambre: number): number {
  if (hambre >= 70) return 4;
  if (hambre >= 40) return 1.5;
  return 0.4;
}

/** Por qué no se puede hacer algo, o `null` si sí se puede. */
export function impedimento(
  accion: Accion,
  saldoActual: number,
  detalle: Detalle = {}
): string | null {
  if (costeDe(accion, detalle) > saldoActual) return 'No te queda comida.';
  return null;
}

/* ------------------------------------------------------ crecer y cerrar días */

/**
 * Lo que crece en un día, según lo que haya comido.
 *
 * Las crías crecen deprisa y luego la cosa se frena, que es como crece todo
 * lo vivo: de 0,6 a 1 en una semana comiendo lo suyo, y de 1 a 1,3 en dos
 * semanas más. Comiendo a medias crece un cuarto de eso, y sin comer nada no
 * crece.
 */
export function pasoDeCrecimiento(crecimiento: number, comido: number): number {
  if (comido <= 0) return 0;
  const paso = crecimiento < FIN_DE_LA_CRIA ? PASO_CRIA : PASO_ADULTA;
  return comido >= NECESIDAD_DIARIA ? paso : paso * PASO_A_MEDIAS;
}

/**
 * Lo grande que está, lista para pintar.
 *
 * Pasa por el respaldo porque en el parque se pintan también mascotas de
 * otros, y la de alguien que no ha abierto la app desde el cambio todavía no
 * trae `crecimiento`.
 */
export function tamanoDe(mascota: Mascota): number {
  const crecida = typeof mascota.crecimiento === 'number' ? mascota.crecimiento : null;
  if (crecida === null) return [0.8, 1, 1.15, TOPE_CRECIMIENTO][entre(mascota.etapa ?? 0, 0, 3)];
  return entre(crecida, CACHORRO, TOPE_CRECIMIENTO);
}

/** Cómo se llama lo grande que está. */
export type Talla = 'Cachorro' | 'Joven' | 'Adulta' | 'Grandota';

export function tallaDe(crecimiento: number): Talla {
  if (crecimiento < 0.75) return 'Cachorro';
  if (crecimiento < 1) return 'Joven';
  if (crecimiento < 1.2) return 'Adulta';
  return 'Grandota';
}

/**
 * Lo que le pasa a una mascota por los días que han ido cerrando.
 *
 * No hay nada en el servidor que cierre el día a medianoche, así que el
 * cierre se hace al abrir: se miran los días que han pasado desde el último
 * cerrado y se aplican de golpe. Es la misma idea que `estadoAhora` con las
 * barras, sólo que aquí la unidad es el día y no la hora.
 *
 * Hoy no se cierra: todavía puede comer. Se cierran los días hasta ayer.
 */
export function cerrarDias(mascota: Mascota, hoy: string): Mascota {
  const ayer = sumarDias(hoy, -1);
  if (mascota.cerrado >= ayer) return mascota;

  let { salud, peso, hambre, crecimiento, ayunos } = mascota;
  let fecha = sumarDias(mascota.cerrado, 1);

  for (let n = 0; n < 400 && fecha <= ayer; n += 1) {
    const comido = comioEl(mascota, fecha);

    if (comido < NECESIDAD_DIARIA) {
      // Pasa hambre: adelgaza, y si se repite, enferma.
      ayunos += 1;
      hambre -= 18;
      peso -= 2.5;
      if (ayunos >= DIAS_PARA_ENFERMAR) salud -= 14;
      crecimiento +=
        ayunos >= DIAS_PARA_ENCOGER && comido <= 0
          ? -ENCOGE
          : pasoDeCrecimiento(crecimiento, comido);
    } else {
      ayunos = 0;
      salud += 6;
      if (comido >= EMPACHO) {
        // Comiendo de más engorda, pero sigue creciendo igual: el tamaño va
        // por lo bien alimentada que está y la anchura por lo que se pasa.
        peso += 3;
      } else {
        // Justo lo suyo: vuelve a su peso sin prisa.
        peso += peso < PESO_NORMAL ? 2 : -2;
      }
      crecimiento += pasoDeCrecimiento(crecimiento, comido);
    }

    fecha = sumarDias(fecha, 1);
  }

  return {
    ...mascota,
    salud: entre(salud, 0, 100),
    peso: entre(peso, PESO_MIN, PESO_MAX),
    hambre: entre(hambre, 0, 100),
    crecimiento: entre(crecimiento, CACHORRO, TOPE_CRECIMIENTO),
    ayunos,
    cerrado: ayer,
    comido: podar(mascota.comido, hoy),
    ...(mascota.regalado ? { regalado: podar(mascota.regalado, hoy) } : {}),
    ...(mascota.donado ? { donado: podar(mascota.donado, hoy) } : {}),
    ...(mascota.comprado ? { comprado: podar(mascota.comprado, hoy) } : {}),
  };
}

/**
 * Deja sólo los últimos días de `comido`.
 *
 * Lo viejo ya está metido en `crecimiento` y en las barras, así que no sirve
 * para nada y el documento no tiene por qué crecer para siempre.
 */
function podar(comido: Record<string, number>, hoy: string): Record<string, number> {
  const corte = sumarDias(hoy, -DIAS_QUE_SE_RECUERDAN);
  const limpio: Record<string, number> = {};
  for (const [fecha, cuanto] of Object.entries(comido ?? {})) {
    if (fecha >= corte) limpio[fecha] = cuanto;
  }
  return limpio;
}

/**
 * La racha tal y como está hoy.
 *
 * La guardada se quedó congelada el día de la última caricia; si desde
 * entonces ha pasado más de un día, está rota aunque el número siga ahí.
 */
export function rachaAhora(mascota: Mascota, hoy: string): number {
  if (hoy === mascota.ultimoDia) return mascota.racha;
  if (hoy === sumarDias(mascota.ultimoDia, 1)) return mascota.racha;
  return 0;
}

/**
 * Hacerle algo. Devuelve la mascota ya con la bajada aplicada y la acción
 * encima: nunca se escribe un estado que no haya envejecido primero.
 */
export function hacer(
  bruta: Mascota,
  accion: Accion,
  ahora: number,
  hoy: string,
  detalle: Detalle = {},
  suerte: Suerte = SIN_SUERTE
): Mascota {
  // Primero los días que hayan pasado, y luego lo de ahora. Al revés, un
  // bocado de hoy se lo comería el cierre de ayer.
  const mascota = cerrarDias(bruta, hoy);
  const estado = estadoAhora(mascota, ahora, suerte);
  const cura = laCura(estado, accion, detalle);

  // Una mascota llena escupe lo que le des: ni come, ni engorda, ni te cuesta
  // comida. Se devuelve la de entrada tal cual —no la del cierre— para que la
  // pantalla pueda ver que no ha cambiado nada y no escriba en Firestore.
  // Salvo la manzana a una enferma: es medicina, y ésa se la toma.
  if (accion === 'alimentar' && estaLlena(estado) && !cura) return bruta;

  const { hambre, limpieza, felicidad, peso } = efectoDe(estado, accion, detalle);

  // La racha cuenta días, no acciones: da igual cuántas veces la toques hoy.
  const seguido =
    hoy === mascota.ultimoDia || hoy === sumarDias(mascota.ultimoDia, 1);
  const racha = hoy === mascota.ultimoDia
    ? mascota.racha
    : seguido
      ? mascota.racha + 1
      : 1;

  // Lo que se le da hoy se apunta: de aquí salen el cierre de esta noche, el
  // crecimiento y lo que queda en la despensa.
  const bocados = accion === 'alimentar' ? COSTE_RACION : 0;
  const comido = bocados
    ? { ...mascota.comido, [hoy]: comidoEl(mascota, hoy) + bocados }
    : mascota.comido;

  return {
    ...mascota,
    hambre,
    limpieza,
    felicidad,
    ...curada(mascota, ahora, suerte, cura, hoy),
    // Llena, la manzana cura pero no engorda.
    peso: cura && estaLlena(estado) ? estado.peso : peso,
    medida: ahora,
    gastado: mascota.gastado + costeDe(accion, detalle),
    comido,
    ultimoDia: hoy,
    racha,
    etapa: mascota.etapa,
  };
}

/**
 * Si lo que le dan la cura: una manzana, estando enferma. La galleta y la
 * tarta no curan, por mucho que le gusten.
 */
export function laCura(estado: Estado, accion: Accion, detalle: Detalle = {}): boolean {
  return accion === 'alimentar' && (detalle.alimento ?? 'galleta') === 'manzana' && estado.enferma;
}

/**
 * La salud que se guarda: la del reloj, sin el dado del día (ver
 * `barrasAhora`). Si la han curado, sana y apuntado el día, para que el dado
 * no la vuelva a poner mala hasta mañana.
 */
function curada(
  mascota: Mascota,
  ahora: number,
  suerte: Suerte,
  cura: boolean,
  hoy: string
): Pick<Mascota, 'salud' | 'curadaEl'> {
  const salud = barrasAhora(mascota, ahora, suerte.ensucia).salud;
  if (!cura) return { salud, ...(mascota.curadaEl ? { curadaEl: mascota.curadaEl } : {}) };
  return { salud: Math.max(salud, SALUD_CURADA), curadaEl: hoy };
}

/**
 * Lo que le hace a las barras una acción, sea quien sea quien la haga.
 *
 * Es lo único que comparten cuidar la tuya y cuidar la de otro: lo demás
 * —quién paga, si cuenta para la racha— va por caminos distintos.
 */
function efectoDe(
  estado: Estado,
  accion: Accion,
  detalle: Detalle
): Pick<Estado, 'hambre' | 'limpieza' | 'felicidad' | 'peso'> {
  let { hambre, limpieza, felicidad, peso } = estado;
  if (accion === 'alimentar') {
    const comida = COMIDAS[detalle.alimento ?? 'galleta'];
    peso += engordaPorRacion(hambre) * comida.engorda;
    hambre += comida.llena;
    felicidad += comida.alegra;
  } else if (accion === 'banar') {
    limpieza = 100;
  } else if (accion === 'jugar') {
    // Cada carrera suma, y cada tres seguidas hay premio: es lo que convierte
    // tirar la pelota en algo que apetece repetir.
    const cobros = Math.max(1, Math.round(detalle.cobros ?? 1));
    const premios = Math.floor(cobros / RACHA_PELOTA);
    felicidad += cobros * FELICIDAD_POR_COBRO + premios * PREMIO_RACHA;
    limpieza -= cobros * 3;
    hambre -= cobros * 3;
    peso -= cobros * 0.5;
  } else {
    // Mimar suma hasta que se cansa; a partir de ahí resta.
    const segundos = entre(detalle.mimo ?? MIMO_TOPE, 0, 120);
    felicidad +=
      Math.min(segundos, MIMO_TOPE) * FELICIDAD_POR_MIMO -
      Math.max(0, segundos - MIMO_TOPE) * 1.5;
  }
  return {
    hambre: entre(hambre, 0, 100),
    limpieza: entre(limpieza, 0, 100),
    felicidad: entre(felicidad, 0, 100),
    peso: entre(peso, PESO_MIN, PESO_MAX),
  };
}

/**
 * Hacerle algo a la mascota de otro.
 *
 * Las barras cambian igual que si fuera tuya —la comida llena y engorda lo
 * mismo, la pelota cansa lo mismo—, pero no es tuya:
 *
 * - No se le cierran los días. Eso es cosa de su dueño al abrir la app, y
 *   tocarlo aquí obligaría a dejar a cualquiera reescribir su historia.
 * - La comida se apunta en `regalado`, no en `comido`: no sale de la despensa
 *   de su dueño. Quien paga es quien la da; ver `donar`.
 * - No le cuenta la racha a su dueño, ni la mueve: la racha es de quien cuida
 *   a la suya.
 * - Queda apuntado quién ha sido, para que su dueño se entere, y el día al
 *   que se apunta lo que le dio: la regla lo cruza con el `donado` de quien
 *   paga.
 * - Ninguna barra queda peor de lo que la deja el reloj. Lo que en la tuya
 *   cansa —la pelota, los mimos de más— en la de otro no resta: la regla no
 *   deja a nadie hundir una mascota ajena, y así no hay forma de intentarlo.
 */
export function hacerAjena(
  bruta: Mascota,
  accion: Accion,
  ahora: number,
  hoy: string,
  quien: string,
  detalle: Detalle = {},
  suerte: Suerte = SIN_SUERTE
): Mascota {
  const estado = estadoAhora(bruta, ahora, suerte);
  const cura = laCura(estado, accion, detalle);
  if (accion === 'alimentar' && estaLlena(estado) && !cura) return bruta;

  const efecto = efectoDe(estado, accion, detalle);
  const bocados = accion === 'alimentar' ? COSTE_RACION : 0;
  return {
    ...bruta,
    hambre: Math.max(efecto.hambre, estado.hambre),
    limpieza: Math.max(efecto.limpieza, estado.limpieza),
    felicidad: Math.max(efecto.felicidad, estado.felicidad),
    peso: cura && estaLlena(estado) ? estado.peso : efecto.peso,
    ...curada(bruta, ahora, suerte, cura, hoy),
    medida: ahora,
    ...(bocados
      ? { regalado: { ...(bruta.regalado ?? {}), [hoy]: regaladoEl(bruta, hoy) + bocados } }
      : {}),
    visita: { quien, que: accion, cuando: ahora, dia: hoy },
  };
}

/**
 * Lo que le cuesta a tu mascota que des de comer a la de otro.
 *
 * Sale de tu despensa, que es de donde sale todo: se apunta en `donado` y
 * sube lo gastado. Ni las barras ni el día de la tuya cambian.
 */
export function donar(mia: Mascota, hoy: string, coste: number): Mascota {
  if (coste <= 0) return mia;
  return {
    ...mia,
    gastado: mia.gastado + coste,
    donado: { ...(mia.donado ?? {}), [hoy]: donadoEl(mia, hoy) + coste },
  };
}

/** Una recién adoptada: contenta, limpia y en su peso. */
export function adoptar(
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string,
  colores?: ColoresMascota | null
): Mascota {
  const suyos = normalizarColores(colores);
  return {
    ...(suyos ? { colores: suyos } : {}),
    coloresV: RONDA_COLORES,
    especie,
    nombre: nombre.trim().slice(0, LARGO_NOMBRE),
    adoptada: ahora,
    hambre: 80,
    limpieza: 100,
    felicidad: 90,
    salud: 100,
    peso: PESO_NORMAL,
    medida: ahora,
    gastado: 0,
    desde: hoy,
    comido: {},
    crecimiento: CACHORRO,
    cerrado: sumarDias(hoy, -1),
    ayunos: 0,
    ultimoDia: hoy,
    racha: 1,
    etapa: 0,
  };
}

/**
 * Pone al día una mascota de las de antes.
 *
 * Las adoptadas con las reglas viejas no traen ni `desde`, ni `comido`, ni
 * `crecimiento`: hay que dárselos antes de tocarlas. El tamaño sale de la
 * etapa que ya tuviera, porque empezar de cachorro a una que lleva meses
 * sería quitarle lo que ya se había ganado; y la fecha de adopción, de la
 * marca de tiempo que sí guardaba.
 */
export function alDia(mascota: Mascota, hoy: string): Mascota {
  if (mascota.desde && mascota.comido && typeof mascota.crecimiento === 'number') {
    return mascota;
  }
  const desde = mascota.desde ?? fechaDeMs(mascota.adoptada, mascota.ultimoDia);
  return {
    ...mascota,
    desde,
    comido: mascota.comido ?? {},
    crecimiento:
      typeof mascota.crecimiento === 'number'
        ? mascota.crecimiento
        : [0.8, 1, 1.15, TOPE_CRECIMIENTO][entre(mascota.etapa ?? 0, 0, 3)],
    cerrado: mascota.cerrado ?? sumarDias(hoy, -1),
    ayunos: mascota.ayunos ?? 0,
  };
}

/** La fecha de una marca de tiempo, o el respaldo si no hay forma. */
function fechaDeMs(ms: number, respaldo: string): string {
  if (!Number.isFinite(ms) || ms <= 0) return respaldo;
  const d = new Date(ms);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

// -------------------------------------------------------------------- ánimo

/**
 * El sprite que le toca estar poniendo.
 *
 * El orden importa: lo que peor está es lo que se ve. Una mascota enferma y
 * hambrienta se pinta enferma, porque es lo que hay que arreglar antes.
 */
export type Animo = 'sick' | 'hungry' | 'sad' | 'happy' | 'idle';

export function animo(estado: Estado): Animo {
  if (estado.enferma) return 'sick';
  if (estado.hambre < UMBRAL_MAL) return 'hungry';
  if (estado.felicidad < UMBRAL_MAL) return 'sad';
  if (estado.felicidad > 75 && estado.salud > 75) return 'happy';
  return 'idle';
}

/** Si está tan bien cuidada que se le nota: la usa el resplandor. */
export function reluce(estado: Estado): boolean {
  return (
    estado.salud > 90 &&
    estado.felicidad > 80 &&
    estado.limpieza > 80 &&
    Math.abs(estado.peso - PESO_NORMAL) < 12
  );
}

/**
 * Cómo está de carnes, que es lo que se ve de lejos.
 *
 * Son cuatro y no un número porque todo lo que depende del peso —qué hojas de
 * sprites lleva, lo que corre, si se tambalea o jadea— se decide por tramos.
 * Tener el tramo con nombre evita repetir el mismo `peso > 115` por media app.
 *
 * Cada tramo tiene su juego de hojas dibujado aparte (flaco, enclenque,
 * obeso), así que el peso ya no se finge estirando el sprite: se ve en el
 * dibujo, con sus costillas o su barriga.
 */
export type Hechura = 'enclenque' | 'flaca' | 'normal' | 'gordita';

/** Por debajo de aquí ya no está flaca: está en los huesos. */
export const PESO_ENCLENQUE = 72;
export const PESO_FLACA = 88;
export const PESO_GORDITA = 115;

export function hechuraDe(peso: number): Hechura {
  if (peso < PESO_ENCLENQUE) return 'enclenque';
  if (peso < PESO_FLACA) return 'flaca';
  if (peso > PESO_GORDITA) return 'gordita';
  return 'normal';
}

/** Cuánta porquería lleva encima, de 0 a 1. */
export function suciedad(estado: Estado): number {
  if (estado.limpieza >= 60) return 0;
  return entre((60 - estado.limpieza) / 60, 0, 1);
}
