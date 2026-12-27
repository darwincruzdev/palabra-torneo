// La versión de móvil, y el porqué de todo esto, en `precargaHojas.ts`.
// @ts-expect-error: módulo interno de react-native-web, sin tipos.
import { getAssetByID } from 'react-native-web/dist/modules/AssetRegistry';
import type { Edad } from '../game/edad';
import type { Especie, Hechura } from '../game/mascotas';
import { hojasDeViva, VARIANTE } from './hojasMascota';
import { IMAGENES_ACCESORIOS } from './imagenesAccesorios';
import { IMAGENES_CASA } from './imagenesCasa';

/**
 * La dirección de una hoja, sacada igual que la saca el `<Image>` de
 * react-native-web. Si no fuera la misma letra por letra, el navegador la
 * tomaría por otra imagen y la precarga no serviría de nada.
 */
export function uriDe(fuente: unknown): string | null {
  if (typeof fuente === 'string') return fuente;
  if (typeof fuente === 'number') {
    const asset = getAssetByID(fuente) as
      | { httpServerLocation: string; name: string; type: string; scales: number[] }
      | undefined;
    if (!asset) return null;
    const escala = asset.scales[0];
    const sufijo = escala !== 1 ? `@${escala}x` : '';
    return `${asset.httpServerLocation}/${asset.name}${sufijo}.${asset.type}`;
  }
  if (fuente && typeof (fuente as { uri?: unknown }).uri === 'string') {
    return (fuente as { uri: string }).uri;
  }
  return null;
}

/**
 * Descargada y descodificada, y guardada aquí para que siga viva: una imagen
 * a la que no apunta nadie el navegador la puede tirar de la memoria, y
 * descodificarla otra vez es justo el instante en blanco que se quiere evitar.
 */
const vivas = new Map<string, HTMLImageElement>();
const hechas = new Set<string>();

export function precargarHojas(especie: Especie, hechura: Hechura, edad: Edad = 'adulta') {
  const variante = VARIANTE[hechura];
  // Las otras edades van en un paquete, y eso lo pide `precargarPoses`.
  const clave = edad === 'adulta' ? `${especie}/${variante}` : 'accesorios';
  if (hechas.has(clave) || typeof window === 'undefined') return;
  hechas.add(clave);
  // Con los dibujos de los accesorios: son pocos y los comparten todas.
  const accesorios = Object.values(IMAGENES_ACCESORIOS).flatMap((a) => Object.values(a));
  traer([...(edad === 'adulta' ? hojasDeViva(especie, variante) : []), ...accesorios]);
}

/** Los muebles, al abrir la tienda: que al probarlos no parpadee la habitación. */
export function precargarCasa() {
  if (typeof window !== 'undefined') traer(Object.values(IMAGENES_CASA).flatMap((c) => Object.values(c)));
}

function traer(fuentes: unknown[]) {
  for (const fuente of fuentes) {
    const uri = uriDe(fuente);
    if (!uri || vivas.has(uri)) continue;
    const imagen = new window.Image();
    imagen.decoding = 'async';
    imagen.src = uri;
    imagen.decode().catch(() => {});
    vivas.set(uri, imagen);
  }
}
