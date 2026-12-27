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
import type { Edad } from '../game/edad';
import { abrirPaquete } from '../game/paquete';
import { aBase64, repintarPaleta } from '../game/png';
import { PAQUETES } from './hojasEdades';
import { hojaAdulta, hojasDeViva, type EstadoSprite, type Variante } from './hojasMascota';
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
 * La cachorra, la joven y la vieja van en paquetes (`paquete.ts`): se leen una
 * vez, con sus colores o sin ellos, y de ahí salen todas sus poses de golpe.
 *
 * Si algo falla (una hoja que no es indexada, una lectura que no llega), se
 * queda con la hoja de siempre: mejor con sus colores clásicos, o de adulta,
 * que sin bicho.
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

/** Los bytes de un fichero, una vez. */
function leer(fuente: Fuente): Promise<Uint8Array> {
  let leida = bytes.get(fuente);
  if (!leida) {
    leida = leerHoja(fuente);
    bytes.set(fuente, leida);
    // Si falla, que lo intente otra que la pida, no que se quede fallada.
    leida.catch(() => bytes.delete(fuente));
  }
  return leida;
}

const aUri = (png: Uint8Array) => ({ uri: `data:image/png;base64,${aBase64(png)}` });

/** Pintarla, si no está ya hecha ni en camino. */
export function pintarHoja(fuente: Fuente, especie: Especie, colores: ColoresMascota): Promise<void> {
  const clave = claveDe(fuente, colores);
  if (pintadas.has(clave)) return Promise.resolve();
  const enMarcha = enCamino.get(clave);
  if (enMarcha) return enMarcha;
  const promesa = leer(fuente)
    .then((png) => {
      const nueva = repintarPaleta(png, cambiosDePaleta(especie, colores));
      pintadas.set(clave, nueva ? aUri(nueva) : 'fallo');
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

/* ---------------------------------------------------------------- por edades */

/** Las poses de cada paquete ya abierto, por edad y colores. */
const abiertos = new Map<string, Map<string, { uri: string }> | 'fallo'>();

type Dibujada = Exclude<Edad, 'adulta'>;

function claveDePaquete(
  especie: Especie,
  variante: Variante,
  edad: Dibujada,
  colores: ColoresMascota | null
) {
  return `${especie}/${edad}/${variante}|${colores ? claveColores(colores) : ''}`;
}

/** Abre un paquete y deja listas sus poses, si no lo están ya o de camino. */
function abrir(
  especie: Especie,
  variante: Variante,
  edad: Dibujada,
  colores: ColoresMascota | null
): Promise<void> {
  const clave = claveDePaquete(especie, variante, edad, colores);
  if (abiertos.has(clave)) return Promise.resolve();
  const enMarcha = enCamino.get(clave);
  if (enMarcha) return enMarcha;
  const promesa = leer(PAQUETES[especie][edad][variante])
    .then((paquete) => {
      const suyo = colores
        ? repintarPaleta(paquete, cambiosDePaleta(especie, colores, edad))
        : paquete;
      const poses = suyo && abrirPaquete(suyo);
      abiertos.set(
        clave,
        poses ? new Map([...poses].map(([pose, png]) => [pose, aUri(png)])) : 'fallo'
      );
    })
    .catch(() => {
      abiertos.set(clave, 'fallo');
    })
    .finally(() => enCamino.delete(clave));
  enCamino.set(clave, promesa);
  return promesa;
}

/** Las poses de una mascota, de antemano, sea de la edad que sea. */
export function precargarPoses(
  especie: Especie,
  variante: Variante,
  edad: Edad,
  colores: ColoresMascota | null | undefined
) {
  const suyos = pideColores(especie, colores) ? colores! : null;
  if (edad !== 'adulta') void abrir(especie, variante, edad, suyos);
  else if (suyos) precargarPintadas(especie, variante, suyos);
}

/**
 * La hoja de una pose, de la edad que sea y con sus colores, o null mientras
 * llega. Si el paquete de su edad no se puede abrir, la de la adulta.
 */
export function useHoja(
  especie: Especie,
  variante: Variante,
  estado: EstadoSprite,
  edad: Edad,
  colores: ColoresMascota | null | undefined
): Fuente | null {
  const suyos = pideColores(especie, colores) ? colores! : null;
  const clave = edad === 'adulta' ? null : claveDePaquete(especie, variante, edad, suyos);
  const poses = clave === null ? undefined : abiertos.get(clave);
  const [, repintar] = useState(0);

  useEffect(() => {
    if (edad === 'adulta' || poses) return;
    let vivo = true;
    void abrir(especie, variante, edad, suyos).then(() => {
      if (vivo) repintar((n) => n + 1);
    });
    return () => {
      vivo = false;
    };
    // `clave` resume la mascota y los colores.
  }, [clave, poses]);

  const suya = poses && poses !== 'fallo' ? poses.get(estado) : undefined;
  const deAdulta = edad === 'adulta' || (poses !== undefined && !suya);
  // Mientras se espera el paquete no se pinta la adulta: sería enseñarla un
  // instante con otra edad, y encima descargarla.
  const adulta = useHojaPintada(
    hojaAdulta(especie, variante, estado),
    especie,
    deAdulta ? colores : null
  );
  return deAdulta ? adulta : (suya ?? null);
}
