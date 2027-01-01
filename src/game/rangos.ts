import {
  AVATARES_ESPECIALES,
  AVATAR_POR_DEFECTO,
  type Avatar,
  type AvatarEspecial,
} from './avatares';
import { PRIMERA_TEMPORADA } from './temporada';

/**
 * Lo que se gana con las copas: avatares y títulos.
 *
 * Nada de esto se guarda como "desbloqueado". Se deriva de cuántas copas
 * lleva, igual que el palmarés se deriva del historial: no hay un campo que
 * alguien pueda poner a mano para concederse un título, y si una jornada vieja
 * se corrige, lo que le corresponde se corrige solo.
 *
 * En Firestore sólo se guarda lo **elegido**: un avatar y un título. Que le
 * corresponda o no se comprueba aquí al pintarlo, porque el servidor no puede:
 * contar copas pide todos los días de todos sus torneos —cientos de
 * documentos— y las reglas de Firestore permiten diez lecturas por evaluación.
 * No es que se haya preferido validarlo en el cliente: es que no cabe en el
 * servidor.
 */

/** Las copas se cuentan sumando todos los torneos, no uno. */
export type Titulo = {
  id: string;
  nombre: string;
  copas: number;
  /**
   * El año ganado, si es un título de campeón.
   *
   * Los de campeón no van por copas: se ganan quedando primero del año en una
   * liga y no se pierden nunca, ni cuando el palmarés vuelve a cero en enero.
   */
  campeon?: string;
};

/**
 * Los títulos, de menos a más.
 *
 * El de siete no tiene techo a propósito: es el último, y quien llegue ahí
 * sigue sumando copas sin que le cambie nada. Por eso la novena copa no saca
 * ningún aviso — no hay nada nuevo que contar.
 */
export const TITULOS: readonly Titulo[] = [
  { id: 'leyenda', nombre: 'Leyenda del Tablero', copas: 3 },
  { id: 'senor', nombre: 'Señor de las Cinco Letras', copas: 4 },
  { id: 'azote', nombre: 'Azote del Diccionario', copas: 5 },
  { id: 'emperador', nombre: 'Emperador del Torneo', copas: 6 },
  { id: 'indiscutible', nombre: 'Indiscutible Campeón del Mundo', copas: 7 },
] as const;

/* ------------------------------------------------------- campeón del año */

/** Cómo se llama el título de un año ganado: `campeon2026`. */
export function idDeCampeon(ano: string): string {
  return `campeon${ano}`;
}

/** El título de campeón de un año. */
export function tituloDeCampeon(ano: string): Titulo {
  return { id: idDeCampeon(ano), nombre: `Campeón ${ano}`, copas: 0, campeon: ano };
}

/** El año de un título de campeón, o null si no lo es. */
export function anoDeCampeon(id: string | undefined | null): string | null {
  if (!id) return null;
  const encaja = /^campeon(\d{4})$/.exec(id);
  return encaja ? encaja[1] : null;
}

/** Las copas del título más alto: a partir de ahí ya no se desbloquea nada. */
export const COPAS_MAXIMAS = TITULOS[TITULOS.length - 1].copas;

/** El marco que rodea al avatar junto al nombre, si le toca alguno. */
export type Marco = 'aura' | 'oro' | null;

/**
 * De tres copas sale el aura; de siete, el marco dorado, que no tiene nadie
 * más. Van por copas y no por el avatar elegido: es un rango, no un adorno que
 * se pueda escoger, y por eso se ve aunque lleve puesto el avatar corriente.
 */
export function marcoDe(copas: number): Marco {
  if (copas >= 7) return 'oro';
  if (copas >= 3) return 'aura';
  return null;
}

/**
 * El marco que se le pinta a **otro**, a partir del título que lleva.
 *
 * De las copas de los demás no se sabe nada: salen de torneos en los que uno
 * puede no estar, y las reglas no dejan leer un torneo ajeno. Pero el título y
 * el marco salen de lo mismo, así que el título ya dice por dónde va: con
 * "Leyenda del Tablero" tiene tres copas lo menos, y con el último, siete.
 *
 * Para uno mismo se usa `marcoDe`, que cuenta de verdad.
 */
export function marcoDeTitulo(id: string | undefined | null): Marco {
  const titulo = tituloPorId(id);
  if (!titulo) return null;
  // Ganar un año es lo más alto que hay: marco de oro, cuente las copas que
  // cuente quien lo lleva.
  if (titulo.campeon) return 'oro';
  return marcoDe(titulo.copas);
}

/** Los avatares especiales que ya ha ganado. */
export function avataresDesbloqueados(copas: number): AvatarEspecial[] {
  return AVATARES_ESPECIALES.filter((a) => copas >= a.copas);
}

