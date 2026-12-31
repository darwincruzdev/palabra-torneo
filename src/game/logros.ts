import { balasDeLaJornada, liderAlCierre, type BalaResuelta } from './balas';
import {
  clasificacion,
  liderDestacado,
  palmares,
  type Trofeo,
} from './clasificacion';
import { LONGITUD, MAX_INTENTOS } from './constantes';
import { indiceDia, sumarDias } from './fecha';
import { estaProtegido, reglasDelDia } from './reglas';
import {
  mesCerrado,
  mesDe,
  mesSiguiente,
  mesesConJuego,
  primerDiaDelMes,
  ultimoDiaDelMes,
} from './temporada';
import type {
  DiaTorneo,
  FilaClasificacion,
  ResultadoDia,
  Torneo,
} from '../tipos';

/**
 * Los logros de una liga y los sprays que desbloquean.
 *
 * Un spray es la pegatina que alguien pone junto a su cuadrícula del día. Se
 * gana cumpliendo logros **dentro de una liga**, y lo que se gana en una no
 * vale en otra: cada torneo lleva su propia colección.
 *
 * Nada de esto se guarda como "desbloqueado". Se deriva del historial de la
 * liga, igual que el palmarés y los trofeos: no hay un campo que alguien pueda
 * tocar para concederse un spray, y si una jornada vieja se corrige, lo que le
 * corresponde se corrige solo. En Firestore sólo se guarda el id del spray que
 * lleva puesto cada día, en `dias/{fecha}.sprays[uid]`.
 *
 * Que ese id le corresponda no lo puede comprobar el servidor: contar logros
 * pide el historial entero de la liga —cientos de documentos— y las reglas de
 * Firestore permiten diez lecturas por evaluación. Se comprueba aquí, al
 * pintarlo, y un spray que no le toque sencillamente no se pinta.
 *
 * **Los logros no se pierden al reiniciar la competición.** Lo desbloqueado en
 * una liga es suyo para siempre, así que todo esto se cuenta sobre el historial
 * completo y no desde `fechaInicio`, que es donde arrancan la tabla y el
 * palmarés que se ven en pantalla. Reiniciar sólo mueve esa fecha, no borra
 * jornadas, de modo que las copas de antes siguen pudiéndose derivar.
 *
 * El precio de esto conviene tenerlo claro: en una liga reiniciada, las copas
 * que cuentan aquí no son las que enseña la Tabla. Alguien puede llevar
 * "CAMPEÓN" con la tabla a cero. Es lo que significa que un logro sea para
 * siempre.
 */

/* --------------------------------------------------------------- catálogo */

export type Rareza =
  | 'comun'
  | 'raro'
  | 'epico'
  | 'legendario'
  /** Legendario con brillo animado. Sólo el campeón del mundo. */
  | 'legendarioVivo'
  /** Holográfico. Por encima de legendario, y sólo para los tres míticos. */
  | 'mitico';

export type Categoria =
  | 'basico'
  | 'constancia'
  | 'hazanas'
  | 'rivalidad'
  | 'copas'
  | 'secretos'
  | 'miticos';

/** Lo que lleva hecho alguien de un logro. */
export type Medida = {
  /** Cuánto lleva. Para los de una sola vez, 0 o 1. */
  hechos: number;
  /** Cuánto hace falta. */
  meta: number;
  desbloqueado: boolean;
  /**
   * El día en que se cumplió, sacado del historial. Null si todavía no.
   *
   * No se guarda en ninguna parte: es el día en que la cuenta llegó a la meta,
   * así que sale solo y sale bien también para quien ya lo tenía cumplido antes
   * del parche.
   */
  fecha: string | null;
};

export type Logro = {
  id: string;
  emoji: string;
  /** El texto de la pegatina. */
  texto: string;
  rareza: Rareza;
  categoria: Categoria;
  /** Sale como "???" hasta conseguirlo. */
  secreto?: true;
  /** Qué hay que hacer, en lenguaje normal. */
  descripcion: string;
  /** Lo que se enseña mientras sigue siendo secreto. */
  pista?: string;
  /**
   * Cuántas veces hay que cumplirlo para desbloquearlo. Por defecto, una.
   *
   * Son cuántas devuelve `cuando`, no el número que se enseña. En las rachas no
   * coinciden: "en llamas" se cumple **una vez**, el día que la racha llega a
   * siete, y lo que se enseña es 7.
   */
  veces?: number;
  /**
   * El número de la barra de progreso. Por defecto, `veces`.
   *
   * Sólo hay que ponerlo cuando el desbloqueo y lo que se enseña no son lo
   * mismo, que son las rachas y la dinastía.
   */
  meta?: number;
  /**
   * No se puede calcular hacia atrás porque el dato no existía: cuenta desde el
   * parche. Sirve para poder decirlo en pantalla en vez de que parezca un fallo.
   */
  desdeElParche?: true;
  /**
   * Los días en que ocurrió, de más antiguo a más nuevo.
   *
   * `hechos` es cuántos van y `fecha` es el día en que se llegó a la meta, así
   * que con esta sola función salen el desbloqueo, el progreso y la fecha.
   *
   * Los logros compuestos reciben además lo ya medido, y por eso van al final
   * del catálogo: `medirLogros` recorre la lista en orden.
   */
  cuando?(indice: IndiceLiga, uid: string, medido: Map<string, Medida>): string[];
  /**
   * El progreso que se enseña cuando aún no está, si contar días no sirve.
   *
   * Las rachas lo necesitan: llevar 23 seguidas no son 23 logros a medias, es un
   * 23 de 100. Sin esto, "centenario" enseñaría 0/100 hasta el día que cae.
   */
  progreso?(indice: IndiceLiga, uid: string): number;
};

/** Los tres míticos, que van aparte en casi todo. */
export const MITICOS = ['mesPerfecto', 'centenario', 'dinastia'] as const;

/**
 * Los logros que no se reinician nunca.
 *
 * Los tres míticos y el INMORTAL son la historia de la liga: lo que cuesta un
 * año entero no se borra porque cambie el calendario. Todo lo demás vuelve a
 * cero el 1 de enero y hay que ganárselo otra vez, igual que las copas.
 *
 * La pegatina numerada del primero tampoco se pierde, pero ésa no va por aquí:
 * sale de `primerosMiticos`, que mira la liga entera.
 */
