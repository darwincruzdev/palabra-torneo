import type { Rgb } from './colores';

/**
 * Lo justo de PNG para repintar una hoja indexada sin descomprimirla.
 *
 * Una hoja indexada guarda los colores aparte, en el trozo `PLTE`: tres bytes
 * por color. Los píxeles sólo dicen qué número de la paleta llevan. Cambiar
 * un color de toda la hoja es, por tanto, cambiar tres bytes y volver a
 * calcular la suma de control de ese trozo. La transparencia va en otro trozo
 * (`tRNS`) y los píxeles en otro (`IDAT`), que no se tocan.
 */

const FIRMA = [137, 80, 78, 71, 13, 10, 26, 10];

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

/** El CRC-32 de PNG (el mismo que el de zip). */
export function crc32(bytes: Uint8Array, desde = 0, hasta = bytes.length): number {
  let c = 0xffffffff;
  for (let i = desde; i < hasta; i += 1) c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export type Trozo = { tipo: string; inicio: number; largo: number };

/** Los trozos del PNG, con dónde empiezan sus datos. Null si no es un PNG. */
export function trozos(png: Uint8Array): Trozo[] | null {
  if (png.length < 8 || FIRMA.some((b, i) => png[i] !== b)) return null;
  const lista: Trozo[] = [];
  const vista = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let i = 8;
  while (i + 12 <= png.length) {
    const largo = vista.getUint32(i);
    const tipo = String.fromCharCode(png[i + 4], png[i + 5], png[i + 6], png[i + 7]);
    if (i + 12 + largo > png.length) return null;
    lista.push({ tipo, inicio: i + 8, largo });
    i += 12 + largo;
    if (tipo === 'IEND') break;
  }
  return lista;
}

/**
 * Una copia del PNG con los colores de su paleta cambiados.
 *
 * `cambios` va del color de antes (RGB en un número, ver `empaquetar`) al de
 * después; los colores que no están se quedan. Se busca por color y no por
 * posición, porque al empaquetar una APK la paleta se puede reordenar.
 *
 * Devuelve null si no es un PNG indexado: no hay paleta que tocar.
 */
export function repintarPaleta(png: Uint8Array, cambios: Map<number, Rgb>): Uint8Array | null {
  const plte = trozos(png)?.find((t) => t.tipo === 'PLTE');
  if (!plte || plte.largo % 3 !== 0) return null;
  const copia = png.slice();
  for (let i = plte.inicio; i < plte.inicio + plte.largo; i += 3) {
    const nuevo = cambios.get((copia[i] << 16) | (copia[i + 1] << 8) | copia[i + 2]);
    if (nuevo) [copia[i], copia[i + 1], copia[i + 2]] = nuevo;
  }
  // La suma va sobre el tipo y los datos, y se guarda justo detrás.
  const crc = crc32(copia, plte.inicio - 4, plte.inicio + plte.largo);
  new DataView(copia.buffer).setUint32(plte.inicio + plte.largo, crc);
  return copia;
}

// ---------------------------------------------------------------- base64
// Hermes y los navegadores traen `btoa`, pero con cadenas y no en todas las
// versiones: estas dos van con bytes y no dependen de nada.

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const VALOR = new Map([...LETRAS].map((c, i) => [c, i]));

export function aBase64(bytes: Uint8Array): string {
  let texto = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    texto += LETRAS[(n >> 18) & 63] + LETRAS[(n >> 12) & 63];
    texto += i + 1 < bytes.length ? LETRAS[(n >> 6) & 63] : '=';
    texto += i + 2 < bytes.length ? LETRAS[n & 63] : '=';
  }
  return texto;
}

export function deBase64(texto: string): Uint8Array {
  const limpio = texto.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor((limpio.length * 3) / 4));
  let j = 0;
  for (let i = 0; i < limpio.length; i += 4) {
    const n =
      (VALOR.get(limpio[i])! << 18) |
      (VALOR.get(limpio[i + 1])! << 12) |
      ((VALOR.get(limpio[i + 2]) ?? 0) << 6) |
      (VALOR.get(limpio[i + 3]) ?? 0);
    bytes[j++] = (n >> 16) & 255;
    if (i + 2 < limpio.length) bytes[j++] = (n >> 8) & 255;
    if (i + 3 < limpio.length) bytes[j++] = n & 255;
  }
  return bytes.subarray(0, j);
}
