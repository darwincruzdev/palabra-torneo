import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import type { Entorno, Zona } from '../game/entornoParque';
import type { Volador } from '../game/mundoParque';
import { ESCALA, type Suelo } from '../game/parque';
import { Pixelado } from './Pixelado';

/**
 * El sitio del parque: el árbol y su sombra, el claro donde da el sol, las
 * plantas, las hojas que caen y lo que cruza volando.
 *
 * Todo lo que se mueve es transformación y opacidad con el driver nativo, y
 * nada de aquí vuelve a pintarse mientras no cambie el tamaño. Dónde está cada
 * cosa sale de `entornoParque.ts`, que es lo mismo que leen las mascotas para
 * ir a tumbarse a la sombra.
 */
const NATIVO = Platform.OS !== 'web';

const ARBOL = [
  '..........oooooooo..........',
  '.......oooggggggggooo.......',
  '.....oogghhhhgggggggggoo....',
  '....ogghhhhhggggggggggggo...',
  '...oghhhhggggggggghhgggggo..',
  '..ogghhggggggggghhhhggggdo..',
  '..oggggggggdggggghhgggggddo.',
  '.oghhggggdddgggggggggggdddo.',
  '.oghhhggggggggggggggdggdddo.',
  'oggghhgggggggghhggggddgdddo.',
  'oggggggggggghhhhggggggddddo.',
  'oggggdggggggghhgggggggddddo.',
  'ogggdddggggggggggggggddddo..',
  '.oggddgggggdggggggddddddo...',
  '.ooddddggdddgggddddddddo....',
  '...oodddddddddddddddooo.....',
  '.....ooooddddddooooo........',
  '..........otttko............',
  '..........otttko............',
  '..........otttko............',
  '..........otttko............',
  '..........ottkko............',
  '.........ottttkko...........',
  '........ottootkkko..........',
];
const TINTAS_ARBOL = {
  o: '#142012',
  g: '#3F7A3A',
  h: '#5C9C4A',
  d: '#2C5A2E',
  t: '#7A5233',
  k: '#573822',
};
const PIXEL_ARBOL = 5;

const FLORES = [
  {
    filas: ['..r...y..', '.rwr.ywy.', '..r...y..', '..v..vv..', '.vv.vv...', '..vvv.v..', '..vvvvv..'],
    tintas: { r: '#E77A9B', y: '#F2C75C', w: '#FFF3DC', v: '#4E8A42' },
  },
  {
    filas: ['....h....', '.h..h..h.', '.hv.v.vh.', '..vvvvv..', '.vvhvvvv.', 'vvvvvvhvv', '.dvvvvvd.'],
    tintas: { h: '#79B45C', v: '#4A8240', d: '#35612F' },
  },
] as const;

const HOJA = { filas: ['..hh', '.hvh', 'hvh.', 'hh..'], tintas: { h: '#B98A3C', v: '#DDB35A' } };

const Mancha = memo(function Mancha({ zona, color, fuerza }: { zona: Zona; color: string; fuerza: number }) {
  // Tres pasos y no un degradado: el resto del parque también va a escalones.
  return (
    <Svg
      width={zona.rx * 2}
      height={zona.ry * 2}
      pointerEvents="none"
      style={{ position: 'absolute', left: zona.x - zona.rx, top: zona.y - zona.ry }}
    >
      {[1, 0.82, 0.6].map((k) => (
        <Ellipse
          key={k}
          cx={zona.rx}
          cy={zona.ry}
          rx={zona.rx * k}
          ry={zona.ry * k}
          fill={color}
          fillOpacity={fuerza}
        />
      ))}
    </Svg>
  );
});

/** Lo que no se mueve, detrás de todas. */
export const FondoParque = memo(function FondoParque({
  entorno,
  noche,
}: {
  entorno: Entorno;
  noche: boolean;
}) {
  const ancho = ARBOL[0].length * PIXEL_ARBOL;
  const alto = ARBOL.length * PIXEL_ARBOL;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Mancha
        zona={entorno.sol}
        color={noche ? '#9DB8E0' : '#F6E27A'}
        fuerza={noche ? 0.035 : 0.075}
      />
      <Mancha zona={entorno.sombra} color="#050A06" fuerza={0.13} />
      <View style={{ position: 'absolute', left: entorno.arbol.x - ancho / 2, top: entorno.arbol.y - alto }}>
        <Pixelado filas={ARBOL} tintas={TINTAS_ARBOL} pixel={PIXEL_ARBOL} />
      </View>
      {entorno.plantas.map((p, i) => {
        const { filas, tintas } = FLORES[i % FLORES.length];
        return (
          <View key={i} style={{ position: 'absolute', left: p.x - 13, top: p.y - 20 }}>
            <Pixelado filas={filas} tintas={tintas} pixel={3} />
          </View>
        );
      })}
    </View>
  );
});

