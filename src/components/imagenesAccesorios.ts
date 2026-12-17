import type { IdAccesorio } from '../game/accesorios';

/**
 * Los dibujos de cada accesorio. Con `require` literal, como las hojas: el
 * empaquetador resuelve las rutas al compilar. Al añadir un accesorio, su
 * PNG va aquí, sus medidas en `accesoriosMascota.ts` y su id en
 * `src/game/accesorios.ts`.
 */
export const IMAGENES_ACCESORIOS: Record<IdAccesorio, { frente: number; perfil?: number }> = {
  gafas_sol: {
    frente: require('../../assets/mascotas/accesorios/gafas_sol.png'),
    perfil: require('../../assets/mascotas/accesorios/gafas_sol_lado.png'),
  },
  gafas_meme: {
    frente: require('../../assets/mascotas/accesorios/gafas_meme.png'),
    perfil: require('../../assets/mascotas/accesorios/gafas_meme_lado.png'),
  },
  gorro_navidad: {
    frente: require('../../assets/mascotas/accesorios/gorro_navidad.png'),
  },
};
