import { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  animo,
  hechuraDe,
  tamanoDe,
  reluce,
  suciedad,
  type Estado,
  type Mascota,
} from '../game/mascotas';
import { edadDe, type Edad } from '../game/edad';
import { colores } from '../tema';
import { normalizarAccesorios, type AccesoriosMascota } from '../game/accesorios';
import { normalizarColores } from '../game/colores';
import { arrancarReloj, reloj } from './reloj';
import { SpriteMascota, type Ritmo } from './SpriteMascota';
import type { EstadoSprite } from './hojasMascota';

/**
 * La mascota tal y como la ha dejado su dueño.
 *
 * Aquí no se decide nada: todo —el sprite, el tamaño, las carnes, el brillo y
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

/** Lo que ocupa cada edad de su recuadro, a lo ancho y desde los pies. */
const BULTO: Record<Edad, [number, number]> = {
  cachorra: [0.82, 0.8],
  joven: [0.8, 0.95],
  adulta: [1, 1],
  vieja: [0.95, 0.92],
};

export function bultoDe(edad: Edad): [number, number] {
  return BULTO[edad];
}

/** Las manchas donde está su cuerpo, que el de una cachorra es más pequeño. */
export function manchasDe(edad: Edad): typeof MANCHAS {
  const [ancho, alto] = BULTO[edad];
  return MANCHAS.map((m) => ({
    x: 0.5 + (m.x - 0.5) * ancho,
    y: 0.97 - (0.97 - m.y) * alto,
    r: m.r * alto,
  }));
}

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
   * Fuerza el resplandor en vez de deducirlo: sí o no, o cuánto, de 0 a 3
   * (ver `nivelDeBrillo` en `puesto.ts`).
   *
   * Por defecto se apaga mientras hace algo: en su pantalla, al darle de comer
   * el brillo estorba. En el parque siempre está haciendo algo, y ahí lo que
   * se quiere es justo lo contrario, que se note cuál está cuidada.
   */
  brillo?: boolean | number;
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
  /**
   * Lo que lleva puesto. Por defecto, lo que tenga guardado la mascota: así
   * sale con sus gafas en el parque, en su pantalla y en las fichas sin que
   * cada sitio tenga que acordarse.
   */
  accesorios?: AccesoriosMascota;
};

function nivelDe(brillo: boolean | number): number {
  if (typeof brillo === 'boolean') return brillo ? 1 : 0;
  return Math.max(0, Math.min(3, Math.round(brillo)));
}

/** Cuánto se ve el resplandor y lo grande que es, por nivel. */
const AURA = [
  null,
  { fuerza: 0.34, tam: 1.5 },
  { fuerza: 0.5, tam: 1.7 },
  { fuerza: 0.62, tam: 1.95 },
] as const;

/** Dónde salen los destellos del primero, alrededor del bicho. */
const DESTELLOS = [
  { x: 0.12, y: 0.18, r: 0.07, desfase: 0 },
  { x: 0.86, y: 0.26, r: 0.06, desfase: 0.33 },
  { x: 0.78, y: 0.82, r: 0.05, desfase: 0.6 },
  { x: 0.08, y: 0.7, r: 0.045, desfase: 0.8 },
];

/** Las vaharadas que suelta un cadáver, subiendo y deshaciéndose. */
const HEDOR = [
  { x: 0.22, r: 0.16, desfase: 0 },
  { x: 0.5, r: 0.21, desfase: 0.35 },
  { x: 0.74, r: 0.14, desfase: 0.68 },
];

/**
 * El tufo verde de la muerte.
 *
 * Acompaña a la hoja `dead`: en pequeño, en el parque, se ve antes la peste
 * que las equis de los ojos. Sube, se abre y se deshace, con el mismo reloj
 * compartido que las moscas, así que un parque lleno de muertos no cuesta ni
 * una animación más.
 */
