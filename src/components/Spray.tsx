import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Texto } from './Texto';
import { arrancarReloj, reloj } from './reloj';
import { giroDelSpray, type Logro, type Rareza } from '../game/logros';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

/**
 * La pegatina que alguien pone junto a su cuadrícula del día.
 *
 * Es lo único de los logros que ven los demás, así que carga con todo el gesto:
 * va girada, con el borde grueso de las pegatinas de verdad y el color del
 * canto diciendo lo que costó conseguirla.
 */

/** El color del borde según lo que costó. */
const BORDE: Record<Rareza, string> = {
  comun: '#F2F5F8',
  raro: colores.acento,
  epico: '#A06BE8',
  legendario: colores.oro,
  legendarioVivo: colores.oro,
  // El mítico no lleva color fijo: lleva degradado, y se pinta aparte.
  mitico: '#FFFFFF',
};

/** Los míticos y el campeón del mundo llevan brillo que recorre la pegatina. */
function conBrillo(rareza: Rareza): boolean {
  return rareza === 'mitico' || rareza === 'legendarioVivo';
}

/**
 * El iris del borde mítico.
 *
 * Es un degradado de verdad y no una animación de color a propósito: los
 * colores no pueden ir por el driver nativo, así que animarlos obligaría a
 * mover la rueda desde JavaScript en cada fotograma. Así el iris es fijo y lo
 * único que se mueve es el brillo, que sí es una transformación.
 */
const IRIS = ['#7BE0FF', '#A06BE8', '#FF8FD0', '#F3C64B', '#7BE0FF'];

/**
 * Lo que ya se ha visto pegarse en esta sesión.
 *
 * La animación de pegado es para la primera vez, no para cada vez que la
 * pantalla se vuelve a dibujar: sin esto, bajar y subir por las jornadas haría
 * saltar las pegatinas una y otra vez.
 */
const yaPegadas = new Set<string>();

type Props = {
  logro: Logro;
  /** De quién es y de qué día: deciden el giro, que así no cambia al repintar. */
  uid: string;
  fecha: string;
  /** La versión numerada: sólo el primero de la liga que lo consigue. */
  numerada?: boolean;
  /** Pequeña, para las listas. */
  mini?: boolean;
  /** Sin giro ni pegado, para listas y vistas previas. El brillo sigue. */
  quieta?: boolean;
};

