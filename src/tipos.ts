import type { Marca } from './game/evaluar';
import type { Avatar } from './game/avatares';

export type { Marca, Avatar };

/** Cómo se ve un jugador para los demás: nombre, avatar y título. */
export type Perfil = {
  uid: string;
  nombre: string;
  avatar: Avatar;
  /**
   * El id del título que lleva puesto, de `TITULOS`.
   *
   * Opcional: los perfiles de antes de las copas no lo traen, y quien no haya
   * ganado ninguna no tiene ninguno. Que le corresponda se comprueba al
   * pintarlo, no al guardarlo.
   */
  titulo?: string | null;
};

/** Resultado de un jugador en una jornada de un torneo. */
export type ResultadoDia = {
  uid: string;
  nombre: string;
  avatar: Avatar;
  /** Intentos usados (1..6). Si no acertó, 6. */
  intentos: number;
  acertada: boolean;
  puntos: number;
  /** Cuadrícula de emojis, para enseñarla sin destripar la palabra. */
  patron: string;
  /**
   * Cuándo se publicó, en milisegundos y **con la hora del servidor**.
   *
   * Es la única marca de tiempo del juego y por eso no la pone el móvil: la
   * regla de Firestore exige que valga exactamente `request.time`, así que
   * adelantar el reloj del teléfono no sirve de nada. Con ella se sabe quién
   * terminó antes una jornada, que es lo que decide "el primero" y el #1 de los
   * logros míticos.
   *
   * Opcional: las jornadas anteriores al parche no la traen, y lo que dependa
   * de ella empieza a contar desde ahí.
   */
  publicado?: number;
  /**
   * La hora local de quien jugó, de 0 a 23.
   *
   * Ésta sí la pone el móvil, porque el servidor va en UTC y aquí somos UTC+1 o
   * UTC+2 según el mes: la hora de verdad sólo la sabe el aparato. Se puede
   * falsear cambiando el reloj, y se asume: lo único que se gana con eso es un
   * spray común.
   *
   * Opcional, por lo mismo que `publicado`.
   */
  hora?: number;
};

/**
 * Una blueshell lanzada. Quién la tira va en la clave del mapa que la contiene.
 *
 * Vive en el documento de la jornada a la que golpea, no en la del día en que
 * se lanzó: así quien la recibe la encuentra donde va a jugar, sin tener que
 * rebuscar en la jornada anterior.
 */
export type Blueshell = {
  /**
   * A quién se le tiró, sólo en las balas viejas.
   *
   * Hasta el parche del cierre de jornada la víctima se elegía al disparar y se
   * guardaba aquí. Ahora no se guarda: se mira quién terminó primero la jornada
   * en que se lanzó. Las que lo traigan se respetan tal cual, que sus partidas
   * ya se jugaron así.
   */
  objetivo?: string;
  /** La palabra que se le obliga a poner, ya normalizada. */
  palabra: string;
  /** Día en que se disparó, que es el que decide contra qué tabla se resuelve. */
  lanzada: string;
  /** Mes de ese día. Se guarda escrito para que el dato se explique solo. */
  mes?: string;
};

/** Documento torneos/{id}/dias/{fecha} */
export type DiaTorneo = {
  fecha: string;
  resultados: Record<string, ResultadoDia>;
  /** uid del que dispara -> lo que disparó. Una por persona y jornada. */
  blueshells?: Record<string, Blueshell>;
  /** uid -> gastó aquí su protección, que anula todas las de esa jornada. */
  protecciones?: Record<string, true>;
  /** uid del que la gasta -> la palabra que le pone al resto ese día. */
  ultis?: Record<string, Ulti>;
  /**
   * uid -> el id del spray que lleva puesto ese día.
   *
   * Va en su propio mapa y no dentro del resultado a propósito. El resultado se
   * escribe una vez y no se toca más —es lo que impide repetir la jornada desde
   * otro aparato hasta que salga bien—, y el spray tiene que poder cambiarse
   * mientras dure el día. Aquí se cambia las veces que haga falta sin rozar la
   * puntuación.
   *
   * Que el jugador tenga ese spray desbloqueado no lo puede comprobar el
   * servidor: haría falta recorrer el historial entero de la liga. Se comprueba
   * al pintarlo, igual que los títulos.
   */
  sprays?: Record<string, string>;
};

/**
 * La ulti: la palabra que alguien le pone al resto del torneo por un día.
 *
 * Quien la gasta juega la palabra normal de la jornada; los demás, la que haya
 * elegido. Una al mes y se acabó.
 */