export const PARA_SIEMPRE: readonly string[] = [...MITICOS, 'inmortal'];

/** ¿Es de los que no se reinician? */
export function esParaSiempre(logro: string): boolean {
  return PARA_SIEMPRE.includes(logro);
}

/**
 * Cuántos tienen que haber jugado para comparar una jornada.
 *
 * "Ser el único que acierta" o "tener el mejor resultado" no significan nada en
 * una jornada que jugaste tú solo: saldrían gratis. Con tres ya hay liga.
 */
export const MINIMO_PARA_COMPARAR = 3;

/* ------------------------------------------------------------- utilidades */

/** Las filas de una cuadrícula, con los dos grises unificados. */
function filasDelPatron(patron: string | undefined): string[] {
  return (patron ?? '')
    .split('\n')
    .map((fila) => fila.split('⬜').join('⬛'))
    .filter((fila) => fila.length > 0);
}

/**
 * La cuadrícula de alguien, lista para compararla con otra.
 *
 * Se normaliza porque el gris se ha escrito de dos maneras y dos partidas
 * idénticas no pueden dejar de serlo por el emoji que tocara ese día.
 */
function patronDe(resultado: ResultadoDia | undefined): string {
  return filasDelPatron(resultado?.patron).join('\n');
}

const TODO_GRIS = '⬛'.repeat(LONGITUD);

/** Los días en que mi resultado cumple algo. */
function diasDonde(
  indice: IndiceLiga,
  uid: string,
  cumple: (resultado: ResultadoDia, fecha: string) => boolean
): string[] {
  return indice.jugadas(uid).filter((fecha) => {
    const resultado = indice.resultado(fecha, uid);
    return !!resultado && cumple(resultado, fecha);
  });
}

/** Los días que jugó y acertó, que son los que cuentan para el centenario. */
function diasGanados(indice: IndiceLiga, uid: string): string[] {
  return diasDonde(indice, uid, (resultado) => resultado.acertada);
}

/**
 * Los días en que una racha de días seguidos llega a `largo`.
 *
 * Un hueco en el calendario la corta. Para las rachas de aciertos basta con
 * pasarle sólo los días ganados: el día que falló deja de estar en la lista y
 * por eso mismo rompe la cuenta.
 *
 * Esto no reutiliza `rachas` de estadísticas a propósito: aquélla cuenta días
 * con **acierto** sumando todos los torneos, y aquí se cuentan **jornadas
 * jugadas** de una sola liga.
 */
function diasConRacha(fechas: string[], largo: number): string[] {
  const hitos: string[] = [];
  let seguidas = 0;
  let previa: number | null = null;
  for (const fecha of fechas) {
    const dia = indiceDia(fecha);
    seguidas = previa !== null && dia === previa + 1 ? seguidas + 1 : 1;
    if (seguidas === largo) hitos.push(fecha);
    previa = dia;
  }
  return hitos;
}

/** La racha que lleva ahora mismo, contando hacia atrás desde hoy. */
function rachaHasta(fechas: string[], hoy: string): number {
  const dias = new Set(fechas.map(indiceDia));
  const ancla = dias.has(indiceDia(hoy)) ? indiceDia(hoy) : indiceDia(hoy) - 1;
  let seguidas = 0;
  for (let dia = ancla; dias.has(dia); dia -= 1) seguidas += 1;
  return seguidas;
}

/** La racha más larga que llegó a tener. */
function mejorRacha(fechas: string[]): number {
  let mejor = 0;
  let seguidas = 0;
  let previa: number | null = null;
  for (const fecha of fechas) {
    const dia = indiceDia(fecha);
    seguidas = previa !== null && dia === previa + 1 ? seguidas + 1 : 1;
    mejor = Math.max(mejor, seguidas);
    previa = dia;
  }
  return mejor;
}

/** Los meses en que se llevó copa, de más antiguo a más nuevo. */
function mesesConCopa(indice: IndiceLiga, uid: string): string[] {
  return indice.trofeos
    .filter((trofeo) => !trofeo.pendiente && trofeo.uids.includes(uid))
    .map((trofeo) => trofeo.mes)
    .sort();
}

/**
 * Quién publicó antes esa jornada.
 *
 * Null si a alguno le falta la marca de tiempo: sin ella no se puede decir que
 * otro fue el primero. Pasa con todo lo anterior al parche, y también si alguien
 * del grupo va con una versión vieja de la app.
 */
function primeroEnJugar(indice: IndiceLiga, fecha: string): string | null {
  const resultados = indice.resultadosDe(fecha);
  if (resultados.length === 0) return null;
  if (resultados.some((r) => typeof r.publicado !== 'number')) return null;
  return resultados.reduce((antes, r) =>
    (r.publicado as number) < (antes.publicado as number) ? r : antes
  ).uid;
}

/** El mayor de dos fechas ISO, que se comparan como texto. */
function masTarde(una: string, otra: string): string {
  return una > otra ? una : otra;
}

/* ---------------------------------------------------------- el catálogo */

/**
 * Los 39 sprays. Los tres primeros los tiene todo el mundo desde el principio;
 * los otros 36 hay que ganárselos.
 *
 * El orden importa: `medirLogros` recorre la lista tal cual, así que los dos
 * compuestos —coleccionista e inmortal— van al final, cuando lo que miran ya
 * está medido. Hay un test que lo vigila.
 */
