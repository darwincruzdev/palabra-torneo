import { MAX_INTENTOS } from './constantes';
import { generarSemilla } from './semilla';
import type { RecordArcade, ResultadoPalabra } from '../tipos';

/** Cuántas palabras seguidas se juegan de una tirada. */
export const PALABRAS_POR_RONDA = 5;

/**
 * Puntos de arcade según el intento en que se acierta.
 *
 * Distintos de los del torneo a propósito: aquí no hay tabla que defender, y
 * el reloj multiplica, así que hace falta una escala propia.
 */
export const PUNTOS_POR_INTENTO_ARCADE = [10, 8, 6, 4, 3, 2] as const;

/** El baremo nuevo. Las marcas sin este número son del anterior y no se comparan. */
export const BAREMO_ACTUAL = 2;

/** Instantes, en segundos, donde cambia la pendiente del multiplicador. */
export const HITOS_TIEMPO = [
  { segundos: 0, multiplicador: 5 },
  { segundos: 60, multiplicador: 2 },
  { segundos: 180, multiplicador: 1.5 },
  { segundos: 300, multiplicador: 1 },
] as const;

/** A partir de aquí el reloj ya no recorta: queda en ×1. */
export const SEGUNDOS_SUELO = 300;

/**
 * El multiplicador de una palabra, según lo que se tardó en resolverla.
 *
 * Baja en línea recta entre los hitos: 0 s ×5, 60 s ×2, 180 s ×1,5, 300 s ×1.
 * Pasados 300 s se queda en ×1. El tiempo es el de esa palabra, no el de la
 * ronda: cada una arranca cuando aparece.
 */
export function multiplicadorDeTiempo(segundos: number): number {
  const t = Math.max(0, segundos);
  if (t >= SEGUNDOS_SUELO) return 1;
  for (let i = 0; i < HITOS_TIEMPO.length - 1; i += 1) {
    const a = HITOS_TIEMPO[i];
    const b = HITOS_TIEMPO[i + 1];
    if (t <= b.segundos) {
      const avance = (t - a.segundos) / (b.segundos - a.segundos);
      return a.multiplicador + (b.multiplicador - a.multiplicador) * avance;
    }
  }
  return 1;
}

/** Puntos base de una palabra, sin el reloj. */
export function puntosBaseDe(intentos: number, acertada: boolean): number {
  if (!acertada) return 0;
  if (intentos < 1 || intentos > MAX_INTENTOS) return 0;
  return PUNTOS_POR_INTENTO_ARCADE[intentos - 1];
}

/**
 * Lo que vale una palabra: base × multiplicador, redondeado a entero.
 *
 * El redondeo es por palabra y no al final, para que el desglose sume
 * exactamente lo que se enseña.
 */
export function puntosDePalabra(
  intentos: number,
  acertada: boolean,
  segundos: number
): number {
  return Math.round(puntosBaseDe(intentos, acertada) * multiplicadorDeTiempo(segundos));
}

/** Cierra una palabra con su tiempo y deja el resultado listo para sumar. */
export function resultadoDePalabra(
  intentos: number,
  acertada: boolean,
  milisegundos: number
): ResultadoPalabra {
  const segundos = Math.max(0, milisegundos / 1000);
  const multiplicador = multiplicadorDeTiempo(segundos);
  return {
    intentos,
    acertada,
    segundos,
    multiplicador,
    puntos: puntosDePalabra(intentos, acertada, segundos),
  };
}

/** El techo: cinco a la primera, cada una en el acto. */
export const TOTAL_MAXIMO =
  PALABRAS_POR_RONDA * Math.round(PUNTOS_POR_INTENTO_ARCADE[0] * HITOS_TIEMPO[0].multiplicador);

/**
 * Una semilla nueva para cada ronda.
 *
 * Sin ella el arcade repetiría siempre las mismas cinco palabras y dejaría de
 * ser un juego al segundo intento: bastaría con aprendérselas.
 */
export function semillaDeRonda(): string {
  return generarSemilla();
}

/** Los puntos de la ronda, ya con el reloj de cada palabra dentro. */
export function puntosDeRonda(resultados: ResultadoPalabra[]): number {
  return resultados.reduce((suma, r) => suma + (r.puntos ?? puntosDePalabra(r.intentos, r.acertada, r.segundos ?? 0)), 0);
}

/** Intentos gastados en total, fallos incluidos. */
export function intentosDeRonda(resultados: ResultadoPalabra[]): number {
  return resultados.reduce((suma, r) => suma + r.intentos, 0);
}

/** Cuántas de las cinco cayeron. */
export function acertadasDeRonda(resultados: ResultadoPalabra[]): number {
  return resultados.filter((r) => r.acertada).length;
}

/** Si esta marca se midió con el baremo nuevo. */
export function esBaremoActual(marca: RecordArcade | null | undefined): boolean {
  return marca?.baremo === BAREMO_ACTUAL;
}

