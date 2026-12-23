/**
 * Lo que mide cada pieza de la casa, en la rejilla de las mascotas (64 por
 * fotograma), las filas vacías que lleva encima y cuántos fotogramas trae.
 *
 * GENERADO por assets/mascotas/casa/dibujar.py: no se toca a mano.
 */
import type { IdMueble } from '../game/casa';

/** Los muebles, y la habitación vacía de todo el mundo. */
export type PiezaCasa = IdMueble | 'fondo_base';

export const MEDIDAS_CASA: Record<PiezaCasa, { ancho: number; alto: number; aire: number; cuadros: number }> = {
  fondo_base: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_sotano: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_buhardilla: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_cabana: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_estudio: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_atico: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_palacio: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_trastero: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_posteres: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_nordico: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  fondo_gamer: { ancho: 320, alto: 156, aire: 0, cuadros: 1 },
  alfombra_carton: { ancho: 104, alto: 32, aire: 2, cuadros: 1 },
  alfombra_felpudo: { ancho: 104, alto: 32, aire: 4, cuadros: 1 },
  alfombra_rayas: { ancho: 104, alto: 32, aire: 3, cuadros: 1 },
  alfombra_nube: { ancho: 104, alto: 32, aire: 1, cuadros: 1 },
  alfombra_persa: { ancho: 104, alto: 32, aire: 2, cuadros: 1 },
  alfombra_real: { ancho: 104, alto: 32, aire: 2, cuadros: 1 },
  alfombra_periodico: { ancho: 104, alto: 32, aire: 2, cuadros: 1 },
  alfombra_esterilla: { ancho: 104, alto: 32, aire: 3, cuadros: 1 },
  alfombra_redonda: { ancho: 104, alto: 32, aire: 0, cuadros: 1 },
  alfombra_cuadros: { ancho: 104, alto: 32, aire: 3, cuadros: 1 },
  cuenco_lata: { ancho: 40, alto: 30, aire: 0, cuadros: 1 },
  cuenco_plastico: { ancho: 40, alto: 30, aire: 10, cuadros: 1 },
  cuenco_ceramica: { ancho: 40, alto: 30, aire: 9, cuadros: 1 },
  cuenco_doble: { ancho: 40, alto: 30, aire: 11, cuadros: 1 },
  cuenco_marmol: { ancho: 40, alto: 30, aire: 1, cuadros: 12 },
  cuenco_oro: { ancho: 40, alto: 30, aire: 5, cuadros: 1 },
  cuenco_taper: { ancho: 40, alto: 30, aire: 16, cuadros: 1 },
  cuenco_platito: { ancho: 40, alto: 30, aire: 15, cuadros: 1 },
  cuenco_mantelito: { ancho: 40, alto: 30, aire: 11, cuadros: 1 },
  cuenco_elevado: { ancho: 40, alto: 30, aire: 4, cuadros: 1 },
  adorno_bombilla: { ancho: 30, alto: 52, aire: 0, cuadros: 12 },
  adorno_planta: { ancho: 36, alto: 46, aire: 0, cuadros: 12 },
  adorno_lava: { ancho: 28, alto: 52, aire: 2, cuadros: 12 },
  adorno_acuario: { ancho: 48, alto: 50, aire: 4, cuadros: 12 },
  adorno_chimenea: { ancho: 56, alto: 62, aire: 0, cuadros: 12 },
  adorno_vitrina: { ancho: 48, alto: 66, aire: 1, cuadros: 12 },
  adorno_reloj: { ancho: 28, alto: 54, aire: 0, cuadros: 2 },
  adorno_vela: { ancho: 32, alto: 50, aire: 0, cuadros: 2 },
  adorno_radio: { ancho: 46, alto: 60, aire: 1, cuadros: 2 },
  adorno_cactus: { ancho: 40, alto: 58, aire: 3, cuadros: 2 },
  cama_caja: { ancho: 84, alto: 88, aire: 52, cuadros: 1 },
  cama_colchon: { ancho: 84, alto: 88, aire: 64, cuadros: 1 },
  cama_cojin: { ancho: 84, alto: 88, aire: 64, cuadros: 1 },
  cama_cesta: { ancho: 84, alto: 88, aire: 57, cuadros: 1 },
  cama_dosel: { ancho: 84, alto: 88, aire: 0, cuadros: 1 },
  cama_real: { ancho: 84, alto: 88, aire: 7, cuadros: 1 },
  cama_manta: { ancho: 84, alto: 88, aire: 68, cuadros: 1 },
  cama_saco: { ancho: 84, alto: 88, aire: 64, cuadros: 1 },
  cama_puff: { ancho: 84, alto: 88, aire: 48, cuadros: 1 },
  cama_sofa: { ancho: 84, alto: 88, aire: 46, cuadros: 1 },
};
