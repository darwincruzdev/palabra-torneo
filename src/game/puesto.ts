import type { FilaClasificacion } from '../tipos';
import type { Mascota, Suerte } from './mascotas';
import { hash32 } from './semilla';

/**
 * La mascota refleja cómo le va a su dueño en la tabla del mes de su liga.
 *
 * Arriba brilla y lo celebra; abajo se ensucia antes, a veces se pone mala y
 * anda más alicaída. Es el mismo puesto que se ve en la Tabla, calculado en el
 * móvil con las mismas jornadas, así que todos ven lo mismo.
 *
 * Se pasa a percentil para que valga igual en una liga de tres que en una de
 * doce: ir tercero de tres es ir último, e ir tercero de doce es ir arriba.
 */

export type Zona = 'primero' | 'alta' | 'media' | 'baja' | 'ultimo';

export type Puesto = {
  /** De 1 (primero) a 0 (último). Null si no cuenta: sin partidas este mes. */
  percentil: number | null;
  /** 1, 2, 3… o null si no está en la tabla. */
  posicion: number | null;
  /** Cuántos hay en la tabla. */
  total: number;
  zona: Zona;
};

export const NEUTRAL: Puesto = { percentil: null, posicion: null, total: 0, zona: 'media' };

/**
 * Su puesto en la tabla ya ordenada.
 *
 * - Sin partidas este mes, zona media: no se castiga ni se premia a quien aún
 *   no ha jugado, que es lo que pasa a todo el mundo el día 1.
 * - Con menos de dos en la tabla no hay puesto que valga.
 * - Lo de abajo sólo con tres o más: en una liga de dos, uno de los dos va
 *   siempre último, y castigar a medio mundo la mitad de los días no tiene
 *   gracia. Arriba sí: ir primero de dos se celebra.
 */
export function puestoEn(filas: FilaClasificacion[], uid: string): Puesto {
  const i = filas.findIndex((f) => f.uid === uid);
  const total = filas.length;
  if (i < 0) return { ...NEUTRAL, total };
  const posicion = i + 1;
  if (total < 2 || filas[i].jugadas === 0) {
    return { percentil: null, posicion, total, zona: 'media' };
  }
  const percentil = 1 - i / (total - 1);
  return { percentil, posicion, total, zona: zonaDe(i, total, percentil) };
}

function zonaDe(i: number, total: number, percentil: number): Zona {
  if (i === 0) return 'primero';
  if (total >= 3 && i === total - 1) return 'ultimo';
  // El tercio de abajo.
  if (total >= 3 && percentil < 1 / 3) return 'baja';
  // El podio, si queda en la mitad de arriba: en una de tres, el tercero no.
  if (i <= 2 && percentil > 0.5) return 'alta';
  return 'media';
}

/* ------------------------------------------------------------ lo de abajo */

/**
 * Cuánto más deprisa se ensucia.
 *
 * Una vez y media en el tercio de abajo y el doble el último: con un baño al
 * día sigue limpia —la limpieza tarda tres días en vaciarse, así que aun al
 * doble aguanta un día y medio—, pero se nota en cuanto te descuidas.
 */
export const ENSUCIA: Record<Zona, number> = {
  primero: 1,
  alta: 1,
  media: 1,
  baja: 1.5,
  ultimo: 2,
};

/** La probabilidad de que un día amanezca mala. */
export const ENFERMA: Record<Zona, number> = {
  primero: 0,
  alta: 0,
  media: 0,
  baja: 0.2,
  ultimo: 0.35,
};

/**
 * El dado de un día, de 0 a 1.
 *
 * Sale de la liga, del dueño y de la fecha, siempre el mismo: así en todos los
 * móviles —y en la maqueta— cae mala el mismo día, sin guardar nada.
 */
export function dadoDelDia(torneoId: string, uid: string, fecha: string): number {
  return hash32(`${torneoId}|${uid}|${fecha}|enferma`) / 0x1_0000_0000;
}

/**
 * Si hoy le ha tocado ponerse mala.
 *
 * Una tirada por día: el día que sale, está mala hasta que alguien le da una
 * manzana (`curadaEl`), y al día siguiente se vuelve a tirar.
 */
export function malaHoy(
  zona: Zona,
  torneoId: string,
  uid: string,
  hoy: string,
  curadaEl?: string
): boolean {
  if (curadaEl === hoy) return false;
  return dadoDelDia(torneoId, uid, hoy) < ENFERMA[zona];
}

/** Lo que el puesto le hace hoy a su mascota, para `estadoAhora`. */
export function suerteDe(
  puesto: Puesto,
  torneoId: string,
  uid: string,
  mascota: Pick<Mascota, 'curadaEl'>,
  hoy: string
): Suerte {
  return {
    ensucia: ENSUCIA[puesto.zona],
    mala: malaHoy(puesto.zona, torneoId, uid, hoy, mascota.curadaEl),
  };
}

/* ------------------------------------------------------------- lo de arriba */

/**
 * Cuánto brilla, de 0 a 3.
 *
 * El primero, a tope: aura y destellos, esté como esté. El podio, algo menos,
 * y un poco más si además está bien cuidada. En medio, como siempre: brilla
 * sólo si está reluciente. Abajo no brilla, por bien cuidada que esté.
 */
export function nivelDeBrillo(zona: Zona, reluciente: boolean): 0 | 1 | 2 | 3 {
  switch (zona) {
    case 'primero':
      return 3;
    case 'alta':
      return reluciente ? 2 : 1;
    case 'media':
      return reluciente ? 1 : 0;
    default:
      return 0;
  }
}

/** Si el puesto la anima (arriba) o la desanima (abajo). */
export function animoDelPuesto(zona: Zona): 'arriba' | 'abajo' | null {
  if (zona === 'primero' || zona === 'alta') return 'arriba';
  if (zona === 'baja' || zona === 'ultimo') return 'abajo';
  return null;
}

/**
 * La línea que lo explica en su pantalla. Null en zona media: ahí no pasa
 * nada que explicar.
 *
 * De visita se dice el puesto con número, que no lleva género.
 */
export function fraseDelPuesto(puesto: Puesto, deQuien: string | null): string | null {
  const n = puesto.posicion;
  if (n === null) return null;
  const de = `${n} de ${puesto.total}`;
  switch (puesto.zona) {
    case 'primero':
      return deQuien ? `Brilla porque ${deQuien} va en cabeza.` : 'Brilla porque vas 1º.';
    case 'alta':
      return deQuien
        ? `Brilla un poco: ${deQuien} va en el puesto ${de}.`
        : `Brilla un poco porque vas ${n}º.`;
    case 'baja':
      return deQuien
        ? `${deQuien} va en el puesto ${de}: se ensucia antes y puede enfermar.`
        : `Vas ${n}º de ${puesto.total}: se ensucia antes y puede enfermar.`;
    case 'ultimo':
      return deQuien
        ? `${deQuien} va en el puesto ${de}: se ensucia el doble y enferma más a menudo.`
        : 'Vas último: se ensucia el doble y enferma más a menudo.';
    default:
      return null;
  }
}
