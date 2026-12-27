import type { AccesoriosGuardados, CasaGuardada, DiaTorneo } from '../tipos';
import type { IdAccesorio } from './accesorios';
import { normalizarColores, type ColoresMascota } from './colores';
import { ZONA_HORARIA } from './constantes';
import { BENEFICIOS_DESDE, beneficiosDe, factoresDe } from './beneficios';
import {
  conAjustes,
  cuandoLleve,
  edadDe,
  horasDeBarra,
  recuperaA,
  trechosDesde,
  type Ajuste,
  type Edad,
  type Trecho,
} from './edad';
import { fechaJuego, inicioDelDia, sumarDias } from './fecha';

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
 * La mascota **se muere**: de hambre, de abandono o envenenada. Puede además
 * ponerse enferma, flaca o sucia, y eso se nota en cómo se la ve. Dejarla una
 * semana sin mirar no cuesta la racha, cuesta la mascota.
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
  /** Cuándo se adoptó, en ms. De aquí sale su edad: ver `edad.ts`. */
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

  /**
   * Días cerrados seguidos **sin probar bocado**. A los dos, se muere.
   *
   * Aparte de `ayunos`, que cuenta los días de comer poco: comer una galleta
   * y quedarse corto la enferma, pero no es lo mismo que no darle nada. Esto
   * cuenta el abandono, y por eso mata.
   *
   * Opcional: las mascotas de antes de esto no lo traen, y no traerlo es
   * empezar de cero, que es lo justo.
   */
  ayunosTotales?: number;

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
   * Pelotazos que le han dado **otros** y todavía no se le han quitado.
   *
   * La pelota cansa y adelgaza, y de visita no cuenta para nada bueno: quien
   * se dedica a tirársela a la mascota de otro la deja en los huesos. Pasados
   * `PELOTAZOS_PARA_FLACA` entra en flacura, y cada bocado que le da su dueño
   * descuenta `PELOTAZOS_POR_BOCADO`.
   *
   * Es una cuenta y no un sí/no por lo mismo que `jubiladas`: el estado se
   * deduce de ella, y así se puede decir cuántos bocados faltan en vez de
   * dejar al dueño adivinando. Opcional: las de antes no la traen y valen
   * cero, que es no haber recibido ninguno.
   */
  pelotazos?: number;

  /**
   * Cuándo la envenenaron, en ms. Sin esto, no está envenenada.
   *
   * Una marca de tiempo y no una lista de golpes pendientes: las cinco
   * bajadas salen de la hora, igual que las barras salen de `medida`, y así
   * no hay nada que tenga que «tiquear» en el servidor. Ver `golpesDeVeneno`.
   */
  veneno?: number;

  /**
   * Lo que lleva puesto: gafas, gorro… Uno por ranura. Sólo lo cambia su
   * dueño. Ver `src/game/accesorios.ts`.
   */
  accesorios?: AccesoriosGuardados;

  /**
   * Los muebles que hay puestos en su casa, uno por ranura. Las de antes no
   * lo traen: habitación vacía. Ver `src/game/casa.ts`.
   *
   * La casa es del jugador y no del bicho, así que estos dos campos pasan
   * intactos por morirse, resucitar, empezar con otra, jubilarla y los
   * cambios por código.
   */
  casa?: CasaGuardada;

  /** Los muebles comprados en esta liga. Sólo crece. Ver `comprarMueble`. */
  casaDesbloqueada?: string[];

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

  /**
   * Cuántas ha jubilado en esta liga. De aquí sale el nivel: ver `tiers.ts`.
   *
   * No se guarda el nivel, se guarda la cuenta. Un número que se deduce y
   * otro que se guarda acaban no cuadrando, y el que manda siempre tiene que
   * ser el que no se puede falsear desde dos sitios.
   *
   * Opcional: las de antes de los niveles no lo traen y valen cero, que es
   * justo lo que eran.
   */
  jubiladas?: number;

  /**
   * Los códigos promocionales ya canjeados aquí. Sólo crece.
   *
   * Es lo que hace que un código sea de un solo uso, y es lo único que la
   * regla puede mirar para saberlo: tiene que estar en el mismo documento
   * que se escribe.
   */
  codigosUsados?: string[];

  /**
   * Cambios de mascota pendientes, regalados por un código.
   *
   * Aparte de `codigosUsados` porque son dos cosas distintas: el código se
   * canjea una vez y se queda apuntado para siempre, y el cambio se gasta.
   * Con un solo campo, canjear el código regalaría cambios infinitos.
   */
  cambioLibre?: number;
};

/** Cuánto tiene que vivir una mascota para poder jubilarse: un mes. */
export const EDAD_JUBILACION = 30 * 86_400_000;

/**
 * Los códigos promocionales que existen, ya normalizados.
 *
 * Cada uno regala un cambio de mascota a cualquiera de las doce, saltándose
 * el nivel y el mes de espera. De un solo uso.
 */
export const CODIGOS: readonly string[] = ['POLLA'];

/** Un código tal y como se guarda y se compara: sin bordes y en mayúsculas. */
export function normalizarCodigo(texto: string): string {
  return texto.trim().toUpperCase();
}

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
export const TOPE_DESPENSA = 150;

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
 * Una visita al día ya no basta: el hambre se vacía justo en veinticuatro
 * horas, así que quien la deja llena por la mañana la encuentra a cero al día
 * siguiente, y en rojo seis horas antes. Es el ritmo que hace que esto sea un
 * bicho del que hay que estar pendiente y no un adorno que se riega el
 * domingo. Saltarse un día duele; saltarse dos la mata.
 *
 * Es el ritmo de una adulta; las demás edades lo aprietan (`RITMO_EDAD` en
 * `edad.ts`).
 *
 * Estas tres cifras están **también en `firestore.rules`** (`reloj()`,
 * `barrasNoEmpeoran()`, `hambreSinComer()`), con el peor caso de flacura,
 * puesto y edad, porque el servidor tiene que poder comprobar que una visita
 * no ha hecho trampas con el reloj. Si se tocan aquí o en `RITMO_EDAD`, hay
 * que tocarlas allí.
 */
const VACIA_EN = { hambre: 24, limpieza: 36, felicidad: 30 };

/** Por debajo de aquí la barra cuenta como "mal". */
export const UMBRAL_MAL = 25;

/** Por debajo de aquí está enferma. */
export const UMBRAL_ENFERMA = 45;

/**
 * La salud, por horas.
 *
 * Ahora se estropea mucho más deprisa de lo que se arregla, al revés que
 * antes. Cada barra en rojo cuesta lo suyo y **se suman**: con las tres en
 * rojo son seis puntos por hora, y una mascota a cien se queda seca en
 * dieciséis horas y pico. Recuperarla cuesta casi tres días seguidos de
 * portarse bien.
 *
 * El peso extremo pesa aparte: cebar a la mascota de un rival hasta ponerla
 * como una bola, o dejarla en los huesos a base de no darle, le hunde la
 * salud aunque sus barras estén bien. Eso es lo que convierte la tienda y los
 * regalos en un arma y no sólo en un detalle.
 */
const SALUD_POR_HORA_BUENA = 1.5;
/** Por cada barra por debajo de `UMBRAL_MAL`. Hasta tres a la vez. */
const SALUD_POR_BARRA_MALA = 2;
/** Extra por estar enclenque o como un tonel. */
const SALUD_POR_PESO_EXTREMO = 1.5;

/**
 * Lo más que puede caer la salud en una hora: las tres barras y el peso.
 *
 * Está aquí para que lo vean los tests y para que cuadre con el tope que
 * comprueba `firestore.rules`, que no puede importar nada de aquí.
 */
