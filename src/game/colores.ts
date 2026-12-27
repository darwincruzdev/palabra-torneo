import type { Edad } from './edad';
import type { Especie } from './mascotas';
import { ZONAS_COLOR } from './zonasColor';

/**
 * Los colores de cada mascota: tres zonas que su dueño elige al adoptarla y
 * que ya no cambian.
 *
 * - principal: el pelaje o la piel, y con él sus sombras, brillos, rayas y el
 *   contorno.
 * - secundario: la barriga, las manchas y el interior de las orejas.
 * - ojos: el ojo y la línea del párpado.
 *
 * Sólo se guarda el color de base de cada zona. El resto de colores de la
 * zona se sacan de él guardando la misma relación que en el dibujo clásico
 * (`derivar`): si la sombra era un poco más oscura y más rojiza que el pelo,
 * lo sigue siendo con el pelo nuevo. Así se mantiene el sombreado del pixel
 * art con cualquier color.
 *
 * Cómo se pintan las hojas está en `src/components/hojaPintada.ts`; qué colores
 * forman cada zona sale de los generadores (`zonasColor.ts`).
 */
export type Zona = 'principal' | 'secundario' | 'ojos';

export const ZONAS: readonly Zona[] = ['principal', 'secundario', 'ojos'];

export type ColoresMascota = Record<Zona, string>;

export type Rgb = [number, number, number];

const HEX = /^#[0-9A-F]{6}$/;

/** Si es un color tal y como se guarda: `#RRGGBB`. */
export function esHex(valor: unknown): valor is string {
  return typeof valor === 'string' && HEX.test(valor);
}

/**
 * Lo que escribe alguien en el selector, como se guarda: con almohadilla y en
 * mayúsculas. Vale `abc`, `#abc`, `a1b2c3` o `#A1B2C3`; lo demás es null.
 */
export function normalizarHex(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  let limpio = valor.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(limpio)) limpio = limpio.replace(/./g, (c) => c + c);
  return /^[0-9A-F]{6}$/.test(limpio) ? `#${limpio}` : null;
}

/**
 * Los colores guardados, comprobados. Con una zona rota o de más no se fía de
 * nada y devuelve null: la mascota se ve con los clásicos.
 */
export function normalizarColores(crudo: unknown): ColoresMascota | null {
  if (!crudo || typeof crudo !== 'object') return null;
  const objeto = crudo as Record<string, unknown>;
  if (Object.keys(objeto).some((k) => !ZONAS.includes(k as Zona))) return null;
  const limpio = {} as ColoresMascota;
  for (const zona of ZONAS) {
    const hex = normalizarHex(objeto[zona]);
    if (!hex) return null;
    limpio[zona] = hex;
  }
  return limpio;
}

export function aRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function aHex([r, g, b]: Rgb): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

/** Los de siempre: la base de cada zona tal y como se dibujó. */
export function coloresClasicos(especie: Especie): ColoresMascota {
  const zonas = ZONAS_COLOR[especie];
  return {
    principal: aHex(zonas.principal[0].rgb),
    secundario: aHex(zonas.secundario[0].rgb),
    ojos: aHex(zonas.ojos[0].rgb),
  };
}

export function mismosColores(a: ColoresMascota, b: ColoresMascota): boolean {
  return ZONAS.every((z) => a[z] === b[z]);
}

/** Para cachés: una cadena por combinación. */
export function claveColores(colores: ColoresMascota): string {
  return ZONAS.map((z) => colores[z].slice(1)).join('-');
}

// ---------------------------------------------------------------- derivar

type Hsl = [number, number, number];

function aHsl([r, g, b]: Rgb): Hsl {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
  else if (max === gg) h = (bb - rr) / d + 2;
  else h = (rr - gg) / d + 4;
  return [h * 60, s, l];
}

function deHsl([h, s, l]: Hsl): Rgb {
  const canal = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [canal(0), canal(8), canal(4)];
}

const entre = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** El giro más corto de un tono a otro, en grados (-180..180). */
function giro(de: number, a: number): number {
  return ((a - de + 540) % 360) - 180;
}

