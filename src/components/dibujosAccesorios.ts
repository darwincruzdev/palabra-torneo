/**
 * El tamaño de cada dibujo de accesorio y el punto que se apoya en su
 * ranura, en la rejilla de 64 (la mitad que el PNG).
 *
 * GENERADO por assets/mascotas/accesorios/dibujar.py: no se toca a mano.
 */
import type { IdAccesorio } from '../game/accesorios';

export type Dibujo = { tam: [number, number]; ancla: [number, number] };

export type Dibujos = {
  frente: Dibujo;
  /** De perfil, mirando a la derecha. Sin él, de lado se usa el de frente. */
  perfil?: Dibujo;
  /** Si el de frente apunta a la derecha y de perfil debe caer hacia atrás. */
  apuntaDer?: boolean;
};

export const DIBUJOS: Record<IdAccesorio, Dibujos> = {
  alas_angel: { frente: { tam: [60, 28], ancla: [30, 21] }, perfil: { tam: [32, 28], ancla: [30, 21] } },
  aura_dorada: { frente: { tam: [60, 66], ancla: [30, 38.5] } },
  boina: { frente: { tam: [28, 12], ancla: [14, 9] }, apuntaDer: true },
  bufanda_rayas: { frente: { tam: [26, 15], ancla: [13, 2] }, perfil: { tam: [18, 15], ancla: [10, 2] } },
  cadena_oro: { frente: { tam: [24, 15], ancla: [12, 2] }, perfil: { tam: [14, 15], ancla: [5, 2] } },
  capa_roja: { frente: { tam: [52, 24], ancla: [26, 3] }, perfil: { tam: [30, 26], ancla: [21, 3] } },
  casco_vikingo: { frente: { tam: [38, 22], ancla: [19, 13] } },
  corona: { frente: { tam: [24, 14], ancla: [12, 11] } },
  gafas_3d: { frente: { tam: [28, 9], ancla: [14, 4.5] }, perfil: { tam: [16, 9], ancla: [12, 4.5] } },
  gafas_meme: { frente: { tam: [28, 7], ancla: [14, 3.5] }, perfil: { tam: [16, 7], ancla: [12, 3.5] } },
  gafas_sol: { frente: { tam: [28, 9], ancla: [14, 4.5] }, perfil: { tam: [16, 9], ancla: [12, 4.5] } },
  gorra_atras: { frente: { tam: [26, 14], ancla: [13, 8] }, perfil: { tam: [28, 14], ancla: [16, 8] } },
  gorro_navidad: { frente: { tam: [32, 26], ancla: [15.5, 22] }, apuntaDer: true },
  monoculo: { frente: { tam: [28, 17], ancla: [14, 5.5] }, perfil: { tam: [16, 17], ancla: [12, 5.5] } },
  pajarita: { frente: { tam: [16, 8], ancla: [8, 1.5] }, perfil: { tam: [14, 8], ancla: [6, 1.5] } },
  panuelo_rojo: { frente: { tam: [24, 12], ancla: [12, 1.5] }, perfil: { tam: [16, 12], ancla: [7, 1.5] } },
  parche_pirata: { frente: { tam: [28, 12], ancla: [14, 6.5] }, perfil: { tam: [16, 12], ancla: [12, 6.5] } },
  sombrero_vaquero: { frente: { tam: [36, 18], ancla: [18, 15] } },
};