export const LOGROS: readonly Logro[] = [
  /* ------------------------------------------------------------ básicos */
  {
    id: 'gg',
    emoji: '🤝',
    texto: 'GG',
    rareza: 'comun',
    categoria: 'basico',
    descripcion: 'Lo tienes desde el primer día.',
  },
  {
    id: 'ez',
    emoji: '😎',
    texto: 'EZ',
    rareza: 'comun',
    categoria: 'basico',
    descripcion: 'Lo tienes desde el primer día.',
  },
  {
    id: 'f',
    emoji: '🪦',
    texto: 'F',
    rareza: 'comun',
    categoria: 'basico',
    descripcion: 'Lo tienes desde el primer día.',
  },

  /* --------------------------------------------------------- constancia */
  {
    id: 'novato',
    emoji: '🐣',
    texto: 'RECIÉN LLEGADO',
    rareza: 'comun',
    categoria: 'constancia',
    descripcion: 'Juega tu primera jornada en esta liga.',
    cuando: (indice, uid) => indice.jugadas(uid).slice(0, 1),
  },
  {
    id: 'habitual',
    emoji: '☕',
    texto: 'DE LA CASA',
    rareza: 'comun',
    categoria: 'constancia',
    descripcion: 'Juega 30 jornadas en esta liga.',
    veces: 30,
    cuando: (indice, uid) => indice.jugadas(uid),
  },
  {
    id: 'veterano',
    emoji: '🎖️',
    texto: 'VETERANO',
    rareza: 'raro',
    categoria: 'constancia',
    descripcion: 'Juega 100 jornadas en esta liga.',
    veces: 100,
    cuando: (indice, uid) => indice.jugadas(uid),
  },
  {
    id: 'eterno',
    emoji: '🗿',
    texto: 'PARTE DEL MOBILIARIO',
    rareza: 'legendario',
    categoria: 'constancia',
    descripcion: 'Juega 365 jornadas en esta liga.',
    veces: 365,
    cuando: (indice, uid) => indice.jugadas(uid),
  },
  {
    id: 'racha7',
    emoji: '🔥',
    texto: 'EN LLAMAS',
    rareza: 'raro',
    categoria: 'constancia',
    descripcion: 'Juega 7 jornadas seguidas.',
    meta: 7,
    cuando: (indice, uid) => diasConRacha(indice.jugadas(uid), 7),
    progreso: (indice, uid) => rachaHasta(indice.jugadas(uid), indice.hoy),
  },
  {
    id: 'racha30',
    emoji: '🌋',
    texto: 'IMPARABLE',
    rareza: 'epico',
    categoria: 'constancia',
    descripcion: 'Juega 30 jornadas seguidas.',
    meta: 30,
    cuando: (indice, uid) => diasConRacha(indice.jugadas(uid), 30),
    progreso: (indice, uid) => rachaHasta(indice.jugadas(uid), indice.hoy),
  },
  {
    id: 'madrugador',
    emoji: '🌅',
    texto: 'EL PRIMERO',
    rareza: 'raro',
    categoria: 'constancia',
    descripcion: 'Sé el primero de la liga en jugar la jornada, 10 veces.',
    veces: 10,
    desdeElParche: true,
    cuando: (indice, uid) =>
      indice.jugadas(uid).filter((fecha) => primeroEnJugar(indice, fecha) === uid),
  },
  {
    id: 'buho',
    emoji: '🦉',
    texto: 'BÚHO',
    rareza: 'comun',
    categoria: 'constancia',
    descripcion: 'Juega 10 veces después de las 23:00.',
    veces: 10,
    desdeElParche: true,
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (resultado) => (resultado.hora ?? -1) >= 23),
  },
  {
    id: 'vuelta',
    emoji: '🔙',
    texto: 'HE VUELTO',
    rareza: 'comun',
    categoria: 'constancia',
    descripcion: 'Vuelve a jugar tras 7 días o más sin aparecer.',
    cuando: (indice, uid) => {
      const fechas = indice.jugadas(uid);
      // Siete días enteros sin jugar: entre una jornada y la siguiente hay ocho.
      return fechas.filter(
        (fecha, n) => n > 0 && indiceDia(fecha) - indiceDia(fechas[n - 1]) >= 8
      );
    },
  },

  /* ------------------------------------------------------------ hazañas */
  {
    id: 'primera',
    emoji: '🎯',
    texto: 'A LA PRIMERA',
    rareza: 'legendario',
    categoria: 'hazanas',
    descripcion: 'Acierta la palabra en un solo intento.',
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r) => r.acertada && r.intentos === 1),
  },
  {
    id: 'brujo',
    emoji: '🔮',
    texto: 'BRUJERÍA',
    rareza: 'epico',
    categoria: 'hazanas',
    descripcion: 'Acierta 3 veces en 2 intentos.',
    veces: 3,
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r) => r.acertada && r.intentos === 2),
  },
  {
    id: 'cerebrito',
    emoji: '🧠',
    texto: 'CEREBRITO',
    rareza: 'raro',
    categoria: 'hazanas',
    descripcion: 'Acierta 10 veces en 3 intentos o menos.',
    veces: 10,
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r) => r.acertada && r.intentos <= 3),
  },
  {
    id: 'infarto',
    emoji: '💓',
    texto: 'AL LÍMITE',
    rareza: 'raro',
    categoria: 'hazanas',
    descripcion: 'Acierta 10 veces en el sexto intento.',
    veces: 10,
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r) => r.acertada && r.intentos === MAX_INTENTOS),
  },
  {
    id: 'remontada',
    emoji: '📈',
    texto: 'DE CERO A CIEN',
    rareza: 'epico',
    categoria: 'hazanas',
    descripcion: 'Acierta en 4 intentos o menos con el primero todo en gris.',
    cuando: (indice, uid) =>
      diasDonde(
        indice,
        uid,
        (r) => r.acertada && r.intentos <= 4 && filasDelPatron(r.patron)[0] === TODO_GRIS
      ),
  },
  {
    id: 'unico',
    emoji: '🦄',
    texto: 'SOLO YO',
    rareza: 'epico',
    categoria: 'hazanas',
    descripcion: 'Sé el único de la liga que acierta una jornada.',
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r, fecha) => {
        if (!r.acertada) return false;
        const jornada = indice.resultadosDe(fecha);
        if (jornada.length < MINIMO_PARA_COMPARAR) return false;
        return jornada.every((otro) => otro.uid === uid || !otro.acertada);
      }),
  },
  {
    id: 'mejor',
    emoji: '👑',
    texto: 'EL MÁS LISTO',
    rareza: 'raro',
    categoria: 'hazanas',
    descripcion: 'Ten el mejor resultado de la jornada 10 veces.',
    veces: 10,
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r, fecha) => {
        const jornada = indice.resultadosDe(fecha);
        if (jornada.length < MINIMO_PARA_COMPARAR) return false;
        const tope = Math.max(...jornada.map((otro) => otro.puntos));
        // Una jornada que no acertó nadie no tiene mejor resultado.
        if (tope <= 0) return false;
        // Empatados cuenta para todos: es "tener el mejor", no "ser el único".
        return r.puntos === tope;
      }),
  },
  {
    id: 'fallos',
    emoji: '🪦',
    texto: 'COLECCIONISTA DE F',
    rareza: 'comun',
    categoria: 'hazanas',
    descripcion: 'Falla 10 palabras. Alguien tenía que hacerlo.',
    veces: 10,
    cuando: (indice, uid) => diasDonde(indice, uid, (r) => !r.acertada),
  },

  /* -------------------------------------------------- rivalidad y caos */
  {
    id: 'concha',
    emoji: '🐚',
    texto: 'SAQUEADOR',
    rareza: 'raro',
    categoria: 'rivalidad',
    descripcion: 'Lanza 5 conchas que le acierten al líder.',
    veces: 5,
    cuando: (indice, uid) =>
      indice.dias
        .filter((dia) =>
          indice
            .balas(dia.fecha)
            .some((bala) => bala.autor === uid && leDioDeVerdad(dia, bala))
        )
        .map((dia) => dia.fecha),
  },
  {
    id: 'conchaSufrida',
    emoji: '🤕',
    texto: 'SACO DE BOXEO',
    rareza: 'comun',
    categoria: 'rivalidad',
    descripcion: 'Cómete 5 conchas.',
    veces: 5,
    cuando: (indice, uid) =>
      indice.dias
        .filter(
          (dia) =>
            !estaProtegido(dia, uid) &&
            indice.balas(dia.fecha).some((bala) => bala.objetivo === uid)
        )
        .map((dia) => dia.fecha),
  },
  {
    id: 'ulti',
    emoji: '💥',
    texto: 'MI PALABRA, MIS REGLAS',
    rareza: 'raro',
    categoria: 'rivalidad',
    descripcion: 'Lanza tu primera ulti.',
    cuando: (indice, uid) =>
      indice.dias.filter((dia) => !!dia.ultis?.[uid]).map((dia) => dia.fecha),
  },
  {
    id: 'ultiCruel',
    emoji: '😈',
    texto: 'DICCIONARIO MALVADO',
    rareza: 'epico',
    categoria: 'rivalidad',
    descripcion: 'Lanza una ulti que no acierte nadie.',
    cuando: (indice, uid) =>
      indice.dias
        .filter((dia) => {
          if (!dia.ultis?.[uid]) return false;
          // Quien la lanza juega la palabra normal, así que no cuenta.
          const demas = indice.resultadosDe(dia.fecha).filter((r) => r.uid !== uid);
          return demas.length > 0 && demas.every((r) => !r.acertada);
        })
        .map((dia) => dia.fecha),
  },
  {
    id: 'penalizado',
    emoji: '🔨',
    texto: 'CON VIVIR Y TODO',
    rareza: 'epico',
    categoria: 'rivalidad',
    descripcion: 'Acierta 5 veces siendo líder, con palabra de penalización.',
    veces: 5,
    cuando: (indice, uid) =>
      diasDonde(
        indice,
        uid,
        (r, fecha) =>
          reglasDelDia(indice.torneo, fecha).penalizacionLider &&
          r.acertada &&
          indice.liderAntesDe(fecha) === uid
      ),
  },
  {
    id: 'lider',
    emoji: '🥇',
    texto: 'NO ME PILLÁIS',
    rareza: 'raro',
    categoria: 'rivalidad',
    descripcion: 'Acaba 10 jornadas como líder del mes.',
    veces: 10,
    cuando: (indice, uid) =>
      indice.dias
        .filter((dia) => indice.liderTrasCerrar(dia.fecha) === uid)
        .map((dia) => dia.fecha),
  },

  /* -------------------------------------------------------------- copas */
  {
    id: 'copa1',
    emoji: '🏆',
    texto: 'CAMPEÓN',
    rareza: 'raro',
    categoria: 'copas',
    descripcion: 'Gana 1 copa en esta liga.',
    cuando: (indice, uid) => mesesConCopa(indice, uid).map(ultimoDiaDelMes),
  },
  {
    id: 'copa3',
    emoji: '📜',
    texto: 'LEYENDA',
    rareza: 'epico',
    categoria: 'copas',
    descripcion: 'Gana 3 copas en esta liga.',
    veces: 3,
    cuando: (indice, uid) => mesesConCopa(indice, uid).map(ultimoDiaDelMes),
  },
  {
    id: 'copa5',
    emoji: '⚡',
    texto: 'AZOTE DEL DICCIONARIO',
    rareza: 'legendario',
    categoria: 'copas',
    descripcion: 'Gana 5 copas en esta liga.',
    veces: 5,
    cuando: (indice, uid) => mesesConCopa(indice, uid).map(ultimoDiaDelMes),
  },
  {
    id: 'copa7',
    emoji: '🌍',
    texto: 'CAMPEÓN DEL MUNDO',
    rareza: 'legendarioVivo',
    categoria: 'copas',
    descripcion: 'Gana 7 copas en esta liga.',
    veces: 7,
    cuando: (indice, uid) => mesesConCopa(indice, uid).map(ultimoDiaDelMes),
  },
  {
    id: 'desempate',
    emoji: '⚔️',
    texto: 'DUELO GANADO',
    rareza: 'epico',
    categoria: 'copas',
    descripcion: 'Gana una copa resolviendo un empate.',
    cuando: (indice, uid) =>
      indice.trofeos
        .filter(
          (trofeo) =>
            !trofeo.pendiente &&
            trofeo.uids.length === 1 &&
            trofeo.uids[0] === uid &&
            indice.torneo.desempates?.[trofeo.mes] === uid
        )
        .map((trofeo) => ultimoDiaDelMes(trofeo.mes))
        .sort(),
  },

  /* ----------------------------------------------------------- secretos */
  {
    id: 'telepatia',
    emoji: '🪞',
    texto: 'TELEPATÍA',
    rareza: 'epico',
    categoria: 'secretos',
    secreto: true,
    descripcion: 'Acaba con la misma cuadrícula exacta que otro jugador, el mismo día.',
    pista: 'A veces dos cabezas piensan igual…',
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r, fecha) => {
        const mia = patronDe(r);
        if (!mia) return false;
        return indice
          .resultadosDe(fecha)
          .some((otro) => otro.uid !== uid && patronDe(otro) === mia);
      }),
  },
  {
    id: 'dejavu',
    emoji: '🔁',
    texto: 'DÉJÀ VU',
    rareza: 'raro',
    categoria: 'secretos',
    secreto: true,
    descripcion: 'Acaba con la misma cuadrícula exacta que tú mismo el día anterior.',
    pista: 'Esto ya lo has vivido…',
    cuando: (indice, uid) =>
      diasDonde(indice, uid, (r, fecha) => {
        const mia = patronDe(r);
        if (!mia) return false;
        return patronDe(indice.resultado(sumarDias(fecha, -1), uid)) === mia;
      }),
  },
  {
    id: 'pi',
    emoji: '🥧',
    texto: '3,14',
    rareza: 'legendario',
    categoria: 'secretos',
    secreto: true,
    descripcion: 'Acierta en 3 intentos un día 14.',
    pista: 'Algo pasa los días 14…',
    cuando: (indice, uid) =>
      diasDonde(
        indice,
        uid,
        (r, fecha) => r.acertada && r.intentos === 3 && fecha.slice(8, 10) === '14'
      ),
  },

  /* ------------------------------------------------------------ míticos */
  {
    id: 'mesPerfecto',
    emoji: '💎',
    texto: 'MES PERFECTO',
    rareza: 'mitico',
    categoria: 'miticos',
    descripcion:
      'Acierta todas las jornadas de un mes natural en 3 intentos o menos, sin saltarte ninguna.',
    cuando: (indice, uid) => {
      const logrados: string[] = [];
      for (const mes of mesesConJuego(indice.dias, indice.torneo.fechaInicio)) {
        // El mes en curso no cuenta: todavía le quedan días por fallar.
        if (!mesCerrado(mes, indice.hoy)) continue;
        const desde = masTarde(primerDiaDelMes(mes), indice.torneo.fechaInicio);
        const hasta = ultimoDiaDelMes(mes);
        let perfecto = true;
        /**
         * Se recorre el calendario, no los documentos.
         *
         * Un día que no jugó nadie no deja documento, y es justo el día que
         * rompe un mes perfecto. Mirando sólo los documentos, saltarse una
         * jornada en la que nadie más jugó saldría gratis.
         */
        for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
          const resultado = indice.resultado(fecha, uid);
          if (!resultado || !resultado.acertada || resultado.intentos > 3) {
            perfecto = false;
            break;
          }
        }
        if (perfecto) logrados.push(hasta);
      }
      return logrados.sort();
    },
  },
  {
    id: 'centenario',
    emoji: '♾️',
    texto: 'CENTENARIO',
    rareza: 'mitico',
    categoria: 'miticos',
    descripcion: 'Juega y acierta 100 jornadas seguidas, sin un solo fallo ni día suelto.',
    meta: 100,
    cuando: (indice, uid) => diasConRacha(diasGanados(indice, uid), 100),
    progreso: (indice, uid) => rachaHasta(diasGanados(indice, uid), indice.hoy),
  },
  {
    id: 'dinastia',
    emoji: '👑',
    texto: 'DINASTÍA',
    rareza: 'mitico',
    categoria: 'miticos',
    descripcion: 'Gana la copa 3 meses seguidos, sin empates resueltos a mano.',
    meta: 3,
    cuando: (indice, uid) => mesesSeguidosConCopa(indice, uid, 3),
    progreso: (indice, uid) => rachaDeMeses(mesesLimpiosConCopa(indice, uid)),
  },

  /* --------------------------------------------------------- compuestos */
  /*
   * Van al final porque miran lo que ya se ha medido. Si se suben de sitio,
   * cuentan de menos y el test de orden se queja.
   */
  {
    id: 'coleccionista',
    emoji: '🧩',
    texto: 'COLECCIONISTA',
    rareza: 'legendario',
    categoria: 'secretos',
    secreto: true,
    descripcion: 'Desbloquea 20 sprays en esta liga.',
    pista: 'Hay quien los quiere todos…',
    veces: 20,
    cuando: (indice, uid, medido) => {
      // Los tres básicos no se desbloquean, se tienen: aquí no cuentan.
      const fechas: string[] = [];
      for (const logro of LOGROS) {
        if (logro.categoria === 'basico') continue;
        if (logro.id === 'coleccionista' || logro.id === 'inmortal') continue;
        const medida = medido.get(logro.id);
        if (medida?.desbloqueado && medida.fecha) fechas.push(medida.fecha);
      }
      fechas.sort();
      return fechas;
    },
  },
  {
    id: 'inmortal',
    emoji: '🌌',
    texto: 'INMORTAL',
    rareza: 'mitico',
    categoria: 'miticos',
    descripcion: 'Consigue los tres logros míticos de esta liga.',
    cuando: (_indice, _uid, medido) => {
      const fechas = MITICOS.map((id) => medido.get(id)?.fecha);
      if (fechas.some((fecha) => !fecha)) return [];
      return [(fechas as string[]).sort().pop() as string];
    },
  },
];

