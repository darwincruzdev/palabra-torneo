import { Animated, Easing, Platform } from 'react-native';

/**
 * Un solo reloj para todo lo que se mueve solo en la app.
 *
 * Con un `Animated.Value` por pieza, una tabla de veinte jugadores con avatares
 * animados y sprays holográficos llevaría cuarenta animaciones a la vez. Con
 * éste lleva una: cada pieza interpola del mismo reloj con su propio desfase,
 * así que da igual cuántas haya en pantalla. Y como van sincronizadas, además
 * queda mejor.
 *
 * Arranca la primera vez que alguien lo pide y ya no se para: pararlo exigiría
 * contar cuántas piezas siguen vivas, y un `timing` en bucle con el driver
 * nativo no cuesta nada aunque no se vea.
 *
 * **Sólo vale para transformaciones y opacidad.** Con el driver nativo la
 * animación sale del hilo de JavaScript, que es lo que hace que una tabla llena
 * no vaya a tirones al desplazarse, pero a cambio no puede tocar propiedades
 * que el hilo nativo no entiende, como los colores. Lo que haya que animar por
 * color necesita su propio reloj sin driver nativo.
 */
export const reloj = new Animated.Value(0);

let enMarcha = false;

/** Cuánto tarda el reloj en dar una vuelta entera. */
export const VUELTA_MS = 2600;

export function arrancarReloj() {
  if (enMarcha) return;
  enMarcha = true;
  Animated.loop(
    Animated.timing(reloj, {
      toValue: 1,
      duration: VUELTA_MS,
      easing: Easing.linear,
      /**
       * En web el driver nativo no llega a tocar el DOM y las animaciones se
       * quedan quietas, así que allí se va por JavaScript. En el móvil sí, y es
       * donde importa.
       */
      useNativeDriver: Platform.OS !== 'web',
    })
  ).start();
}
