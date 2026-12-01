import type { PartidaLocal } from '../tipos';

/**
 * Lo que hay que creerse cuando el móvil y el servidor no dicen lo mismo.
 *
 * Manda **el que lleva más intentos**, siempre. Es lo único que cierra la
 * trampa de los dos aparatos: si valiera el más reciente, bastaría con abrir
 * el otro tablero después para que los intentos quemados desaparecieran.
 *
 * Los intentos sólo crecen dentro de una jornada, así que "más intentos" es
 * también "más al día". Y una partida terminada gana a una en juego con los
 * mismos intentos: el final no se deshace abriendo otro aparato.
 */
export function partidaQueManda(
  local: PartidaLocal | null,
  servidor: { intentos: string[]; estado: PartidaLocal['estado'] } | null
): PartidaLocal | null {
  if (!local) return null;
  if (!servidor) return local;
  if (servidor.intentos.length > local.intentos.length) {
    return { ...local, intentos: servidor.intentos, estado: servidor.estado };
  }
  if (
    servidor.intentos.length === local.intentos.length &&
    local.estado === 'jugando' &&
    servidor.estado !== 'jugando'
  ) {
    return { ...local, estado: servidor.estado };
  }
  return local;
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
