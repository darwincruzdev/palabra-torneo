import type { CasaGuardada } from '../tipos';
import { compradoEl, type Mascota } from './mascotas';

/**
 * La casa de la mascota: un mueble por ranura, comprado con puntos de la
 * despensa.
 *
 * Es el gemelo de `accesorios.ts` con una diferencia de fondo: **la casa es
 * del jugador, no del bicho**. La ropa se pierde al morir; los muebles no se
 * pierden nunca, ni al morir, ni al jubilarla, ni al cambiarla con un código.
 *
 * El id empieza por su ranura (`cama_dosel`). No es manía: la regla de
 * Firestore comprueba con eso que cada mueble va en su sitio, sin tener que
 * construir otro mapa con todos en cada escritura. Los precios sí
 * están copiados allí (`preciosDeCasa`): **si cambian aquí, cambian allí**.
 */
export type RanuraCasa = 'fondo' | 'alfombra' | 'cama' | 'cuenco' | 'adorno';

/** En el orden de la tienda. */
export const RANURAS_CASA: readonly RanuraCasa[] = ['fondo', 'alfombra', 'cama', 'cuenco', 'adorno'];

export const NOMBRES_DE_RANURA_CASA: Record<RanuraCasa, string> = {
  fondo: 'Fondo',
  alfombra: 'Alfombra',
  cama: 'Cama',
  cuenco: 'Cuenco',
  adorno: 'Adorno',
};

export type Gama = 'humilde' | 'media' | 'alta';

/** De la más barata a la más cara, que es como se enseñan. */
export const GAMAS: readonly Gama[] = ['humilde', 'media', 'alta'];

export const NOMBRES_DE_GAMA: Record<Gama, string> = {
  humilde: 'Humilde',
  media: 'Clase media',
  alta: 'Clase alta',
};

