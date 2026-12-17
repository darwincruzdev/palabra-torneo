import { ACCESORIOS, RANURAS, type AccesoriosMascota, type IdAccesorio } from '../game/accesorios';
import type { Especie } from '../game/mascotas';
import { MEDIDAS, type MedidasHoja } from './anclajesMascota';
import type { EstadoSprite, Variante } from './hojasMascota';

/**
 * Dónde va cada accesorio encima de la mascota, fotograma a fotograma.
 *
 * Son dos piezas:
 *
 * - `MEDIDAS` (anclajesMascota.ts, generado midiendo los PNG): dónde caen la
 *   cabeza y los ojos en cada fotograma de cada hoja, y lo grandes que son en
 *   cada especie y peso. Ahí está lo que bota la cabeza al saltar o al andar,
 *   y en qué fotogramas se tumba o se tapa la cara.
 * - `DIBUJOS`, aquí: de cada accesorio, su tamaño y qué punto de su dibujo se
 *   apoya en la ranura.
 *
 * Esto sólo cruza las dos y no pinta nada: sin `require` de imágenes, para
 * que se pueda probar en Node. Las imágenes están en `imagenesAccesorios.ts`.
 *
 * Todas las medidas van en píxeles de la hoja (128 por fotograma); quien
 * pinta las multiplica por `lado / 128`.
 */

/**
 * Los de `hojasMascota.ts`, repetido aquí a propósito: aquel archivo hace
 * `require` de cuatrocientos PNG y esto tiene que poder cargarse en Node.
 */
const FOTOGRAMAS = 6;

/** Los dibujos están hechos en la rejilla de 64 y guardados a x2, como las hojas. */
const PIXEL = 2;
export const LADO_HOJA = 128;

type Dibujo = {
  /** Tamaño en píxeles de la rejilla (la mitad que el PNG). */
  tam: [number, number];
  /** El punto del dibujo que va sobre la ranura, en la misma rejilla. */
  ancla: [number, number];
};

type Dibujos = {
  frente: Dibujo;
  /**
   * De perfil, dibujado mirando a la derecha. Sin él se usa el de frente:
   * vale para lo que no cambia mucho de lado, como un gorro.
   */
  perfil?: Dibujo;
  /**
   * Si el de frente apunta a la derecha y, de perfil, tiene que apuntar
   * hacia atrás: la punta del gorro cae por detrás de la cabeza.
   */
  apuntaDer?: boolean;
};

/**
 * Medidas de cada dibujo, sacadas de `assets/mascotas/accesorios/dibujar.py`.
 * Un test comprueba que cuadran con el tamaño de los PNG.
 */
export const DIBUJOS: Record<IdAccesorio, Dibujos> = {
  // El centro entre los dos cristales, a la altura de los ojos.
  gafas_sol: {
    frente: { tam: [28, 9], ancla: [14, 4.5] },
    perfil: { tam: [16, 9], ancla: [12, 4.5] },
  },
  gafas_meme: {
    frente: { tam: [28, 7], ancla: [14, 3.5] },
    perfil: { tam: [16, 7], ancla: [12, 3.5] },
  },
  // El centro del borde de piel, cuatro píxeles por debajo de su canto: así
  // el gorro se encaja en la cabeza en vez de posarse encima.
  gorro_navidad: {
    frente: { tam: [32, 26], ancla: [15.5, 22] },
    apuntaDer: true,
  },
};

/** Cómo se pinta un accesorio en una hoja: su caja y por dónde va. */
export type Colocacion = {
  id: IdAccesorio;
  /** Qué dibujo: el de frente o el de perfil. */
  dibujo: 'frente' | 'perfil';
  /** Dado la vuelta en horizontal. */
  espejo: boolean;
  ancho: number;
  alto: number;
  /** Esquina de arriba a la izquierda en cada fotograma. */
  x: number[];
  y: number[];
  /** Si se ve en cada fotograma: tumbada, o con los ojos tapados, no. */
  visible: boolean[];
};

/**
 * Dónde va un accesorio en una hoja, o null si en esa hoja no se ve nunca
 * (dormida del todo).
 */
export function colocar(
  especie: Especie,
  variante: Variante,
  estado: EstadoSprite,
  id: IdAccesorio
): Colocacion | null {
  const medidas = MEDIDAS[especie][variante];
  const hoja: MedidasHoja = medidas.poses[estado];
  const ranura = ACCESORIOS[id].ranura;
  const dibujos = DIBUJOS[id];
  const deLado = hoja.vista !== 'frente';
  const conPerfil = deLado && dibujos.perfil !== undefined;
  const dibujo = conPerfil ? dibujos.perfil! : dibujos.frente;
  // El de perfil mira a la derecha: a la izquierda, se le da la vuelta. El
  // de frente que apunta a la derecha, de perfil apunta hacia atrás.
  const espejo = conPerfil
    ? hoja.vista === 'izq'
    : deLado && Boolean(dibujos.apuntaDer) && hoja.vista === 'der';

  const escala = ranura === 'ojos' ? medidas.ojos : medidas.cabeza;
  const unidad = PIXEL * escala;
  const ancho = dibujo.tam[0] * unidad;
  const alto = dibujo.tam[1] * unidad;
  const ax = (espejo ? dibujo.tam[0] - dibujo.ancla[0] : dibujo.ancla[0]) * unidad;
  const ay = dibujo.ancla[1] * unidad;

  const x: number[] = [];
  const y: number[] = [];
  const visible: boolean[] = [];
  for (let i = 0; i < FOTOGRAMAS; i += 1) {
    const f = hoja.f[i];
    const punto = !f ? null : ranura === 'ojos' ? (f[2] === null ? null : [f[2], f[3]!]) : [f[0], f[1]];
    visible.push(punto !== null);
    x.push(punto ? punto[0] - ax : NaN);
    y.push(punto ? punto[1] - ay : NaN);
  }
  if (!visible.some(Boolean)) return null;
  // Donde no se ve, quieta donde estaba: así no cruza la pantalla escondida.
  const primero = visible.indexOf(true);
  for (let i = 0; i < FOTOGRAMAS; i += 1) {
    const j = visible[i] ? i : ultimoVisibleAntes(visible, i, primero);
    x[i] = x[j];
    y[i] = y[j];
  }
  return { id, dibujo: conPerfil ? 'perfil' : 'frente', espejo, ancho, alto, x, y, visible };
}

function ultimoVisibleAntes(visible: boolean[], i: number, primero: number): number {
  for (let j = i - 1; j >= 0; j -= 1) if (visible[j]) return j;
  return primero;
}

/**
 * Lo que lleva puesto, colocado en esa hoja, en orden de pintado: primero la
 * cabeza y luego los ojos, que el ala del gorro no tape las gafas.
 */
export function colocarTodos(
  especie: Especie,
  variante: Variante,
  estado: EstadoSprite,
  accesorios: AccesoriosMascota
): Colocacion[] {
  const fuera: Colocacion[] = [];
  for (const ranura of RANURAS) {
    const id = accesorios[ranura];
    if (!id) continue;
    const sitio = colocar(especie, variante, estado, id);
    if (sitio) fuera.push(sitio);
  }
  return fuera;
}
