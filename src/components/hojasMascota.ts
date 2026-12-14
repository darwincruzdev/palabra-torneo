/**
 * Dónde está cada hoja de sprites.
 *
 * Escrito a mano y no con una ruta armada al vuelo porque `require` tiene que
 * ser literal: el empaquetador resuelve las rutas al compilar, no al
 * ejecutarse, y `require(`.../${especie}/${estado}.png`)` no empaqueta nada.
 * Es fea de leer y es la única forma de que los cien PNG lleguen al móvil.
 *
 * Generado desde assets/mascotas/. Si se añade una especie o un estado, aquí
 * hay que añadirlo también.
 */
import type { Especie } from '../game/mascotas';

/** Las veinte poses que sabe poner cada bicho. */
export type EstadoSprite =
  | 'angry'
  | 'celebrate'
  | 'eat'
  | 'happy'
  | 'hungry'
  | 'idle'
  | 'jump'
  | 'pet'
  | 'play'
  | 'run'
  | 'run_left'
  | 'run_right'
  | 'sad'
  | 'sick'
  | 'sleep'
  | 'sleeping'
  | 'surprised'
  | 'wake'
  | 'walk_left'
  | 'walk_right';

/** Fotogramas por hoja. Todas las hojas son una tira horizontal de seis. */
export const FOTOGRAMAS = 6;

