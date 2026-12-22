import { Image } from 'react-native';
import type { Especie, Hechura } from '../game/mascotas';
import { hojasDeViva, VARIANTE } from './hojasMascota';
import { IMAGENES_ACCESORIOS } from './imagenesAccesorios';

/**
 * Pedir de antemano las veintiséis hojas de un bicho, para que cambiar de pose no
 * tenga que esperar a una descarga.
 *
 * En el móvil las hojas van dentro de la app y se leen del disco en un
 * suspiro: sólo hay algo que adelantar cuando vienen del servidor de
 * desarrollo, por http. La versión de web, que es donde de verdad hace falta,
 * está en `precargaHojas.web.ts`.
 *
 * Una vez por especie y peso: llamarla de más no cuesta nada.
 */
const hechas = new Set<string>();

export function precargarHojas(especie: Especie, hechura: Hechura) {
  const variante = VARIANTE[hechura];
  const clave = `${especie}/${variante}`;
  if (hechas.has(clave)) return;
  hechas.add(clave);
  // Con los dibujos de los accesorios: son pocos y los comparten todas.
  const accesorios = Object.values(IMAGENES_ACCESORIOS).flatMap((a) => Object.values(a));
  for (const fuente of [...hojasDeViva(especie, variante), ...accesorios]) {
    const uri = Image.resolveAssetSource(fuente)?.uri;
    if (uri && /^https?:/.test(uri)) Image.prefetch(uri).catch(() => {});
  }
}