export function Spray({ logro, uid, fecha, numerada, mini, quieta }: Props) {
  const giro = quieta ? 0 : giroDelSpray(uid, fecha);
  const brilla = conBrillo(logro.rareza);
  const esMitica = logro.rareza === 'mitico';

  /* ----------------------------------------------------- el pegado */

  const clave = `${uid}:${fecha}:${logro.id}`;
  const nueva = !quieta && !yaPegadas.has(clave);
  const pegado = useRef(new Animated.Value(nueva ? 0 : 1)).current;

  useEffect(() => {
    if (!nueva) return;
    yaPegadas.add(clave);
    Animated.timing(pegado, {
      toValue: 1,
      duration: 340,
      easing: Easing.out(Easing.back(2)),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [clave, nueva, pegado]);

  useEffect(() => {
    if (brilla) arrancarReloj();
  }, [brilla]);

  const alto = mini ? 30 : 42;
  const bordeAncho = mini ? 2 : 3;

  const entrada = {
    opacity: pegado,
    transform: [
      { rotate: `${giro}deg` },
      {
        scale: pegado.interpolate({
          inputRange: [0, 1],
          // Llega de más arriba y se asienta: es el gesto de pegar algo.
          outputRange: [1.45, 1],
        }),
      },
    ],
  };

  return (
    <Animated.View style={[estilos.caja, entrada]}>
      {esMitica && (
        <View style={[StyleSheet.absoluteFill, estilos.iris]} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="iris" x1="0" y1="0" x2="1" y2="1">
                {IRIS.map((color, n) => (
                  <Stop key={color + n} offset={`${(n / (IRIS.length - 1)) * 100}%`} stopColor={color} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" rx={radio.md} fill="url(#iris)" />
          </Svg>
        </View>
      )}

      <View
        style={[
          estilos.pegatina,
          {
            minHeight: alto,
            paddingHorizontal: mini ? espaciado.xs : espaciado.sm,
          },
          /**
           * El mítico no lleva borde sino margen: el iris va detrás y asoma
           * justo por el hueco que deja el relleno. Con un borde encima, por
           * transparente que fuera, el relleno lo taparía entero.
           */
          esMitica
            ? { margin: bordeAncho }
            : { borderWidth: bordeAncho, borderColor: BORDE[logro.rareza] },
        ]}
      >
        <Texto style={[estilos.emoji, mini && estilos.emojiMini]}>{logro.emoji}</Texto>
        <Texto style={[estilos.texto, mini && estilos.textoMini]} numberOfLines={1}>
          {logro.texto}
          {numerada ? ' #1' : ''}
        </Texto>
      </View>

      {brilla && <Brillo alto={alto} dorado={logro.rareza === 'legendarioVivo'} />}
    </Animated.View>
  );
}

/**
 * El brillo que recorre la pegatina.
 *
 * Una barra clara inclinada que cruza de lado a lado. Va por transformación y
 * no por color para poder salir del hilo de JavaScript en el móvil, que es lo
 * que hace que veinte de éstas en una tabla no la hagan ir a tirones.
 */
function Brillo({ alto, dorado }: { alto: number; dorado: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, estilos.recorte]} pointerEvents="none">
      <Animated.View
        style={[
          estilos.brillo,
          {
            height: alto * 2.4,
            backgroundColor: dorado ? 'rgba(243,198,75,0.55)' : 'rgba(255,255,255,0.45)',
            transform: [
              { rotate: '18deg' },
              {
                translateX: reloj.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-90, 260],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    alignSelf: 'flex-start',
    /**
     * La sombra va aquí y no en la pegatina porque el recorte del brillo la
     * comería: lo que se recorta no puede proyectar nada fuera.
     */
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  iris: {
    borderRadius: radio.md,
    overflow: 'hidden',
  },
  pegatina: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radio.md,
    backgroundColor: colores.elevado,
    paddingVertical: 4,
    // Deja ver el iris por debajo en las míticas, que llevan el borde a nada.
    margin: 0,
  },
  recorte: {
    borderRadius: radio.md,
    overflow: 'hidden',
  },
  brillo: {
    position: 'absolute',
    top: -14,
    width: 16,
  },
  emoji: { fontSize: escala.normal },
  emojiMini: { fontSize: escala.pequeno },
  texto: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.micro,
    letterSpacing: 0.8,
  },
  textoMini: { fontSize: 9 },
});

/**
 * La pegatina reducida a su emoji, del tamaño de la corona del tablero.
 *
 * En la lista de la jornada cada fila ya lleva avatar, nombre, patrón y nota,
 * y una pegatina entera con su frase no cabe sin empujar el patrón fuera. Lo
 * que queda es el emoji con el canto de su rareza, que es lo que se reconoce
 * de un vistazo cuando ya sabes cuál es cuál.
 */
export function SprayIcono({ logro, lado = 22 }: { logro: Logro; lado?: number }) {
  const esMitica = logro.rareza === 'mitico';

  useEffect(() => {
    if (conBrillo(logro.rareza)) arrancarReloj();
  }, [logro.rareza]);

  return (
    <View style={[iconos.caja, { width: lado, height: lado }]}>
      {esMitica && (
        <View style={[StyleSheet.absoluteFill, iconos.iris]} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="irisMini" x1="0" y1="0" x2="1" y2="1">
                {IRIS.map((color, n) => (
                  <Stop
                    key={color + n}
                    offset={`${(n / (IRIS.length - 1)) * 100}%`}
                    stopColor={color}
                  />
                ))}
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" rx={6} fill="url(#irisMini)" />
          </Svg>
        </View>
      )}

      <View
        style={[
          iconos.fondo,
          esMitica
            ? { margin: 2 }
            : { borderWidth: 1.5, borderColor: BORDE[logro.rareza] },
        ]}
      >
        <Texto style={[iconos.emoji, { fontSize: Math.round(lado * 0.6) }]}>
          {logro.emoji}
        </Texto>
      </View>

      {conBrillo(logro.rareza) && (
        <View style={[StyleSheet.absoluteFill, iconos.recorte]} pointerEvents="none">
          <Animated.View
            style={[
              iconos.brillo,
              {
                height: lado * 2.4,
                backgroundColor:
                  logro.rareza === 'legendarioVivo'
                    ? 'rgba(243,198,75,0.55)'
                    : 'rgba(255,255,255,0.45)',
                transform: [
                  { rotate: '18deg' },
                  {
                    translateX: reloj.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-14, lado + 14],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const iconos = StyleSheet.create({
  caja: { borderRadius: 6 },
  iris: { borderRadius: 6, overflow: 'hidden' },
  fondo: {
    flex: 1,
    borderRadius: 6,
    backgroundColor: colores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recorte: { borderRadius: 6, overflow: 'hidden' },
  brillo: { position: 'absolute', top: -6, width: 7 },
  emoji: { textAlign: 'center' },
});
