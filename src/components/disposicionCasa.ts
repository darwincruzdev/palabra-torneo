import type { CasaMascota } from '../game/casa';
import { MEDIDAS_CASA } from './medidasCasa';

/**
 * Dónde va cada cosa en la casa. Sin React, para poder probarlo en Node.
 *
 * Todo en unidades de la rejilla de las mascotas —64 por fotograma—, contando
 * desde la esquina de arriba a la izquierda. La habitación mide siempre 156
 * de alto y lo que haga falta de ancho: en un móvil unas 157, en el
 * escritorio más de 220. Los muebles se reparten según lo que haya.
 */
export const ALTO_SALA = MEDIDAS_CASA.fondo_base.alto;
/** Donde la pared toca el suelo: la constante `SUELO` de `fondos.py`. */
export const LINEA_SUELO = 96;
/** Donde pisa la mascota cuando está en su sitio. */
export const PISA = 125.5;
/** Lo que cuelga: del techo o de la pared. Lo demás va en el suelo, contra ella. */
export const COLGADOS: Partial<Record<string, number>> = {
  adorno_bombilla: MEDIDAS_CASA.adorno_bombilla.alto,
  adorno_reloj: 74,
};
/** Donde se apoya un adorno de pie. */
const PIE_ADORNO = 104;
/** Lo que levanta el colchón los pies del bicho del suelo. */
const ALTO_COLCHON = 6;

export type Sitio = { x: number; y: number };

/** Una pieza colocada: el centro por abajo, y a qué escala. */
export type Colocada = Sitio & { escala: number };

export type Disposicion = {
  fondo: Colocada;
  /** Donde está de pie la mascota. */
  hogar: Sitio;
  alfombra: Colocada;
  cama: Colocada;
  /** Donde pisa al tumbarse en la cama. */
  dormir: Sitio;
  cuenco: Colocada;
  /** Donde se pone para comer del cuenco, y donde cae la comida. */
  comer: Sitio;
  servir: Sitio;
  adorno: Colocada;
};

/**
 * `ancho` es el de la sala en unidades y `tam` lo grande que está la mascota.
 *
 * La cama va a su medida —en la de una cachorra, una grandota no cabría—,
 * hasta un tope que la deja caber en un móvil.
 */
export function disposicion(ancho: number, tam: number, casa: CasaMascota): Disposicion {
  const centro = ancho / 2;
  const escala = Math.min(1.15, Math.max(0.8, tam));
  const mitad = (MEDIDAS_CASA.cama_caja.ancho / 2) * escala;
  const cama = { x: Math.max(mitad - 3, centro - 64), y: 113, escala };
  // Con cama, un paso a la derecha para no taparla.
  const hogar = { x: centro + (casa.cama ? 9 : 0), y: PISA };
  const cuenco = { x: Math.min(ancho - 21, centro + 60), y: 133, escala: 1 };
  return {
    fondo: { x: centro, y: ALTO_SALA, escala: 1 },
    hogar,
    cama,
    dormir: { x: cama.x, y: cama.y - ALTO_COLCHON * escala },
    alfombra: { x: hogar.x, y: PISA + 14, escala: 1 },
    cuenco,
    comer: { x: cuenco.x - 17 - 18 * tam, y: PISA },
    servir: { x: cuenco.x, y: cuenco.y - 19 },
    adorno: {
      x: Math.min(ancho - 31, centro + 64),
      y: COLGADOS[casa.adorno ?? ''] ?? PIE_ADORNO,
      escala: 1,
    },
  };
}