export type Ulti = {
  /** La palabra impuesta, ya normalizada. */
  palabra: string;
  /** Día en que se gastó, que es el que decide de qué mes se descuenta. */
  lanzada: string;
};

/**
 * Las normas de la casa. Cada torneo enciende las que quiera: no todos los
 * grupos juegan con penalización al líder ni con blueshells.
 */
export type ReglasTorneo = {
  /** El líder en solitario abre la jornada con una de las cinco palabras. */
  penalizacionLider: boolean;
  /** Se puede disparar al primero para imponerle una palabra. */
  blueshells: boolean;
  /** Saltarse una jornada cerrada resta un punto. */
  faltaPorNoJugar: boolean;
  /**
   * Qué pasa cuando un mes acaba en empate absoluto.
   *
   * Apagado, el trofeo se comparte. Encendido, el mes queda pendiente hasta que
   * el fundador diga quién lo gana: sirve para resolverlo como quieran —un
   * duelo, a suertes— sin que la app tenga que opinar.
   */
  desempateManual: boolean;
  /**
   * Prohíbe abrir la jornada con una palabra de cuatro vocales.
   *
   * Sólo afecta al primer intento: del segundo en adelante valen todas, entre
   * otras cosas porque alguna de ellas puede ser la solución del día.
   */
  sinVocalesAlAbrir: boolean;
  /**
   * Una vez al mes, alguien puede elegir la palabra que jugará el resto.
   *
   * Quien la gasta se queda con la palabra normal de ese día, así que no sabe
   * nada que los demás no sepan de la suya: elige el problema ajeno, no el
   * propio.
   */
  ulti: boolean;
  /**
   * A quien va último en solitario se le chiva una letra de la palabra.
   *
   * Es una mano al que se está descolgando, no un premio: en cuanto deja de ir
   * último solo, se le acaba.
   */
  ayudaAlUltimo: boolean;
};

/**
 * Una palabra impuesta en un intento concreto de la jornada.
 *
 * Es el único lenguaje que entiende el tablero: no sabe si viene de ir primero
 * o de que le hayan disparado, sólo que en el intento N sólo valen estas
 * palabras.
 */
export type Obligacion = {
  /** Intento al que se aplica. 0 es el primero. */
  indice: number;
  /** Palabras admitidas. La penalización acepta cinco; una blueshell, una. */
  palabras: string[];
  motivo: 'lider' | 'blueshell';
  /** Quién la impuso, para poder decir de quién es la bala. */
  autor?: string;
};

/**
 * Documento torneos/{id}. Sólo lo pueden leer sus miembros: contiene la
 * semilla, y quien la tenga puede calcular la palabra de cualquier día.
 */
export type Torneo = {
  id: string;
  nombre: string;
  /** Código de invitación de 6 caracteres. */
  codigo: string;
  /** Determina qué palabra le toca a este torneo cada día. */
  semilla: string;
  propietario: string;
  miembros: string[];
  /** uid -> cómo se ve ese jugador dentro de este torneo. */
  perfiles: Record<string, { nombre: string; avatar: Avatar; titulo?: string | null }>;
  /**
   * Las normas de la casa. Opcional: los torneos creados antes de que
   * existieran no lo traen y se quedan con las de siempre.
   */
  reglas?: ReglasTorneo;
  /**
   * Día desde el que rigen -> las normas nuevas.
   *
   * `reglas` son las de salida y no se tocan: cada cambio se apunta aquí con el
   * día en que empieza, que siempre es el siguiente. Así cada jornada se cuenta
   * con las normas con que se jugó.
   */
  cambiosReglas?: Record<string, ReglasTorneo>;
  /**
   * mes -> quién ganó el desempate, cuando el torneo lo resuelve a mano.
   *
   * Sólo se hace caso si ese uid está entre los que empataron de verdad. No es
   * una puerta para repartir trofeos a dedo: sólo para elegir entre iguales.
   */
  desempates?: Record<string, string>;
  /**
   * año -> quién gana el campeonato, cuando el año acaba en empate absoluto.
   *
   * Sólo se hace caso si ese uid está entre los que empataron de verdad, igual
   * que con `desempates`. No es una puerta para repartir títulos a dedo: sólo
   * para elegir entre iguales cuando el duelo se juega fuera del juego.
   */
  campeones?: Record<string, string>;
  /** Las jornadas anteriores a esta fecha no puntúan. */
  fechaInicio: string;
  creado: number;
};

