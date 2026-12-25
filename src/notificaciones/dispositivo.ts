import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';

/**
 * Los avisos del aparato, en Android.
 *
 * Todo local: no hay servidor que mande nada, ni token que registrar, ni
 * Cloud Functions. Lo que hay son notificaciones **programadas** a una hora,
 * calculadas con el mismo reloj que usa el juego para saber cuándo le va a
 * entrar hambre a la mascota o cuándo se le acaba el veneno. Cada vez que la
 * cuidas o abres la app se borran las de antes y se vuelven a poner con la
 * cuenta nueva.
 *
 * El permiso **no se pide al arrancar**. Se pide cuando la persona enciende el
 * interruptor en el panel de la campana, que es cuando sabe lo que le están
 * preguntando. Pedirlo antes es la forma más rápida de que lo deniegue para
 * siempre.
 */

export type Programado = {
  /** Para no repetir el mismo aviso: va en los datos de la notificación. */
  id: string;
  titulo: string;
  cuerpo: string;
  /** Cuándo saltar, en ms. Lo que ya ha pasado no se programa. */
  cuando: number;
};

export const SOPORTADO = Platform.OS === 'android' || Platform.OS === 'ios';

/** El canal de Android. Sin esto los avisos salen mudos y sin importancia. */
const CANAL = 'avisos';

let preparado = false;

async function preparar(): Promise<void> {
  if (preparado) return;
  preparado = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Avisos del juego',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 100, 200],
    });
  }
}

export async function hayPermiso(): Promise<boolean> {
  if (!SOPORTADO) return false;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    return granted;
  } catch {
    return false;
  }
}

export async function pedirPermiso(): Promise<boolean> {
  if (!SOPORTADO) return false;
  try {
    await preparar();
    const antes = await Notifications.getPermissionsAsync();
    if (antes.granted) return true;
    const { granted } = await Notifications.requestPermissionsAsync();
    return granted;
  } catch {
    return false;
  }
}

/** Un aviso ahora mismo, para lo que acaba de pasar. */
export async function avisarAhora(titulo: string, cuerpo: string): Promise<void> {
  if (!SOPORTADO || !(await hayPermiso())) return;
  try {
    await preparar();
    await Notifications.scheduleNotificationAsync({
      content: { title: titulo, body: cuerpo },
      trigger: null,
    });
  } catch {
    // Que no salte un aviso no puede romper nada de lo que se estaba haciendo.
  }
}

/**
 * Deja programado exactamente esto y nada más.
 *
 * Se borra todo lo anterior a propósito: la lista se recalcula entera cada vez
 * que cambia el estado de la mascota, y dejar las viejas sería avisar de un
 * hambre que ya se le quitó.
 */
export async function programar(avisos: Programado[]): Promise<void> {
  if (!SOPORTADO || !(await hayPermiso())) return;
  try {
    await preparar();
    await Notifications.cancelAllScheduledNotificationsAsync();
    const ahora = Date.now();
    for (const aviso of avisos) {
      if (aviso.cuando <= ahora) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: aviso.id,
        content: { title: aviso.titulo, body: aviso.cuerpo },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: new Date(aviso.cuando),
          ...(Platform.OS === 'android' ? { channelId: CANAL } : {}),
        },
      });
    }
  } catch {
    // ignorado a propósito: los avisos son un extra, no el juego
  }
}

export async function limpiar(): Promise<void> {
  if (!SOPORTADO) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignorado a propósito
  }
}
