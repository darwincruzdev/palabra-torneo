import { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  animo,
  escalaDeEtapa,
  PESO_NORMAL,
  reluce,
  suciedad,
  type Estado,
  type Mascota,
} from '../game/mascotas';
import { colores } from '../tema';
import { arrancarReloj, reloj } from './reloj';
import { SpriteMascota, type Ritmo } from './SpriteMascota';
import type { EstadoSprite } from './hojasMascota';

/**
 * La mascota tal y como la ha dejado su dueño.
 *
 * Aquí no se decide nada: todo —el sprite, el tamaño, la anchura, el brillo y
 * la mugre— sale de `mascotas.ts`. Esta pieza sólo lo pinta. Así la misma
 * mascota se ve igual en su pantalla, en el parque y en la tabla, y cambiar
 * cuándo se pone triste es tocar un sitio, no cuatro.
 */

/** Lo que se ensancha o se estrecha con el peso. Suave a propósito. */
function anchuraPorPeso(peso: number): number {
  return 1 + (peso - PESO_NORMAL) * 0.0045;
}

/** Tres moscas dando vueltas, para cuando lleva días sin bañarse. */
const MOSCAS = [
  { radio: 26, desfase: 0, alto: 0.5 },
  { radio: 34, desfase: 0.37, alto: 0.8 },
  { radio: 20, desfase: 0.71, alto: 0.3 },
];

/** Un círculo aproximado con ocho puntos: suficiente y barato. */
function vuelta(radio: number, desfase: number, seno: boolean) {
  const entrada: number[] = [];
  const salida: number[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    entrada.push(t);
    const angulo = (t + desfase) * Math.PI * 2;
    salida.push((seno ? Math.sin(angulo) : Math.cos(angulo)) * radio);
  }
  return { inputRange: entrada, outputRange: salida };
}

function Moscas({ lado, fuerza }: { lado: number; fuerza: number }) {
  arrancarReloj();
  // Ni oscuras ni claras: la app es negra y el bicho es de color pastel, así
  // que una mosca negra desaparece contra el fondo y una blanca contra la
  // mascota. Un gris de en medio se ve encima de las dos cosas.
  const punto = Math.max(4, Math.round(lado * 0.045));
  return (
    <>
      {MOSCAS.map((mosca, i) => (
        <Animated.View
          key={i}
          style={[
            estilos.mosca,
            {
              width: punto,
              height: punto,
              borderRadius: punto / 2,
              opacity: fuerza,
              top: lado * mosca.alto,
              left: lado / 2,
              transform: [
                { translateX: reloj.interpolate(vuelta(mosca.radio, mosca.desfase, false)) },
                { translateY: reloj.interpolate(vuelta(mosca.radio * 0.45, mosca.desfase, true)) },
              ],
            },
          ]}
        />
      ))}
    </>
  );
}

/** Manchas de mugre encima del bicho. Siempre en el mismo sitio. */
const MANCHAS = [
  { x: 0.3, y: 0.46, r: 0.07 },
  { x: 0.62, y: 0.54, r: 0.055 },
  { x: 0.45, y: 0.68, r: 0.045 },
  { x: 0.7, y: 0.38, r: 0.035 },
];

type Props = {
  mascota: Mascota;
  estado: Estado;
  lado: number;
  /**
   * El sprite que mandan desde fuera: lo que está haciendo ahora mismo
   * (comiendo, jugando) o lo que hace en el parque (andar, correr). Sin esto
   * pone la cara que le toca por cómo está.
   */
  sprite?: EstadoSprite;
  ritmo?: Ritmo;
  desfase?: number;
  espejo?: boolean;
  /** Crecer con la etapa queda bien en su pantalla y estorba en una lista. */
  conEtapa?: boolean;
  quieta?: boolean;
  /**
   * Fuerza el resplandor en vez de deducirlo.
   *
   * Por defecto se apaga mientras hace algo: en su pantalla, al darle de comer
   * el brillo estorba. En el parque siempre está haciendo algo, y ahí lo que
   * se quiere es justo lo contrario, que se note cuál está cuidada.
   */
  brillo?: boolean;
};

export function VistaMascota({
  mascota,
  estado,
  lado,
  sprite,
  ritmo = 'normal',
  desfase = 0,
  espejo = false,
  conEtapa = true,
  quieta = false,
  brillo,
}: Props) {
  const mugre = suciedad(estado);
  const brilla = brillo ?? (reluce(estado) && !sprite);
  const escala = conEtapa ? escalaDeEtapa(mascota.etapa) : 1;

  const pose: EstadoSprite = sprite ?? (animo(estado) as EstadoSprite);
  const manchas = useMemo(
    () => MANCHAS.slice(0, Math.ceil(mugre * MANCHAS.length)),
    [mugre]
  );

  return (
    <View style={{ width: lado, height: lado }}>
      {/*
        El resplandor va en degradado y no en dos círculos de color plano:
        apilados se les ve el borde, y lo que se busca es que no se sepa dónde
        acaba. Un degradado radial sólo lo da el SVG.
      */}
      {brilla && (
        <Svg
          width={lado * 1.5}
          height={lado * 1.5}
          style={[estilos.halo, { top: -lado * 0.25, left: -lado * 0.25 }]}
          pointerEvents="none"
        >
          <Defs>
            <RadialGradient id="brilloMascota" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={colores.oro} stopOpacity={0.34} />
              <Stop offset="55%" stopColor={colores.oro} stopOpacity={0.12} />
              <Stop offset="100%" stopColor={colores.oro} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#brilloMascota)" />
        </Svg>
      )}

      <SpriteMascota
        especie={mascota.especie}
        estado={pose}
        lado={lado}
        ritmo={ritmo}
        desfase={desfase}
        espejo={espejo}
        anchura={anchuraPorPeso(estado.peso)}
        escala={escala}
        quieta={quieta}
      />

      {mugre > 0 && (
        <View style={estilos.encima} pointerEvents="none">
          {manchas.map((mancha, i) => (
            <View
              key={i}
              style={[
                estilos.mancha,
                {
                  opacity: mugre * 0.75,
                  width: lado * mancha.r * 2,
                  height: lado * mancha.r * 1.5,
                  borderRadius: lado * mancha.r,
                  left: lado * mancha.x,
                  top: lado * mancha.y,
                },
              ]}
            />
          ))}
          {mugre > 0.45 && <Moscas lado={lado} fuerza={Math.min(1, mugre)} />}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  halo: { position: 'absolute' },
  encima: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  mancha: { position: 'absolute', backgroundColor: '#6B5536' },
  mosca: { position: 'absolute', backgroundColor: '#9A9280' },
});
