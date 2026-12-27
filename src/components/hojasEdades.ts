/**
 * Los sprites de cachorra, joven y vieja.
 *
 * GENERADO por assets/mascotas/edades.py: no se toca a mano. Cómo es el
 * fichero de cada una está en `src/game/paquete.ts`.
 */
import type { Especie } from '../game/mascotas';
import type { Variante } from './hojasMascota';

/** Las edades con dibujos propios. La adulta es la de `hojasMascota.ts`. */
export type EdadDibujada = 'cachorra' | 'joven' | 'vieja';

export const PAQUETES: Record<Especie, Record<EdadDibujada, Record<Variante, number>>> = {
  conejo: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/conejo_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/conejo_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/conejo_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/conejo_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/conejo_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/conejo_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/conejo_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/conejo_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/conejo_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/conejo_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/conejo_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/conejo_vieja_obeso.png'),
    },
  },
  gatito: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/gatito_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/gatito_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/gatito_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/gatito_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/gatito_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/gatito_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/gatito_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/gatito_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/gatito_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/gatito_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/gatito_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/gatito_vieja_obeso.png'),
    },
  },
  hamster: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/hamster_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/hamster_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/hamster_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/hamster_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/hamster_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/hamster_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/hamster_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/hamster_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/hamster_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/hamster_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/hamster_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/hamster_vieja_obeso.png'),
    },
  },
  panda: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/panda_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/panda_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/panda_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/panda_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/panda_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/panda_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/panda_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/panda_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/panda_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/panda_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/panda_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/panda_vieja_obeso.png'),
    },
  },
  rana: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/rana_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/rana_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/rana_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/rana_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/rana_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/rana_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/rana_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/rana_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/rana_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/rana_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/rana_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/rana_vieja_obeso.png'),
    },
  },
  perro: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/perro_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/perro_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/perro_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/perro_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/perro_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/perro_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/perro_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/perro_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/perro_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/perro_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/perro_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/perro_vieja_obeso.png'),
    },
  },
  pinguino: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/pinguino_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/pinguino_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/pinguino_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/pinguino_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/pinguino_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/pinguino_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/pinguino_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/pinguino_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/pinguino_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/pinguino_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/pinguino_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/pinguino_vieja_obeso.png'),
    },
  },
  unicornio: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/unicornio_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/unicornio_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/unicornio_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/unicornio_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/unicornio_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/unicornio_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/unicornio_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/unicornio_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/unicornio_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/unicornio_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/unicornio_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/unicornio_vieja_obeso.png'),
    },
  },
  dinosaurio: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/dinosaurio_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/dinosaurio_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/dinosaurio_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/dinosaurio_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/dinosaurio_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/dinosaurio_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/dinosaurio_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/dinosaurio_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/dinosaurio_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/dinosaurio_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/dinosaurio_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/dinosaurio_vieja_obeso.png'),
    },
  },
  zorro: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/zorro_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/zorro_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/zorro_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/zorro_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/zorro_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/zorro_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/zorro_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/zorro_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/zorro_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/zorro_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/zorro_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/zorro_vieja_obeso.png'),
    },
  },
  tortuga: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/tortuga_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/tortuga_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/tortuga_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/tortuga_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/tortuga_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/tortuga_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/tortuga_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/tortuga_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/tortuga_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/tortuga_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/tortuga_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/tortuga_vieja_obeso.png'),
    },
  },
  ninfa: {
    cachorra: {
      normal: require('../../assets/mascotas/edades/ninfa_cachorra_normal.png'),
      flaco: require('../../assets/mascotas/edades/ninfa_cachorra_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/ninfa_cachorra_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/ninfa_cachorra_obeso.png'),
    },
    joven: {
      normal: require('../../assets/mascotas/edades/ninfa_joven_normal.png'),
      flaco: require('../../assets/mascotas/edades/ninfa_joven_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/ninfa_joven_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/ninfa_joven_obeso.png'),
    },
    vieja: {
      normal: require('../../assets/mascotas/edades/ninfa_vieja_normal.png'),
      flaco: require('../../assets/mascotas/edades/ninfa_vieja_flaco.png'),
      enclenque: require('../../assets/mascotas/edades/ninfa_vieja_enclenque.png'),
      obeso: require('../../assets/mascotas/edades/ninfa_vieja_obeso.png'),
    },
  },
};
