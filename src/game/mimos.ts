import type { EstadoSprite } from '../components/hojasMascota';
import { llantoConstante } from './llanto';
import type { Estado } from './mascotas';

/**
 * Las caricias: dónde le pones el dedo y cómo le sienta.
 *
 * Tres zonas, de arriba abajo, y cada una con su hoja. Sin React, para que se
 * pueda probar.
 */
export type ZonaMimo = 'cabeza' | 'barriga' | 'pies';

/** Dónde pisa, en partes del sprite: los pies están pintados justo encima. */
const SUELO = 0.96;
/** De la barbilla al suelo, dónde deja de ser barriga y empiezan los pies. */
const HASTA_LOS_PIES = 0.58;
/** De alto que tienen, como poco, barriga y pies juntos: a la cachorra casi no le queda. */
const CUERPO = 0.26;
/** Lo que hay que pasarse de la raya para cambiar de zona. */
const HOLGURA = 0.03;

/**
 * Qué le estás tocando. `alto` va de 0, arriba del sprite, a 1, abajo, y
 * `barbilla` es dónde la tiene ella, que en una cachorra queda mucho más baja.
 *
 * Con `antes`, el dedo justo en la raya no la hace dudar entre dos caricias.
 */
export function zonaDe(alto: number, barbilla: number, antes: ZonaMimo | null = null): ZonaMimo {
  barbilla = Math.min(barbilla, SUELO - CUERPO);
  const pies = barbilla + (SUELO - barbilla) * HASTA_LOS_PIES;
  const aqui = (y: number): ZonaMimo => (y < barbilla ? 'cabeza' : y < pies ? 'barriga' : 'pies');
  const ahora = aqui(alto);
  if (antes && (aqui(alto - HOLGURA) === antes || aqui(alto + HOLGURA) === antes)) return antes;
  return ahora;
}

/** Si está demasiado mal para disfrutarlo del todo. */
export function mimoApagado(estado: Estado): boolean {
  return estado.enferma || estado.agonia || llantoConstante(estado.felicidad);
}

export function poseDeMimo(zona: ZonaMimo, apagado: boolean): EstadoSprite {
  return `${apagado ? 'triste' : 'mimo'}_${zona}`;
}