/** Una concha sólo "acierta" si cae en alguien y el escudo no la para. */
function leDioDeVerdad(dia: DiaTorneo, bala: BalaResuelta): boolean {
  return bala.objetivo !== null && !estaProtegido(dia, bala.objetivo);
}

/** Los meses con copa que no se decidieron a mano. */
function mesesLimpiosConCopa(indice: IndiceLiga, uid: string): string[] {
  return mesesConCopa(indice, uid).filter(
    (mes) => indice.torneo.desempates?.[mes] === undefined
  );
}

/** Los días en que se completan `largo` meses seguidos con copa. */
function mesesSeguidosConCopa(
  indice: IndiceLiga,
  uid: string,
  largo: number
): string[] {
  const hitos: string[] = [];
  let seguidos = 0;
  let previo: string | null = null;
  for (const mes of mesesLimpiosConCopa(indice, uid)) {
    seguidos = previo !== null && mesSiguiente(previo) === mes ? seguidos + 1 : 1;
    if (seguidos === largo) hitos.push(ultimoDiaDelMes(mes));
    previo = mes;
  }
  return hitos;
}

/** La tirada más larga de meses seguidos de una lista de meses. */
function rachaDeMeses(meses: string[]): number {
  let mejor = 0;
  let seguidos = 0;
  let previo: string | null = null;
  for (const mes of meses) {
    seguidos = previo !== null && mesSiguiente(previo) === mes ? seguidos + 1 : 1;
    mejor = Math.max(mejor, seguidos);
    previo = mes;
  }
  return mejor;
}