function Hedor({ lado }: { lado: number }) {
  arrancarReloj();
  return (
    <>
      {HEDOR.map((nube, i) => {
        const tam = lado * nube.r;
        const paso = (t: number) => (t + nube.desfase) % 1;
        const tramos = [0, 0.25, 0.5, 0.75, 1];
        return (
          <Animated.View
            key={i}
            style={[
              estilos.vaho,
              {
                width: tam,
                height: tam,
                borderRadius: tam / 2,
                left: lado * nube.x - tam / 2,
                top: lado * 0.55,
                opacity: reloj.interpolate({
                  inputRange: tramos,
                  outputRange: tramos.map((t) => 0.42 * Math.sin(paso(t) * Math.PI)),
                }),
                transform: [
                  {
                    translateY: reloj.interpolate({
                      inputRange: tramos,
                      outputRange: tramos.map((t) => -paso(t) * lado * 0.45),
                    }),
                  },
                  {
                    scale: reloj.interpolate({
                      inputRange: tramos,
                      outputRange: tramos.map((t) => 0.5 + paso(t) * 1.1),
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </>
  );
}

/**
 * El resplandor de detrás, según cuánto brille.
 *
 * - 1: el de siempre, el de una mascota reluciente.
 * - 2: más grande y más fuerte, y late despacio.
 * - 3: el del primero de la tabla: aura que late y destellos que se encienden
 *   y se apagan alrededor.
 *
 * Todo sale del reloj compartido, así que una tabla llena de primeros no
 * añade animaciones. El degradado va en SVG y no en círculos de color plano:
 * apilados se les ve el borde, y lo que se busca es que no se sepa dónde
 * acaba.
 */
export function Aura({ lado, nivel, desfase = 0 }: { lado: number; nivel: number; desfase?: number }) {
  const aura = AURA[Math.max(0, Math.min(3, nivel))];
  if (!aura) return null;
  if (nivel >= 2) arrancarReloj();
  const grande = lado * aura.tam;
  const margen = (grande - lado) / 2;
  const halo = (
    <Svg width={grande} height={grande} pointerEvents="none">
      <Defs>
        <RadialGradient id={`brilloMascota${nivel}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={colores.oro} stopOpacity={aura.fuerza} />
          <Stop offset="55%" stopColor={colores.oro} stopOpacity={aura.fuerza * 0.36} />
          <Stop offset="100%" stopColor={colores.oro} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#brilloMascota${nivel})`} />
    </Svg>
  );
  const sitio = { top: -margen, left: -margen, width: grande, height: grande };
  if (nivel < 2) {
    return (
      <View style={[estilos.halo, sitio]} pointerEvents="none">
        {halo}
      </View>
    );
  }
  return (
    <>
      <Animated.View
        style={[
          estilos.halo,
          sitio,
          {
            opacity: reloj.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0.7, 1, 0.7],
            }),
            transform: [
              {
                scale: reloj.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.94, 1.04, 0.94],
                }),
              },
            ],
          },
        ]}
        pointerEvents="none"
      >
        {halo}
      </Animated.View>
      {nivel >= 3 &&
        DESTELLOS.map((d, i) => {
          const punto = Math.max(4, lado * d.r);
          const curva = parpadeo((d.desfase + desfase) % 1);
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                estilos.destello,
                {
                  width: punto,
                  height: punto,
                  left: lado * d.x - punto / 2,
                  top: lado * d.y - punto / 2,
                  opacity: reloj.interpolate(curva),
                  transform: [
                    { rotate: '45deg' },
                    {
                      scale: reloj.interpolate({
                        inputRange: curva.inputRange,
                        outputRange: curva.outputRange.map((o) => 0.4 + o * 0.8),
                      }),
                    },
                  ],
                },
              ]}
            />
          );
        })}
    </>
  );
}

/**
 * Un destello que se enciende una vez por vuelta del reloj, en su momento.
 * Los puntos de la curva van ordenados aunque el desfase la parta en dos.
 */
function parpadeo(fase: number): { inputRange: number[]; outputRange: number[] } {
  const picos = [
    [fase, 0],
    [(fase + 0.12) % 1, 1],
    [(fase + 0.24) % 1, 0],
  ];
  const puntos = new Map<number, number>([[0, 0], [1, 0]]);
  for (const [x, y] of picos) puntos.set(x, y);
  // Si el destello cruza el final de la vuelta, el principio lo continúa.
  if (fase + 0.24 > 1) {
    const enCero = fase + 0.12 > 1 ? 1 - ((fase + 0.12 - 1) / 0.12) : (fase + 0.24 - 1) / 0.12;
    puntos.set(0, Math.max(0, Math.min(1, enCero)));
    puntos.set(1, puntos.get(0)!);
  }
  const orden = [...puntos.entries()].sort((a, b) => a[0] - b[0]);
  return { inputRange: orden.map(([x]) => x), outputRange: orden.map(([, y]) => y) };
}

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
  accesorios,
}: Props) {
  const mugre = suciedad(estado);
  /*
    Un cadáver no brilla, no anda y no pone caras. Se queda tirado donde cayó,
    y lo que manden desde fuera —que ande, que persiga una pelota, que
    reluzca— deja de valer: en el parque no se para a cada sitio a preguntar
    si el bicho sigue vivo, se pregunta aquí una vez.
  */
  const muerta = estado.muerta;
  const nivel = muerta ? 0 : nivelDe(brillo ?? (reluce(estado) && !sprite));
  const edad = edadDe(mascota, Date.now());
  const escala = conEtapa ? tamanoDe(mascota, Date.now()) : 1;

  /*
    Su propia hoja: patas arriba, con las equis en los ojos y el alma que se
    le va. Cada especie se muere a su manera.
  */
  const cara = animo(estado);
  // Sin sprite propio: enferma y hambrienta se ven; con la barra en rojo
  // llora; si no, de pie. El llanto de vez en cuando lo pone la rutina.
  const poseSuelta: EstadoSprite =
    cara === 'sick' || cara === 'hungry' ? cara : estado.felicidad <= 39 ? 'sad' : cara === 'happy' ? 'happy' : 'idle';
  const pose: EstadoSprite = muerta ? 'dead' : sprite ?? poseSuelta;
  /*
    Cuántas manchas se ven, y cuánto queda de cada una. Sin baño en marcha son
    todas enteras y salen tantas como mugre lleve; durante el baño manda lo que
    diga la esponja, que es lo que permite borrarlas de una en una.
  */
  const manchas = useMemo(
    () =>
      manchasDe(edad).map((mancha, i) => ({
        ...mancha,
        vida: manchasVivas ? (manchasVivas[i] ?? 0) : i < Math.ceil(mugre * MANCHAS.length) ? 1 : 0,
      })).filter((mancha) => mancha.vida > 0),
    [mugre, manchasVivas, edad]
  );
  const hayMugre = manchas.length > 0;

  return (
    <View style={{ width: lado, height: lado }}>
      {/*
        El resplandor va en degradado y no en dos círculos de color plano:
        apilados se les ve el borde, y lo que se busca es que no se sepa dónde
        acaba. Un degradado radial sólo lo da el SVG.
      */}
      <Aura lado={lado} nivel={nivel} desfase={desfase} />

      <View style={muerta ? estilos.tirada : undefined}>
        <Cuerpo como={muerta ? 'ninguno' : meneo} desfase={desfase}>
          <SpriteMascota
            especie={mascota.especie}
            estado={pose}
            lado={lado}
            ritmo={muerta ? 'lento' : ritmo}
            desfase={desfase}
            espejo={espejo}
            hechura={hechuraDe(estado.peso, estado.flaca)}
            edad={edad}
            escala={escala}
            quieta={quieta}
            accesorios={
              /* Lo que llevaba puesto se lo lleva la muerte: no se le pintan
                 las gafas a un cadáver, y además al resucitar las pierde. */
              muerta ? {} : accesorios ?? normalizarAccesorios(mascota.accesorios)
            }
            colores={normalizarColores(mascota.colores)}
          />
        </Cuerpo>
      </View>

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

      {muerta && (
        <View style={estilos.encima} pointerEvents="none">
          <Hedor lado={lado} />
          <Moscas lado={lado} fuerza={1} />
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  halo: { position: 'absolute' },
  destello: { position: 'absolute', backgroundColor: '#FFF4C2', borderRadius: 1 },
  encima: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  mancha: { position: 'absolute', backgroundColor: '#6B5536' },
  mosca: { position: 'absolute', backgroundColor: '#9A9280' },
  // Algo apagada, que se note que ya no está. El dibujo hace lo demás.
  tirada: { opacity: 0.8 },
  vaho: { position: 'absolute', backgroundColor: '#5E7A3A' },
});
