import { useMemo } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import type { Especie, Hechura } from '../game/mascotas';
import { FOTOGRAMAS, HOJAS, VARIANTE, type EstadoSprite } from './hojasMascota';
import { arrancarReloj, reloj } from './reloj';

/**
 * Un bicho animado, de una hoja de seis fotogramas.
 *
 * El truco es el mismo que el de `reloj.ts` y por el mismo motivo: en el parque
 * puede haber quince mascotas a la vez, y quince animaciones independientes
 * —cada una despertando al hilo de JavaScript sesenta veces por segundo— se
 * notan. Aquí hay **tres relojes para toda la app**, uno por ritmo, y cada
 * bicho interpola del suyo con su propio desfase. Da igual cuántos haya.
 *
 * Lo que se mueve es un `translateX`: la hoja entera, de seis veces el ancho,
 * resbala dentro de una ventana que la recorta. Eso lo entiende el driver
 * nativo, así que el paso de fotograma no pasa por JavaScript.
 *
 * La interpolación es una escalera, no una rampa: cada fotograma se queda
 * quieto su sexto de vuelta y luego salta. Una rampa enseñaría los sprites a
 * medio camino, con dos poses partidas por la mitad en la misma ventana.
 */

export type Ritmo =
  | 'lento'
  | 'pausado'
  | 'normal'
  | 'andar'
  | 'andarPesado'
  | 'correr'
  | 'correrPesado';

/**
 * Lo que tarda cada ritmo en pasar los seis fotogramas.
 *
 * Puestas en milisegundos y no en fotogramas por segundo porque es lo que
 * pide `timing`, pero la cuenta es `6000 / fps`: andar a ocho, correr a doce
 * y los pesados un punto por debajo, que una gordita no mueve las patas tan
 * deprisa. `normal` es la de estar a lo suyo —respirar, parpadear, poner
 * caras—, `pausado` la misma para las que no están en su peso, que les falta
 * fuelle, y `lento` la de dormir.
 */
export const DURACION: Record<Ritmo, number> = {
  lento: 1800,
  pausado: 1450,
  normal: 1000,
  andar: 750,
  andarPesado: 1000,
  correr: 500,
  correrPesado: 640,
};

const relojes: Record<Ritmo, Animated.Value> = {
  lento: new Animated.Value(0),
  pausado: new Animated.Value(0),
  normal: new Animated.Value(0),
  andar: new Animated.Value(0),
  andarPesado: new Animated.Value(0),
  correr: new Animated.Value(0),
  correrPesado: new Animated.Value(0),
};

const RITMOS = Object.keys(relojes) as Ritmo[];

let arrancados = false;

export function arrancarRelojesMascota() {
  if (arrancados) return;
  arrancados = true;
  for (const ritmo of RITMOS) {
    Animated.loop(
      Animated.timing(relojes[ritmo], {
        toValue: 1,
        duration: DURACION[ritmo],
        easing: Easing.linear,
        // En web el driver nativo no llega al DOM y se quedaría quieto.
        useNativeDriver: Platform.OS !== 'web',
      })
    ).start();
  }
}

/**
 * Las anclas de los relojes. Van una vez, arriba del todo, y no se ven.
 *
 * `Animated` da por muerto un valor en cuanto se queda sin quien lo use:
 * `__removeChild` ve que ya no le quedan hijos, llama a `__detach` y eso hace
 * un `stopAnimation` del que no se vuelve. El reloj de correr sólo tiene
 * clientes mientras alguien corre, y el de dormir mientras alguien duerme, así
 * que a los pocos segundos de abrir el parque estaban los dos parados: el
 * siguiente bicho que echaba a correr se encontraba el reloj muerto y cruzaba
 * el parque clavado en el fotograma en el que se quedó.
 *
 * Estas vistas no se desmontan nunca, así que ningún reloj se queda sin hijos
 * y ninguno se detiene. Miden cero y no pintan nada.
 */
