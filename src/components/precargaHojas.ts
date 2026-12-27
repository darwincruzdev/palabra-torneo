import { Image } from 'react-native';
import type { Edad } from '../game/edad';
import type { Especie, Hechura } from '../game/mascotas';
import { hojasDeViva, VARIANTE } from './hojasMascota';
import { IMAGENES_ACCESORIOS } from './imagenesAccesorios';
import { IMAGENES_CASA } from './imagenesCasa';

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

export function precargarHojas(especie: Especie, hechura: Hechura, edad: Edad = 'adulta') {
  const variante = VARIANTE[hechura];
  // Las otras edades van en un paquete, y eso lo pide `precargarPoses`.
  const clave = edad === 'adulta' ? `${especie}/${variante}` : 'accesorios';
  if (hechas.has(clave)) return;
  hechas.add(clave);
  // Con los dibujos de los accesorios: son pocos y los comparten todas.
  const accesorios = Object.values(IMAGENES_ACCESORIOS).flatMap((a) => Object.values(a));
  traer([...(edad === 'adulta' ? hojasDeViva(especie, variante) : []), ...accesorios]);
}

/** Los muebles, al abrir la tienda: que al probarlos no parpadee la habitación. */
export function precargarCasa() {
  traer(Object.values(IMAGENES_CASA).flatMap((c) => Object.values(c)));
}

function traer(fuentes: number[]) {
  for (const fuente of fuentes) {
    const uri = Image.resolveAssetSource(fuente)?.uri;
    if (uri && /^https?:/.test(uri)) Image.prefetch(uri).catch(() => {});
  }
}
