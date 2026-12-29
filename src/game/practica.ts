import { MAX_INTENTOS } from './constantes';
import { continua, type Jugada } from './partida';

/**
 * Comida que da La diaria, la palabra de práctica que no entra en ningún torneo.
 *
 * Índice 0 = acertar al primer intento. El sexto y el fallo no dan nada: a esas
 * alturas la palabra ya está casi regalada, y fallarla no puede premiarse.
 */
export const COMIDA_POR_INTENTO = [5, 4, 3, 2, 1, 0] as const;

/** Lo que se cobra al terminar La diaria. Cero si no se acertó. */
export function comidaDePractica(intentos: number, acertada: boolean): number {
  if (!acertada) return 0;
  if (intentos < 1 || intentos > MAX_INTENTOS) return 0;
  return COMIDA_POR_INTENTO[intentos - 1];
}

/** Un cobro ya apuntado: lo que dio ese día, para la despensa. */
export type CobroPractica = {
  fecha: string;
  intentos: number;
  acertada: boolean;
  comida: number;
};

/**
 * Suma la comida de práctica a lo que ya dieron las jornadas de una liga.
 *
 * La diaria es de la persona, no de un torneo: el mismo mapa entra en la
 * despensa de todas sus mascotas. El tope de 150 lo sigue aplicando
 * `despensaDe`, día a día, igual que con la comida de la jornada.
 */
export function conPractica(
  ganado: Record<string, number>,
  practica: Record<string, number>
): Record<string, number> {
  const junto: Record<string, number> = { ...ganado };
  for (const [fecha, cuanto] of Object.entries(practica)) {
    if (cuanto > 0) junto[fecha] = (junto[fecha] ?? 0) + cuanto;
  }
  return junto;
}

/** El mapa fecha → comida, listo para `conPractica`. */
export function practicaPorDia(cobros: Iterable<CobroPractica>): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const cobro of cobros) {
    if (cobro.comida > 0) mapa[cobro.fecha] = cobro.comida;
  }
  return mapa;
}

/**
 * El primer cobro manda. Si ya hay uno de ese día, no se pisa: recargar o
 * jugar en otro aparato no puede volver a llenar la despensa.
 */
export function cobroQueManda(
  previo: CobroPractica | null,
  intento: CobroPractica
): CobroPractica {
  return previo ?? intento;
}

/**
 * La partida terminada con la que se puede cobrar.
 *
 * Manda el servidor si ya está cerrada. Si no hay partida en el servidor —La
 * diaria de antes del despliegue sólo vivía en el móvil— vale la local, para
 * poder subirla y cobrar. Una partida a medias no cobra.
 */
export function jugadaParaCobro(
  local: Jugada | null,
  servidor: Jugada | null
): Jugada | null {
  if (servidor && servidor.estado !== 'jugando') return servidor;
  if (
    local &&
    local.estado !== 'jugando' &&
    (!servidor || continua(servidor, local))
  ) {
    return local;
  }
  return null;
}
