import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import {
  cambiosDePaleta,
  claveColores,
  coloresClasicos,
  mismosColores,
  type ColoresMascota,
} from '../game/colores';
import type { Especie } from '../game/mascotas';
import { aBase64, repintarPaleta } from '../game/png';
import { hojasDeViva, type Variante } from './hojasMascota';
import { leerHoja } from './leerHoja';

/**
 * Las hojas de una mascota con sus colores.
 *
 * Las hojas son PNG indexados: se lee la de siempre, se le cambian en la
 * paleta los colores de sus zonas (`repintarPaleta`) y se le da a `<Image>`
 * como `data:` URI. Igual en web que en el móvil, sin una imagen más en la app.
 *
 * Todo queda en memoria: los bytes de cada hoja, una vez, y cada hoja pintada
 * por combinación de colores. En el parque varias mascotas comparten especie
 * y pose, y cambiar de pose no vuelve a leer ni a pintar nada.
 *
 * Si algo falla (una hoja que no es indexada, una lectura que no llega), se
 * queda con la hoja de siempre: mejor con sus colores clásicos que sin bicho.
 */
type Fuente = ImageSourcePropType;
type Pintada = { uri: string } | 'fallo';

const bytes = new Map<Fuente, Promise<Uint8Array>>();
const pintadas = new Map<string, Pintada>();
const enCamino = new Map<string, Promise<void>>();
const ids = new Map<Fuente, number>();

function idDe(fuente: Fuente): number {
  let id = ids.get(fuente);
  if (id === undefined) {
    id = ids.size + 1;
    ids.set(fuente, id);
  }
  return id;
}

/** Si estos colores son para pintar o los de siempre (o no hay). */
export function pideColores(especie: Especie, colores: ColoresMascota | null | undefined) {
  return Boolean(colores) && !mismosColores(colores!, coloresClasicos(especie));
}

function claveDe(fuente: Fuente, colores: ColoresMascota) {
  return `${idDe(fuente)}|${claveColores(colores)}`;
}

/** La hoja pintada si ya está hecha; si no, undefined. */
function yaPintada(fuente: Fuente, colores: ColoresMascota): Pintada | undefined {
  return pintadas.get(claveDe(fuente, colores));
}

/** Pintarla, si no está ya hecha ni en camino. */
export function pintarHoja(fuente: Fuente, especie: Especie, colores: ColoresMascota): Promise<void> {
  const clave = claveDe(fuente, colores);
  if (pintadas.has(clave)) return Promise.resolve();
  const enMarcha = enCamino.get(clave);
  if (enMarcha) return enMarcha;
  let leida = bytes.get(fuente);
  if (!leida) {
    leida = leerHoja(fuente);
    bytes.set(fuente, leida);
    // Si falla, que lo intente otra que la pida, no que se quede fallada.
    leida.catch(() => bytes.delete(fuente));
  }
  const promesa = leida
    .then((png) => {
      const nueva = repintarPaleta(png, cambiosDePaleta(especie, colores));
      pintadas.set(clave, nueva ? { uri: `data:image/png;base64,${aBase64(nueva)}` } : 'fallo');
    })
    .catch(() => {
      pintadas.set(clave, 'fallo');
    })
    .finally(() => enCamino.delete(clave));
  enCamino.set(clave, promesa);
  return promesa;
}

/** Las veintiséis poses de una mascota, de antemano: para que cambiar de pose no espere. */
export function precargarPintadas(especie: Especie, variante: Variante, colores: ColoresMascota) {
  for (const fuente of hojasDeViva(especie, variante)) {
    void pintarHoja(fuente, especie, colores);
  }
}

/**
 * La hoja que hay que pintar en pantalla: la de siempre sin colores, la
 * pintada en cuanto esté, y null mientras se pinta (para no enseñar un
 * instante la de los colores clásicos).
 */
export function useHojaPintada(
  fuente: Fuente,
  especie: Especie,
  colores: ColoresMascota | null | undefined
): Fuente | null {
  const pinta = pideColores(especie, colores);
  const hecha = pinta ? yaPintada(fuente, colores!) : undefined;
  const [, repintar] = useState(0);
  const clave = pinta ? claveDe(fuente, colores!) : null;

  useEffect(() => {
    if (!pinta || hecha) return;
    let vivo = true;
    void pintarHoja(fuente, especie, colores!).then(() => {
      if (vivo) repintar((n) => n + 1);
    });
    return () => {
      vivo = false;
    };
    // `clave` resume la hoja y los colores.
  }, [clave, hecha]);

  if (!pinta) return fuente;
  if (!hecha) return null;
  return hecha === 'fallo' ? fuente : hecha;
}