/**
 * El color de un rol (una sombra, un brillo, el contorno…) para una base nueva.
 *
 * Guarda con la base nueva la relación que tenía con la clásica:
 * - el tono, girado lo mismo, salvo que alguno de los dos fuera casi gris
 *   (entonces el giro no significa nada);
 * - la saturación, en proporción;
 * - la luz, en proporción a lo que quedaba hasta el negro (si era más oscuro)
 *   o hasta el blanco (si era más claro). Así una sombra sigue siendo sombra
 *   tanto en un gato blanco como en uno negro.
 *
 * Si con la base nueva el rol quedara pegado a ella (una sombra sobre un
 * negro casi puro), se separa lo justo para que se siga viendo, hacia donde
 * haya sitio.
 */
export function derivar(baseClasica: Rgb, rolClasico: Rgb, base: Rgb): Rgb {
  const igual = (a: Rgb, b: Rgb) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  if (igual(base, baseClasica)) return [...rolClasico];
  if (igual(rolClasico, baseClasica)) return [...base];
  const [hb, sb, lb] = aHsl(baseClasica);
  const [hr, sr, lr] = aHsl(rolClasico);
  const [hn, sn, ln] = aHsl(base);

  const h = (hn + (sb > 0.1 && sr > 0.1 && sn > 0.05 ? giro(hb, hr) : 0) + 360) % 360;
  const s = sb > 0.05 ? entre((sn * sr) / sb) : entre(sn + sr - sb);
  let l = lr <= lb ? ln * (lr / Math.max(lb, 1e-6)) : ln + ((1 - ln) * (lr - lb)) / Math.max(1 - lb, 1e-6);

  const minimo = Math.min(Math.abs(lr - lb), 0.06);
  if (Math.abs(l - ln) < minimo) {
    const haciaAbajo = lr <= lb ? ln - minimo >= 0 : ln + minimo > 1;
    l = haciaAbajo ? ln - minimo : ln + minimo;
  }
  return deHsl([h, s, entre(l)]);
}

/** Un color en un número, para buscarlo rápido en una paleta. */
export function empaquetar([r, g, b]: Rgb): number {
  return (r << 16) | (g << 8) | b;
}

/**
 * El color de una vieja: pierde color y se aclara un poco.
 *
 * Es la misma cuenta, con enteros, que `apagar` en assets/mascotas/edades.py,
 * con la que se dibujaron sus hojas. Si cambia aquí, cambia allí.
 */
export function apagar([r, g, b]: Rgb): Rgb {
  const gris = Math.floor((r * 299 + g * 587 + b * 114) / 1000);
  const canal = (c: number) => {
    const v = Math.floor((c * 58 + gris * 42) / 100);
    return v + Math.floor(((255 - v) * 7) / 100);
  };
  return [canal(r), canal(g), canal(b)];
}

/**
 * Qué color de las hojas de una especie pasa a cuál: del RGB clásico (en un
 * número) al nuevo. Sólo lo que cambia; con los clásicos sale vacío.
 *
 * Las hojas de la vieja llevan los colores apagados, y los suyos se apagan
 * igual. Los ojos no.
 */
export function cambiosDePaleta(
  especie: Especie,
  colores: ColoresMascota,
  edad: Edad = 'adulta'
): Map<number, Rgb> {
  const cambios = new Map<number, Rgb>();
  for (const zona of ZONAS) {
    const [base, ...resto] = ZONAS_COLOR[especie][zona];
    const nueva = aRgb(colores[zona]);
    const tono = edad === 'vieja' && zona !== 'ojos' ? apagar : (color: Rgb) => color;
    for (const rol of [base, ...resto]) {
      const antes = tono(rol.rgb);
      const color = tono(derivar(base.rgb, rol.rgb, nueva));
      if (empaquetar(color) !== empaquetar(antes)) cambios.set(empaquetar(antes), color);
    }
  }
  return cambios;
}

// ---------------------------------------------------------------- paletas

export type Paleta = { nombre: string; colores: ColoresMascota };

/**
 * Las de ejemplo de cada especie, para elegir de un toque. La primera es
 * siempre la clásica, que sale de los propios dibujos.
 */