export const SALUD_CAIDA_MAXIMA =
  3 * SALUD_POR_BARRA_MALA + SALUD_POR_PESO_EXTREMO;

/** Horas seguidas con la salud a cero que aguanta antes de morirse. */
export const HORAS_AGONIA = 24;

/* ------------------------------------------------------------- la flacura */

/**
 * Pelotazos ajenos que la dejan flaca.
 *
 * Diez son tres o cuatro visitas con ganas, no un despiste: tirarle la pelota
 * una vez es jugar con ella, y eso no tiene que castigar a nadie. Lo que se
 * persigue es el acoso, que es cuando media liga se dedica a reventar a la
 * misma.
 */
export const PELOTAZOS_PARA_FLACA = 10;

/**
 * Lo más que se le pueden acumular.
 *
 * Con tope, porque sin él veinte personas podrían dejarla en un agujero del
 * que su dueño no saldría en una semana de manzanas. Veinticuatro son doce
 * bocados: caro, pero se arregla.
 */
export const TOPE_PELOTAZOS = 24;

/** Lo que descuenta cada bocado que le da su dueño. */
export const PELOTAZOS_POR_BOCADO = 2;

/** Lo que multiplica la flacura al hambre y al desgaste de la salud. */
export const RITMO_FLACA = 2;

/**
 * La salud por debajo de la cual la flacura deja de apretar.
 *
 * **La flacura no mata.** Aprieta hasta aquí y de aquí para abajo el reloj
 * vuelve a ser el de siempre, así que el último tramo —el que de verdad acaba
 * con ella, y las veinticuatro horas de agonía que vienen después— dura lo
 * mismo con pelotazos que sin ellos. Un pelotazo puede dejarla hecha una
 * pena; la puntilla no la da nunca.
 */
export const SUELO_FLACURA = 15;

/* -------------------------------------------------------------- el veneno */

/** Lo que cuesta una manzana envenenada, en puntos de la despensa. */
export const COSTE_VENENO = 8;

/** Lo que dura el veneno en el cuerpo. */
export const VENENO_HORAS = 24;

/**
 * Lo que se lleva el veneno en total, repartido mientras dura.
 *
 * Cuatro depósitos enteros de salud. No es un día de ir dándole manzanas a
 * tiempo: es una manzana envenenada que **mata** si no se la quitas de
 * encima, y lo único que hay para aguantar son las tres comidas del día.
 */
export const VENENO_TOTAL = 400;

/**
 * La franja en la que el veneno aprieta, en hora de España.
 *
 * De noche la deja en paz: duerme con ello dentro y no pierde salud entre
 * las diez y las ocho. Así el dueño no se la encuentra muerta por la mañana
 * sin haber tenido ocasión de hacer nada.
 */
export const VENENO_DIA_DESDE = 8;
export const VENENO_DIA_HASTA = 22;

/** Bajadas de salud que reparte: una por cada hora de la franja. */
export const VENENO_GOLPES = VENENO_DIA_HASTA - VENENO_DIA_DESDE;

/** Lo que quita cada bajada. */
export const VENENO_DANO = VENENO_TOTAL / VENENO_GOLPES;

/**
 * Horas de agonía con veneno en el cuerpo, en vez de las veinticuatro.
 *
 * Es lo que convierte el veneno en algo distinto del descuido: con la salud a
 * cero y envenenada no hay un día para que alguien pase por el parque y la
 * saque del pozo, hay dos horas.
 */
export const HORAS_AGONIA_VENENO = 2;

/** Pelotazos ajenos sin quitar. Las de antes de esto, ninguno. */
export function pelotazosDe(mascota: Pick<Mascota, 'pelotazos'>): number {
  const n = mascota.pelotazos ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.min(TOPE_PELOTAZOS, Math.floor(n)) : 0;
}

/** Si los pelotazos la han dejado flaca. */
export function estaFlaca(mascota: Pick<Mascota, 'pelotazos'>): boolean {
  return pelotazosDe(mascota) >= PELOTAZOS_PARA_FLACA;
}

/** La cuenta de pelotazos tras sumarle (o restarle) unos cuantos, ya acotada. */
export function pelotazosTras(
  mascota: Pick<Mascota, 'pelotazos'>,
  cuantos: number
): number {
  return entre(pelotazosDe(mascota) + Math.round(cuantos), 0, TOPE_PELOTAZOS);
}

/** Bocados que le faltan para salir de la flacura. Cero si no está flaca. */
export function bocadosParaQuitarla(mascota: Pick<Mascota, 'pelotazos'>): number {
  const sobran = pelotazosDe(mascota) - (PELOTAZOS_PARA_FLACA - 1);
  return sobran <= 0 ? 0 : Math.ceil(sobran / PELOTAZOS_POR_BOCADO);
}

/** Si todavía le queda veneno en el cuerpo. */
export function estaEnvenenada(
  mascota: Pick<Mascota, 'veneno'>,
  ahora: number
): boolean {
  const puesto = mascota.veneno;
  // El cero es «sin veneno» y no «envenenada en 1970»: las vidas nuevas lo
  // dejan a cero en vez de quitar el campo, para no cambiarle las claves al
  // documento. Ver `sinAtaques`.
  if (typeof puesto !== 'number' || !Number.isFinite(puesto) || puesto <= 0) return false;
  return ahora < puesto + VENENO_HORAS * HORA;
}

/** Horas que le quedan de veneno, redondeando hacia arriba. Cero si no tiene. */
export function horasDeVeneno(
  mascota: Pick<Mascota, 'veneno'>,
  ahora: number
): number {
  if (!estaEnvenenada(mascota, ahora)) return 0;
  return Math.max(1, Math.ceil((mascota.veneno! + VENENO_HORAS * HORA - ahora) / HORA));
}

/**
 * El campo `veneno` tal y como se guarda al quitarlo.
 *
 * Cero y no fuera: **las claves del documento no se tocan si se puede
 * evitar**. `clavesPermitidas` en `firestore.rules` sólo se evalúa cuando el
 * juego de claves cambia, y son casi cuarenta comparaciones de las mil que
 * tiene de presupuesto una petición: añadir o quitar una clave en la puerta de
 * resucitar dejaba sin margen a la mascota cargada del todo y la escritura
 * rebotaba con un error de evaluación. Ver `sinAtaques`.
 */
function comoEstaba<T>(mascota: Mascota, campo: 'veneno' | 'pelotazos', valor: T) {
  return campo in mascota ? ({ [campo]: valor } as Record<typeof campo, T>) : {};
}

/**
 * Cuándo caen las cinco bajadas, en horas desde `medida`.
 *
 * Una por cada hora en punto de la franja de día en España que caiga dentro
 * de las veinticuatro. De noche no cae ninguna. Salen de la hora del
 * envenenamiento y no de la de la última caricia, que si no una visita
 * cualquiera las reiniciaría.
 */
function golpesDeVeneno(mascota: Mascota): number[] {
  const puesto = mascota.veneno;
  if (typeof puesto !== 'number' || !Number.isFinite(puesto) || puesto <= 0) return [];
  const fin = puesto + VENENO_HORAS * HORA;
  const golpes: number[] = [];
  // España va a horas en punto respecto de UTC, así que una hora en punto
  // aquí lo es también allí, con o sin horario de verano.
  let marca = Math.ceil(puesto / HORA) * HORA;
  while (marca <= fin && golpes.length < VENENO_GOLPES) {
    const hora = horaEnEspana(marca);
    if (hora >= VENENO_DIA_DESDE && hora < VENENO_DIA_HASTA) {
      golpes.push((marca - mascota.medida) / HORA);
    }
    marca += HORA;
  }
  return golpes;
}

