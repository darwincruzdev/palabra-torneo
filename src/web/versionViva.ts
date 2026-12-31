import { Platform } from 'react-native';
import { VERSION_CLIENTE } from '../game/constantes';

/**
 * Enterarse de que hay una versión nueva publicada, sin que nadie recargue.
 *
 * El problema es viejo y feo: una pestaña abierta sigue ejecutando el programa
 * con el que se cargó. Si ese programa tenía un fallo —una despensa inflada,
 * por ejemplo—, sigue teniéndolo por mucho que se despliegue el arreglo, y
 * desde ahí se compra y se come con números que ya no son ciertos.
 *
 * El servidor lo corta con la firma de la versión (ver `VERSION_CLIENTE` y
 * `versionAlDia` en las reglas), pero quedarse con una pestaña que no deja
 * jugar tampoco vale. Esto es la otra mitad: la pestaña se entera y se recarga
 * sola.
 *
 * Sólo en web. En el móvil el programa se actualiza instalando, y no hay
 * ninguna chapa que mirar.
 */

/** Cada cuánto se mira, con la pestaña delante. */
const CADA = 5 * 60 * 1000;

/** Lo que tarda en reintentar si la red falla: no insistir cada 5 minutos. */
const SI_FALLA = 30 * 60 * 1000;

/** La última respuesta, para no preguntar dos veces seguidas. */
let ultimaMirada = 0;

/**
 * ¿Hay publicada una versión más nueva que la que está corriendo?
 *
 * Devuelve `false` ante cualquier duda: sin red, con un fichero que no se
 * entiende o fuera de la web. Recargar a alguien por un fallo de red sería
 * peor que no enterarse.
 */
export async function hayVersionNueva(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof fetch !== 'function') return false;
  try {
    const respuesta = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!respuesta.ok) return false;
    const chapa = (await respuesta.json()) as { cliente?: unknown };
    return typeof chapa.cliente === 'number' && chapa.cliente > VERSION_CLIENTE;
  } catch {
    return false;
  }
}

/**
 * Mirar la chapa cada pocos minutos y al volver a la pestaña.
 *
 * Al volver es lo que más vale: la pestaña que lleva horas de fondo es
 * justamente la que está vieja, y el momento en que alguien la saca al frente
 * es el momento en que va a volver a jugar.
 *
 * Devuelve la función para dejar de mirar.
 */
export function vigilarVersion(alHaberNueva: () => void): () => void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return () => {};

  let vivo = true;
  let reloj: ReturnType<typeof setTimeout> | null = null;

  const mirar = async (forzando = false) => {
    if (!vivo) return;
    const ahora = Date.now();
    // Con la pestaña de fondo no se gasta red: ya se mirará al volver.
    if (!forzando && document.visibilityState === 'hidden') return programar(CADA);
    if (!forzando && ahora - ultimaMirada < 60_000) return programar(CADA);
    ultimaMirada = ahora;
    if (await hayVersionNueva()) {
      if (vivo) alHaberNueva();
      return;
    }
    programar(CADA);
  };

  const programar = (cuanto: number) => {
    if (!vivo) return;
    if (reloj) clearTimeout(reloj);
    reloj = setTimeout(() => void mirar(), cuanto);
  };

  const alVolver = () => {
    if (document.visibilityState === 'visible') void mirar(true);
  };

  document.addEventListener('visibilitychange', alVolver);
  programar(CADA);
  // Una primera mirada en cuanto arranca: la pestaña puede llevar abierta
  // desde antes del despliegue de hace un minuto.
  void mirar(true).catch(() => programar(SI_FALLA));

  return () => {
    vivo = false;
    if (reloj) clearTimeout(reloj);
    document.removeEventListener('visibilitychange', alVolver);
  };
}

/** Recargar la página perdiendo lo mínimo: lo jugado está en el servidor. */
export function recargar(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  window.location.reload();
}