/**
 * Documento codigos/{codigo}. Lo puede leer cualquiera con sesión, porque hace
 * falta para resolver una invitación. Por eso aquí no va la semilla.
 */
export type Invitacion = {
  codigo: string;
  torneoId: string;
  nombre: string;
};

/**
 * Cómo quedó un mes ya cerrado.
 *
 * Es lo que sustituye al día a día de los meses pasados: un mes terminado no va
 * a cambiar nunca, así que no tiene sentido arrastrar sus treinta documentos en
 * la memoria de cada móvil sólo para volver a sumar lo mismo.
 */
export type ResumenMes = {
  mes: string;
  /** La tabla final de ese mes, ya ordenada. */
  filas: FilaClasificacion[];
  /**
   * Quién se llevó el trofeo. Si el mes quedó pendiente de desempate, son los
   * que empataron, y `pendiente` lo distingue.
   */
  ganadores: string[];
  /**
   * El resto del podio. Opcionales porque los resúmenes de antes del podio no
   * los traen y un mes pendiente de desempate todavía no reparte nada.
   */
  plata?: string[];
  bronce?: string[];
  pendiente?: boolean;
  /** Jornadas que llegaron a jugarse, para poder decirlo. */
  jornadas: number;
};

/**
 * Una partida terminada, para las estadísticas personales.
 *
 * Vive en dos sitios a la vez: en el móvil que la jugó y, si era de torneo, en
 * la jornada del servidor. Por eso el tipo es compartido.
 */
export type PartidaHecha = Pick<
  ResultadoDia,
  'intentos' | 'acertada' | 'puntos' | 'patron'
> & { fecha: string; torneoId: string };

export type FilaClasificacion = {
  uid: string;
  nombre: string;
  avatar: Avatar;
  /** El título que lleva puesto, tal y como lo guardó. Puede no tocarle. */
  titulo?: string | null;
  puntos: number;
  jugadas: number;
  /** Jornadas cerradas que se saltó, desde la primera que jugó. */
  faltas: number;
  aciertos: number;
  intentosTotales: number;
  mediaIntentos: number | null;
};

/**
 * Partida guardada en el móvil. Hay una por torneo y día: cada torneo tiene su
 * propia palabra, así que se juega una partida en cada uno.
 */
export type PartidaLocal = {
  /** Id del torneo, o 'libre' cuando se juega sin competir. */
  torneoId: string;
  fecha: string;
  intentos: string[];
  estado: 'jugando' | 'ganada' | 'perdida';
  /** Si estaba obligado a abrir con una de las palabras de penalización. */
  penalizado: boolean;
  /**
   * Las palabras impuestas de la jornada, congeladas al empezar.
   *
   * Se guardan en la partida y no se recalculan en cada dibujado a propósito:
   * si alguien dispara con la partida ya empezada, la obligación no puede
   * aparecer de golpe a mitad de camino.
   */
  obligaciones?: Obligacion[];
  /**
   * Si esta partida se juega con la norma de no abrir con cuatro vocales.
   *
   * Se congela al empezar, igual que las palabras impuestas: cambiar la norma a
   * media partida no puede invalidar un intento ya escrito.
   */
  sinVocalesAlAbrir?: boolean;
  /** La letra que se le chiva por ir último, si le toca ayuda. */
  pista?: string | null;
  /** Si ya se envió el resultado al torneo. */
  enviado: boolean;
};

/* ------------------------------------------------------------------ duelos */

/** Cómo se ve un jugador dentro de un duelo. */
export type JugadorDuelo = {
  uid: string;
  nombre: string;
  avatar: Avatar;
};

/** Lo que va haciendo un jugador, sin letras: sólo colores y puntos. */
export type ProgresoDuelo = {
  /**
   * Una entrada por palabra. Cada intento son cinco caracteres de código
   * (c/p/a), concatenados. Nunca viajan las letras del rival.
   */
  rejilla: string[];
  /**
   * Qué palabras ha cerrado, por acierto, por agotar los seis intentos o por
   * quedarse sin los treinta segundos. Se guarda aparte de la rejilla porque una
   * palabra cortada por tiempo no se distingue de una a medias.
   */
  cerradas: boolean[];
  /**
   * Las palabras escritas, una entrada por palabra del duelo, con los intentos
   * pegados uno detrás de otro ("saltocrean" son dos intentos).
   *
   * Va en una sola cadena y no en una lista de listas porque Firestore no
   * admite arrays anidados. Como todas las palabras miden cinco letras, se
   * trocea sin ambigüedad.
   *
   * Sólo se enseñan a quien ya ha cerrado esa palabra, en la pantalla de espera:
   * ver cómo se pelea el otro es media gracia del duelo, y a esas alturas ya no
   * le destripa nada a quien mira.
   */
  letras: string[];
  puntos: number;
};

