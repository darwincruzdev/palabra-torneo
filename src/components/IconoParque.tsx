import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import type { Icono } from '../game/parque';
import { DURA_ICONO } from '../game/mundoParque';
import { Pixelado } from './Pixelado';

/**
 * Lo que se le ve encima de la cabeza a una mascota del parque.
 *
 * Sin globo ni letras: un dibujo de once píxeles con su contorno, que asoma,
 * sube un poco y se va. Quién lo lleva y cuándo lo decide `mundoParque.ts`,
 * que nunca deja más de tres a la vez.
 */
const O = '#16181F';

const DIBUJOS: Record<Icono, { filas: string[]; tintas: Record<string, string> }> = {
  corazon: {
    filas: [
      '.ooo...ooo.',
      'orrro.orrro',
      'orwrrorrrro',
      'orrrrrrrrro',
      'orrrrrrrrdo',
      '.orrrrrrdo.',
      '..orrrrdo..',
      '...orrdo...',
      '....odo....',
      '.....o.....',
    ],
    tintas: { o: O, r: '#FF5C7A', w: '#FFD3DB', d: '#C9365A' },
  },
  sorpresa: {
    filas: [
      '.oooo...ooo.',
      'oyyyyo.oyyyo',
      'oyooyyooyyyo',
      '.o.oyyooyyyo',
      '..oyyo.oyyyo',
      '.oyyo..oyyyo',
      '.oyyo...oyo.',
      '..oo....oyo.',
      '.oyyo...ooo.',
      '.oyyo..oyyyo',
      '..oo....ooo.',
    ],
    tintas: { o: O, y: '#FFD84D' },
  },
  nota: {
    filas: [
      '...ooooooo.',
      '...obbbbbo.',
      '...obooobo.',
      '...obo.obo.',
      '...obo.obo.',
      '.ooobo.obo.',
      'obbbbooobo.',
      'obwbbobbbo.',
      '.obboobbbo.',
      '..oo..ooo..',
    ],
    tintas: { o: O, b: '#7FD0FF', w: '#E3F6FF' },
  },
  zzz: {
    filas: [
      '.....ooooo.',
      '.....ozzzo.',
      '.....oozo..',
      '.....ozoo..',
      'oooooozzzo.',
      'ozzzzooooo.',
      'ooozzo.....',
      '.ozzo......',
      'ozzooo.....',
      'ozzzzo.....',
      'oooooo.....',
    ],
    tintas: { o: O, z: '#C9D6FF' },
  },
  huella: {
    filas: [
      '...oo.oo...',
      '..ohhohho..',
      '.oohhohhoo.',
      'ohhoo.oohho',
      'ohho.o.ohho',
      '.ooohhhooo.',
      '..ohhhhho..',
      '.ohhhhhhho.',
      '.ohhhohhho.',
      '..ooo.ooo..',
    ],
    tintas: { o: O, h: '#F0C48E' },
  },
  destello: {
    filas: [
      '....ooo....',
      '....owo....',
      '...oywyo...',
      '.oooywyooo.',
      'owwwwwwwwwo',
      '.oooywyooo.',
      '...oywyo...',
      '....owo....',
      '....ooo....',
    ],
    tintas: { o: O, y: '#FFE27A', w: '#FFF8D6' },
  },
  manzana: {
    filas: [
      '.....ooo...',
      '....oovgo..',
      '.ooooooooo.',
      'orrrrrrrrro',
      'orwrrrrrrdo',
      'orwrrrrrrdo',
      'orrrrrrrrdo',
      '.orrrrrrdo.',
      '..orrrrdo..',
      '...ooooo...',
    ],
    tintas: { o: O, r: '#F0523D', w: '#FFC2B3', d: '#B8322A', v: '#8A5A33', g: '#6CC04A' },
  },
  enfado: {
    filas: [
      '..ooo.ooo..',
      '..oro.oro..',
      'ooorooorooo',
      'orrro.orrro',
      'ooooo.ooooo',
      '...........',
      'ooooo.ooooo',
      'orrro.orrro',
      'ooorooorooo',
      '..oro.oro..',
      '..ooo.ooo..',
    ],
    tintas: { o: O, r: '#FF5A4A' },
  },
  gota: {
    filas: [
      '...oo...',
      '..oabo..',
      '..oabo..',
      '.oabbbo.',
      '.oabbbo.',
      'oabbbbco',
      'oabbbbco',
      'obbbbcco',
      '.obbcco.',
      '..oooo..',
    ],
    tintas: { o: O, a: '#E6F7FF', b: '#86D1F7', c: '#55A8DB' },
  },
  // Un bocadillo con los ojos verdes, entornados.
  envidia: {
    filas: [
      '.ooooooooooo.',
      'owwwwwwwwwwwo',
      'owvvwwwwwvvwo',
      'owvvvvwvvvvwo',
      'owvgovwvgovwo',
      'owwvvvwvvvwwo',
      'owwwwwwwwwwwo',
      '.oooowwooooo.',
      '....owo......',
      '....oo.......',
    ],
    tintas: { o: O, w: '#F4F7EE', v: '#3FA34D', g: '#C8F27A' },
  },
};

const NATIVO = Platform.OS !== 'web';

export const IconoParque = memo(function IconoParque({ icono }: { icono: Icono }) {
  const sale = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const vida = Animated.timing(sale, {
      toValue: 1,
      duration: DURA_ICONO - 80,
      easing: Easing.linear,
      useNativeDriver: NATIVO,
    });
    vida.start();
    return () => vida.stop();
  }, [sale]);

  const { filas, tintas } = DIBUJOS[icono];
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        estilos.icono,
        {
          opacity: sale.interpolate({ inputRange: [0, 0.06, 0.82, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            {
              translateY: sale.interpolate({
                inputRange: [0, 0.12, 0.82, 1],
                outputRange: [7, 0, -3, -9],
              }),
            },
            {
              scale: sale.interpolate({
                inputRange: [0, 0.08, 0.14, 1],
                outputRange: [0.4, 1.18, 1, 1],
              }),
            },
          ],
        },
      ]}
    >
      <Pixelado filas={filas} tintas={tintas} pixel={1.6} />
    </Animated.View>
  );
});

const estilos = StyleSheet.create({
  // A un lado de la cabeza: encima está el cartel con el nombre.
  icono: { position: 'absolute', top: 6, right: -12 },
});
