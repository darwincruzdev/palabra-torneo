import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * La vibración del móvil, envuelta para que no estorbe en ningún sitio.
 *
 * En web no existe y en el simulador tampoco, así que todo esto se queda en
 * nada fuera del móvil en vez de reventar. Y va siempre con `catch`: que una
 * vibración falle no puede tumbar lo que el usuario estaba haciendo.
 */
const EN_EL_MOVIL = Platform.OS === 'ios' || Platform.OS === 'android';

/** Un toquecito: frotar, acariciar, cosas que se repiten mucho. */
export function roce() {
  if (!EN_EL_MOVIL) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Un golpe con cuerpo: morder, pillar la pelota. */
export function golpe() {
  if (!EN_EL_MOVIL) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

/** Salió bien: bañada del todo, tres carreras seguidas. */
export function celebracion() {
  if (!EN_EL_MOVIL) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** No: la escupe, se cansa de los mimos. */
export function negativa() {
  if (!EN_EL_MOVIL) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
