/** Cuántos fotogramas trae cada hoja de mascota. */
export const FOTOGRAMAS = 6;

/**
 * Lo que dura el salto de un fotograma al siguiente, en vueltas.
 *
 * Mientras dura, la tira va a medio camino y se ven dos dibujos partidos por
 * la mitad. Con una diezmilésima parecía instantáneo y no lo era: de cada cien
 * saltos, uno coincidía con un refresco de pantalla. Son unos cien fotogramas
 * rotos por hora y mascota, y en un parque con doce, uno cada tres segundos.
 */
const SALTO = 1e-7;

/**
 * Una escalera con un peldaño por valor: quieto su parte de la vuelta —un
 * sexto en las mascotas, que llevan seis fotogramas— y luego un salto.
 *
 * Los pares de puntos van pegados —uno justo antes del siguiente— porque
 * `interpolate` exige que la entrada no retroceda.
 */
export function escalon(valores: number[]) {
  const entrada: number[] = [];
  const salida: number[] = [];
  const n = valores.length;
  for (let i = 0; i < n; i += 1) {
    entrada.push(i / n, (i + 1) / n - SALTO);
    salida.push(valores[i], valores[i]);
  }
  entrada.push(1);
  salida.push(valores[n - 1]);
  return { inputRange: entrada, outputRange: salida };
}