export const MUEBLES = {
  fondo_sotano: { ranura: 'fondo', gama: 'humilde', nombre: 'Sótano de ladrillo', precio: 3 },
  fondo_trastero: { ranura: 'fondo', gama: 'humilde', nombre: 'Trastero con estantería', precio: 4 },
  fondo_buhardilla: { ranura: 'fondo', gama: 'humilde', nombre: 'Buhardilla de cartón y cinta', precio: 5 },
  fondo_posteres: { ranura: 'fondo', gama: 'humilde', nombre: 'Cuarto con pósteres', precio: 5 },
  fondo_cabana: { ranura: 'fondo', gama: 'media', nombre: 'Cabaña de madera', precio: 10 },
  fondo_nordico: { ranura: 'fondo', gama: 'media', nombre: 'Cuarto nórdico con plantas', precio: 13 },
  fondo_gamer: { ranura: 'fondo', gama: 'media', nombre: 'Habitación gamer', precio: 15 },
  fondo_estudio: { ranura: 'fondo', gama: 'media', nombre: 'Estudio con ventana al jardín', precio: 16 },
  fondo_atico: { ranura: 'fondo', gama: 'alta', nombre: 'Ático panorámico', precio: 32 },
  fondo_palacio: { ranura: 'fondo', gama: 'alta', nombre: 'Salón del trono', precio: 55 },

  alfombra_carton: { ranura: 'alfombra', gama: 'humilde', nombre: 'Cartón desplegado', precio: 2 },
  alfombra_periodico: { ranura: 'alfombra', gama: 'humilde', nombre: 'Hojas de periódico', precio: 2 },
  alfombra_felpudo: { ranura: 'alfombra', gama: 'humilde', nombre: 'Felpudo gastado', precio: 3 },
  alfombra_esterilla: { ranura: 'alfombra', gama: 'humilde', nombre: 'Esterilla de paja', precio: 3 },
  alfombra_rayas: { ranura: 'alfombra', gama: 'media', nombre: 'Alfombra de rayas', precio: 7 },
  alfombra_redonda: { ranura: 'alfombra', gama: 'media', nombre: 'Alfombra redonda tejida', precio: 9 },
  alfombra_cuadros: { ranura: 'alfombra', gama: 'media', nombre: 'Alfombra de cuadros', precio: 11 },
  alfombra_nube: { ranura: 'alfombra', gama: 'media', nombre: 'Alfombra de nube', precio: 12 },
  alfombra_persa: { ranura: 'alfombra', gama: 'alta', nombre: 'Alfombra persa roja', precio: 24 },
  alfombra_real: { ranura: 'alfombra', gama: 'alta', nombre: 'Alfombra real', precio: 38 },

  cama_caja: { ranura: 'cama', gama: 'humilde', nombre: 'Caja de cartón', precio: 2 },
  cama_manta: { ranura: 'cama', gama: 'humilde', nombre: 'Manta doblada', precio: 3 },
  cama_colchon: { ranura: 'cama', gama: 'humilde', nombre: 'Colchón fino', precio: 4 },
  cama_saco: { ranura: 'cama', gama: 'humilde', nombre: 'Saco de dormir', precio: 4 },
  cama_cojin: { ranura: 'cama', gama: 'media', nombre: 'Cojín mullido', precio: 9 },
  cama_puff: { ranura: 'cama', gama: 'media', nombre: 'Puff acolchado', precio: 11 },
  cama_sofa: { ranura: 'cama', gama: 'media', nombre: 'Sofá con cojines', precio: 14 },
  cama_cesta: { ranura: 'cama', gama: 'media', nombre: 'Cesta con mantita', precio: 15 },
  cama_dosel: { ranura: 'cama', gama: 'alta', nombre: 'Cama con dosel', precio: 30 },
  cama_real: { ranura: 'cama', gama: 'alta', nombre: 'Cama real de terciopelo', precio: 48 },

  cuenco_lata: { ranura: 'cuenco', gama: 'humilde', nombre: 'Lata reciclada', precio: 2 },
  cuenco_taper: { ranura: 'cuenco', gama: 'humilde', nombre: 'Tapa de táper', precio: 2 },
  cuenco_platito: { ranura: 'cuenco', gama: 'humilde', nombre: 'Platito desconchado', precio: 3 },
  cuenco_plastico: { ranura: 'cuenco', gama: 'humilde', nombre: 'Cuenco de plástico', precio: 4 },
  cuenco_ceramica: { ranura: 'cuenco', gama: 'media', nombre: 'Cuenco de cerámica', precio: 8 },
  cuenco_mantelito: { ranura: 'cuenco', gama: 'media', nombre: 'Comedero con mantelito', precio: 10 },
  cuenco_elevado: { ranura: 'cuenco', gama: 'media', nombre: 'Cuenco de acero elevado', precio: 13 },
  cuenco_doble: { ranura: 'cuenco', gama: 'media', nombre: 'Comedero doble de madera', precio: 14 },
  cuenco_marmol: { ranura: 'cuenco', gama: 'alta', nombre: 'Fuente de mármol', precio: 28 },
  cuenco_oro: { ranura: 'cuenco', gama: 'alta', nombre: 'Cáliz y bandeja de oro', precio: 42 },

  adorno_bombilla: { ranura: 'adorno', gama: 'humilde', nombre: 'Bombilla colgando', precio: 3 },
  adorno_reloj: { ranura: 'adorno', gama: 'humilde', nombre: 'Reloj de péndulo', precio: 3 },
  adorno_vela: { ranura: 'adorno', gama: 'humilde', nombre: 'Vela en platito', precio: 4 },
  adorno_planta: { ranura: 'adorno', gama: 'humilde', nombre: 'Planta en lata', precio: 5 },
  adorno_lava: { ranura: 'adorno', gama: 'media', nombre: 'Lámpara de lava', precio: 11 },
  adorno_radio: { ranura: 'adorno', gama: 'media', nombre: 'Radio retro', precio: 13 },
  adorno_cactus: { ranura: 'adorno', gama: 'media', nombre: 'Cactus con mariposita', precio: 15 },
  adorno_acuario: { ranura: 'adorno', gama: 'media', nombre: 'Acuario con pececito', precio: 18 },
  adorno_chimenea: { ranura: 'adorno', gama: 'alta', nombre: 'Chimenea de piedra', precio: 32 },
  adorno_vitrina: { ranura: 'adorno', gama: 'alta', nombre: 'Vitrina de trofeos', precio: 50 },
} as const satisfies Record<
  string,
  { ranura: RanuraCasa; gama: Gama; nombre: string; precio: number }
>;

export type IdMueble = keyof typeof MUEBLES;

