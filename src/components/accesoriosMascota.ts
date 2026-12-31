import {
  ACCESORIOS,
  ORDEN_DE_CAPAS,
  type AccesoriosMascota,
  type IdAccesorio,
  type Ranura,
} from '../game/accesorios';
import type { Edad } from '../game/edad';
import type { Especie } from '../game/mascotas';
import { LADO_HOJA } from './ladoHoja';
import { medidasDe } from './medidasEdad';
import { DIBUJOS } from './dibujosAccesorios';
import { FOTOGRAMAS } from './escalon';

export { DIBUJOS, LADO_HOJA };
import type { EstadoSprite, Variante } from './hojasMascota';

/**
 * Dónde va cada accesorio encima de la mascota, fotograma a fotograma.
 *
 * Son dos piezas:
 *
 * - `medidasDe` (medidasEdad.ts, de lo medido en los PNG): dónde caen la
 *   cabeza, los ojos y la barbilla en cada fotograma de cada hoja, y lo
 *   grandes que son la cabeza, los ojos y el cuerpo en cada especie, peso y
 *   edad.
 *   Ahí está lo que bota la cabeza al saltar o al andar, y en qué fotogramas
 *   se tumba o se tapa la cara.
 * - `DIBUJOS` (dibujosAccesorios.ts, generado al dibujarlos): de cada
 *   accesorio, su tamaño y qué punto de su dibujo se apoya en la ranura.
 *
 * Lo de la espalda (capa, alas, aura) se pinta detrás del bicho: `detras`,
 * menos el flotador, que lo lleva alrededor (`ALREDEDOR`).
 * Menos cuando se aleja (`run_up`), que la capa y las alas van por delante.
 *
 * Esto sólo cruza las dos y no pinta nada: sin `require` de imágenes, para
 * que se pueda probar en Node. Las imágenes están en `imagenesAccesorios.ts`.
 *
 * Todas las medidas van en píxeles de la hoja (128 por fotograma); quien
 * pinta las multiplica por `lado / 128`.
 */

/** Los dibujos están hechos en la rejilla de 64 y guardados a x2, como las hojas. */
const PIXEL = 2;

/**
 * Las poses en que lo del cuello no se pone: comiendo, la comida va justo
 * delante del pecho, y un pañuelo por encima de ella quedaría pegado a la
 * boca. La espalda sí se queda: va detrás. Y de espaldas, lo que cuelga del
 * cuello queda al otro lado.
 */
export const SIN_CUELLO: readonly EstadoSprite[] = ['eat', 'run_up'];

/**
 * Corriendo de lado el cuerpo va echado, a cuatro patas o volando, y lo de la
 * espalda ya no cuelga de la barbilla: se apoya en el lomo. Es cuánto se va
 * hacia atrás y hacia abajo desde el cuello, con la cabeza del panda.
 */
const LOMO: Partial<Record<IdAccesorio, [number, number]>> = {
  capa_roja: [20, -6],
  aura_dorada: [24, -4],
  capa_lluvia: [20, -6],
  mochila_escolar: [22, -22],
  guitarra: [22, -12],
  flotador_patito: [34, -6],
};
const LOMO_DE_SERIE: [number, number] = [26, -6];
/**
 * Olfateando o desperezándose también está a cuatro patas, pero con la cabeza
 * gacha: el lomo queda bastante más arriba que la barbilla.
 */
const GACHA: Partial<Record<EstadoSprite, number>> = { sniff: -34, stretch: -26 };
/** Los que olfatean de pie, inclinándose: no tienen lomo donde apoyar nada. */
const A_DOS_PATAS: readonly Especie[] = ['pinguino', 'ninfa'];
/**
 * Donde la barbilla queda más baja que de pie, la capa y lo del cuello se
 * apoyan en el suelo en vez de atravesarlo.
 */
const ENCOGIDAS: readonly EstadoSprite[] = [
  'sit',
  'groom',
  'sniff',
  'juntas',
  'mimo_cabeza',
  'mimo_barriga',
  'mimo_pies',
  'triste_cabeza',
  'triste_barriga',
  'triste_pies',
  'espera',
  'suspiro',
  'rincon',
];
export const SUELO_HOJA = 124;

