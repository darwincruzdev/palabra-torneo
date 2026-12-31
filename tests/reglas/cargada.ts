import { ACCESORIOS, type IdAccesorio } from '../../src/game/accesorios';
import { MUEBLES, type IdMueble } from '../../src/game/casa';
import { adoptar, type Mascota } from '../../src/game/mascotas';
import { VERSION_CLIENTE } from '../../src/game/constantes';
import { sumarDias } from '../../src/game/fecha';

/**
 * La mascota más cargada que puede existir, y la liga donde vive.
 *
 * El presupuesto de expresiones de Firestore es **por petición** y se gasta
 * en recorrer listas y mapas, así que el peor caso no es una mascota rara:
 * es la que lo tiene todo —los cien objetos de la tienda, las nueve ranuras
 * puestas, un mes de contadores y los tres niveles—. Vive aquí fuera porque
 * la usan las pruebas de las reglas y la medida del margen.
 */

export const TORNEO = 'torneo-de-prueba';
export const HOY = '2026-06-15';
export const AHORA = Date.parse(`${HOY}T12:00:00Z`);

export const TORNEO_BASE = {
  id: TORNEO,
  nombre: 'Los de prueba',
  codigo: 'ABC123',
  semilla: 'semilla-de-prueba',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: { ana: { nombre: 'Ana', avatar: 0 }, bea: { nombre: 'Bea', avatar: 1 } },
  fechaInicio: '2026-01-01',
  creado: 1767225600000,
};

export const IDS = Object.keys(ACCESORIOS) as IdAccesorio[];
export const TODOS_LOS_MUEBLES = Object.keys(MUEBLES) as IdMueble[];
const dias = (n: number, v: number) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [sumarDias(HOY, -(i + 1)), v])
  );

/**
 * Firma una mascota como lo hace la app al guardarla.
 *
 * Las reglas piden la versión del programa en todo lo que mueva comida, así
 * que una prueba que escriba sin esto no está probando lo que hace la app:
 * está probando a un cliente viejo.
 */
export function comoLaApp<T extends object>(mascota: T): T {
  return { ...mascota, cliente: VERSION_CLIENTE };
}

export const CARGADA: Mascota = {
  ...adoptar('panda', 'Osito', Date.parse('2026-05-01T10:00:00Z'), '2026-05-01', {
    principal: '#112233',
    secundario: '#445566',
    ojos: '#778899',
  }),
  hambre: 46,
  limpieza: 60,
  felicidad: 70,
  salud: 90,
  peso: 100,
  medida: AHORA - 3600_000,
  gastado: 500,
  ultimoDia: sumarDias(HOY, -1),
  cerrado: sumarDias(HOY, -1),
  ayunosTotales: 0,
  curadaEl: sumarDias(HOY, -2),
  visita: { quien: 'bea', que: 'alimentar', cuando: AHORA - 7200_000, dia: HOY },
  comido: dias(30, 3),
  regalado: dias(30, 1),
  donado: dias(30, 1),
  comprado: dias(30, 5),
  desbloqueados: [...IDS],
  accesorios: {
    cabeza: 'corona',
    ojos: 'monoculo',
    cuello: 'cadena_oro',
    espalda: 'aura_dorada',
  },
  // La casa entera: los cincuenta muebles y las cinco ranuras llenas.
  casaDesbloqueada: [...TODOS_LOS_MUEBLES],
  casa: {
    fondo: 'fondo_palacio',
    alfombra: 'alfombra_real',
    cama: 'cama_real',
    cuenco: 'cuenco_oro',
    adorno: 'adorno_vitrina',
  },
  jubiladas: 3,
  codigosUsados: ['POLLA'],
  cambioLibre: 1,
  // La app firma cada escritura con su versión; el fixture también.
  ...{ cliente: VERSION_CLIENTE },
};

/** Otra cosa en cada una de las nueve ranuras. */
export const OTRO_CONJUNTO: Pick<Mascota, 'accesorios' | 'casa'> = {
  accesorios: {
    cabeza: 'corona_cristal',
    ojos: 'gafas_estrella',
    cuello: 'collar_diamantes',
    espalda: 'alas_dragon',
  },
  casa: {
    fondo: 'fondo_atico',
    alfombra: 'alfombra_persa',
    cama: 'cama_dosel',
    cuenco: 'cuenco_marmol',
    adorno: 'adorno_chimenea',
  },
};