/**
 * La puntuación comparable de una marca.
 *
 * Las del baremo viejo se siguen pudiendo leer —no se borra nada—, pero su
 * número no entra en la misma carrera: se calculaba con otra fórmula.
 */
export function totalDe(marca: RecordArcade): number {
  if (esBaremoActual(marca)) {
    if (typeof marca.total === 'number' && isFinite(marca.total)) return marca.total;
    if (marca.palabras?.length) return puntosDeRonda(marca.palabras);
    return marca.puntos;
  }
  return marca.puntos;
}

/**
 * La marca que deja una ronda terminada.
 *
 * El tiempo total se guarda en segundos enteros: es lo que se enseña. El de
 * cada palabra va con decimales, que es lo que usa el multiplicador.
 */
export function marcaDeRonda(
  resultados: ResultadoPalabra[],
  milisegundos: number,
  fecha: string
): RecordArcade {
  const total = puntosDeRonda(resultados);
  return {
    puntos: total,
    total,
    segundos: Math.max(1, Math.round(milisegundos / 1000)),
    acertadas: acertadasDeRonda(resultados),
    intentos: intentosDeRonda(resultados),
    fecha,
    baremo: BAREMO_ACTUAL,
    palabras: resultados,
  };
}

/**
 * ¿La marca nueva vale más que la que había?
 *
 * Una marca del baremo viejo no compite: la primera ronda nueva abre otra
 * carrera, y la anterior se conserva aparte.
 */
export function esMejor(nueva: RecordArcade, previa: RecordArcade | null): boolean {
  if (!previa) return true;
  if (esBaremoActual(nueva) && !esBaremoActual(previa)) return true;
  if (!esBaremoActual(nueva) && esBaremoActual(previa)) return false;
  const a = totalDe(nueva);
  const b = totalDe(previa);
  if (a !== b) return a > b;
  if (nueva.acertadas !== previa.acertadas) return nueva.acertadas > previa.acertadas;
  return nueva.segundos < previa.segundos;
}

/**
 * Segundos en reloj: 45", 1:05, 12:30.
 *
 * Por debajo del minuto se enseñan los segundos a secas, que es como lo dice
 * todo el mundo — "lo he hecho en cuarenta segundos", no "en cero cero cuarenta".
 */
export function reloj(segundos: number): string {
  const enteros = Math.max(0, Math.floor(segundos));
  if (enteros < 60) return `${enteros}"`;
  const minutos = Math.floor(enteros / 60);
  const resto = enteros % 60;
  return `${minutos}:${String(resto).padStart(2, '0')}`;
}

/** El multiplicador, con coma decimal: ×3,5. */
export function textoMultiplicador(multiplicador: number): string {
  const redondo = Math.round(multiplicador * 100) / 100;
  const texto = Number.isInteger(redondo) ? String(redondo) : String(redondo).replace('.', ',');
  return `×${texto}`;
}

/**
 * Lo que se le dice a alguien al terminar, según lo que haya hecho.
 *
 * No es adorno: una ronda de arcade no tiene clasificación ni rival, así que
 * el único contrario es la marca propia y hay que nombrarla.
 */
export function comentarioDeRonda(marca: RecordArcade, previa: RecordArcade | null): string {
  if (!previa || !esBaremoActual(previa)) return 'Primera marca. A partir de aquí, a superarla.';

  const ahora = totalDe(marca);
  const antes = totalDe(previa);
  if (ahora > antes) {
    return `Récord: ${ahora - antes} puntos más que tu mejor ronda.`;
  }
  if (ahora === antes) return 'Clavas tu récord, pero no lo superas.';
  return `Te faltan ${antes - ahora} puntos para tu récord.`;
}

/** El máximo de intentos que puede gastar una ronda entera. */
export const INTENTOS_MAXIMOS = PALABRAS_POR_RONDA * MAX_INTENTOS;

/* ----------------------------------------------------------- por meses */

/**
 * El mes al que pertenece una marca: el día en que se hizo.
 *
 * Una ronda cuenta para el mes en que se jugó, no para aquel en que se mira.
 */
export function mesDeMarca(marca: RecordArcade): string {
  return marca.fecha.slice(0, 7);
}

/**
 * La marca que se queda con el mes, o null si no hay nada que apuntar.
 *
 * Es una carrera aparte de la de siempre: una ronda puede ser la mejor de
 * enero sin acercarse al récord del año, y entonces hay que guardarla igual
 * porque es la que puntúa en el ladder de ese mes. Por eso no vale con mirar
 * `esMejor` contra el récord: hay que mirarla contra la del mes.
 *
 * Las del baremo viejo no entran. No es que se desprecien: es que su número
 * salía de otra fórmula y ponerlas en la misma tabla sería comparar peras con
 * manzanas. Siguen guardadas en `arcadeAnterior`, como hasta ahora.
 */
export function mejorDelMes(
  nueva: RecordArcade,
  previa: RecordArcade | null
): RecordArcade | null {
  if (!esBaremoActual(nueva)) return null;
  if (previa && esBaremoActual(previa) && !esMejor(nueva, previa)) return null;
  return nueva;
}
