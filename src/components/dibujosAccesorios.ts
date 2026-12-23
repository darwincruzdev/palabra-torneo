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
  alas_dragon: { frente: { tam: [68, 36], ancla: [34, 25] }, perfil: { tam: [36, 36], ancla: [34, 25] } },
  alas_mariposa: { frente: { tam: [64, 40], ancla: [32, 23] }, perfil: { tam: [34, 40], ancla: [32, 23] } },
  antifaz_heroe: { frente: { tam: [34, 15], ancla: [17, 7] }, perfil: { tam: [24, 15], ancla: [16, 7] } },
  aura_dorada: { frente: { tam: [60, 66], ancla: [30, 38.5] } },
  auriculares_gamer: { frente: { tam: [48, 34], ancla: [24, 4.4] }, perfil: { tam: [24, 35], ancla: [13, 4.4] } },
  babero: { frente: { tam: [24, 19], ancla: [12, 2] }, perfil: { tam: [19, 19], ancla: [7, 2] } },
  boina: { frente: { tam: [28, 12], ancla: [14, 9] }, apuntaDer: true },
  bufanda_invierno: { frente: { tam: [32, 20], ancla: [16, 2.4] }, perfil: { tam: [26, 20], ancla: [14, 2.4] } },
  bufanda_rayas: { frente: { tam: [26, 15], ancla: [13, 2] }, perfil: { tam: [18, 15], ancla: [10, 2] } },
  cadena_oro: { frente: { tam: [24, 15], ancla: [12, 2] }, perfil: { tam: [14, 15], ancla: [5, 2] } },
  capa_lluvia: { frente: { tam: [54, 25], ancla: [27, 4] }, perfil: { tam: [32, 27], ancla: [23, 4] } },
  capa_roja: { frente: { tam: [52, 24], ancla: [26, 3] }, perfil: { tam: [30, 26], ancla: [21, 3] } },
  casco_vikingo: { frente: { tam: [38, 22], ancla: [19, 13] } },
  cinta_deportiva: { frente: { tam: [34, 15], ancla: [17, 1] }, perfil: { tam: [38, 19], ancla: [21, 1] } },
  collar_cascabel: { frente: { tam: [28, 14], ancla: [14, 1] }, perfil: { tam: [20, 14], ancla: [8, 1] } },
  collar_diamantes: { frente: { tam: [30, 19], ancla: [15, 1.5] }, perfil: { tam: [22, 19], ancla: [8, 1.5] } },
  collar_flores: { frente: { tam: [32, 17], ancla: [16, 2] }, perfil: { tam: [24, 17], ancla: [9, 2] } },
  corbata: { frente: { tam: [18, 19], ancla: [9, 1.5] }, perfil: { tam: [18, 19], ancla: [6, 1.5] } },
  corona: { frente: { tam: [24, 14], ancla: [12, 11] } },
  corona_cristal: { frente: { tam: [30, 19], ancla: [15, 15] } },
  espada_madera: { frente: { tam: [56, 46], ancla: [26, 23] }, perfil: { tam: [30, 42], ancla: [27, 21] } },
  flor_cabeza: { frente: { tam: [19, 16], ancla: [0.5, 7] }, apuntaDer: true },
  flotador_patito: { frente: { tam: [50, 23], ancla: [25, 4] }, perfil: { tam: [48, 22], ancla: [24, 1] } },
  gafas_3d: { frente: { tam: [28, 9], ancla: [14, 4.5] }, perfil: { tam: [16, 9], ancla: [12, 4.5] } },
  gafas_aviador: { frente: { tam: [28, 12], ancla: [14, 5] }, perfil: { tam: [18, 12], ancla: [12, 5] } },
  gafas_buceo: { frente: { tam: [38, 24], ancla: [17, 15] }, perfil: { tam: [24, 24], ancla: [16, 15] } },
  gafas_corazon: { frente: { tam: [28, 10], ancla: [14, 4.5] }, perfil: { tam: [18, 10], ancla: [12, 4.5] } },
  gafas_estrella: { frente: { tam: [32, 17], ancla: [16, 8] }, perfil: { tam: [22, 17], ancla: [13, 8] } },
  gafas_meme: { frente: { tam: [28, 7], ancla: [14, 3.5] }, perfil: { tam: [16, 7], ancla: [12, 3.5] } },
  gafas_neon: { frente: { tam: [28, 9], ancla: [14, 4] }, perfil: { tam: [18, 9], ancla: [12, 4] } },
  gafas_redondas: { frente: { tam: [28, 11], ancla: [14, 5.5] }, perfil: { tam: [18, 11], ancla: [12, 5.5] } },
  gafas_sol: { frente: { tam: [28, 9], ancla: [14, 4.5] }, perfil: { tam: [16, 9], ancla: [12, 4.5] } },
  gorra_atras: { frente: { tam: [26, 14], ancla: [13, 8] }, perfil: { tam: [28, 14], ancla: [16, 8] } },
  gorro_lana: { frente: { tam: [32, 26], ancla: [16, 19] } },
  gorro_navidad: { frente: { tam: [32, 26], ancla: [15.5, 22] }, apuntaDer: true },
  guitarra: { frente: { tam: [72, 42], ancla: [37, 21] }, perfil: { tam: [32, 48], ancla: [28, 24] } },
  lazo_gigante: { frente: { tam: [60, 36], ancla: [30, 15] }, perfil: { tam: [32, 36], ancla: [31, 15] } },
  medalla_campeon: { frente: { tam: [26, 21], ancla: [13, 1.4] }, perfil: { tam: [20, 21], ancla: [7, 1.4] } },
  mochila_escolar: { frente: { tam: [46, 25], ancla: [23, 8] }, perfil: { tam: [26, 24], ancla: [24, 5] } },
  monoculo: { frente: { tam: [28, 17], ancla: [14, 5.5] }, perfil: { tam: [16, 17], ancla: [12, 5.5] } },
  pajarita: { frente: { tam: [16, 8], ancla: [8, 1.5] }, perfil: { tam: [14, 8], ancla: [6, 1.5] } },
  panuelo_pirata: { frente: { tam: [28, 17], ancla: [14, 2] }, perfil: { tam: [21, 16], ancla: [9, 2] } },
  panuelo_rojo: { frente: { tam: [24, 12], ancla: [12, 1.5] }, perfil: { tam: [16, 12], ancla: [7, 1.5] } },
  parche_pirata: { frente: { tam: [28, 12], ancla: [14, 6.5] }, perfil: { tam: [16, 12], ancla: [12, 6.5] } },
  sombrero_mago: { frente: { tam: [40, 32], ancla: [20, 27.5] }, apuntaDer: true },
  sombrero_paja: { frente: { tam: [42, 18], ancla: [21, 13.4] } },
  sombrero_vaquero: { frente: { tam: [36, 18], ancla: [18, 15] } },
  visera_playa: { frente: { tam: [36, 14], ancla: [18, 2.5] }, perfil: { tam: [38, 14], ancla: [15, 2.5] } },
  visor_futurista: { frente: { tam: [36, 12], ancla: [18, 6] }, perfil: { tam: [28, 12], ancla: [20, 6] } },
};