/** El reloj de pared en España, que es el que manda para la franja de día. */
let enEspana: Intl.DateTimeFormat | null = null;

function horaEnEspana(ms: number): number {
  try {
    enEspana ??= new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONA_HORARIA,
      hour: '2-digit',
      hour12: false,
    });
    // El '24' de medianoche de algunos runtimes es la hora cero.
    return Number(enEspana.format(new Date(ms))) % 24;
  } catch {
    // Sin datos de zonas horarias, la del aparato: peor que nada, no.
    return new Date(ms).getHours();
  }
}

/** Por debajo de aquí se está muriendo, y se nota desde fuera. */
export const UMBRAL_AGONIA = 30;

/** Días cerrados seguidos sin probar bocado que la matan. */
export const AYUNOS_MORTALES = 2;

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
  /**
   * Se ha muerto.
   *
   * Sale de la cuenta, no de un campo guardado, y por eso la ve toda la liga
   * en el parque aunque su dueño lleve una semana sin abrir la app. Ver
   * `muertaPorSalud` y `ayunosTotalesAhora`.
   */
  muerta: boolean;
  /** Viva pero de camino: `salud < UMBRAL_AGONIA`. Se ve desde fuera. */
  agonia: boolean;
  /**
   * Horas que le quedan si está a cero de salud, o `null` si no lo está.
   *
   * Es lo que permite decir "le quedan nueve horas" en vez de un aviso vago,
   * y lo que da a los demás de la liga una ventana para entrar a salvarla.
   */
  horasParaMorir: number | null;
  /**
   * Los pelotazos ajenos la han dejado flaca: el hambre y el desgaste van al
   * doble hasta que su dueño la alimente. Ver `PELOTAZOS_PARA_FLACA`.
   */
  flaca: boolean;
  /** Le queda veneno en el cuerpo. Ver `VENENO_HORAS`. */
  envenenada: boolean;
};

/**
 * Los ritmos a los que le baja todo a **esta** mascota ahora mismo.
 *
 * Están juntos porque ya no son los mismos para todas: el puesto en la tabla
 * cambia lo que se ensucia, la flacura dobla el hambre y el desgaste, y el
 * veneno mete cinco bajadas que no dependen de ninguna barra. Pasarlos de
 * uno en uno por media docena de funciones era un argumento más en cada una.
 */
type Reloj = {
  /** Horas que tarda cada barra en vaciarse del todo, siendo adulta. */
  hambre: number;
  limpieza: number;
  felicidad: number;
  /** Lo que aprieta cada rato: su edad, su casa y la envidia, ya multiplicado. */
  trechos: Trecho[];
  /** Si la flacura dobla la caída de la salud. */
  flaca: boolean;
  /** Cuándo caen las bajadas del veneno, en horas desde `medida`. */
  golpes: number[];
  /** Si a esa hora del camino todavía le quedaba veneno en el cuerpo. */
  conVeneno: (horas: number) => boolean;
};

/** El reloj de una mascota, con su edad, su casa, la envidia, su puesto, su flacura y su veneno. */
function relojDe(mascota: Mascota, { ensucia = 1, animo = [] }: Partial<Suerte>): Reloj {
  const flaca = estaFlaca(mascota);
  const horas = (cuando: number) => Math.max(0, (cuando - mascota.medida) / HORA);
  const suCasa: Ajuste = {
    desde: horas(BENEFICIOS_DESDE),
    hasta: Infinity,
    factores: factoresDe(mascota.casa),
  };
  const envidia = animo.map(
    (t): Ajuste => ({
      desde: horas(t.desde),
      hasta: horas(t.hasta),
      factores: { felicidad: t.ritmo },
    })
  );
  return {
    hambre: VACIA_EN.hambre / (flaca ? RITMO_FLACA : 1),
    limpieza: VACIA_EN.limpieza / Math.max(1, ensucia),
    felicidad: VACIA_EN.felicidad,
    trechos: conAjustes(conAjustes(trechosDesde(mascota, mascota.medida), [suCasa]), envidia),
    flaca,
    golpes: golpesDeVeneno(mascota),
    conVeneno: (horas) => estaEnvenenada(mascota, mascota.medida + horas * HORA),
  };
}

/**
 * Las horas que una barra tarda en caer por debajo del umbral.
 *
 * Como baja en línea recta —con un quiebro si cambia de edad—, no hace falta
 * simular hora a hora: sale de una resta. Eso es lo que permite que abrir la
 * app tras un mes cueste lo mismo que abrirla tras un minuto.
 */
function horasHastaMal(mascota: Mascota, barra: Barra, reloj: Reloj): number {
  if (mascota[barra] <= UMBRAL_MAL) return 0;
  return cuandoLleve(reloj.trechos, barra, ((mascota[barra] - UMBRAL_MAL) * reloj[barra]) / 100);
}

type Barra = 'hambre' | 'limpieza' | 'felicidad';

/** Cuándo se le vacía del todo el estómago. */
function horasHastaVacia(mascota: Mascota, reloj: Reloj): number {
  return cuandoLleve(reloj.trechos, 'hambre', (mascota.hambre * reloj.hambre) / 100);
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
  /** Lo que la envidia le hace a su felicidad, rato a rato. Ver `estilo.ts`. */
  animo?: TramoAnimo[];
};

/** Un rato, en ms, y por cuánto multiplica lo que le baja la felicidad. */
export type TramoAnimo = { desde: number; hasta: number; ritmo: number };

export const SIN_SUERTE: Suerte = { ensucia: 1, mala: false };

/** La salud que enseña el día que le toca estar mala, como mucho. */
export const SALUD_MALA = 35;

/**
 * Lo que levanta una manzana.
 *
 * Antes la dejaba en ochenta de golpe, que con la salud bajando a dos puntos
 * por hora era resucitarla de un bocado y hacía de la enfermedad un trámite.
 * Ahora suma veinte: sigue siendo la medicina —quita la enfermedad del día—,
 * pero sacar a una mascota del pozo son varios días de manzanas, no una.
 */
export const SALUD_POR_MANZANA = 20;

/**
 * Lo que levanta una manzana cuando lo que tiene es veneno.
 *
 * El veneno se lleva cuatrocientos repartidos de ocho a diez de la noche
 * (`VENENO_TOTAL`), y a veinte la manzana no había con qué pelearlo: ochenta
 * es lo que hace que cinco manzanas bien dadas a lo largo del día lo
 * compensen. Fuera del veneno, la manzana sigue siendo la de siempre.
 */
export const SALUD_POR_MANZANA_CON_VENENO = 80;