/** Busca un logro por su id. */
export function logroPorId(id: string | undefined | null): Logro | null {
  if (!id) return null;
  return LOGROS.find((logro) => logro.id === id) ?? null;
}

/* ----------------------------------------------------- índice de la liga */

/**
 * El historial de una liga, preparado para preguntarle cosas.
 *
 * Se construye una vez por liga y lo comparten los 39 logros de todos los
 * jugadores. Sin esto, cada logro recorrería el historial entero por cada
 * persona: 39 por 20 son 780 pasadas sobre cientos de documentos cada vez que
 * se abre la Tabla.
 *
 * Lo caro —quién lideraba cada jornada— se calcula sólo cuando se pregunta y se
 * guarda: las conchas y la penalización sólo preguntan por los días en que pasó
 * algo, no por los 365.
 */
export type IndiceLiga = {
  torneo: Torneo;
  hoy: string;
  /** Las jornadas de la liga, en orden y ya recortadas por `fechaInicio`. */
  dias: DiaTorneo[];
  miembros: string[];
  trofeos: Trofeo[];
  /** Las fechas en que jugó esa persona, en orden. */
  jugadas(uid: string): string[];
  resultado(fecha: string, uid: string): ResultadoDia | undefined;
  /** Todos los resultados de una jornada. */
  resultadosDe(fecha: string): ResultadoDia[];
  /** Quién lidera en solitario al **entrar** en esa jornada. */
  liderAntesDe(fecha: string): string | null;
  /** Quién lidera al **cerrarse** esa jornada. */
  liderTrasCerrar(fecha: string): string | null;
  /** Las conchas que caen en esa jornada, con su víctima ya resuelta. */
  balas(fecha: string): BalaResuelta[];
};

