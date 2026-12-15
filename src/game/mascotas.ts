import type { DiaTorneo } from '../tipos';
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

export type Especie = 'conejo' | 'gatito' | 'hamster' | 'panda' | 'rana';

export const ESPECIES: readonly Especie[] = [
  'conejo',
  'gatito',
  'hamster',
  'panda',
  'rana',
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
};

// ------------------------------------------------------------------ comida

/** Comida por punto de la jornada. Un día bueno da 7, uno flojo 1. */
export const COMIDA_POR_PUNTO = 1;

/** Lo que cuesta una ración normal. */
export const COSTE_RACION = 3;

/**
 * Lo que se le puede dar de comer.
 *
 * Tres cosas y no una, porque dar de comer tiene que ser una decisión y no un
 * botón. La manzana llena menos pero no engorda jamás: es lo que le das a una
 * que ya va gordita. La tarta alegra como nada y engorda el doble y medio: es
 * un capricho, y como capricho hay que pagarlo.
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
  manzana: { nombre: 'Manzana', emoji: '🍎', coste: 2, llena: 45, alegra: 3, engorda: 0 },
  galleta: { nombre: 'Galleta', emoji: '🍪', coste: COSTE_RACION, llena: 60, alegra: 12, engorda: 1 },
  tarta: { nombre: 'Tarta', emoji: '🍰', coste: 5, llena: 55, alegra: 30, engorda: 2.5 },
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
 * La comida ganada en esa liga, de todo el historial.
 *
 * Se cuenta desde la primera jornada y no desde `fechaInicio`, igual que los
 * logros: reiniciar la competición pone la tabla a cero, pero lo que ya te
 * habías ganado para la mascota no se evapora.
 *
 * Las jornadas en negativo no restan comida. El menos uno por faltar es un
 * castigo de la tabla; cobrárselo además al animal sería castigar dos veces lo
 * mismo, y a quien vuelve tras una temporada fuera le dejaría la mascota
 * muerta de hambre y sin forma de darle de comer.
 */
export function comidaGanada(dias: DiaTorneo[], uid: string): number {
  let total = 0;
  for (const dia of dias) {
    const puntos = dia.resultados?.[uid]?.puntos ?? 0;
    if (puntos > 0) total += puntos * COMIDA_POR_PUNTO;
  }
  return total;
}

/**
 * Lo que le queda por gastar.
 *
 * El servidor no puede comprobar esto: tendría que recorrer el historial
 * entero de la liga para saber cuánto has ganado, y una regla de Firestore no
 * puede hacer eso. Lo que sí impide la regla es que `gastado` baje, que es por
 * donde se colaría lo gordo —gastar, poner el contador a cero y volver a
 * gastar—. El tope en sí se comprueba aquí y en los tests.
 */
export function saldo(ganada: number, mascota: Mascota): number {
  return Math.max(0, ganada - mascota.gastado);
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

export function estadoAhora(mascota: Mascota, ahora: number): Estado {
  const horas = Math.max(0, (ahora - mascota.medida) / HORA);

  const hambre = entre(mascota.hambre - (horas * 100) / VACIA_EN.hambre, 0, 100);
  const limpieza = entre(
    mascota.limpieza - (horas * 100) / VACIA_EN.limpieza,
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
    horasHastaMal(mascota.limpieza, VACIA_EN.limpieza)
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

/** Las etapas, en días seguidos de cuidados. */
export const ETAPAS = [7, 30, 100];

export function etapaPorRacha(racha: number): number {
  let etapa = 0;
  for (const corte of ETAPAS) if (racha >= corte) etapa += 1;
  return etapa;
}

/** Lo que crece en cada etapa. */
export function escalaDeEtapa(etapa: number): number {
  return [1, 1.18, 1.38, 1.6][entre(etapa, 0, 3)];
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
  mascota: Mascota,
  accion: Accion,
  ahora: number,
  hoy: string,
  detalle: Detalle = {}
): Mascota {
  const estado = estadoAhora(mascota, ahora);

  // Una mascota llena escupe lo que le des: ni come, ni engorda, ni te cuesta
  // comida. Devolverla tal cual es además lo que hace que la pantalla no tenga
  // que escribir nada en Firestore cuando pasa esto.
  if (accion === 'alimentar' && estaLlena(estado)) return mascota;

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

  // La racha cuenta días, no acciones: da igual cuántas veces la toques hoy.
  const seguido =
    hoy === mascota.ultimoDia || hoy === sumarDias(mascota.ultimoDia, 1);
  const racha = hoy === mascota.ultimoDia
    ? mascota.racha
    : seguido
      ? mascota.racha + 1
      : 1;

  return {
    ...mascota,
    hambre: entre(hambre, 0, 100),
    limpieza: entre(limpieza, 0, 100),
    felicidad: entre(felicidad, 0, 100),
    salud: estado.salud,
    peso: entre(peso, PESO_MIN, PESO_MAX),
    medida: ahora,
    gastado: mascota.gastado + costeDe(accion, detalle),
    ultimoDia: hoy,
    racha,
    etapa: Math.max(mascota.etapa, etapaPorRacha(racha)),
  };
}

/** Una recién adoptada: contenta, limpia y en su peso. */
export function adoptar(
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string
): Mascota {
  return {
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
    ultimoDia: hoy,
    racha: 1,
    etapa: 0,
  };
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
 * Son tres y no un número porque todo lo que depende del peso —lo ancha que se
 * pinta, lo que corre, si se tambalea o jadea— se decide por tramos. Tener el
 * tramo con nombre evita repetir el mismo `peso > 115` por media app.
 */
export type Hechura = 'flaca' | 'normal' | 'gordita';

export const PESO_FLACA = 88;
export const PESO_GORDITA = 115;

export function hechuraDe(peso: number): Hechura {
  if (peso < PESO_FLACA) return 'flaca';
  if (peso > PESO_GORDITA) return 'gordita';
  return 'normal';
}

/**
 * Lo ancha que se pinta, de 0,70 a 1,32.
 *
 * Exagerado a propósito respecto a lo que dice la báscula: en el parque se la
 * ve del tamaño de una uña, y una diferencia honrada del quince por ciento no
 * se distingue desde ahí. Lo que tiene que leerse es "esa está gordita", no el
 * número exacto.
 */
export function anchuraPorPeso(peso: number): number {
  return entre(1 + (peso - PESO_NORMAL) * 0.0075, 0.7, 1.32);
}

/** Cuánta porquería lleva encima, de 0 a 1. */
export function suciedad(estado: Estado): number {
  if (estado.limpieza >= 60) return 0;
  return entre((60 - estado.limpieza) / 60, 0, 1);
}