export function estadoAhora(
  mascota: Mascota,
  ahora: number,
  suerte: Suerte = SIN_SUERTE
): Estado {
  const natural = barrasAhora(mascota, ahora, suerte);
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
function barrasAhora(mascota: Mascota, ahora: number, suerte: Partial<Suerte>): Estado {
  const horas = Math.max(0, (ahora - mascota.medida) / HORA);
  const reloj = relojDe(mascota, suerte);
  const cuenta = saludHasta(mascota, horas, reloj);

  // Si se murió por el camino, el cadáver se queda como estaba en ese
  // momento: sus barras no siguen bajando después de muerta, que sería contar
  // el hambre de un cuerpo. Se recalcula todo en el instante exacto.
  const corte = cuenta.muertaEn ?? horas;
  const barras = barrasEn(mascota, corte, reloj);
  const salud = cuenta.muertaEn === null ? cuenta.salud : 0;
  const muerta = cuenta.muertaEn !== null;

  // Envenenada, la agonía dura dos horas y no un día: es lo que hace que
  // valga los ocho puntos. Ver `HORAS_AGONIA_VENENO`.
  const aguanta =
    cuenta.ceroDesde !== null && reloj.conVeneno(cuenta.ceroDesde)
      ? HORAS_AGONIA_VENENO
      : HORAS_AGONIA;

  return {
    ...barras,
    salud,
    enferma: salud < UMBRAL_ENFERMA,
    muerta,
    agonia: !muerta && salud < UMBRAL_AGONIA,
    horasParaMorir:
      muerta || cuenta.ceroDesde === null
        ? null
        : Math.max(0, aguanta - (horas - cuenta.ceroDesde)),
    flaca: reloj.flaca,
    envenenada: estaEnvenenada(mascota, ahora),
  };
}

/**
 * Las cuatro barras lentas en un instante cualquiera, sin salud.
 *
 * Separado de `barrasAhora` porque ahora hace falta poder mirarlas en mitad
 * del camino: la salud se calcula a tramos y cada tramo necesita saber cómo
 * estaban las barras en él.
 */
function barrasEn(
  mascota: Mascota,
  horas: number,
  reloj: Reloj
): Pick<Estado, 'hambre' | 'limpieza' | 'felicidad' | 'peso'> {
  const barra = (cual: Barra) =>
    entre(mascota[cual] - (horasDeBarra(reloj.trechos, cual, horas) * 100) / reloj[cual], 0, 100);
  const hambre = barra('hambre');
  const limpieza = barra('limpieza');
  const felicidad = barra('felicidad');

  // El peso tira siempre hacia lo normal, y el hambre de verdad —el estómago
  // vacío del todo, no la barra a medias— tira hacia abajo. Cuidándola bien
  // gana la primera fuerza, que es lo que la devuelve a su sitio.
  const sinComer = Math.max(0, horas - horasHastaVacia(mascota, reloj));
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

  return { hambre, limpieza, felicidad, peso };
}

/**
 * Lo que la salud gana o pierde por hora con las barras y el peso así.
 *
 * Las rojas **se suman**: tenerlas todas mal no es lo mismo que tener una, y
 * antes lo era. El peso extremo va aparte porque no es descuido de su dueño
 * sino, muchas veces, obra de otro.
 */
/**
 * Si ahora mismo está perdiendo salud, o ganándola.
 *
 * Lo pregunta la pantalla para no dar un consejo falso: a una que está débil
 * pero ya bien atendida no se le dice que la bañe, se le dice que aguante.
 * Sale de la misma función que calcula la caída, no de repetir los umbrales.
 */
export function empeora(
  barras: Pick<Estado, 'hambre' | 'limpieza' | 'felicidad' | 'peso'>
): boolean {
  return saludPorHora(barras) < 0;
}

function saludPorHora(
  barras: Pick<Estado, 'hambre' | 'limpieza' | 'felicidad' | 'peso'>
): number {
  const rojas =
    (barras.hambre < UMBRAL_MAL ? 1 : 0) +
    (barras.limpieza < UMBRAL_MAL ? 1 : 0) +
    (barras.felicidad < UMBRAL_MAL ? 1 : 0);
  const extremo = barras.peso < PESO_ENCLENQUE || barras.peso > PESO_GORDITA;
  if (rojas === 0 && !extremo) return SALUD_POR_HORA_BUENA;
  return -(rojas * SALUD_POR_BARRA_MALA + (extremo ? SALUD_POR_PESO_EXTREMO : 0));
}

/**
 * La salud desde `medida` hasta dentro de `horas`, y si murió por el camino.
 *
 * El ritmo de la salud sólo cambia cuando una barra cruza el rojo o cuando el
 * peso entra o sale de lo extremo. Son cuatro o cinco momentos contados, y
 * entre ellos el ritmo es constante: así que esto no simula hora a hora, parte
 * el tiempo en esos tramos y hace una multiplicación en cada uno. Abrir la app
 * después de un mes cuesta lo mismo que abrirla después de un minuto, que es
 * la regla de toda esta parte del juego.
 *
 * El tope de cien y el suelo de cero se aplican **en cada tramo**, no al
 * final: una semana bien cuidada no deja crédito guardado para aguantar la
 * siguiente sin comer.
 */
function saludHasta(
  mascota: Mascota,
  horas: number,
  reloj: Reloj
): { salud: number; ceroDesde: number | null; muertaEn: number | null } {
  let salud = mascota.salud;
  /* Desde cuándo lleva seguida a cero, para la cuenta atrás de la agonía. */
  let ceroDesde: number | null = salud <= 0 ? 0 : null;
  /* Las bajadas del veneno que caen dentro de este trecho, en orden. */
  const golpes = reloj.golpes
    .filter((cuando) => cuando > 0 && cuando <= horas)
    .sort((a, b) => a - b);
  let puestos = 0;

  /** Lo que aguanta a cero quien empezó a estarlo a esa hora. */
  const aguanta = (arranque: number) =>
    reloj.conVeneno(arranque) ? HORAS_AGONIA_VENENO : HORAS_AGONIA;

  /** El veneno que ya haya caído a esta altura del camino. */
  const envenenar = (hasta: number) => {
    while (puestos < golpes.length && golpes[puestos] <= hasta) {
      const cuando = golpes[puestos];
      puestos += 1;
      salud = Math.max(0, salud - VENENO_DANO);
      if (salud <= 0 && ceroDesde === null) ceroDesde = cuando;
    }
  };

  /** Si lleva ya demasiado a cero. Devuelve el instante en que se murió. */
  const seAcabo = (hasta: number): number | null => {
    if (ceroDesde === null) return null;
    const cuanto = aguanta(ceroDesde);
    return hasta - ceroDesde >= cuanto ? ceroDesde + cuanto : null;
  };

  for (const [desde, hasta] of tramos(mascota, horas, reloj)) {
    // El veneno no baja con el reloj: cae de golpe a su hora. Esa hora es un
    // corte de tramo, así que aquí siempre coincide con un borde.
    envenenar(desde);
    const muertaEn = seAcabo(desde);
    if (muertaEn !== null) return { salud: 0, ceroDesde, muertaEn };

    // A mitad de tramo: dentro de un tramo el ritmo no cambia, así que
    // mirarlo por el medio evita el empate justo en el punto de corte.
    const medio = (desde + hasta) / 2;
    const bruto = saludPorHora(barrasEn(mascota, medio, reloj));
    // Una vieja se recupera más despacio. Empeorar, empeora como todas.
    const ritmo = bruto > 0 ? bruto * recuperaA(reloj.trechos, medio) : bruto;

    if (salud <= 0 && ritmo <= 0) {
      // Ya estaba seca y sigue sin arreglo: aquí es donde se muere.
      if (ceroDesde === null) ceroDesde = desde;
      const fin = seAcabo(hasta);
      if (fin !== null) return { salud: 0, ceroDesde, muertaEn: fin };
      continue;
    }

    const tramo = saludTras(salud, ritmo, hasta - desde, reloj.flaca);
    if (tramo.cero !== null) {
      // Llega a cero en mitad del tramo: de ahí arranca la cuenta atrás.
      if (ceroDesde === null) ceroDesde = desde + tramo.cero;
      const fin = seAcabo(hasta);
      if (fin !== null) return { salud: 0, ceroDesde, muertaEn: fin };
      salud = 0;
      continue;
    }

    salud = entre(tramo.salud, 0, 100);
    if (salud > 0) ceroDesde = null;
  }

  // Un golpe justo en el último instante del trecho.
  envenenar(horas);
  const fin = seAcabo(horas);
  if (fin !== null) return { salud: 0, ceroDesde, muertaEn: fin };

  return { salud, ceroDesde, muertaEn: null };
}

/**
 * La salud tras tantas horas a ese ritmo, y cuándo tocó cero.
 *
 * La flacura dobla la caída, **pero sólo por encima del suelo de seguridad**:
 * de ahí para abajo el ritmo vuelve a ser el de siempre. Por eso esto es a
 * trozos y no una multiplicación: es lo que hace que un pelotazo pueda dejar
 * a la mascota de otro hecha una pena y no pueda darle la puntilla. Ver
 * `SUELO_FLACURA`.
 *
 * Lo que sube no se dobla nunca. Estar flaca no es recuperarse antes.
 */
function saludTras(
  salud: number,
  ritmo: number,
  cuanto: number,
  flaca: boolean
): { salud: number; cero: number | null } {
  if (ritmo >= 0) return { salud: Math.min(100, salud + ritmo * cuanto), cero: null };

  let queda = cuanto;
  let ahora = salud;
  let recorrido = 0;
  if (flaca && ahora > SUELO_FLACURA) {
    const rapido = ritmo * RITMO_FLACA;
    const hastaElSuelo = (ahora - SUELO_FLACURA) / -rapido;
    if (hastaElSuelo >= queda) return { salud: ahora + rapido * queda, cero: null };
    ahora = SUELO_FLACURA;
    queda -= hastaElSuelo;
    recorrido = hastaElSuelo;
  }

  const bruta = ahora + ritmo * queda;
  if (bruta > 0) return { salud: bruta, cero: null };
  return { salud: 0, cero: recorrido + ahora / -ritmo };
}

/**
 * El tiempo partido en tramos de ritmo constante.
 *
 * Los cortes son los momentos en que algo cambia: cada barra al cruzar el
 * rojo, el peso al entrar o salir de lo extremo y los cambios de edad.
 */
function tramos(
  mascota: Mascota,
  horas: number,
  reloj: Reloj
): [number, number][] {
  const cortes = [
    horasHastaMal(mascota, 'hambre', reloj),
    horasHastaMal(mascota, 'limpieza', reloj),
    horasHastaMal(mascota, 'felicidad', reloj),
    ...reloj.trechos.map((t) => t.desde),
    ...cruzaDePeso(mascota, horas, reloj),
    // Y cada bajada del veneno, que cae de golpe: sin su corte, el salto
    // quedaría a mitad de tramo y la cuenta atrás arrancaría tarde.
    ...reloj.golpes,
  ].filter((t) => t > 0 && t < horas);

  const hitos = [0, ...cortes, horas].sort((a, b) => a - b);
  const salida: [number, number][] = [];
  for (let i = 0; i < hitos.length - 1; i += 1) {
    if (hitos[i + 1] > hitos[i]) salida.push([hitos[i], hitos[i + 1]]);
  }
  return salida;
}

/**
 * Cuándo entra o sale el peso de lo extremo.
 *
 * El peso es una recta a trozos: cambia de pendiente cuando llega a su peso
 * normal y cuando el estómago se le vacía del todo. Dentro de cada trozo,
 * saber cuándo cruza los 72 o los 115 es despejar una recta.
 */
function cruzaDePeso(
  mascota: Mascota,
  horas: number,
  reloj: Reloj
): number[] {
  const quiebros = [
    Math.abs(PESO_NORMAL - mascota.peso) / PESO_VUELVE,
    horasHastaVacia(mascota, reloj),
  ].filter((t) => t > 0 && t < horas);

  const bordes = [0, ...quiebros, horas].sort((a, b) => a - b);
  const salida: number[] = [];
  for (let i = 0; i < bordes.length - 1; i += 1) {
    const [a, b] = [bordes[i], bordes[i + 1]];
    if (b <= a) continue;
    const pa = barrasEn(mascota, a, reloj).peso;
    const pb = barrasEn(mascota, b, reloj).peso;
    if (pa === pb) continue;
    for (const umbral of [PESO_ENCLENQUE, PESO_GORDITA]) {
      const entre0y1 = (umbral - pa) / (pb - pa);
      if (entre0y1 > 0 && entre0y1 < 1) salida.push(a + entre0y1 * (b - a));
    }
  }
  return salida;
}

/**
 * ¿Se ha muerto de hambre? Los días cerrados seguidos sin probar bocado.
 *
 * Es aparte de `ayunos`, que cuenta los días de comer **poco**: ahí se cuela
 * quien come una galleta y se queda corto, y eso enferma pero no mata. Esto
 * cuenta los días de **cero**, que es abandono.
 *
 * Se calcula sin tocar nada —incluyendo los días que aún no ha cerrado su
 * dueño porque no ha abierto la app— para que en el parque se vea el cadáver
 * aunque él siga sin enterarse.
 */
export function ayunosTotalesAhora(mascota: Mascota, hoy: string): number {
  let cuenta = mascota.ayunosTotales ?? 0;
  const ayer = sumarDias(hoy, -1);
  let fecha = sumarDias(mascota.cerrado ?? ayer, 1);
  for (let n = 0; n < 400 && fecha <= ayer; n += 1) {
    cuenta = comioEl(mascota, fecha) <= 0 ? cuenta + 1 : 0;
    if (cuenta >= AYUNOS_MORTALES) return cuenta;
    fecha = sumarDias(fecha, 1);
  }
  return cuenta;
}

/**
 * Por qué no puedes tocar la mascota de otro, o `null` si sí puedes.
 *
 * Hace falta la tuya, y viva. Sin mascota en esta liga no tienes despensa de
 * la que sacar nada, y con la tuya muerta no tienes nada que hacer en el
 * parque: lo que toca es resucitarla o empezar con otra. Es lo que impide que
 * alguien deje morir a la suya y se dedique a reventar las de los demás a
 * pelotazos y manzanas envenenadas, que le saldría gratis.
 *
 * Lo mira la pantalla antes de dejarte elegir herramienta, el cliente antes de
 * escribir y la regla antes de aceptarlo (ahí, con lo poco que un servidor
 * puede saber de esto: ver `tengoMascotaEnPie` en `firestore.rules`).
 */
export function sinMascotaViva(
  mia: Mascota | null | undefined,
  ahora: number,
  hoy: string,
  suerte?: Suerte
): string | null {
  if (!mia) return 'Necesitas tu propia mascota en esta liga para tocar la de otro.';
  if (estaMuerta(mia, ahora, hoy, suerte)) {
    return `${mia.nombre} ha muerto. Resucítala o empieza con otra para volver al parque.`;
  }
  return null;
}

/**
 * Si está muerta, por lo que sea. La única pregunta que hay que hacerse antes
 * de dejar que alguien la toque.
 */
export function estaMuerta(
  mascota: Mascota,
  ahora: number,
  hoy: string,
  suerte: Suerte = SIN_SUERTE
): boolean {
  if (ayunosTotalesAhora(mascota, hoy) >= AYUNOS_MORTALES) return true;
  return barrasAhora(mascota, ahora, suerte).muerta;
}

/**
 * Cuándo se muere si nadie la toca, o null si llega viva a `hasta`.
 *
 * Lo que ocurra antes: que se le acabe la salud, o que se cierre su segundo
 * día seguido sin probar bocado.
 */
export function cuandoMuere(
  mascota: Mascota,
  hasta: number,
  suerte: Partial<Suerte> = {}
): number | null {
  const cuando: number[] = [];
  const horas = Math.max(0, (hasta - mascota.medida) / HORA);
  const { muertaEn } = saludHasta(mascota, horas, relojDe(mascota, suerte));
  if (muertaEn !== null) cuando.push(mascota.medida + muertaEn * HORA);

  if (mascota.cerrado) {
    const ultimo = fechaJuego(new Date(hasta));
    let ayunos = mascota.ayunosTotales ?? 0;
    let fecha = sumarDias(mascota.cerrado, 1);
    for (let n = 0; n < 400 && ayunos < AYUNOS_MORTALES && fecha < ultimo; n += 1) {
      ayunos = comioEl(mascota, fecha) <= 0 ? ayunos + 1 : 0;
      fecha = sumarDias(fecha, 1);
    }
    if (ayunos >= AYUNOS_MORTALES) cuando.push(inicioDelDia(fecha));
  }
  return cuando.length ? Math.min(...cuando) : null;
}

/**
 * La misma con otra casa, y lo pasado ya cobrado con la de antes.
 *
 * Las barras se calculan desde `medida` con lo que haya puesto ahora: sin
 * esto, colocar un comedero a última hora frenaría el hambre de todo el día.
 */
export function mudar(
  antes: Mascota,
  despues: Mascota,
  ahora: number,
  hoy: string,
  suerte: Suerte = SIN_SUERTE
): Mascota {
  if (JSON.stringify(beneficiosDe(antes.casa)) === JSON.stringify(beneficiosDe(despues.casa))) {
    return despues;
  }
  if (estaMuerta(antes, ahora, hoy, suerte)) return despues;
  const cerrada = cerrarDias(antes, hoy);
  const { hambre, limpieza, felicidad, salud, peso } = barrasAhora(cerrada, ahora, suerte);
  return {
    ...cerrarDias(despues, hoy),
    hambre,
    limpieza,
    felicidad,
    salud,
    peso,
    medida: Math.max(ahora, antes.medida),
  };
}

// ------------------------------------------------------------------ acciones

export type Accion = 'alimentar' | 'banar' | 'jugar' | 'acariciar' | 'envenenar';

/**
 * Lo que sólo se le puede hacer a la mascota **de otro**.
 *
 * Envenenarla no es un cuidado al revés: es un ataque, y por eso no está en
 * la lista de lo que se le hace a la propia. Que no se pueda hacer con la
 * tuya no es una comprobación más que se le olvida a alguien, es un tipo.
 */
export const SOLO_AJENAS: readonly Accion[] = ['envenenar'];

/** Si eso sólo vale para la mascota de otro. */
export function soloParaAjenas(accion: Accion): boolean {
  return SOLO_AJENAS.includes(accion);
}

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
  if (accion === 'envenenar') return COSTE_VENENO;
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
  const coste = costeDe(accion, detalle);
  if (coste > saldoActual) {
    // El veneno se compra con puntos, no se saca de la nevera: decir que no
    // queda comida ahí sería mandar al dueño a jugar la palabra para nada.
    const faltan = coste - saldoActual;
    if (accion === 'envenenar') {
      return faltan === 1 ? 'Te falta 1 punto.' : `Te faltan ${faltan} puntos.`;
    }
    return 'No te queda comida.';
  }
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
 * Lo que ha crecido a base de comer, de 0,6 a 1,3.
 *
 * Pasa por el respaldo porque en el parque se pintan también mascotas de
 * otros, y la de alguien que no ha abierto la app desde el cambio todavía no
 * trae `crecimiento`.
 */
export function crecimientoDe(mascota: Mascota): number {
  const crecida = typeof mascota.crecimiento === 'number' ? mascota.crecimiento : null;
  if (crecida === null) return [0.8, 1, 1.15, TOPE_CRECIMIENTO][entre(mascota.etapa ?? 0, 0, 3)];
  return entre(crecida, CACHORRO, TOPE_CRECIMIENTO);
}

/**
 * Entre qué tamaños se pinta cada edad, sobre su propio dibujo.
 *
 * El dibujo de la cachorra ya es pequeño: sin esto, además encogería por no
 * haber comido aún y no se la vería. Y una adulta recién resucitada, que
 * vuelve a crecer desde cero, sigue siendo una adulta.
 */
const TAMANO_EDAD: Record<Edad, [number, number]> = {
  cachorra: [0.85, 1.05],
  joven: [0.85, 1.1],
  adulta: [0.85, TOPE_CRECIMIENTO],
  vieja: [0.9, 1.2],
};

/** Lo grande que está, lista para pintar: lo que ha comido, dentro de su edad. */
export function tamanoDe(mascota: Mascota, ahora: number): number {
  const edad = edadDe(mascota, ahora);
  const crecida = crecimientoDe(mascota);
  const [min, max] = TAMANO_EDAD[edad];
  if (edad === 'adulta') return Math.max(min, crecida);
  return min + ((crecida - CACHORRO) / (TOPE_CRECIMIENTO - CACHORRO)) * (max - min);
}

/** Cómo se llama lo que ha crecido. */
export type Talla = 'Pequeña' | 'Mediana' | 'Grande' | 'Grandota';

export function tallaDe(crecimiento: number): Talla {
  if (crecimiento < 0.75) return 'Pequeña';
  if (crecimiento < 1) return 'Mediana';
  if (crecimiento < 1.2) return 'Grande';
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
  let ayunosTotales = mascota.ayunosTotales ?? 0;
  let fecha = sumarDias(mascota.cerrado, 1);
  /* Donde se queda el cierre: si se muere, el día en que se murió. */
  let hasta = ayer;

  for (let n = 0; n < 400 && fecha <= ayer; n += 1) {
    const comido = comioEl(mascota, fecha);

    // Dos días cerrados seguidos sin nada en el plato es abandono, y de eso
    // se muere. Se corta aquí mismo: lo que venga después ya no le pasa a
    // ella, le pasa a un cadáver.
    ayunosTotales = comido <= 0 ? ayunosTotales + 1 : 0;
    if (ayunosTotales >= AYUNOS_MORTALES) {
      hasta = fecha;
      ayunos += 1;
      break;
    }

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
    ayunosTotales,
    cerrado: hasta,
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
  // Lo que es un ataque no se le hace a la propia, y aquí se corta de una
  // vez: ni la pantalla ni la regla tienen que ser las únicas que lo sepan.
  if (soloParaAjenas(accion)) return bruta;

  // Primero los días que hayan pasado, y luego lo de ahora. Al revés, un
  // bocado de hoy se lo comería el cierre de ayer.
  const mascota = cerrarDias(bruta, hoy);
  const estado = estadoAhora(mascota, ahora, suerte);

  // A una muerta no se le da de comer. Se devuelve la de entrada tal cual
  // —no la del cierre— para que la pantalla vea que no ha cambiado nada y no
  // escriba en Firestore: lo que toca es resucitarla o adoptar otra.
  if (estado.muerta || ayunosTotalesAhora(mascota, hoy) >= AYUNOS_MORTALES) return bruta;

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
    // Cada bocado que le da su dueño le quita pelotazos de encima: es la
    // única forma de salir de la flacura, y es a propósito que cueste comida.
    ...(bocados && pelotazosDe(mascota) > 0
      ? { pelotazos: pelotazosTras(mascota, -PELOTAZOS_POR_BOCADO) }
      : {}),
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
  if (accion !== 'alimentar' || (detalle.alimento ?? 'galleta') !== 'manzana') return false;
  // Enferma o envenenada. Lo segundo hace falta porque el veneno pega su
  // primera bajada con la salud todavía alta: si hubiera que esperar a que
  // bajara de `UMBRAL_ENFERMA`, el dueño no podría responder a los dos
  // primeros golpes y el día estaría perdido antes de empezar.
  return estado.enferma || estado.envenenada;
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
  const salud = barrasAhora(mascota, ahora, suerte).salud;
  if (!cura) return { salud, ...(mascota.curadaEl ? { curadaEl: mascota.curadaEl } : {}) };
  // Contra el veneno levanta cuatro veces más: ver `SALUD_POR_MANZANA_CON_VENENO`.
  const sube = estaEnvenenada(mascota, ahora)
    ? SALUD_POR_MANZANA_CON_VENENO
    : SALUD_POR_MANZANA;
  return { salud: entre(salud + sube, 0, 100), curadaEl: hoy };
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
  if (accion === 'envenenar') {
    // El veneno no se nota en las barras: se nota en la salud, y eso lo hace
    // el reloj a lo largo del día. Una manzana envenenada ni llena ni alegra.
    return { hambre, limpieza, felicidad, peso };
  }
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
    //
    // Correr ya no da hambre. Daba tres por carrera, y como la pelota no
    // cuesta nada ni tiene tope, bastaba con tirarla sin parar para dejarle
    // la barra a cero y matarla de hambre; el dueño a la suya, o cualquiera
    // a la del vecino. Lo que el cansancio deja es lo que se ve: se ensucia
    // y adelgaza, y los pelotazos ajenos la dejan flaca a partir de diez,
    // que es lo que de verdad le dobla el hambre. Ver `PELOTAZOS_PARA_FLACA`.
    const cobros = Math.max(1, Math.round(detalle.cobros ?? 1));
    const premios = Math.floor(cobros / RACHA_PELOTA);
    felicidad += cobros * FELICIDAD_POR_COBRO + premios * PREMIO_RACHA;
    limpieza -= cobros * 3;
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
 *
 * Lo que sí se puede hacer desde fuera, y sólo desde fuera, es hacerle daño
 * por los dos caminos que no son una barra: **la pelota**, que se le apunta
 * en `pelotazos` y acaba dejándola flaca, y **la manzana envenenada**, que le
 * pone el veneno en el cuerpo. Las dos las arregla su dueño dándole de comer;
 * ninguna la puede arreglar quien pasa por aquí.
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

  // Un cadáver no se cuida ni de visita. Lo que sí se puede —y es la gracia
  // de que la agonía se vea en el parque— es llegar a tiempo: mientras siga
  // viva, aunque esté a cero, un vecino la saca del pozo.
  if (estado.muerta || ayunosTotalesAhora(bruta, hoy) >= AYUNOS_MORTALES) return bruta;
  const cura = laCura(estado, accion, detalle);
  if (accion === 'alimentar' && estaLlena(estado) && !cura) return bruta;

  // Envenenarla dos veces no suma: el frasco que ya tiene dentro dura sus
  // veinticuatro horas y nada más. Se devuelve la de entrada tal cual para
  // que ni se escriba ni se cobren los ocho puntos.
  if (accion === 'envenenar' && estaEnvenenada(bruta, ahora)) return bruta;

  const efecto = efectoDe(estado, accion, detalle);
  const bocados = accion === 'alimentar' ? COSTE_RACION : 0;
  /* Los pelotazos de visita se apuntan: son lo que la deja flaca. */
  const cobros =
    accion === 'jugar' ? Math.max(1, Math.round(detalle.cobros ?? 1)) : 0;
  return {
    ...bruta,
    hambre: Math.max(efecto.hambre, estado.hambre),
    limpieza: Math.max(efecto.limpieza, estado.limpieza),
    felicidad: Math.max(efecto.felicidad, estado.felicidad),
    peso: cura && estaLlena(estado) ? estado.peso : efecto.peso,
    ...curada(bruta, ahora, suerte, cura, hoy),
    medida: ahora,
    ...(cobros ? { pelotazos: pelotazosTras(bruta, cobros) } : {}),
    ...(accion === 'envenenar' ? { veneno: ahora } : {}),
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
 * sube lo gastado. Ni las barras ni el día de la tuya cambian. Lo mismo vale
 * para la manzana envenenada, que cuesta ocho de una vez.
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
    ayunosTotales: 0,
    ultimoDia: hoy,
    racha: 1,
    etapa: 0,
  };
}

/* --------------------------------------------------------------- la muerte */

/** Lo que cuesta traerla de vuelta, en puntos de la despensa. */
export const COSTE_RESUCITAR = 20;

/**
 * Lo que cuesta cambiarla por otra tras la muerte.
 *
 * Mucho más caro que resucitarla, y a propósito: la vía barata para cambiar
 * de bicho es jubilar a una adulta, que es gratis y se gana cuidándola un
 * mes. Dejarla morir para estrenar otra no puede salir mejor que eso.
 */
export const COSTE_READOPTAR = 50;

/**
 * Las barras con las que arranca una vida, sea la primera o la segunda.
 *
 * Están aquí y no repetidas en tres sitios porque resucitar y re-adoptar
 * tienen que dejarla exactamente igual que `adoptar`, o acabarían
 * divergiendo.
 */
/**
 * Sin veneno y sin pelotazos encima.
 *
 * Lo que le hicieron a la anterior no se hereda: una mascota nueva no nace
 * envenenada ni en los huesos, ni aunque su dueño haya llegado aquí
 * precisamente por eso. Lo comparten las cinco puertas —morirse, resucitar,
 * re-adoptar, jubilar y el cambio por código—, así que va en un sitio.
 *
 * Los dos campos se ponen a cero **sólo si ya estaban**: ver `comoEstaba`.
 */
function sinAtaques(mascota: Mascota): Mascota {
  return {
    ...mascota,
    ...comoEstaba(mascota, 'pelotazos', 0),
    ...comoEstaba(mascota, 'veneno', 0),
  };
}

const RECIEN: Pick<Mascota, 'hambre' | 'limpieza' | 'felicidad' | 'salud' | 'peso'> = {
  hambre: 80,
  limpieza: 100,
  felicidad: 90,
  salud: 100,
  peso: PESO_NORMAL,
};

/**
 * Lo que una vida nueva borra. Lo comparten resucitar y re-adoptar.
 *
 * Pierde **todo** menos la despensa y la casa: tamaño, racha, ayunos y los
 * accesorios comprados. Es el precio de haberla dejado morir, y es lo que
 * hace que el castigo duela de verdad sin tocar los puntos, que no se tocan
 * nunca. Los muebles son del jugador, no del bicho, y pasan con `...muerta`.
 *
 * `desde` no se mueve: es de dónde cuelga la cuenta de la despensa, y
 * moverlo sería regalar o robar comida ganada.
 */
function vidaNueva(
  muerta: Mascota,
  ahora: number,
  hoy: string,
  coste: number
): Mascota {
  return {
    ...sinAtaques(muerta),
    ...RECIEN,
    medida: ahora,
    crecimiento: CACHORRO,
    etapa: 0,
    racha: 1,
    ayunos: 0,
    ayunosTotales: 0,
    cerrado: sumarDias(hoy, -1),
    gastado: muerta.gastado + coste,
    /* Apuntado como gasto de tienda: sale de la despensa sin ser comida. */
    comprado: { ...(muerta.comprado ?? {}), [hoy]: compradoEl(muerta, hoy) + coste },
    desbloqueados: [],
    accesorios: {},
    ultimoDia: hoy,
  };
}

/**
 * Traerla de vuelta: la misma de siempre, pero sin nada de lo que era.
 *
 * Conserva especie y nombre —es ella, no otra— y pierde el tamaño, la racha y
 * el armario entero. Cuesta más que empezar con otra justamente porque la
 * gente quiere a la suya: es el precio de no rendirse.
 */
export function resucitar(muerta: Mascota, ahora: number, hoy: string): Mascota {
  return vidaNueva(muerta, ahora, hoy, COSTE_RESUCITAR);
}

/** Pasar página: otra especie, otros colores, otro nombre, y la cuenta a cero. */
export function readoptar(
  muerta: Mascota,
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string,
  colores?: ColoresMascota | null
): Mascota {
  const suyos = normalizarColores(colores);
  const { colores: _viejos, ...base } = vidaNueva(muerta, ahora, hoy, COSTE_READOPTAR);
  return {
    ...base,
    ...(suyos ? { colores: suyos } : {}),
    coloresV: RONDA_COLORES,
    especie,
    nombre: nombre.trim().slice(0, LARGO_NOMBRE),
    adoptada: ahora,
  };
}

/**
 * Por qué no se puede resucitar o re-adoptar ahora, o null si sí se puede.
 *
 * Devuelve el motivo y no un sí/no por lo mismo que la ulti: un botón apagado
 * sin explicación es lo que hace que la gente pregunte por el grupo qué pasa.
 */
export function impedimentoParaRevivir(
  coste: number,
  despensa: number
): string | null {
  if (despensa >= coste) return null;
  const faltan = coste - despensa;
  return faltan === 1 ? 'Te falta 1 punto.' : `Te faltan ${faltan} puntos.`;
}

/* ----------------------------------------------------- jubilación y códigos */

/** Cuántas ha jubilado ya. Las de antes de los niveles, ninguna. */
export function jubiladasDe(mascota: Pick<Mascota, 'jubiladas'>): number {
  const n = mascota.jubiladas ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Los códigos ya canjeados aquí. */
export function codigosDe(mascota: Pick<Mascota, 'codigosUsados'>): string[] {
  return mascota.codigosUsados ?? [];
}

/** Cambios de mascota regalados que le quedan sin gastar. */
export function cambiosLibresDe(mascota: Pick<Mascota, 'cambioLibre'>): number {
  const n = mascota.cambioLibre ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Días que le faltan para poder jubilarse, redondeando hacia arriba.
 *
 * Cero quiere decir que ya lo es. Se redondea hacia arriba porque "le queda
 * 1 día" y que no la deje es peor que decir 1 cuando quedan dos horas.
 */
export function diasParaJubilar(mascota: Pick<Mascota, 'adoptada'>, ahora: number): number {
  const falta = mascota.adoptada + EDAD_JUBILACION - ahora;
  return falta <= 0 ? 0 : Math.ceil(falta / 86_400_000);
}

/** Si ya lleva el mes vivo que hace falta para jubilarla. */
export function puedeJubilarse(mascota: Pick<Mascota, 'adoptada'>, ahora: number): boolean {
  return diasParaJubilar(mascota, ahora) === 0;
}

/**
 * Por qué no se la puede jubilar ahora, o null si sí.
 *
 * Una muerta no se jubila: para eso están resucitarla o pagar los cincuenta.
 * Si se pudiera, dejarla morir sería el atajo barato para estrenar otra, que
 * es justo lo contrario de lo que se busca.
 */
export function impedimentoParaJubilar(
  mascota: Mascota,
  ahora: number,
  hoy: string,
  suerte?: Suerte
): string | null {
  if (estaMuerta(mascota, ahora, hoy, suerte)) return 'Ha muerto: no se puede jubilar.';
  const faltan = diasParaJubilar(mascota, ahora);
  if (faltan === 0) return null;
  return faltan === 1
    ? 'Le falta 1 día para poder jubilarse.'
    : `Le faltan ${faltan} días para poder jubilarse.`;
}

/**
 * Una vida nueva que no es un castigo.
 *
 * Lo que comparten jubilar y el cambio por código: la mascota se va y entra
 * otra de cachorro, pero **el armario y la casa se quedan**. Es la diferencia con morirse,
 * donde se pierde todo: aquí no has fallado, has cumplido.
 *
 * La despensa tampoco se toca —ni `gastado`, ni `desde`, ni `comido`—, que es
 * de la liga y no de la mascota.
 */
function relevo(
  vieja: Mascota,
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string,
  colores?: ColoresMascota | null
): Mascota {
  const suyos = normalizarColores(colores);
  const { colores: _viejos, ...base } = sinAtaques(vieja);
  return {
    ...base,
    ...RECIEN,
    ...(suyos ? { colores: suyos } : {}),
    coloresV: RONDA_COLORES,
    especie,
    nombre: nombre.trim().slice(0, LARGO_NOMBRE),
    adoptada: ahora,
    medida: ahora,
    crecimiento: CACHORRO,
    etapa: 0,
    racha: 1,
    ayunos: 0,
    ayunosTotales: 0,
    cerrado: sumarDias(hoy, -1),
    ultimoDia: hoy,
  };
}

/**
 * Jubilarla y quedarse con otra. Gratis, una vez al mes.
 *
 * Sube la cuenta de jubiladas, que es lo que desbloquea el nivel siguiente.
 * Que la especie elegida esté a su alcance lo comprueba quien llama: aquí no
 * se mira para no tener que importar `tiers.ts`, que ya importa de aquí.
 */
export function jubilar(
  vieja: Mascota,
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string,
  colores?: ColoresMascota | null
): Mascota {
  return {
    ...relevo(vieja, especie, nombre, ahora, hoy, colores),
    jubiladas: jubiladasDe(vieja) + 1,
  };
}

/**
 * Gastar un cambio regalado por un código.
 *
 * No sube `jubiladas`: el código deja estrenar mascota, no regala nivel. Y
 * sirve para cualquiera de las doce, que es justo lo que se compra con él.
 */
export function cambioPromocional(
  vieja: Mascota,
  especie: Especie,
  nombre: string,
  ahora: number,
  hoy: string,
  colores?: ColoresMascota | null
): Mascota {
  return {
    ...relevo(vieja, especie, nombre, ahora, hoy, colores),
    cambioLibre: cambiosLibresDe(vieja) - 1,
  };
}

/** Lo que pasa al escribir un código: la mascota con el vale, o el motivo. */
export type Canje =
  | { ok: true; mascota: Mascota }
  | { ok: false; motivo: 'no-existe' | 'ya-usado' };

/**
 * Canjear un código: apuntarlo y dejar un cambio a deber.
 *
 * No cambia la mascota todavía. El jugador elige especie, nombre y colores
 * después, con calma, desde la tienda: canjear y elegir en el mismo botón
 * acabaría con gente gastando el código sin querer.
 */
export function canjearCodigo(mascota: Mascota, texto: string): Canje {
  const codigo = normalizarCodigo(texto);
  if (!CODIGOS.includes(codigo)) return { ok: false, motivo: 'no-existe' };
  if (codigosDe(mascota).includes(codigo)) return { ok: false, motivo: 'ya-usado' };
  return {
    ok: true,
    mascota: {
      ...mascota,
      codigosUsados: [...codigosDe(mascota), codigo],
      cambioLibre: cambiosLibresDe(mascota) + 1,
    },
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
 *
 * `flaca` es la de los pelotazos (ver `estaFlaca`), que no es la báscula sino
 * lo que le han hecho: una mascota a la que media liga lleva una semana
 * tirándole la pelota tiene que **parecer** lo que es aunque el peso todavía
 * no se haya enterado del todo. En los huesos no la baja más —no hay tramo
 * por debajo— y a una gordita la deja flaca, que es justo la gracia de cebarla
 * y luego apalearla.
 */
export type Hechura = 'enclenque' | 'flaca' | 'normal' | 'gordita';

/** Por debajo de aquí ya no está flaca: está en los huesos. */
export const PESO_ENCLENQUE = 72;
export const PESO_FLACA = 88;
export const PESO_GORDITA = 115;

export function hechuraDe(peso: number, flaca = false): Hechura {
  if (peso < PESO_ENCLENQUE) return 'enclenque';
  if (peso < PESO_FLACA || flaca) return 'flaca';
  if (peso > PESO_GORDITA) return 'gordita';
  return 'normal';
}

/** Cuánta porquería lleva encima, de 0 a 1. */
export function suciedad(estado: Estado): number {
  if (estado.limpieza >= 60) return 0;
  return entre((60 - estado.limpieza) / 60, 0, 1);
}