export const HOJAS: Record<Especie, Record<EstadoSprite, number>> = {
  conejo: {
    angry: require('../../assets/mascotas/conejo/angry.png'),
    celebrate: require('../../assets/mascotas/conejo/celebrate.png'),
    eat: require('../../assets/mascotas/conejo/eat.png'),
    happy: require('../../assets/mascotas/conejo/happy.png'),
    hungry: require('../../assets/mascotas/conejo/hungry.png'),
    idle: require('../../assets/mascotas/conejo/idle.png'),
    jump: require('../../assets/mascotas/conejo/jump.png'),
    pet: require('../../assets/mascotas/conejo/pet.png'),
    play: require('../../assets/mascotas/conejo/play.png'),
    run: require('../../assets/mascotas/conejo/run.png'),
    run_left: require('../../assets/mascotas/conejo/run_left.png'),
    run_right: require('../../assets/mascotas/conejo/run_right.png'),
    sad: require('../../assets/mascotas/conejo/sad.png'),
    sick: require('../../assets/mascotas/conejo/sick.png'),
    sleep: require('../../assets/mascotas/conejo/sleep.png'),
    sleeping: require('../../assets/mascotas/conejo/sleeping.png'),
    surprised: require('../../assets/mascotas/conejo/surprised.png'),
    wake: require('../../assets/mascotas/conejo/wake.png'),
    walk_left: require('../../assets/mascotas/conejo/walk_left.png'),
    walk_right: require('../../assets/mascotas/conejo/walk_right.png'),
  },
  gatito: {
    angry: require('../../assets/mascotas/gatito/angry.png'),
    celebrate: require('../../assets/mascotas/gatito/celebrate.png'),
    eat: require('../../assets/mascotas/gatito/eat.png'),
    happy: require('../../assets/mascotas/gatito/happy.png'),
    hungry: require('../../assets/mascotas/gatito/hungry.png'),
    idle: require('../../assets/mascotas/gatito/idle.png'),
    jump: require('../../assets/mascotas/gatito/jump.png'),
    pet: require('../../assets/mascotas/gatito/pet.png'),
    play: require('../../assets/mascotas/gatito/play.png'),
    run: require('../../assets/mascotas/gatito/run.png'),
    run_left: require('../../assets/mascotas/gatito/run_left.png'),
    run_right: require('../../assets/mascotas/gatito/run_right.png'),
    sad: require('../../assets/mascotas/gatito/sad.png'),
    sick: require('../../assets/mascotas/gatito/sick.png'),
    sleep: require('../../assets/mascotas/gatito/sleep.png'),
    sleeping: require('../../assets/mascotas/gatito/sleeping.png'),
    surprised: require('../../assets/mascotas/gatito/surprised.png'),
    wake: require('../../assets/mascotas/gatito/wake.png'),
    walk_left: require('../../assets/mascotas/gatito/walk_left.png'),
    walk_right: require('../../assets/mascotas/gatito/walk_right.png'),
  },
  hamster: {
    angry: require('../../assets/mascotas/hamster/angry.png'),
    celebrate: require('../../assets/mascotas/hamster/celebrate.png'),
    eat: require('../../assets/mascotas/hamster/eat.png'),
    happy: require('../../assets/mascotas/hamster/happy.png'),
    hungry: require('../../assets/mascotas/hamster/hungry.png'),
    idle: require('../../assets/mascotas/hamster/idle.png'),
    jump: require('../../assets/mascotas/hamster/jump.png'),
    pet: require('../../assets/mascotas/hamster/pet.png'),
    play: require('../../assets/mascotas/hamster/play.png'),
    run: require('../../assets/mascotas/hamster/run.png'),
    run_left: require('../../assets/mascotas/hamster/run_left.png'),
    run_right: require('../../assets/mascotas/hamster/run_right.png'),
    sad: require('../../assets/mascotas/hamster/sad.png'),
    sick: require('../../assets/mascotas/hamster/sick.png'),
    sleep: require('../../assets/mascotas/hamster/sleep.png'),
    sleeping: require('../../assets/mascotas/hamster/sleeping.png'),
    surprised: require('../../assets/mascotas/hamster/surprised.png'),
    wake: require('../../assets/mascotas/hamster/wake.png'),
    walk_left: require('../../assets/mascotas/hamster/walk_left.png'),
    walk_right: require('../../assets/mascotas/hamster/walk_right.png'),
  },
  panda: {
    angry: require('../../assets/mascotas/panda/angry.png'),
    celebrate: require('../../assets/mascotas/panda/celebrate.png'),
    eat: require('../../assets/mascotas/panda/eat.png'),
    happy: require('../../assets/mascotas/panda/happy.png'),
    hungry: require('../../assets/mascotas/panda/hungry.png'),
    idle: require('../../assets/mascotas/panda/idle.png'),
    jump: require('../../assets/mascotas/panda/jump.png'),
    pet: require('../../assets/mascotas/panda/pet.png'),
    play: require('../../assets/mascotas/panda/play.png'),
    run: require('../../assets/mascotas/panda/run.png'),
    run_left: require('../../assets/mascotas/panda/run_left.png'),
    run_right: require('../../assets/mascotas/panda/run_right.png'),
    sad: require('../../assets/mascotas/panda/sad.png'),
    sick: require('../../assets/mascotas/panda/sick.png'),
    sleep: require('../../assets/mascotas/panda/sleep.png'),
    sleeping: require('../../assets/mascotas/panda/sleeping.png'),
    surprised: require('../../assets/mascotas/panda/surprised.png'),
    wake: require('../../assets/mascotas/panda/wake.png'),
    walk_left: require('../../assets/mascotas/panda/walk_left.png'),
    walk_right: require('../../assets/mascotas/panda/walk_right.png'),
  },
  rana: {
    angry: require('../../assets/mascotas/rana/angry.png'),
    celebrate: require('../../assets/mascotas/rana/celebrate.png'),
    eat: require('../../assets/mascotas/rana/eat.png'),
    happy: require('../../assets/mascotas/rana/happy.png'),
    hungry: require('../../assets/mascotas/rana/hungry.png'),
    idle: require('../../assets/mascotas/rana/idle.png'),
    jump: require('../../assets/mascotas/rana/jump.png'),
    pet: require('../../assets/mascotas/rana/pet.png'),
    play: require('../../assets/mascotas/rana/play.png'),
    run: require('../../assets/mascotas/rana/run.png'),
    run_left: require('../../assets/mascotas/rana/run_left.png'),
    run_right: require('../../assets/mascotas/rana/run_right.png'),
    sad: require('../../assets/mascotas/rana/sad.png'),
    sick: require('../../assets/mascotas/rana/sick.png'),
    sleep: require('../../assets/mascotas/rana/sleep.png'),
    sleeping: require('../../assets/mascotas/rana/sleeping.png'),
    surprised: require('../../assets/mascotas/rana/surprised.png'),
    wake: require('../../assets/mascotas/rana/wake.png'),
    walk_left: require('../../assets/mascotas/rana/walk_left.png'),
    walk_right: require('../../assets/mascotas/rana/walk_right.png'),
  },
};
