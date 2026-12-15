import { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  anchuraPorPeso,
  animo,
  escalaDeEtapa,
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

/**
 * Cómo se contonea al andar, según las carnes.
 *
 * Sale del reloj compartido, así que da igual cuántas mascotas haya andando a
 * la vez: no añade ni una animación más. El desfase es el de cada bicho, que
 * es lo que evita que quince gorditas boten todas a la vez como un coro.
 *
 * La flaca se tambalea —poca fuerza, mucho bamboleo— y la gordita anda como un
 * pato, con la barriga botando. Son dos gestos distintos a propósito: si
 * ambas se movieran igual, el peso sólo se vería en lo ancha que es.
 */
function Meneo({
  como,
  desfase,
  children,
}: {
  como: 'tambaleo' | 'pato';
  desfase: number;
  children: React.ReactNode;
}) {
  arrancarReloj();
  const vaiven = useMemo(
    () => Animated.modulo(Animated.add(reloj, desfase), 1),
    [desfase]
  );
  const paso = [0, 0.25, 0.5, 0.75, 1];

  const giro = vaiven.interpolate({
    inputRange: paso,
    outputRange:
      como === 'tambaleo'
        ? ['-5deg', '0deg', '5deg', '0deg', '-5deg']
        : ['-3deg', '2deg', '3deg', '-2deg', '-3deg'],
  });
  // La flaca se bambolea de lado; la gordita bota de arriba abajo.
  const bote = vaiven.interpolate({
    inputRange: paso,
    outputRange: como === 'tambaleo' ? [0, 0, 0, 0, 0] : [0, -2.5, 0, -2.5, 0],
  });
  const vaivenLateral = vaiven.interpolate({
    inputRange: paso,
    outputRange: como === 'tambaleo' ? [-1.5, 0, 1.5, 0, -1.5] : [-1, 1, 1, -1, -1],
  });

  return (
    <Animated.View
      style={{
        transform: [{ translateX: vaivenLateral }, { translateY: bote }, { rotate: giro }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Manchas de mugre encima del bicho. Siempre en el mismo sitio.
 *
 * Fijas y exportadas porque el baño del parque frota sobre ellas: si cambiaran
 * de sitio en cada pintada no habría nada a lo que apuntar con la esponja.
 */
export const MANCHAS = [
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
  /**
   * Cuánto queda de cada mancha, de 0 a 1, para el baño.
   *
   * Por defecto no se usa y las manchas salen todas según la suciedad. El baño
   * las va borrando una a una según frotas, y esto es por dónde se entera.
   */
  manchasVivas?: number[];
  /**
   * Cómo se mueve al andar, según las carnes que tenga.
   *
   * No sale del estado por sí solo porque sólo tiene sentido mientras camina:
   * una gordita sentada no se contonea. Quien sabe si está andando es quien la
   * pinta, así que lo manda desde fuera.
   */
  meneo?: 'ninguno' | 'tambaleo' | 'pato';
};

/** Envuelve en el meneo sólo si hay meneo: así no añade capas de balde. */
function Cuerpo({
  como,
  desfase,
  children,
}: {
  como: 'ninguno' | 'tambaleo' | 'pato';
  desfase: number;
  children: React.ReactNode;
}) {
  if (como === 'ninguno') return <>{children}</>;
  return (
    <Meneo como={como} desfase={desfase}>
      {children}
    </Meneo>
  );
}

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
  manchasVivas,
  meneo = 'ninguno',
}: Props) {
  const mugre = suciedad(estado);
  const brilla = brillo ?? (reluce(estado) && !sprite);
  const escala = conEtapa ? escalaDeEtapa(mascota.etapa) : 1;

  const pose: EstadoSprite = sprite ?? (animo(estado) as EstadoSprite);
  /*
    Cuántas manchas se ven, y cuánto queda de cada una. Sin baño en marcha son
    todas enteras y salen tantas como mugre lleve; durante el baño manda lo que
    diga la esponja, que es lo que permite borrarlas de una en una.
  */
  const manchas = useMemo(
    () =>
      MANCHAS.map((mancha, i) => ({
        ...mancha,
        vida: manchasVivas ? (manchasVivas[i] ?? 0) : i < Math.ceil(mugre * MANCHAS.length) ? 1 : 0,
      })).filter((mancha) => mancha.vida > 0),
    [mugre, manchasVivas]
  );
  const hayMugre = manchas.length > 0;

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

      <Cuerpo como={meneo} desfase={desfase}>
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
      </Cuerpo>

      {hayMugre && (
        <View style={estilos.encima} pointerEvents="none">
          {manchas.map((mancha, i) => (
            <View
              key={i}
              style={[
                estilos.mancha,
                {
                  opacity: Math.max(mugre, manchasVivas ? 0.8 : 0) * mancha.vida * 0.85,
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