/** ¿Le corresponde este avatar especial? */
export function puedeLlevarEspecial(copas: number, indice: number | undefined): boolean {
  if (indice === undefined) return true;
  const especial = AVATARES_ESPECIALES[indice];
  return !!especial && copas >= especial.copas;
}

/**
 * Los títulos que ya ha ganado, de menos a más, con los de campeón al final.
 *
 * Los años van los últimos porque son lo más alto: ganar 2026 no se pierde ni
 * se supera con copas.
 */
export function titulosDesbloqueados(copas: number, campeonatos: string[] = []): Titulo[] {
  return [
    ...TITULOS.filter((t) => copas >= t.copas),
    ...[...campeonatos].sort().map(tituloDeCampeon),
  ];
}

/**
 * El título que lleva si no ha elegido otro: siempre el más alto.
 *
 * Cada uno sustituye al anterior por defecto, que es lo que la gente espera al
 * subir de rango. Quedarse con uno de los viejos es una decisión suya, y por
 * eso hay que elegirlo a mano.
 */
export function tituloPorDefecto(copas: number, campeonatos: string[] = []): Titulo | null {
  const suyos = titulosDesbloqueados(copas, campeonatos);
  return suyos.length > 0 ? suyos[suyos.length - 1] : null;
}

/**
 * Cuánto manda un título frente a otro.
 *
 * Sirve para no pisar el título que alguien ya tiene con uno más flojo. Pasa
 * al propagar a las ligas: el título sale de las copas de **todas** sus ligas,
 * y mientras alguna no tenga el historial cargado el cálculo se queda corto.
 * Comparando antes, lo que se escribe sólo sube.
 *
 * Los de campeón mandan sobre cualquiera de copas, y entre ellos gana el año
 * más reciente: es el mismo orden que usa `tituloPorDefecto`.
 */
export function pesoDeTitulo(titulo: Titulo | null | undefined): number {
  if (!titulo) return -1;
  const ano = anoDeCampeon(titulo.id);
  return ano ? 10000 + Number(ano) : titulo.copas;
}

/** ¿El primero manda más que el segundo? */
export function mandaMasQue(
  titulo: Titulo | null | undefined,
  que: Titulo | null | undefined
): boolean {
  return pesoDeTitulo(titulo) > pesoDeTitulo(que);
}

/** ¿Le corresponde este título? */
export function puedeLlevarTitulo(
  copas: number,
  id: string | undefined,
  campeonatos: string[] = []
): boolean {
  if (!id) return true;
  return titulosDesbloqueados(copas, campeonatos).some((t) => t.id === id);
}

/**
 * Busca un título por su id, mire quien lo mire.
 *
 * Los de campeón no están en la lista: hay uno por año y se fabrican al
 * vuelo. Así el título de 2027 funciona sin tocar nada el 1 de enero.
 */
export function tituloPorId(id: string | undefined | null): Titulo | null {
  if (!id) return null;
  const ano = anoDeCampeon(id);
  if (ano) return tituloDeCampeon(ano);
  return TITULOS.find((t) => t.id === id) ?? null;
}

/* ------------------------------------------------------------ al pintarlo */

export type Eleccion = {
  avatar: Avatar;
  /** El id del título elegido. Sin él se usa el que toque por defecto. */
  titulo?: string | null;
};

export type EleccionValida = {
  avatar: Avatar;
  titulo: Titulo | null;
};

/**
 * Lo que de verdad se le pinta a alguien, con sus copas en la mano.
 *
 * Es la defensa de la que hablaba arriba, y la única que hay: lo que llegue de
 * Firestore puede ser cualquier cosa, porque cada cual escribe su propio
 * documento. Si lleva puesto un avatar o un título que no le corresponde, se
 * cae a lo normal — el avatar corriente que lleva debajo, y sin título.
 *
 * Se cae sólo lo que sobra, no las dos cosas: a quien le corresponde el título
 * pero se ha puesto un avatar que no, se le respeta el título. Son dos premios
 * distintos y no hay razón para quitarle el que sí ganó.
 */
export function eleccionValida(
  copas: number,
  elegido: Eleccion,
  campeonatos: string[] = [],
  copasDeAntes = 0
): EleccionValida {
  // Lo que ya se lleva puesto se conserva aunque la temporada haya vuelto a
  // cero: `copasDeAntes` son las copas de su mejor temporada cerrada, y sólo
  // sirven para seguir llevando lo de entonces. Para desbloquear algo nuevo
  // cuentan únicamente las de esta temporada, que son `copas`.
  const heredadas = Math.max(copas, copasDeAntes);

  const avatar: Avatar = puedeLlevarEspecial(heredadas, elegido.avatar.especial)
    ? elegido.avatar
    : { color: elegido.avatar.color, patron: elegido.avatar.patron };

  const pedido = tituloPorId(elegido.titulo);
  const titulo =
    pedido && puedeLlevarTitulo(heredadas, pedido.id, campeonatos)
      ? pedido
      : tituloPorDefecto(copas, campeonatos);

  return { avatar, titulo };
}