/**
 * El líder en solitario de una tabla.
 *
 * Es `liderDestacado`, con el caso de un solo jugador resuelto antes de
 * llamarla: esa función mira el segundo puesto sin comprobar que exista, y una
 * liga de una persona la haría reventar.
 */
function liderEnSolitario(filas: FilaClasificacion[]): string | null {
  if (filas.length === 0) return null;
  if (filas.length === 1) return filas[0].puntos > 0 ? filas[0].uid : null;
  return liderDestacado(filas);
}

export function indiceDeLiga(
  torneo: Torneo,
  historial: DiaTorneo[],
  hoy: string,
  desde?: string
): IndiceLiga {
  const dias = [...historial]
    .filter((d) => (desde ? d.fecha >= desde : true))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  /**
   * La liga entera, desde su primera jornada.
   *
   * Los logros no se pierden al reiniciar la competición: lo desbloqueado es
   * suyo para siempre. Por eso aquí dentro se mira el historial completo y no
   * desde `fechaInicio`, que es donde empiezan la tabla y el palmarés que se
   * ven en pantalla.
   *
   * Reiniciar no borra nada —sólo mueve `fechaInicio`—, así que las jornadas de
   * antes siguen guardadas y las copas de entonces se derivan igual que las
   * demás: basta con contarlas desde el principio.
   *
   * Es una copia del torneo con la frontera movida, no un cálculo nuevo: la
   * clasificación, el palmarés y las balas son los de siempre, preguntados por
   * un periodo más largo.
   *
   * Con `desde` se pregunta por un periodo más corto, que es lo que hace falta
   * para los logros de una temporada: los del año en curso cuentan desde el 1
   * de enero, y los que no se reinician nunca se miden con el índice entero.
   */
  const completa: Torneo = {
    ...torneo,
    fechaInicio: dias[0]?.fecha ?? torneo.fechaInicio,
  };

  const porFecha = new Map(dias.map((dia) => [dia.fecha, dia]));
  const jugadasPorUid = new Map<string, string[]>();
  const resultadosPorFecha = new Map<string, ResultadoDia[]>();

  for (const dia of dias) {
    const resultados = Object.entries(dia.resultados ?? {}).map(([uid, r]) => ({
      ...r,
      uid,
    }));
    resultadosPorFecha.set(dia.fecha, resultados);
    for (const resultado of resultados) {
      const suyas = jugadasPorUid.get(resultado.uid) ?? [];
      suyas.push(dia.fecha);
      jugadasPorUid.set(resultado.uid, suyas);
    }
  }

  const antes = new Map<string, string | null>();
  const tras = new Map<string, string | null>();
  const balasPorFecha = new Map<string, BalaResuelta[]>();

  const indice: IndiceLiga = {
    torneo: completa,
    hoy,
    dias,
    miembros: torneo.miembros ?? [],
    trofeos: palmares(completa, dias, hoy),
    jugadas: (uid) => jugadasPorUid.get(uid) ?? [],
    resultado: (fecha, uid) => resultadosPorFecha.get(fecha)?.find((r) => r.uid === uid),
    resultadosDe: (fecha) => resultadosPorFecha.get(fecha) ?? [],
    liderAntesDe: (fecha) => {
      if (!antes.has(fecha)) {
        antes.set(
          fecha,
          liderEnSolitario(
            clasificacion(completa, dias, { mes: mesDe(fecha), hasta: fecha, hoy: fecha })
          )
        );
      }
      return antes.get(fecha) ?? null;
    },
    liderTrasCerrar: (fecha) => {
      if (!tras.has(fecha)) tras.set(fecha, liderAlCierre(completa, dias, fecha));
      return tras.get(fecha) ?? null;
    },
    balas: (fecha) => {
      if (!balasPorFecha.has(fecha)) {
        balasPorFecha.set(fecha, balasDeLaJornada(porFecha.get(fecha), completa, dias));
      }
      return balasPorFecha.get(fecha) ?? [];
    },
  };

  return indice;
}