/** Los de una ranura, o todos, del más barato al más caro. */
export function catalogoCasa(ranura?: RanuraCasa): IdMueble[] {
  return (Object.keys(MUEBLES) as IdMueble[])
    .filter((id) => !ranura || MUEBLES[id].ranura === ranura)
    .sort((a, b) => MUEBLES[a].precio - MUEBLES[b].precio || a.localeCompare(b));
}

/** Lo que hay puesto en la casa, ya comprobado. Sin nada, la habitación vacía. */
export type CasaMascota = Partial<Record<RanuraCasa, IdMueble>>;

export function esMueble(id: unknown): id is IdMueble {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(MUEBLES, id);
}

/** Si ese id puede ir en esa ranura. */
export function cabeEn(ranura: RanuraCasa, id: unknown): id is IdMueble {
  return esMueble(id) && MUEBLES[id].ranura === ranura;
}

/**
 * Lo guardado, limpio para pintar. Las mascotas de antes no traen `casa`, y
 * una versión más nueva puede tener muebles que ésta no conoce: en los dos
 * casos esa ranura sale vacía y no se rompe nada.
 */
export function normalizarCasa(crudo: unknown): CasaMascota {
  if (!crudo || typeof crudo !== 'object') return {};
  const limpia: CasaMascota = {};
  for (const ranura of RANURAS_CASA) {
    const id = (crudo as Record<string, unknown>)[ranura];
    if (cabeEn(ranura, id)) limpia[ranura] = id;
  }
  return limpia;
}

/** Los muebles comprados, limpios: sólo ids que existen y sin repetir. */
export function mueblesDe(mascota: { casaDesbloqueada?: unknown }): IdMueble[] {
  return [...new Set(guardados(mascota).filter(esMueble))];
}

/**
 * La lista tal y como está guardada. Al comprar se añade a ésta y no a la
 * limpia: la regla exige que lo que había siga ahí, y un mueble que esta
 * versión no conozca se perdería por el camino.
 */
function guardados(mascota: { casaDesbloqueada?: unknown }): string[] {
  const lista = Array.isArray(mascota.casaDesbloqueada) ? mascota.casaDesbloqueada : [];
  return lista.filter((id): id is string => typeof id === 'string');
}

/**
 * Poner o quitar un mueble, sin tocar las otras ranuras.
 *
 * Se guardan siempre las cinco claves, con `null` en las vacías.
 */
export function conMueble(
  actual: unknown,
  ranura: RanuraCasa,
  id: IdMueble | null,
  comprados: readonly string[]
): CasaGuardada {
  if (id !== null && !cabeEn(ranura, id)) throw new Error(`${id} no va en ${ranura}`);
  if (id !== null && !comprados.includes(id)) throw new Error(`${id} no está comprado`);
  const limpia = normalizarCasa(actual);
  const fuera = {} as Required<CasaGuardada>;
  for (const r of RANURAS_CASA) fuera[r] = r === ranura ? id : (limpia[r] ?? null);
  return fuera;
}

export type CompraMueble =
  | { ok: true; mascota: Mascota }
  | { ok: false; motivo: 'no-existe' | 'ya-comprado' | 'sin-puntos' };

/**
 * Comprar un mueble con puntos de la despensa, y ponerlo.
 *
 * Se paga igual que un accesorio (ver `comprarAccesorio`): sube `gastado` y se
 * apunta en `comprado` del día, que es lo que descuenta `despensaDe`.
 */
export function comprarMueble(
  mascota: Mascota,
  id: string,
  despensa: number,
  hoy: string
): CompraMueble {
  if (!esMueble(id)) return { ok: false, motivo: 'no-existe' };
  const tiene = guardados(mascota);
  if (tiene.includes(id)) return { ok: false, motivo: 'ya-comprado' };
  const { precio, ranura } = MUEBLES[id];
  if (despensa < precio) return { ok: false, motivo: 'sin-puntos' };
  const casaDesbloqueada = [...tiene, id];
  return {
    ok: true,
    mascota: {
      ...mascota,
      gastado: mascota.gastado + precio,
      comprado: { ...(mascota.comprado ?? {}), [hoy]: compradoEl(mascota, hoy) + precio },
      casaDesbloqueada,
      casa: conMueble(mascota.casa, ranura, id, casaDesbloqueada),
    },
  };
}