/** Lo que, además, ondea hacia atrás: su dibujo se tumba un cuarto de vuelta. */
const ONDEA: readonly IdAccesorio[] = ['capa_roja', 'capa_lluvia'];

/** Lo que cuelga hasta abajo: donde el cuerpo se encoge, no pasa del suelo. */
const HASTA_EL_SUELO: readonly IdAccesorio[] = [
  'capa_roja',
  'capa_lluvia',
  'mochila_escolar',
  'lazo_gigante',
  'flotador_patito',
  'guitarra',
  'espada_madera',
];

/** Lo de la espalda que en realidad lo rodea: lo de delante, por delante. */
export const ALREDEDOR: readonly IdAccesorio[] = ['flotador_patito'];

/** Cómo se pinta un accesorio en una hoja: su caja y por dónde va. */
export type Colocacion = {
  id: IdAccesorio;
  ranura: Ranura;
  /** Se pinta detrás del bicho: lo de la espalda. */
  detras: boolean;
  /** Qué dibujo: el de frente o el de perfil. */
  dibujo: 'frente' | 'perfil';
  /** Dado la vuelta en horizontal. */
  espejo: boolean;
  /** Grados que se gira alrededor de su centro, después del espejo. */
  giro: 0 | 90 | -90;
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
  id: IdAccesorio,
  edad: Edad = 'adulta'
): Colocacion | null {
  const medidas = medidasDe(especie, variante, edad);
  const hoja = medidas.poses[estado];
  if (!hoja) return null;
  const ranura = ACCESORIOS[id].ranura;
  if (ranura === 'cuello' && SIN_CUELLO.includes(estado)) return null;
  const dibujos = DIBUJOS[id];
  const deLado = hoja.vista === 'der' || hoja.vista === 'izq';
  const conPerfil = deLado && dibujos.perfil !== undefined;
  const dibujo = conPerfil ? dibujos.perfil! : dibujos.frente;
  // El de perfil mira a la derecha: a la izquierda, se le da la vuelta. El
  // de frente que apunta a la derecha, de perfil apunta hacia atrás.
  const espejo = conPerfil
    ? hoja.vista === 'izq'
    : deLado && Boolean(dibujos.apuntaDer) && hoja.vista === 'der';

  const [ex, ey] = escalas(medidas, ranura, edad);
  const ancho = dibujo.tam[0] * PIXEL * ex;
  const alto = dibujo.tam[1] * PIXEL * ey;
  const ax = (espejo ? dibujo.tam[0] - dibujo.ancla[0] : dibujo.ancla[0]) * PIXEL * ex;
  const ay = dibujo.ancla[1] * PIXEL * ey;

  const gacha = deLado && !A_DOS_PATAS.includes(especie) ? GACHA[estado] : undefined;
  const alLomo =
    ranura === 'espalda' &&
    (estado === 'run_right' || estado === 'run_left' || gacha !== undefined);
  const haciaDelante = hoja.vista === 'izq' ? -1 : 1;
  const giro = alLomo && ONDEA.includes(id) ? (haciaDelante === 1 ? 90 : -90) : 0;
  const [atras, abajo] = alLomo ? (LOMO[id] ?? LOMO_DE_SERIE) : [0, 0];
  const lomoX = -haciaDelante * atras * medidas.cabeza;
  const lomoY = (abajo + (alLomo ? (gacha ?? 0) : 0)) * medidas.cabeza;
  // Al girar sobre su centro, el ancla cambia de sitio: se mide desde ahí.
  const [cx, cy] = [ax - ancho / 2, ay - alto / 2];
  const [gx, gy] = giro === 0 ? [cx, cy] : giro === 90 ? [-cy, cx] : [cy, -cx];
  const [anclaX, anclaY] = [ancho / 2 + gx - lomoX, alto / 2 + gy - lomoY];

  const x: number[] = [];
  const y: number[] = [];
  const visible: boolean[] = [];
  for (let i = 0; i < FOTOGRAMAS; i += 1) {
    const f = hoja.f[i];
    const punto = !f
      ? null
      : ranura === 'ojos'
        ? f[2] === null
          ? null
          : [f[2], f[3]!]
        : ranura === 'cabeza'
          ? [f[0], f[1]]
          : [f[4], f[5]];
    visible.push(punto !== null);
    x.push(punto ? punto[0] - anclaX : NaN);
    y.push(punto ? punto[1] - anclaY : NaN);
  }
  if (!visible.some(Boolean)) return null;
  const cuelga =
    ranura === 'cuello'
      ? // A la cachorra y a la vieja les queda la barbilla más cerca del suelo.
        edad !== 'adulta' || ENCOGIDAS.includes(estado) || estado === 'stretch'
      : HASTA_EL_SUELO.includes(id) && !alLomo && ENCOGIDAS.includes(estado);
  if (cuelga) {
    for (let i = 0; i < FOTOGRAMAS; i += 1) y[i] = Math.min(y[i], SUELO_HOJA - alto);
  }
  // Donde no se ve, quieta donde estaba: así no cruza la pantalla escondida.
  const primero = visible.indexOf(true);
  for (let i = 0; i < FOTOGRAMAS; i += 1) {
    const j = visible[i] ? i : ultimoVisibleAntes(visible, i, primero);
    x[i] = x[j];
    y[i] = y[j];
  }
  return {
    id,
    ranura,
    // Vista por detrás, la capa y las alas tapan el lomo; el aura la rodea igual.
    detras:
      ranura === 'espalda' &&
      (id === 'aura_dorada' || (hoja.vista === 'espalda') === ALREDEDOR.includes(id)),
    dibujo: conPerfil ? 'perfil' : 'frente',
    espejo,
    giro,
    ancho,
    alto,
    x,
    y,
    visible,
  };
}