/* ------------------------------------------------------------- medición */

/** Lo que lleva hecho alguien de cada logro de la liga. */
export function medirLogros(indice: IndiceLiga, uid: string): Map<string, Medida> {
  const medido = new Map<string, Medida>();

  for (const logro of LOGROS) {
    const veces = logro.veces ?? 1;
    const meta = logro.meta ?? veces;

    // Los básicos no tienen nada que cumplir: se tienen y ya está.
    if (!logro.cuando) {
      medido.set(logro.id, { hechos: meta, meta, desbloqueado: true, fecha: null });
      continue;
    }

    const cuando = logro.cuando(indice, uid, medido);
    const desbloqueado = cuando.length >= veces;
    const hechos = desbloqueado
      ? meta
      : logro.progreso?.(indice, uid) ?? cuando.length;

    medido.set(logro.id, {
      hechos: Math.min(hechos, meta),
      meta,
      desbloqueado,
      // El día en que la cuenta llegó a la meta, no el último que lo cumplió.
      fecha: desbloqueado ? cuando[veces - 1] ?? null : null,
    });
  }

  return medido;
}

/** Lo de todos los miembros de la liga, de una sola pasada por el historial. */
/**
 * Lo medido de esta temporada, con lo que no se reinicia traído de siempre.
 *
 * `deLaTemporada` sale del índice cortado por el 1 de enero y `deSiempre` del
 * índice entero. Los míticos y el INMORTAL se quedan con lo de siempre; el
 * resto, con lo de la temporada.
 */
export function medirTemporada(
  deLaTemporada: Map<string, Medida>,
  deSiempre: Map<string, Medida>
): Map<string, Medida> {
  const medido = new Map(deLaTemporada);
  for (const logro of PARA_SIEMPRE) {
    const suyo = deSiempre.get(logro);
    if (suyo) medido.set(logro, suyo);
  }
  return medido;
}

/** Lo mismo, para toda la liga. */
export function medirLigaTemporada(
  deLaTemporada: Map<string, Map<string, Medida>>,
  deSiempre: Map<string, Map<string, Medida>>
): Map<string, Map<string, Medida>> {
  const porJugador = new Map<string, Map<string, Medida>>();
  const todos = new Set([...deLaTemporada.keys(), ...deSiempre.keys()]);
  for (const uid of todos) {
    porJugador.set(
      uid,
      medirTemporada(deLaTemporada.get(uid) ?? new Map(), deSiempre.get(uid) ?? new Map())
    );
  }
  return porJugador;
}

export function medirLiga(indice: IndiceLiga): Map<string, Map<string, Medida>> {
  return new Map(indice.miembros.map((uid) => [uid, medirLogros(indice, uid)]));
}

/** Los sprays que tiene desbloqueados, en el orden del catálogo. */
export function spraysDe(medido: Map<string, Medida>): string[] {
  return LOGROS.filter((logro) => medido.get(logro.id)?.desbloqueado).map((l) => l.id);
}

/**
 * El spray que de verdad se le pinta.
 *
 * Null si no lleva ninguno o si lleva uno que no le corresponde. Es la única
 * defensa que hay, y por eso está en el camino de pintar y no en el de guardar:
 * en `dias/{fecha}.sprays[uid]` puede haber cualquier cosa, porque cada cual
 * escribe su propia casilla y el servidor no puede contar logros.
 */
export function sprayValido(
  medido: Map<string, Medida>,
  elegido: string | undefined | null
): Logro | null {
  const logro = logroPorId(elegido);
  if (!logro) return null;
  return medido.get(logro.id)?.desbloqueado ? logro : null;
}

/** Cuántos lleva de cuántos, para la barra de arriba. */
export function resumenDeLogros(medido: Map<string, Medida>): {
  hechos: number;
  total: number;
  ultimo: { logro: Logro; fecha: string } | null;
} {
  const conLogro = LOGROS.filter((logro) => logro.categoria !== 'basico');
  const hechos = conLogro.filter((logro) => medido.get(logro.id)?.desbloqueado);

  let ultimo: { logro: Logro; fecha: string } | null = null;
  for (const logro of hechos) {
    const fecha = medido.get(logro.id)?.fecha;
    if (!fecha) continue;
    if (!ultimo || fecha > ultimo.fecha) ultimo = { logro, fecha };
  }

  return { hechos: hechos.length, total: conLogro.length, ultimo };
}

/**
 * Los que faltan, del más cerca al más lejos.
 *
 * Se ordena por la fracción y no por lo que falta en bruto: 9 de 10 está más
 * cerca que 20 de 30, aunque falte lo mismo. Los secretos van al final: enseñar
 * "casi tienes el ???" sería contarlo a medias.
 */
export function pendientesPorCercania(medido: Map<string, Medida>): Logro[] {
  return LOGROS.filter(
    (logro) => logro.categoria !== 'basico' && !medido.get(logro.id)?.desbloqueado
  ).sort((a, b) => {
    if (!!a.secreto !== !!b.secreto) return a.secreto ? 1 : -1;
    const unaMedida = medido.get(a.id);
    const otraMedida = medido.get(b.id);
    const una = unaMedida ? unaMedida.hechos / unaMedida.meta : 0;
    const otra = otraMedida ? otraMedida.hechos / otraMedida.meta : 0;
    return otra - una;
  });
}

/**
 * Los logros de otro jugador, tal y como se le enseñan a uno.
 *
 * Sólo los conseguidos. Ni los pendientes ni los secretos sin conseguir: lo que
 * le falta a alguien es asunto suyo, y un secreto deja de serlo en cuanto se ve
 * en la lista de otro.
 */
export function logrosVisiblesDe(medido: Map<string, Medida>): Logro[] {
  return LOGROS.filter(
    (logro) => logro.categoria !== 'basico' && medido.get(logro.id)?.desbloqueado
  );
}

/* --------------------------------------------------------- salón de la fama */

