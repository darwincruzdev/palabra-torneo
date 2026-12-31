import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import type { Entorno, Zona } from '../game/entornoParque';
import { fechaJuego } from '../game/fecha';
import { DIBUJO, encuadreDe, horaDelParque, sitioDeLaSemana, type HoraParque, type Sitio } from '../game/fondoParque';
import type { Volador } from '../game/mundoParque';
import { ESCALA, type Suelo } from '../game/parque';
import { escalon } from './escalon';
import { FONDOS, MEDIDA_NUBES, NUBES } from './fondosParque';
import { Pixelado } from './Pixelado';

/**
 * El sitio del parque: el dibujo de fondo, que cambia cada semana y con la
 * hora, las nubes, el claro donde da el sol, las hojas que caen y lo que cruza
 * volando.
 *
 * Todo lo que se mueve es transformación y opacidad con el driver nativo, y
 * nada de aquí vuelve a pintarse mientras no cambie el tamaño. Dónde está cada
 * cosa sale de `entornoParque.ts`, que es lo mismo que leen las mascotas para
 * ir a tumbarse a la sombra.
 */
const NATIVO = Platform.OS !== 'web';

/** Lo que cae del árbol de cada sitio. */
const HOJAS: Record<Sitio, { filas: string[]; tintas: Record<string, string>; cuantas: number }> = {
  prado: { filas: ['..hh', '.hvh', 'hvh.', 'hh..'], tintas: { h: '#4F8A3C', v: '#8CC75C' }, cuantas: 3 },
  lago: { filas: ['...h', '..vh', '.vh.', 'vh..', 'h...'], tintas: { h: '#5A9549', v: '#A9D271' }, cuantas: 3 },
  cerezos: { filas: ['.hh', 'hvh', 'vh.'], tintas: { h: '#EC96AD', v: '#FFDFE6' }, cuantas: 7 },
};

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

/** El claro donde da el sol; de noche, la luna. */
const CLARO: Record<HoraParque, { color: string; fuerza: number }> = {
  amanecer: { color: '#FFE3C4', fuerza: 0.07 },
  dia: { color: '#FFF0A0', fuerza: 0.09 },
  atardecer: { color: '#FFC98A', fuerza: 0.08 },
  noche: { color: '#9DB8E0', fuerza: 0.05 },
};

/** Las nubes: cuál es, a qué altura del dibujo, cuánto tarda en cruzar y por dónde empieza. */
const CRUZAN = [
  { cual: 0, y: 6, dura: 150_000, desde: 0.62 },
  { cual: 1, y: 28, dura: 210_000, desde: 0.2 },
  { cual: 1, y: -22, dura: 260_000, desde: 0.45 },
  { cual: 0, y: -46, dura: 190_000, desde: 0.08 },
] as const;

/** Lo que tardan en pasar los seis fotogramas del agua, las aspas y las ramas. */
const VUELTA_MS = 2700;

/** Los fotogramas de cada tira. */
const CUADROS = 6;

const pixelado = Platform.select({ web: { imageRendering: 'pixelated' } as object, default: {} }) as object;

const Lamina = memo(function Lamina({
  de,
  x,
  y,
  ancho,
  alto,
}: {
  de: ImageSourcePropType;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}) {
  return (
    <Image
      source={de}
      style={[{ position: 'absolute', left: x, top: y, width: ancho, height: alto }, pixelado]}
      resizeMode="stretch"
      fadeDuration={0}
    />
  );
});

/** Un bucle parejo de 0 a 1, que se para cuando se deja de ver. */
function useVueltas(dura: number) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const vueltas = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: dura, easing: Easing.linear, useNativeDriver: NATIVO })
    );
    vueltas.start();
    return () => vueltas.stop();
  }, [t, dura]);
  return t;
}

const Nube = memo(function Nube({ n, hora, pixel, y0, ancho }: { n: number; hora: HoraParque; pixel: number; y0: number; ancho: number }) {
  const { cual, y, dura, desde } = CRUZAN[n];
  const t = useVueltas(dura);
  const [w, h] = MEDIDA_NUBES[cual];
  const x = useMemo(() => {
    const sale = -w * pixel;
    const largo = ancho - sale;
    // Arranca a mitad de camino: si no, al entrar el cielo estaría vacío.
    return t.interpolate({
      inputRange: [0, 1 - desde, 1 - desde + 1e-6, 1],
      outputRange: [sale + largo * desde, ancho, sale, sale + largo * desde],
    });
  }, [t, w, pixel, ancho, desde]);
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: y0 + y * pixel, transform: [{ translateX: x }] }}>
      <Lamina de={NUBES[hora][cual]} x={0} y={0} ancho={w * pixel} alto={h * pixel} />
    </Animated.View>
  );
});