/**
 * Documento duelos/{id}.
 *
 * Sólo lo leen los dos participantes: lleva la semilla, y con ella se pueden
 * calcular las diez palabras.
 */
export type Duelo = {
  id: string;
  codigo: string;
  semilla: string;
  creado: number;
  estado: 'esperando' | 'jugando' | 'terminado';
  retador: JugadorDuelo;
  rival: JugadorDuelo | null;
  /**
   * Duelo de cola: cualquiera puede entrar sin código.
   *
   * Es lo que convierte el propio documento del duelo en la sala de espera, sin
   * necesidad de una colección aparte: quien busca rival lista los que están
   * abiertos y sin rival, y se mete en el más antiguo.
   */
  abierto?: boolean;
  /** Id del duelo de revancha, cuando alguno de los dos la propone. */
  revancha?: string;
  /** Para las reglas de seguridad: quién puede leer y escribir. */
  jugadores: string[];
  progreso: Record<string, ProgresoDuelo>;
  /** uid -> la última carita que ha tirado. No afecta al resultado. */
  pullas?: Record<string, Pullazo>;
};

/**
 * La última pulla que ha tirado un jugador.
 *
 * `en` es la hora del móvil de quien la envía, y sólo sirve para distinguir una
 * pulla de la siguiente: mandar dos veces la misma carita tiene que notarse. No
 * se compara con el reloj de quien la recibe, que puede ir descuadrado.
 */
export type Pullazo = {
  emoji: string;
  en: number;
};

/** Documento codigosDuelo/{codigo}: resuelve una invitación sin dar la semilla. */
export type InvitacionDuelo = {
  codigo: string;
  dueloId: string;
  retador: string;
};

/** Torneo en el que se está jugando ahora mismo. */
export type TorneoActivo =
  | { tipo: 'libre'; id: 'libre'; nombre: string; semilla: undefined }
  | { tipo: 'torneo'; id: string; nombre: string; semilla: string; torneo: Torneo };

/* ------------------------------------------------------------------ arcade */

/** Lo que dio una palabra dentro de una ronda de arcade. */
export type ResultadoPalabra = {
  /** Intentos gastados en ella, acertara o no. */
  intentos: number;
  acertada: boolean;
  /** Segundos desde que apareció hasta que se resolvió. */
  segundos?: number;
  /** El multiplicador de tiempo que se aplicó. */
  multiplicador?: number;
  /** Puntos ya redondeados de esta palabra. */
  puntos?: number;
};

/**
 * La mejor ronda de arcade de alguien.
 *
 * Vive en su documento de usuario, que cualquiera con sesión puede leer: es lo
 * que permite mirar la marca de otro desde la clasificación sin abrir nada
 * nuevo ni dar permiso de más.
 *
 * `baremo` distingue las marcas nuevas de las viejas: las de antes no lo
 * traen, y su `puntos` no se puede comparar con el total de ahora.
 */
export type RecordArcade = {
  puntos: number;
  segundos: number;
  /** Cuántas de las cinco acertó. */
  acertadas: number;
  /** Intentos gastados en toda la ronda. */
  intentos: number;
  /** Día en que la hizo. */
  fecha: string;
  /** 2 = baremo con multiplicador por palabra. Ausente = el anterior. */
  baremo?: number;
  /** Total ya sumado, en el baremo nuevo. */
  total?: number;
  /** El desglose de cada palabra, para el resumen. */
  palabras?: ResultadoPalabra[];
};

/**
 * Lo que lleva puesto una mascota, tal y como se guarda en Firestore: un id
 * por ranura, o null si esa ranura va vacía. Se lee siempre a través de
 * `normalizarAccesorios` (src/game/accesorios.ts), que descarta lo que no
 * conozca esta versión de la app.
 */
export type AccesoriosGuardados = {
  cabeza?: string | null;
  ojos?: string | null;
  cuello?: string | null;
  espalda?: string | null;
};

/**
 * Lo que hay puesto en la casa de una mascota: un id por ranura, o null. Se
 * lee siempre a través de `normalizarCasa` (src/game/casa.ts).
 */
export type CasaGuardada = {
  fondo?: string | null;
  alfombra?: string | null;
  cama?: string | null;
  cuenco?: string | null;
  adorno?: string | null;
};