export type PrimerMitico = {
  logro: string;
  /** Quién lo consiguió primero. Más de uno si empataron y no hay hora. */
  uids: string[];
  fecha: string;
};

/**
 * Quién fue el primero de la liga en cada mítico.
 *
 * El #1 es único por liga: quien lo consiga después se lleva la versión normal.
 * Si dos lo cumplieron el mismo día, decide quién terminó antes la jornada; y
 * si de ese día no hay hora —todo lo anterior al parche—, se comparte, que es
 * preferible a inventarse un orden.
 */
export function primerosMiticos(
  indice: IndiceLiga,
  porJugador: Map<string, Map<string, Medida>>
): PrimerMitico[] {
  const primeros: PrimerMitico[] = [];

  for (const id of MITICOS) {
    const logrados: { uid: string; fecha: string }[] = [];
    for (const [uid, medido] of porJugador) {
      const fecha = medido.get(id)?.fecha;
      if (fecha) logrados.push({ uid, fecha });
    }
    if (logrados.length === 0) continue;

    const primera = logrados.map((l) => l.fecha).sort()[0];
    const empatados = logrados.filter((l) => l.fecha === primera);

    if (empatados.length === 1) {
      primeros.push({ logro: id, uids: [empatados[0].uid], fecha: primera });
      continue;
    }

    const horas = empatados.map((l) => ({
      uid: l.uid,
      publicado: indice.resultado(primera, l.uid)?.publicado,
    }));
    if (horas.some((h) => typeof h.publicado !== 'number')) {
      primeros.push({ logro: id, uids: empatados.map((l) => l.uid), fecha: primera });
      continue;
    }

    const antes = horas.reduce((mejor, h) =>
      (h.publicado as number) < (mejor.publicado as number) ? h : mejor
    );
    primeros.push({ logro: id, uids: [antes.uid], fecha: primera });
  }

  return primeros;
}

/** ¿Lleva este jugador la versión numerada de ese mítico? */
export function tieneElPrimero(
  primeros: PrimerMitico[],
  logro: string,
  uid: string
): boolean {
  return primeros.some((p) => p.logro === logro && p.uids.includes(uid));
}

/* --------------------------------------------------------------- avisos */

/**
 * Lo que ha desbloqueado y todavía no se le ha contado.
 *
 * Al lanzar el parche, `avisados` viene vacío y aquí sale de una vez todo lo que
 * ya tenía ganado: ése es el pop-up único del estreno. A partir de ahí sólo sale
 * lo nuevo, y un logro que no desbloquea nada no saca ningún aviso porque
 * sencillamente no aparece en esta lista.
 *
 * Se apunta por id y no por un contador como las copas: los logros no van en
 * fila, se consiguen en cualquier orden.
 */
export function logrosSinAvisar(
  medido: Map<string, Medida>,
  avisados: readonly string[],
  temporada?: string
): Logro[] {
  const ya = new Set(avisados);
  return LOGROS.filter(
    (logro) =>
      logro.categoria !== 'basico' &&
      medido.get(logro.id)?.desbloqueado &&
      !ya.has(claveDeAviso(logro.id, temporada))
  );
}

/**
 * Cómo se apunta un logro ya avisado.
 *
 * Lo que se reinicia se apunta con la temporada delante, para que al volver a
 * ganarlo en enero vuelva a salir el pop-up: es un logro nuevo, aunque se
 * llame igual. Los que no se reinician se apuntan a secas y no vuelven a
 * avisar nunca. Sin temporada —las pruebas y lo de antes del parche— se apunta
 * todo a secas, que es como estaba.
 */
export function claveDeAviso(logro: string, temporada?: string): string {
  if (!temporada || esParaSiempre(logro)) return logro;
  return `${temporada}:${logro}`;
}

/**
 * La lista de avisados después de enseñarle el pop-up.
 *
 * Nunca quita nada. Un logro puede dejar de cumplirse —una copa que se decide al
 * revés, una jornada corregida—, y si esto se encogiera con ello volvería a
 * avisar de lo mismo al recuperarlo.
 */
export function avisadosTrasVer(
  avisados: readonly string[],
  medido: Map<string, Medida>,
  temporada?: string
): string[] {
  const ya = new Set(avisados);
  for (const logro of logrosSinAvisar(medido, avisados, temporada)) {
    ya.add(claveDeAviso(logro.id, temporada));
  }
  return [...ya].sort();
}

/** Un mítico que ha conseguido otro y del que hay que avisar a la liga. */
export type AvisoMitico = {
  logro: string;
  uid: string;
  fecha: string;
};

/** Cómo se apunta un mítico ajeno ya avisado. */
export function claveDeMitico(uid: string, logro: string): string {
  return `${uid}:${logro}`;
}

/**
 * Los míticos de los demás que esta persona todavía no ha visto.
 *
 * Los míticos avisan a toda la liga, no sólo a quien los consigue. Lo propio se
 * cuenta por el otro camino, así que aquí no sale: nadie necesita que le avisen
 * de lo suyo dos veces.
 */
export function miticosSinAvisar(
  porJugador: Map<string, Map<string, Medida>>,
  avisados: readonly string[],
  yo: string
): AvisoMitico[] {
  const ya = new Set(avisados);
  const nuevos: AvisoMitico[] = [];
  for (const [uid, medido] of porJugador) {
    if (uid === yo) continue;
    for (const logro of MITICOS) {
      const fecha = medido.get(logro)?.fecha;
      if (!fecha) continue;
      if (ya.has(claveDeMitico(uid, logro))) continue;
      nuevos.push({ logro, uid, fecha });
    }
  }
  return nuevos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* ------------------------------------------------------------- pegatina */

/**
 * Cuánto se gira la pegatina de alguien ese día, de -8 a 8 grados.
 *
 * Sale de su uid y la fecha, así que es fija: no cambia cada vez que se pinta la
 * pantalla, no hace falta guardarla, y dos personas el mismo día no llevan el
 * mismo ángulo.
 */
export function giroDelSpray(uid: string, fecha: string): number {
  let suma = 7;
  for (const caracter of `${uid}:${fecha}`) {
    suma = (suma * 31 + (caracter.codePointAt(0) ?? 0)) % 100000;
  }
  return (suma % 17) - 8;
}