export function AnclaRelojes() {
  arrancarRelojesMascota();
  arrancarReloj();
  return (
    <>
      {RITMOS.map((ritmo) => (
        <Animated.View
          key={ritmo}
          pointerEvents="none"
          style={[styles.ancla, { transform: [{ translateX: relojes[ritmo] }] }]}
        />
      ))}
      {/*
        El reloj de todo lo demás —el contoneo al andar, las moscas, los
        avatares, el holográfico de los míticos— se moría por lo mismo en
        cuanto no se veía ninguno en pantalla.
      */}
      <Animated.View
        pointerEvents="none"
        style={[styles.ancla, { transform: [{ translateX: reloj }] }]}
      />
    </>
  );
}

/**
 * La escalera de seis peldaños.
 *
 * Los pares de puntos van pegados —uno justo antes del siguiente— porque
 * `interpolate` exige que la entrada no retroceda. Esa rendija de una
 * milésima es el salto de fotograma.
 */
function escalera(lado: number) {
  const entrada: number[] = [];
  const salida: number[] = [];
  for (let i = 0; i < FOTOGRAMAS; i += 1) {
    entrada.push(i / FOTOGRAMAS, (i + 1) / FOTOGRAMAS - 0.0001);
    salida.push(-i * lado, -i * lado);
  }
  entrada.push(1);
  salida.push(-(FOTOGRAMAS - 1) * lado);
  return { entrada, salida };
}

type Props = {
  especie: Especie;
  estado: EstadoSprite;
  /** Lado de la ventana, en puntos. El sprite es cuadrado. */
  lado: number;
  ritmo?: Ritmo;
  /** De 0 a 1: dónde empieza su vuelta, para que no vayan todos a la vez. */
  desfase?: number;
  /** Para mirar a la izquierda sin otra hoja. */
  espejo?: boolean;
  /** Cómo está de carnes: elige el juego de hojas, flaco, obeso… */
  hechura?: Hechura;
  /** Lo que crece con la etapa. */
  escala?: number;
  /** Se queda en el primer fotograma. Para fichas y listas. */
  quieta?: boolean;
  /** Opacidad del bicho, no de lo que lleve encima. */
  opacidad?: number;
};

export function SpriteMascota({
  especie,
  estado,
  lado,
  ritmo = 'normal',
  desfase = 0,
  espejo = false,
  hechura = 'normal',
  escala = 1,
  quieta = false,
  opacidad = 1,
}: Props) {
  arrancarRelojesMascota();

  const x = useMemo(() => {
    if (quieta) return null;
    const { entrada, salida } = escalera(lado);
    // El desfase corre el reloj y `modulo` lo devuelve al tramo 0..1, que es
    // lo que deja a cada bicho en un fotograma distinto sin un reloj propio.
    return Animated.modulo(Animated.add(relojes[ritmo], desfase), 1).interpolate({
      inputRange: entrada,
      outputRange: salida,
    });
  }, [lado, ritmo, desfase, quieta]);

  const hoja = HOJAS[especie][VARIANTE[hechura]][estado];

  return (
    <View
      style={[
        styles.ventana,
        {
          width: lado,
          height: lado,
          opacity: opacidad,
          transform: [{ scale: escala }, { scaleX: espejo ? -1 : 1 }],
        },
      ]}
      pointerEvents="none"
    >
      <Animated.View
        style={{
          width: lado * FOTOGRAMAS,
          height: lado,
          transform: x ? [{ translateX: x }] : undefined,
        }}
      >
        <Image
          source={hoja}
          style={[styles.hoja, { width: lado * FOTOGRAMAS, height: lado }]}
          resizeMode="stretch"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ancla: { position: 'absolute', width: 0, height: 0, opacity: 0 },
  ventana: { overflow: 'hidden' },
  // Pixel art: al escalar queremos cuadrados, no manchas difuminadas. En web
  // lo entiende el navegador; en el móvil se ignora y a este tamaño no se nota.
  hoja: Platform.select({
    web: { imageRendering: 'pixelated' } as object,
    default: {},
  }) as object,
});