/**
 * Cuánto se estira el dibujo en cada eje. Las gafas, con los ojos; el gorro y
 * lo del cuello, con la cabeza; lo de la espalda, a lo alto con lo que hay de
 * la barbilla a los pies y a lo ancho con el torso, pero nunca más estrecho
 * que la cabeza, que es lo que tiene que asomar por los lados.
 */
export function escalas(
  medidas: { ojos: number; cabeza: number; espalda: [number, number] },
  ranura: Ranura,
  edad: Edad = 'adulta'
): [number, number] {
  // De la cabeza a los pies de una cachorra hay muy poco: una medalla a la
  // escala de su cabeza le llegaría por debajo del suelo.
  if (ranura === 'cuello' && edad === 'cachorra') {
    return [medidas.cabeza * 0.85, medidas.cabeza * 0.7];
  }
  if (ranura === 'ojos') return [medidas.ojos, medidas.ojos];
  if (ranura === 'espalda') {
    return [Math.max(medidas.cabeza, medidas.espalda[0]), medidas.espalda[1]];
  }
  return [medidas.cabeza, medidas.cabeza];
}

function ultimoVisibleAntes(visible: boolean[], i: number, primero: number): number {
  for (let j = i - 1; j >= 0; j -= 1) if (visible[j]) return j;
  return primero;
}

/**
 * Lo que lleva puesto, colocado en esa hoja, en orden de pintado
 * (`ORDEN_DE_CAPAS`): la espalda, que va detrás del bicho, y luego el cuello,
 * la cabeza y los ojos, que el ala del sombrero no tape las gafas.
 */
export function colocarTodos(
  especie: Especie,
  variante: Variante,
  estado: EstadoSprite,
  accesorios: AccesoriosMascota,
  edad: Edad = 'adulta'
): Colocacion[] {
  const fuera: Colocacion[] = [];
  for (const ranura of ORDEN_DE_CAPAS) {
    const id = accesorios[ranura];
    if (!id) continue;
    const sitio = colocar(especie, variante, estado, id, edad);
    if (sitio) fuera.push(sitio);
  }
  return fuera;
}
