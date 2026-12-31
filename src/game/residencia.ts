import { edadDe, type Edad } from './edad';
import { LARGO_NOMBRE, type Mascota } from './mascotas';

/**
 * La residencia: donde viven las mascotas jubiladas.
 *
 * Jubilar a una mascota no la hacía desaparecer del juego por gusto: es que no
 * se guardaba en ninguna parte. Ahora se queda aquí, y aquí se puede ir a
 * verla.
 *
 * En la residencia están bien cuidadas y no hay nada en juego: no pasan
 * hambre, no se ensucian, no enferman y no se mueren. Las barras no bajan
 * porque hay quien se ocupa de ellas; lo único que sigue corriendo es la edad,
 * y por eso **todas terminan siendo viejas**. La que se jubila de adulta se
 * hará vieja allí, tumbada al sol, y ahí se queda para siempre.
 *
 * Nada de esto «tiquea» en ningún servidor: la edad sale de `adoptada`, igual
 * que siempre, y las barras se dan por llenas al pintarlas. El documento se
 * escribe una vez, el día de la jubilación, y luego sólo crecen los dos
 * contadores de las visitas.
 */

/** Una mascota jubilada: la de entonces, tal cual, con el día en que se fue. */
export type Jubilada = Mascota & {
  /** Cuándo se jubiló, en ms. */
  jubilada: number;
  /** Caricias que le han hecho en la residencia. Sólo crece. */
  caricias?: number;
};

/** Las barras de quien está bien cuidada: todas llenas. */
export const BIEN_CUIDADA = {
  hambre: 100,
  limpieza: 100,
  felicidad: 100,
  salud: 100,
} as const;

/**
 * El id de una jubilada dentro de la residencia de su dueño.
 *
 * Es el momento en que se adoptó, que no se repite: así, jubilar dos veces por
 * un fallo de red escribe el mismo documento en vez de dos, y la residencia no
 * se llena de gemelas.
 */
export function idDeJubilada(mascota: Pick<Mascota, 'adoptada'>): string {
  return String(mascota.adoptada);
}

/**
 * La mascota, lista para mudarse a la residencia.
 *
 * Se guarda con las barras llenas y sin nada de lo que es de la liga y no
 * suyo: la despensa, lo comprado y los ataques se quedan con quien sigue
 * jugando. Lo que viaja con ella es lo que la hace ella: su especie, su
 * nombre, sus colores, lo que lleva puesto y el día en que la adoptaron.
 */
export function aLaResidencia(mascota: Mascota, ahora: number): Jubilada {
  return {
    especie: mascota.especie,
    nombre: mascota.nombre.trim().slice(0, LARGO_NOMBRE),
    adoptada: mascota.adoptada,
    ...BIEN_CUIDADA,
    peso: mascota.peso,
    medida: ahora,
    gastado: 0,
    ultimoDia: mascota.ultimoDia,
    racha: mascota.racha,
    etapa: mascota.etapa,
    crecimiento: mascota.crecimiento,
    // La despensa es de la liga y no suya, así que no se la lleva: estos
    // campos están porque una mascota los tiene, y en la residencia no se
    // mira ninguno. Allí come todos los días sin que nadie le dé de comer.
    desde: mascota.desde,
    comido: {},
    cerrado: mascota.cerrado,
    ayunos: 0,
    ...(mascota.colores ? { colores: mascota.colores } : {}),
    ...(mascota.coloresV !== undefined ? { coloresV: mascota.coloresV } : {}),
    ...(mascota.accesorios ? { accesorios: mascota.accesorios } : {}),
    ...(mascota.pelotazos ? { pelotazos: mascota.pelotazos } : {}),
    jubilada: ahora,
  };
}

/**
 * Cómo se pinta una jubilada: con las barras llenas, siempre.
 *
 * `medida` se pone en el momento en que se mira, así que no hay tiempo que
 * descontar y ninguna barra baja. La edad no se toca: sale de `adoptada` como
 * la de cualquiera, y es lo único que sigue avanzando ahí dentro.
 */
export function comoEstaEnLaResidencia(jubilada: Jubilada, ahora: number): Jubilada {
  return { ...jubilada, ...BIEN_CUIDADA, medida: ahora, veneno: undefined };
}

/**
 * La edad que tiene en la residencia.
 *
 * Es la de siempre, contada desde que la adoptaron: la que se jubila joven
 * sigue creciendo allí hasta hacerse vieja. Nadie se muere de viejo en este
 * juego, así que ahí se queda.
 */
export function edadEnLaResidencia(jubilada: Jubilada, ahora: number): Edad {
  return edadDe(jubilada, ahora);
}

/** Cuántos días lleva en la residencia. */
export function diasEnLaResidencia(jubilada: Jubilada, ahora: number): number {
  return Math.max(0, Math.floor((ahora - jubilada.jubilada) / 86_400_000));
}

/** Las caricias que lleva recibidas. */
export function cariciasDe(jubilada: Pick<Jubilada, 'caricias'>): number {
  const n = jubilada.caricias ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Los pelotazos que lleva recibidos. */
export function pelotazosDe(jubilada: Pick<Jubilada, 'pelotazos'>): number {
  const n = jubilada.pelotazos ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Lo que se le puede hacer a una jubilada: jugar con ella o acariciarla. */
export type Mimo = 'jugar' | 'acariciar';

/**
 * Una visita a la residencia, que sólo suma alegría.
 *
 * No hay nada que cuidar —de eso se encargan allí—, así que esto no cambia
 * ninguna barra: sólo apunta que alguien ha pasado a verla. Es el contador que
 * se enseña debajo de su nombre.
 */
export function mimar(jubilada: Jubilada, que: Mimo): Jubilada {
  if (que === 'jugar') {
    return { ...jubilada, pelotazos: pelotazosDe(jubilada) + 1 };
  }
  return { ...jubilada, caricias: cariciasDe(jubilada) + 1 };
}

/**
 * Lo que cambia en el documento al mimarla, y nada más.
 *
 * Lo escribe cualquiera de la liga, así que la regla sólo deja tocar estos dos
 * contadores y sólo hacia arriba: ni el nombre, ni la especie, ni la fecha de
 * adopción se pueden mover desde una visita.
 */
export function cambioDeMimo(
  jubilada: Jubilada,
  que: Mimo
): { pelotazos: number } | { caricias: number } {
  return que === 'jugar'
    ? { pelotazos: pelotazosDe(jubilada) + 1 }
    : { caricias: cariciasDe(jubilada) + 1 };
}

/**
 * Las jubiladas de una liga, de la más reciente a la más antigua.
 *
 * El orden es el de la despedida y no el del nombre: la última en jubilarse es
 * la que uno viene a ver.
 */
export function porJubilacion(jubiladas: Jubilada[]): Jubilada[] {
  return [...jubiladas].sort((una, otra) => otra.jubilada - una.jubilada);
}
