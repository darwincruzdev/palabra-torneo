import type { ImageSourcePropType } from 'react-native';
import type { HoraParque, Sitio } from '../game/fondoParque';

/** Lo escribe `assets/parque/fondos.py`: no se toca a mano. */

/** Dónde va lo que se mueve, en píxeles del dibujo: x, y, ancho y alto. */
export type Caja = readonly [number, number, number, number];

export type FondoPintado = {
  cielo: ImageSourcePropType;
  quieto: ImageSourcePropType;
  mueve: ImageSourcePropType;
  caja: Caja;
};

export const FONDOS: Record<Sitio, Record<HoraParque, FondoPintado>> = {
  prado: {
    amanecer: {
      cielo: require('../../assets/parque/prado_amanecer_cielo.png'),
      quieto: require('../../assets/parque/prado_amanecer.png'),
      mueve: require('../../assets/parque/prado_amanecer_mueve.png'),
      caja: [17, 46, 103, 28],
    },
    dia: {
      cielo: require('../../assets/parque/prado_dia_cielo.png'),
      quieto: require('../../assets/parque/prado_dia.png'),
      mueve: require('../../assets/parque/prado_dia_mueve.png'),
      caja: [17, 46, 103, 28],
    },
    atardecer: {
      cielo: require('../../assets/parque/prado_atardecer_cielo.png'),
      quieto: require('../../assets/parque/prado_atardecer.png'),
      mueve: require('../../assets/parque/prado_atardecer_mueve.png'),
      caja: [17, 46, 103, 28],
    },
    noche: {
      cielo: require('../../assets/parque/prado_noche_cielo.png'),
      quieto: require('../../assets/parque/prado_noche.png'),
      mueve: require('../../assets/parque/prado_noche_mueve.png'),
      caja: [17, 46, 103, 28],
    },
  },
  lago: {
    amanecer: {
      cielo: require('../../assets/parque/lago_amanecer_cielo.png'),
      quieto: require('../../assets/parque/lago_amanecer.png'),
      mueve: require('../../assets/parque/lago_amanecer_mueve.png'),
      caja: [0, 39, 246, 68],
    },
    dia: {
      cielo: require('../../assets/parque/lago_dia_cielo.png'),
      quieto: require('../../assets/parque/lago_dia.png'),
      mueve: require('../../assets/parque/lago_dia_mueve.png'),
      caja: [0, 39, 246, 68],
    },
    atardecer: {
      cielo: require('../../assets/parque/lago_atardecer_cielo.png'),
      quieto: require('../../assets/parque/lago_atardecer.png'),
      mueve: require('../../assets/parque/lago_atardecer_mueve.png'),
      caja: [0, 39, 246, 68],
    },
    noche: {
      cielo: require('../../assets/parque/lago_noche_cielo.png'),
      quieto: require('../../assets/parque/lago_noche.png'),
      mueve: require('../../assets/parque/lago_noche_mueve.png'),
      caja: [0, 39, 246, 68],
    },
  },
  cerezos: {
    amanecer: {
      cielo: require('../../assets/parque/cerezos_amanecer_cielo.png'),
      quieto: require('../../assets/parque/cerezos_amanecer.png'),
      mueve: require('../../assets/parque/cerezos_amanecer_mueve.png'),
      caja: [0, 89, 246, 9],
    },
    dia: {
      cielo: require('../../assets/parque/cerezos_dia_cielo.png'),
      quieto: require('../../assets/parque/cerezos_dia.png'),
      mueve: require('../../assets/parque/cerezos_dia_mueve.png'),
      caja: [0, 89, 246, 9],
    },
    atardecer: {
      cielo: require('../../assets/parque/cerezos_atardecer_cielo.png'),
      quieto: require('../../assets/parque/cerezos_atardecer.png'),
      mueve: require('../../assets/parque/cerezos_atardecer_mueve.png'),
      caja: [0, 89, 246, 9],
    },
    noche: {
      cielo: require('../../assets/parque/cerezos_noche_cielo.png'),
      quieto: require('../../assets/parque/cerezos_noche.png'),
      mueve: require('../../assets/parque/cerezos_noche_mueve.png'),
      caja: [0, 89, 246, 9],
    },
  },
};

export const NUBES: Record<HoraParque, readonly ImageSourcePropType[]> = {
  amanecer: [require('../../assets/parque/nube_amanecer_0.png'), require('../../assets/parque/nube_amanecer_1.png')],
  dia: [require('../../assets/parque/nube_dia_0.png'), require('../../assets/parque/nube_dia_1.png')],
  atardecer: [require('../../assets/parque/nube_atardecer_0.png'), require('../../assets/parque/nube_atardecer_1.png')],
  noche: [require('../../assets/parque/nube_noche_0.png'), require('../../assets/parque/nube_noche_1.png')],
};

/** Lo que miden las nubes, en píxeles del dibujo. */
export const MEDIDA_NUBES: readonly (readonly [number, number])[] = [[46, 17], [30, 11]];