/** Lo que se mueve: una tira de fotogramas, uno debajo de otro, que salta de uno a otro. */
const Tira = memo(function Tira({ de, x, y, ancho, alto }: { de: ImageSourcePropType; x: number; y: number; ancho: number; alto: number }) {
  const t = useVueltas(VUELTA_MS);
  const sube = useMemo(
    () => t.interpolate(escalon(Array.from({ length: CUADROS }, (_, i) => -i * alto))),
    [t, alto]
  );
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: ancho, height: alto, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: sube }] }}>
        <Lamina de={de} x={0} y={0} ancho={ancho} alto={alto * CUADROS} />
      </Animated.View>
    </View>
  );
});

/** El sitio entero, detrás de todas: cielo, nubes, lo quieto y lo que se mueve. */
export const FondoParque = memo(function FondoParque({
  entorno,
  suelo,
  sitio,
  hora,
}: {
  entorno: Entorno;
  suelo: Suelo;
  sitio: Sitio;
  hora: HoraParque;
}) {
  const { pixel, x, y } = useMemo(() => encuadreDe(suelo), [suelo]);
  const { cielo, quieto, mueve, caja } = FONDOS[sitio][hora];
  const ancho = DIBUJO.ancho * pixel;
  const techo = y - DIBUJO.arriba * pixel;
  const claro = CLARO[hora];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Lamina de={cielo} x={x} y={techo} ancho={ancho} alto={DIBUJO.cielo * pixel} />
      {CRUZAN.map((_, n) => (
        <Nube key={n} n={n} hora={hora} pixel={pixel} y0={y} ancho={suelo.x0 + suelo.x1} />
      ))}
      <Lamina de={quieto} x={x} y={techo} ancho={ancho} alto={(DIBUJO.arriba + DIBUJO.abajo) * pixel} />
      <Tira
        key={`${sitio}-${hora}`}
        de={mueve}
        x={x + caja[0] * pixel}
        y={y + caja[1] * pixel}
        ancho={caja[2] * pixel}
        alto={caja[3] * pixel}
      />
      <Mancha zona={entorno.sol} color={claro.color} fuerza={claro.fuerza} />
    </View>
  );
});

/** El sitio y la hora de ahora, que cambian solos con la pantalla abierta. */
export function useFondoDelParque(): { sitio: Sitio; hora: HoraParque } {
  const ver = () => `${sitioDeLaSemana(fechaJuego())} ${horaDelParque(new Date())}`;
  const [cual, setCual] = useState(ver);
  useEffect(() => {
    const cada = setInterval(() => setCual(ver()), 60_000);
    return () => clearInterval(cada);
  }, []);
  const [sitio, hora] = cual.split(' ') as [Sitio, HoraParque];
  return { sitio, hora };
}

/** Una hoja: cae meciéndose, se posa, se apaga y al rato cae otra. */
function HojaSuelta({
  sitio,
  x,
  desde,
  cae,
  dura,
  espera,
}: {
  sitio: Sitio;
  x: number;
  desde: number;
  cae: number;
  dura: number;
  espera: number;
}) {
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
      <Pixelado filas={HOJAS[sitio].filas} tintas={HOJAS[sitio].tintas} pixel={2} />
    </Animated.View>
  );
}

/** De dónde sale cada una, desde el pie del árbol, y a qué altura de la sombra cae. */
const CAEN = [
  { dx: -30, sube: 60, cae: 0, dura: 7400, espera: 3200 },
  { dx: 26, sube: 70, cae: 18, dura: 8600, espera: 7100 },
  { dx: -8, sube: 50, cae: -10, dura: 6800, espera: 11300 },
  { dx: -46, sube: 74, cae: 26, dura: 9200, espera: 900 },
  { dx: 12, sube: 82, cae: 34, dura: 9800, espera: 4600 },
  { dx: -20, sube: 66, cae: 44, dura: 10400, espera: 2100 },
  { dx: 40, sube: 58, cae: 8, dura: 7900, espera: 5700 },
] as const;

export const HojasSueltas = memo(function HojasSueltas({ entorno, sitio }: { entorno: Entorno; sitio: Sitio }) {
  const { arbol, sombra } = entorno;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {CAEN.slice(0, HOJAS[sitio].cuantas).map(({ dx, sube, cae, dura, espera }) => (
        <HojaSuelta
          key={dx}
          sitio={sitio}
          x={arbol.x + dx}
          desde={arbol.y - sube}
          cae={sombra.y - arbol.y + sube + cae}
          dura={dura}
          espera={espera}
        />
      ))}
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