/** Una hoja: cae meciéndose, se posa, se apaga y al rato cae otra. */
function HojaSuelta({ x, desde, cae, dura, espera }: { x: number; desde: number; cae: number; dura: number; espera: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const vuelta = Animated.loop(
      Animated.sequence([
        Animated.delay(espera),
        Animated.timing(t, { toValue: 1, duration: dura, easing: Easing.linear, useNativeDriver: NATIVO }),
      ])
    );
    vuelta.start();
    return () => vuelta.stop();
  }, [t, dura, espera]);
  const estilo = useMemo(
    () => ({
      opacity: t.interpolate({ inputRange: [0, 0.05, 0.85, 1], outputRange: [0, 0.9, 0.9, 0] }),
      transform: [
        { translateY: t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0, cae, cae] }) },
        {
          translateX: t.interpolate({
            inputRange: [0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.75, 1],
            outputRange: [0, 10, 4, -12, -20, -10, -26, -26],
          }),
        },
        {
          rotate: t.interpolate({
            inputRange: [0, 0.25, 0.5, 0.75, 1],
            outputRange: ['0deg', '45deg', '-20deg', '70deg', '70deg'],
          }),
        },
      ],
    }),
    [t, cae]
  );
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: desde }, estilo]}>
      <Pixelado filas={HOJA.filas} tintas={HOJA.tintas} pixel={2} />
    </Animated.View>
  );
}

export const HojasSueltas = memo(function HojasSueltas({ entorno }: { entorno: Entorno }) {
  const { arbol, sombra } = entorno;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <HojaSuelta x={arbol.x - 30} desde={arbol.y - 60} cae={sombra.y - arbol.y + 60} dura={7400} espera={3200} />
      <HojaSuelta x={arbol.x + 26} desde={arbol.y - 70} cae={sombra.y - arbol.y + 88} dura={8600} espera={7100} />
      <HojaSuelta x={arbol.x - 8} desde={arbol.y - 50} cae={sombra.y - arbol.y + 40} dura={6800} espera={11300} />
    </View>
  );
});

/* ------------------------------------------------------------------- el que vuela */

const BICHOS = {
  mariposa: {
    filas: ['.aa.k.aa.', 'aabakabaa', 'abbakabba', '.aaakaaa.', '..bakab..', '.bba.abb.', '..a...a..'],
    tintas: { a: '#F59A3C', b: '#FFE0A0', k: '#2B1B14' },
  },
  libelula: {
    filas: ['.ww.k.ww.', 'wwwwtwwww', '.wwwtwww.', 'ww..t..ww', '....t....', '....t....', '....k....'],
    tintas: { w: '#CDEBFA', t: '#3FB7C9', k: '#1E5866' },
  },
  /** De noche no hay mariposas. */
  luciernaga: {
    filas: ['...l...', '.lLLLl.', '.LWWWL.', 'lLWWWLl', '.LWWWL.', '.lLLLl.', '...l...'],
    tintas: { l: '#8DB83A55', L: '#C9EE5A99', W: '#F4FFC2' },
  },
} as const;

/** Lo que vuela por encima del suelo. */
const ALTURA = 38;

/**
 * El que cruza volando. La posición la mueve la pantalla en `x` e `y`, igual
 * que a las mascotas; aquí van las alas y el vaivén.
 */
export const VistaVolador = memo(function VistaVolador({
  tipo,
  noche,
  x,
  y,
  suelo,
}: {
  tipo: Volador['tipo'];
  noche: boolean;
  x: Animated.Value;
  y: Animated.Value;
  suelo: Suelo;
}) {
  const alas = useRef(new Animated.Value(0)).current;
  const vaiven = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const vuelta = (valor: Animated.Value, dura: number) =>
      Animated.loop(
        Animated.timing(valor, { toValue: 1, duration: dura, easing: Easing.linear, useNativeDriver: NATIVO })
      );
    const las = [vuelta(alas, noche ? 1500 : tipo === 'mariposa' ? 300 : 110), vuelta(vaiven, 1900)];
    las.forEach((a) => a.start());
    return () => las.forEach((a) => a.stop());
  }, [alas, vaiven, tipo, noche]);

  const { filas, tintas } = BICHOS[noche ? 'luciernaga' : tipo];
  const tam = y.interpolate({
    inputRange: [suelo.y0, Math.max(suelo.y0 + 1, suelo.y1)],
    outputRange: [ESCALA.fondo, ESCALA.frente],
    extrapolate: 'clamp',
  });
  const mece = vaiven.interpolate({
    inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
    outputRange: [0, -4.2, -6, -4.2, 0, 4.2, 6, 4.2, 0],
  });
  const bate = { inputRange: [0, 0.5, 1], outputRange: noche ? [0.75, 1.1, 0.75] : [1, 0.35, 1] };
  return (
    <Animated.View
      pointerEvents="none"
      style={[estilos.volador, { transform: [{ translateX: x }, { translateY: y }, { scale: tam }] }]}
    >
      <View style={estilos.sombraVolador} />
      <Animated.View
        style={{
          position: 'absolute',
          left: -9,
          top: -ALTURA - 7,
          transform: [{ translateY: mece }, noche ? { scale: alas.interpolate(bate) } : { scaleX: alas.interpolate(bate) }],
        }}
      >
        <Pixelado filas={filas} tintas={tintas} pixel={2} />
      </Animated.View>
    </Animated.View>
  );
});

const estilos = StyleSheet.create({
  // Por encima de las mascotas, que va volando.
  volador: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 900 },
  sombraVolador: {
    position: 'absolute',
    left: -5,
    top: -2,
    width: 10,
    height: 4,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
});