const EJEMPLOS: Record<Especie, Paleta[]> = {
  conejo: [
    { nombre: 'Nieve', colores: { principal: '#F4F1EA', secundario: '#F6C9D2', ojos: '#C2304A' } },
    { nombre: 'Canela', colores: { principal: '#C99A6B', secundario: '#F2DEC4', ojos: '#2A1A12' } },
    { nombre: 'Gris', colores: { principal: '#A7A9B4', secundario: '#E6E3EC', ojos: '#1E1A26' } },
    { nombre: 'Chocolate', colores: { principal: '#7A4E36', secundario: '#E8C7A8', ojos: '#140C0A' } },
    { nombre: 'Azabache', colores: { principal: '#3A3640', secundario: '#C9C3D0', ojos: '#D99A2B' } },
    { nombre: 'Algodón', colores: { principal: '#F7C6D9', secundario: '#FFF1F5', ojos: '#3A1E3C' } },
    { nombre: 'Menta', colores: { principal: '#A9E2CF', secundario: '#F1FBF6', ojos: '#163A33' } },
  ],
  gatito: [
    { nombre: 'Negro', colores: { principal: '#3A3640', secundario: '#5A5560', ojos: '#E3B52E' } },
    { nombre: 'Blanco', colores: { principal: '#F4F1EA', secundario: '#FFFFFF', ojos: '#3C8DDB' } },
    { nombre: 'Gris', colores: { principal: '#9EA3AE', secundario: '#E7E8EC', ojos: '#4FA34A' } },
    { nombre: 'Chocolate', colores: { principal: '#7A4E36', secundario: '#E8C7A8', ojos: '#D99A2B' } },
    { nombre: 'Crema', colores: { principal: '#F2D3A2', secundario: '#FFF4E2', ojos: '#2A1A12' } },
    { nombre: 'Siamés', colores: { principal: '#EEDFC8', secundario: '#6A4A3A', ojos: '#3C8DDB' } },
    { nombre: 'Azul ruso', colores: { principal: '#7D8CA3', secundario: '#B8C3D3', ojos: '#4FA34A' } },
  ],
  hamster: [
    { nombre: 'Dorado', colores: { principal: '#E8B04E', secundario: '#FFF2D8', ojos: '#1A0E0C' } },
    { nombre: 'Blanco', colores: { principal: '#F4F1EA', secundario: '#FFFFFF', ojos: '#C2304A' } },
    { nombre: 'Gris', colores: { principal: '#A7A9B4', secundario: '#ECEBF0', ojos: '#1E1A26' } },
    { nombre: 'Chocolate', colores: { principal: '#7A4E36', secundario: '#E8C7A8', ojos: '#140C0A' } },
    { nombre: 'Panda', colores: { principal: '#3A3640', secundario: '#F4F1EA', ojos: '#140C0A' } },
    { nombre: 'Canela', colores: { principal: '#C98A5A', secundario: '#F5E1C8', ojos: '#8A1F2C' } },
    { nombre: 'Melocotón', colores: { principal: '#F6B79A', secundario: '#FFF0E6', ojos: '#2A1A12' } },
  ],
  panda: [
    { nombre: 'Rojo', colores: { principal: '#E07A48', secundario: '#4A2A22', ojos: '#140C0A' } },
    { nombre: 'Marrón', colores: { principal: '#E6D2B5', secundario: '#7A4E36', ojos: '#140C0A' } },
    { nombre: 'Al revés', colores: { principal: '#3A3640', secundario: '#F4F1EA', ojos: '#3C8DDB' } },
    { nombre: 'Rosa', colores: { principal: '#FBE3EC', secundario: '#D9668F', ojos: '#2A1A2E' } },
    { nombre: 'Polar', colores: { principal: '#FFFFFF', secundario: '#B9D4E8', ojos: '#1E2A44' } },
    { nombre: 'Lavanda', colores: { principal: '#EDE6F7', secundario: '#6A5A9A', ojos: '#140C0A' } },
    { nombre: 'Bosque', colores: { principal: '#EAF2DE', secundario: '#3F6B3A', ojos: '#140C0A' } },
  ],
  rana: [
    { nombre: 'Azul', colores: { principal: '#5FB4E8', secundario: '#E8F6FF', ojos: '#141A22' } },
    { nombre: 'Dorada', colores: { principal: '#F2C14E', secundario: '#FFF6D8', ojos: '#1A1410' } },
    { nombre: 'Tomate', colores: { principal: '#E5533D', secundario: '#FFE0C8', ojos: '#141010' } },
    { nombre: 'Lila', colores: { principal: '#B48AE0', secundario: '#F3EAFF', ojos: '#1E1426' } },
    { nombre: 'Rosa', colores: { principal: '#F4A3C0', secundario: '#FFF0F5', ojos: '#2A1420' } },
    { nombre: 'Pantano', colores: { principal: '#6E8B3D', secundario: '#D9DDB0', ojos: '#E3B52E' } },
    { nombre: 'Noche', colores: { principal: '#3A4A5E', secundario: '#A9C4D9', ojos: '#E3B52E' } },
  ],
  perro: [
    { nombre: 'Negro', colores: { principal: '#3A3640', secundario: '#F4F1EA', ojos: '#140C0A' } },
    { nombre: 'Dorado', colores: { principal: '#E3B26A', secundario: '#FFF4E2', ojos: '#2A1A12' } },
    { nombre: 'Chocolate', colores: { principal: '#6E4430', secundario: '#E8C7A8', ojos: '#140C0A' } },
    { nombre: 'Gris', colores: { principal: '#8E929E', secundario: '#F1F1F4', ojos: '#3C8DDB' } },
    { nombre: 'Canela', colores: { principal: '#C8703C', secundario: '#FFE9D2', ojos: '#2A1A12' } },
    { nombre: 'Blanco', colores: { principal: '#F1E9DC', secundario: '#FFFFFF', ojos: '#1E1A26' } },
    { nombre: 'Fuego', colores: { principal: '#3A2E30', secundario: '#D98A4E', ojos: '#140C0A' } },
  ],
  pinguino: [
    { nombre: 'Azabache', colores: { principal: '#33323C', secundario: '#F7F5F0', ojos: '#140C0A' } },
    { nombre: 'Azul', colores: { principal: '#3F7FC4', secundario: '#F2F8FF', ojos: '#141A22' } },
    { nombre: 'Bebé', colores: { principal: '#A7ADB8', secundario: '#FFFFFF', ojos: '#1E1A26' } },
    { nombre: 'Rosa', colores: { principal: '#E08AB0', secundario: '#FFF1F6', ojos: '#2A1420' } },
    { nombre: 'Esmeralda', colores: { principal: '#2F7D6B', secundario: '#EEFAF3', ojos: '#10201C' } },
    { nombre: 'Vino', colores: { principal: '#7A3148', secundario: '#FBEBE6', ojos: '#1A0E12' } },
    { nombre: 'Dorado', colores: { principal: '#D9A441', secundario: '#FFF8E4', ojos: '#1A1410' } },
  ],
  unicornio: [
    { nombre: 'Menta', colores: { principal: '#F6FFFB', secundario: '#7FD8B8', ojos: '#163A33' } },
    { nombre: 'Noche', colores: { principal: '#4A4468', secundario: '#8A7BE8', ojos: '#E3B52E' } },
    { nombre: 'Rosa', colores: { principal: '#FBDDE9', secundario: '#E8609A', ojos: '#2A1420' } },
    { nombre: 'Cielo', colores: { principal: '#EAF5FF', secundario: '#6FB3F0', ojos: '#1E2A44' } },
    { nombre: 'Crema', colores: { principal: '#FBEBCB', secundario: '#F0A45A', ojos: '#2A1A12' } },
    { nombre: 'Lavanda', colores: { principal: '#E6DCF7', secundario: '#A77BE0', ojos: '#1E1426' } },
    { nombre: 'Carbón', colores: { principal: '#3A3640', secundario: '#F06A8A', ojos: '#140C0A' } },
  ],
  dinosaurio: [
    { nombre: 'Azul', colores: { principal: '#6FB6EA', secundario: '#EAF6FF', ojos: '#141A22' } },
    { nombre: 'Lava', colores: { principal: '#E2573F', secundario: '#FFE2C2', ojos: '#1A0E0C' } },
    { nombre: 'Lila', colores: { principal: '#B592E4', secundario: '#F5ECFF', ojos: '#1E1426' } },
    { nombre: 'Rosa', colores: { principal: '#F2A0C0', secundario: '#FFF1F5', ojos: '#2A1420' } },
    { nombre: 'Arena', colores: { principal: '#D9B27A', secundario: '#FFF3DA', ojos: '#2A1A12' } },
    { nombre: 'Volcán', colores: { principal: '#4A4652', secundario: '#F0A050', ojos: '#E3B52E' } },
    { nombre: 'Turquesa', colores: { principal: '#4FC4C0', secundario: '#F0FBEF', ojos: '#10201C' } },
  ],
  zorro: [
    { nombre: 'Ártico', colores: { principal: '#EDF1F6', secundario: '#FFFFFF', ojos: '#3C8DDB' } },
    { nombre: 'Plateado', colores: { principal: '#6C7080', secundario: '#E9EAF0', ojos: '#D99A2B' } },
    { nombre: 'Negro', colores: { principal: '#38343E', secundario: '#D6D2DC', ojos: '#E3B52E' } },
    { nombre: 'Canela', colores: { principal: '#B97848', secundario: '#F8E4CC', ojos: '#2A1A12' } },
    { nombre: 'Rojo', colores: { principal: '#C93F2E', secundario: '#FFE6D8', ojos: '#1A0E0C' } },
    { nombre: 'Arena', colores: { principal: '#E3C08A', secundario: '#FFF6E4', ojos: '#2A1A12' } },
    { nombre: 'Lavanda', colores: { principal: '#A890D8', secundario: '#F3ECFF', ojos: '#1E1426' } },
  ],
  tortuga: [
    { nombre: 'Marina', colores: { principal: '#5FB8C4', secundario: '#F0F6DC', ojos: '#141A22' } },
    { nombre: 'Bosque', colores: { principal: '#5E8B4A', secundario: '#E6DDB0', ojos: '#141A10' } },
    { nombre: 'Dorada', colores: { principal: '#E2BE5A', secundario: '#FFF6D8', ojos: '#1A1410' } },
    { nombre: 'Coral', colores: { principal: '#F08C74', secundario: '#FFEBDA', ojos: '#2A1410' } },
    { nombre: 'Lila', colores: { principal: '#B79AE0', secundario: '#F4ECFF', ojos: '#1E1426' } },
    { nombre: 'Piedra', colores: { principal: '#9A9C94', secundario: '#E8E4D6', ojos: '#1E1A1A' } },
    { nombre: 'Noche', colores: { principal: '#46587A', secundario: '#C8D6E4', ojos: '#E3B52E' } },
  ],
  ninfa: [
    { nombre: 'Lutina', colores: { principal: '#FBE27A', secundario: '#FFF8E0', ojos: '#C2304A' } },
    { nombre: 'Blanca', colores: { principal: '#F7F3EA', secundario: '#E4E6EE', ojos: '#1E1A26' } },
    { nombre: 'Gris', colores: { principal: '#B4B6C0', secundario: '#6E7080', ojos: '#140C0A' } },
    { nombre: 'Canela', colores: { principal: '#F2D79A', secundario: '#B08058', ojos: '#8A1F2C' } },
    { nombre: 'Celeste', colores: { principal: '#A9D8F2', secundario: '#5E86B8', ojos: '#141A22' } },
    { nombre: 'Melocotón', colores: { principal: '#FAC09A', secundario: '#C48A98', ojos: '#2A1420' } },
    { nombre: 'Menta', colores: { principal: '#C4EBC0', secundario: '#6FA08C', ojos: '#10201C' } },
  ],
};

export function paletasDe(especie: Especie): Paleta[] {
  return [{ nombre: 'Clásico', colores: coloresClasicos(especie) }, ...EJEMPLOS[especie]];
}

/** Una rejilla de colores para el selector libre: tonos por filas de luz. */
export const MUESTRARIO: string[] = (() => {
  const tonos = [0, 20, 35, 50, 90, 140, 175, 200, 225, 265, 300, 330];
  const filas: Hsl[] = [];
  for (const l of [0.82, 0.66, 0.5, 0.34]) for (const h of tonos) filas.push([h, 0.65, l]);
  const grises = [1, 0.85, 0.7, 0.55, 0.4, 0.28, 0.16, 0.06].map((l): Hsl => [0, 0, l]);
  // Y unos tostados, que con los tonos puros no salen y son media fauna.
  const tostados: Hsl[] = [
    [30, 0.45, 0.7],
    [28, 0.4, 0.55],
    [24, 0.38, 0.4],
    [20, 0.35, 0.28],
  ];
  return [...filas, ...grises, ...tostados].map((c) => aHex(deHsl(c)));
})();
