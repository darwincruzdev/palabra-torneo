import { crc32, trozos } from './png';

/**
 * Los paquetes de sprites: todas las poses de una mascota de una edad y un
 * peso, en un solo fichero (los escribe assets/mascotas/edades.py).
 *
 * Es un PNG indexado como los demás, con la hoja de `idle`, y detrás un trozo
 * `poSe` por cada una de las otras poses: su nombre, un cero y sus píxeles ya
 * comprimidos, tal cual irían en un `IDAT`. Todas miden lo mismo y comparten
 * la paleta, así que sacar una es volver a montar un PNG con la cabecera y la
 * paleta del fichero y esos píxeles: no hay que descomprimir nada.
 */
const COMUNES = ['IHDR', 'PLTE', 'tRNS'];
const FIRMA = 8;

/** Cada pose del paquete, como un PNG suelto. Null si no es un paquete. */
export function abrirPaquete(paquete: Uint8Array): Map<string, Uint8Array> | null {
  const lista = trozos(paquete);
  const pixeles = lista?.find((t) => t.tipo === 'IDAT');
  if (!lista || !pixeles || !lista.some((t) => t.tipo === 'poSe')) return null;

  // Con su largo delante y su suma detrás: tal cual van en el fichero.
  const cabecera = lista
    .filter((t) => COMUNES.includes(t.tipo))
    .map((t) => paquete.subarray(t.inicio - 8, t.inicio + t.largo + 4));
  const montar = (datos: Uint8Array) =>
    juntar([paquete.subarray(0, FIRMA), ...cabecera, trozo('IDAT', datos), trozo('IEND', new Uint8Array(0))]);

  const poses = new Map([
    ['idle', montar(paquete.subarray(pixeles.inicio, pixeles.inicio + pixeles.largo))],
  ]);
  for (const t of lista) {
    if (t.tipo !== 'poSe') continue;
    const datos = paquete.subarray(t.inicio, t.inicio + t.largo);
    const fin = datos.indexOf(0);
    poses.set(String.fromCharCode(...datos.subarray(0, fin)), montar(datos.subarray(fin + 1)));
  }
  return poses;
}

function juntar(partes: Uint8Array[]): Uint8Array {
  const todo = new Uint8Array(partes.reduce((suma, p) => suma + p.length, 0));
  let i = 0;
  for (const parte of partes) {
    todo.set(parte, i);
    i += parte.length;
  }
  return todo;
}

function trozo(tipo: string, datos: Uint8Array): Uint8Array {
  const fuera = new Uint8Array(datos.length + 12);
  const vista = new DataView(fuera.buffer);
  vista.setUint32(0, datos.length);
  for (let i = 0; i < 4; i += 1) fuera[4 + i] = tipo.charCodeAt(i);
  fuera.set(datos, 8);
  vista.setUint32(datos.length + 8, crc32(fuera, 4, datos.length + 8));
  return fuera;
}
