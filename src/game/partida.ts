import type { PartidaLocal } from '../tipos';

/** Lo que se juega en una jornada: las palabras puestas y cómo va. */
export type Jugada = { intentos: string[]; estado: PartidaLocal['estado'] };

/**
 * ¿Es `despues` la misma partida que `antes`, con algún intento más?
 *
 * Es la misma condición que ponen las reglas: los intentos sólo crecen, y una
 * partida terminada no sigue.
 */
export function continua(antes: Jugada | null, despues: Jugada): boolean {
  if (!antes) return despues.intentos.length > 0;
  return (
    antes.estado === 'jugando' &&
    despues.intentos.length > antes.intentos.length &&
    antes.intentos.every((intento, i) => intento === despues.intentos[i])
  );
}

/**
 * Lo que hay que creerse cuando el móvil y el servidor no dicen lo mismo.
 *
 * Manda **el servidor**, que es donde consta cada intento y de donde sale el
 * resultado. La única excepción es que el móvil lleve la misma partida más
 * adelantada: son intentos puestos sin cobertura con una versión anterior, y
 * esos se suben, no se tiran.
 */
export function partidaQueManda(
  local: PartidaLocal | null,
  servidor: Jugada | null
): PartidaLocal | null {
  if (!local) return null;
  if (!servidor || continua(servidor, local)) return local;
  if (
    servidor.estado === local.estado &&
    servidor.intentos.join() === local.intentos.join()
  ) {
    return local;
  }
  return { ...local, intentos: servidor.intentos, estado: servidor.estado };
}

/**
 * ¿Hay que subir esta partida al servidor?
 *
 * No se sube la del torneo libre —no puntúa, no hay nada que defender— ni la
 * de quien juega sin cuenta, que no tiene dónde guardarla.
 */
export function hayQueSubirLaPartida(datos: {
  uid: string | null;
  torneoId: string;
  idLibre: string;
}): boolean {
  return !!datos.uid && datos.torneoId !== datos.idLibre;
}