/** Lo mismo, para cuando ni siquiera hay perfil que mirar. */
export const ELECCION_POR_DEFECTO: EleccionValida = {
  avatar: AVATAR_POR_DEFECTO,
  titulo: null,
};

/* ------------------------------------------------------- cuándo fiarse */

/**
 * ¿Se puede dar por bueno el recuento de copas?
 *
 * El `every` sobre la lista de torneos es cierto cuando la lista está vacía, y
 * al arrancar lo está siempre: aún no ha contestado Firestore. Sin
 * `torneosCargados`, la app daba por fiable un recuento de cero durante el
 * primer instante de cada arranque, y con eso llegó a escribir perfiles que
 * sólo tenían `{copas: 0}` a gente que todavía no tenía perfil.
 *
 * Quien de verdad no tiene torneos también sale fiable: lo que hace falta es
 * que la lista haya contestado, no que traiga algo.
 */
export function copasSonFiables(datos: {
  hayUsuario: boolean;
  torneosCargados: boolean;
  torneoIds: string[];
  /** Los torneos cuyo historial ya está resumido. */
  conHistorial: string[];
}): boolean {
  if (!datos.hayUsuario || !datos.torneosCargados) return false;
  return datos.torneoIds.every((id) => datos.conHistorial.includes(id));
}

/**
 * ¿Toca apuntar las copas en el perfil?
 *
 * `perfilGuardado` es lo que impide crear un documento de usuario que sólo
 * tenga las copas. Es una caché de algo que ya existe, no un sitio donde
 * empezar: un documento nacido así no trae nombre ni `configurado`, y la app
 * lo lee como "esta persona no ha pasado por la bienvenida".
 */
export function hayQueApuntarCopas(datos: {
  fiables: boolean;
  perfilGuardado: boolean;
  copas: number;
  apuntadas: number | null;
}): boolean {
  return datos.fiables && datos.perfilGuardado && datos.copas !== datos.apuntadas;
}

/* --------------------------------------------------------------- avisos */

export type Desbloqueo = {
  copas: number;
  /** Qué se gana al llegar ahí, ya escrito para enseñarlo. */
  avatares: AvatarEspecial[];
  titulo: Titulo | null;
  marco: Marco;
};

/**
 * Qué se ha desbloqueado al pasar de unas copas a otras.
 *
 * `antes` es hasta dónde se le avisó ya, no las copas que tenía: así el aviso
 * del lanzamiento —cuando no se le ha avisado de nada— le cuenta de una vez
 * todo lo que lleva ganado, y a partir de ahí sólo lo nuevo.
 *
 * Vacío significa que no hay nada que contar y no sale ningún aviso. Es lo que
 * pasa al ganar la octava copa: ya lo tenía todo.
 */
export function desbloqueosEntre(antes: number, ahora: number): Desbloqueo[] {
  const desbloqueos: Desbloqueo[] = [];
  for (let copas = antes + 1; copas <= ahora; copas++) {
    const avatares = AVATARES_ESPECIALES.filter((a) => a.copas === copas);
    const titulo = TITULOS.find((t) => t.copas === copas) ?? null;
    const marco = marcoDe(copas) !== marcoDe(copas - 1) ? marcoDe(copas) : null;
    if (avatares.length === 0 && !titulo && !marco) continue;
    desbloqueos.push({ copas, avatares, titulo, marco });
  }
  return desbloqueos;
}

/**
 * Hasta dónde hay que dar por avisado a alguien.
 *
 * Nunca baja. Las copas pueden bajar —un mes empatado que se decide al revés,
 * una jornada corregida—, y si esto bajara con ellas volvería a avisar de lo
 * mismo al recuperarlas.
 */
export function avisadasTrasVer(antes: number, copas: number): number {
  return Math.max(antes, copas);
}

/**
 * Hasta dónde dar por avisado al empezar a mirar, según la temporada.
 *
 * La marca no baja nunca dentro de una temporada, pero el 1 de enero las copas
 * vuelven a cero y hay que volver a avisar de lo que se reconquiste: con la
 * marca del año pasado, quien llegó a siete copas no vería un solo aviso en
 * todo el año nuevo. Con la temporada apuntada al lado se sabe cuándo la marca
 * ya no vale.
 */
export function avisadasDeLaTemporada(
  apuntadas: number | null,
  temporadaApuntada: string | null | undefined,
  temporada: string
): number {
  if (!temporadaApuntada) {
    // Antes de que existiera la temporada no había reinicio: lo apuntado es de
    // la primera, y en cualquier otra no cuenta.
    return temporada === PRIMERA_TEMPORADA ? (apuntadas ?? 0) : 0;
  }
  return temporadaApuntada === temporada ? (apuntadas ?? 0) : 0;
}
