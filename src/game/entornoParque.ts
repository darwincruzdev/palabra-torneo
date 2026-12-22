import { distancia, entre, dentroDelSuelo, type Punto, type Suelo } from './parque';

/**
 * El sitio: dónde da el sol, dónde hay sombra, dónde crecen las plantas y por
 * dónde no se pisa.
 *
 * Todo sale del suelo, en proporción, así que en un móvil y en un monitor hay
 * lo mismo repartido igual. Como el resto del cerebro del parque, sin nada de
 * React: la pantalla pinta lo que diga esto.
 */

export type Zona = { x: number; y: number; rx: number; ry: number };

export type Entorno = {
  sol: Zona;
  sombra: Zona;
  /** El pie del árbol que da la sombra. */
  arbol: Punto;
  plantas: Punto[];
};

const PLANTAS: readonly [number, number][] = [
  [0.1, 0.24],
  [0.5, 0.4],
  [0.93, 0.56],
  [0.16, 0.9],
  [0.66, 0.84],
];

export function entornoDe(suelo: Suelo): Entorno {
  const ancho = suelo.x1 - suelo.x0;
  const alto = suelo.y1 - suelo.y0;
  const en = (fx: number, fy: number) => ({ x: suelo.x0 + ancho * fx, y: suelo.y0 + alto * fy });
  const rSombra = Math.min(120, Math.max(40, ancho * 0.24));
  const rSol = Math.min(140, Math.max(44, ancho * 0.27));
  return {
    sol: { ...en(0.24, 0.6), rx: rSol, ry: rSol * 0.36 },
    sombra: { ...en(0.78, 0.2), rx: rSombra, ry: rSombra * 0.36 },
    arbol: en(0.84, -0.01),
    plantas: PLANTAS.map(([fx, fy]) => en(fx, fy)),
  };
}

export function dentroDeZona(punto: Punto, zona: Zona): boolean {
  return Math.hypot((punto.x - zona.x) / zona.rx, (punto.y - zona.y) / zona.ry) <= 1;
}

/** Un hueco libre dentro de la zona, o null si ya está llena. */
export function huecoEnZona(
  zona: Zona,
  suelo: Suelo,
  ocupados: readonly Punto[],
  dado: () => number,
  separacion = 44
): Punto | null {
  for (let intento = 0; intento < 8; intento += 1) {
    const angulo = dado() * Math.PI * 2;
    const lejos = Math.sqrt(dado()) * 0.85;
    const sitio = dentroDelSuelo(
      {
        x: zona.x + Math.cos(angulo) * zona.rx * lejos,
        y: zona.y + Math.sin(angulo) * zona.ry * lejos,
      },
      suelo
    );
    if (ocupados.every((o) => distancia(o, sitio) >= separacion)) return sitio;
  }
  return null;
}

/* -------------------------------------------------------- alrededor de un muerto */

/**
 * Lo que ocupa un cadáver en el suelo, con el respeto alrededor.
 *
 * Achatado, como todo lo que está en el suelo. Las demás lo rodean: no lo
 * pisan, ni andando ni en plena persecución.
 */
export const RESPETO = { rx: 58, ry: 42 };
/** Un poco por fuera, para no ir rozando el borde. */
const HOLGURA = 1.18;

/** A cuántos «respetos» está de un muerto: por debajo de 1, encima. */
export function lejaniaDe(punto: Punto, muerto: Punto): number {
  return Math.hypot((punto.x - muerto.x) / RESPETO.rx, (punto.y - muerto.y) / RESPETO.ry);
}

export function pisaAlguno(punto: Punto, muertos: readonly Punto[]): boolean {
  return muertos.some((m) => lejaniaDe(punto, m) < 1);
}

/** El punto del borde que queda en esa dirección desde el muerto. */
export function bordeDe(muerto: Punto, angulo: number, holgura = HOLGURA): Punto {
  return {
    x: muerto.x + Math.cos(angulo) * RESPETO.rx * holgura,
    y: muerto.y + Math.sin(angulo) * RESPETO.ry * holgura,
  };
}

function anguloDesde(muerto: Punto, punto: Punto): number {
  return Math.atan2((punto.y - muerto.y) / RESPETO.ry, (punto.x - muerto.x) / RESPETO.rx);
}

/**
 * El sitio más parecido al pedido que no cae encima de ningún muerto ni fuera
 * del suelo.
 */
export function fueraDeMuertos(punto: Punto, muertos: readonly Punto[], suelo: Suelo): Punto {
  const pedido = dentroDelSuelo(punto, suelo);
  const estorba = muertos.find((m) => lejaniaDe(pedido, m) < 1);
  if (!estorba) return pedido;
  const recto = anguloDesde(estorba, pedido);
  // Primero por donde iba, y luego abriendo a los dos lados: pegado a la valla
  // o entre dos muertos, la salida recta puede no existir.
  for (let abre = 0; abre <= 8; abre += 1) {
    for (const lado of abre === 0 ? [0] : [1, -1]) {
      const sitio = bordeDe(estorba, recto + (lado * abre * Math.PI) / 8);
      const dentro = dentroDelSuelo(sitio, suelo);
      if (distancia(sitio, dentro) < 1 && !pisaAlguno(sitio, muertos)) return sitio;
    }
  }
  return pedido;
}

/**
 * El camino hasta un sitio, rodeando a los muertos: los puntos por los que
 * pasa, con el destino al final.
 */
export function rodear(
  desde: Punto,
  hasta: Punto,
  muertos: readonly Punto[],
  suelo: Suelo
): Punto[] {
  const destino = fueraDeMuertos(hasta, muertos, suelo);
  if (muertos.length === 0) return [destino];
  const camino: Punto[] = [];
  let aqui = desde;
  // Si ya está encima —acaba de morirse a su lado—, lo primero es salir.
  if (pisaAlguno(aqui, muertos)) {
    aqui = fueraDeMuertos(aqui, muertos, suelo);
    camino.push(aqui);
  }
  for (let vuelta = 0; vuelta < 10; vuelta += 1) {
    const estorbo = primeroQueCorta(aqui, destino, muertos);
    if (!estorbo) break;
    aqui = pasoAlrededor(aqui, destino, estorbo, muertos, suelo);
    camino.push(aqui);
  }
  camino.push(destino);
  return camino;
}

/** Lo cerca que pasa del muerto el tramo recto, en «respetos». */
export function cercaniaDelTramo(a: Punto, b: Punto, muerto: Punto): number {
  const ax = (a.x - muerto.x) / RESPETO.rx;
  const ay = (a.y - muerto.y) / RESPETO.ry;
  const dx = (b.x - a.x) / RESPETO.rx;
  const dy = (b.y - a.y) / RESPETO.ry;
  const largo = dx * dx + dy * dy;
  const k = largo === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / largo));
  return Math.hypot(ax + dx * k, ay + dy * k);
}

function primeroQueCorta(a: Punto, b: Punto, muertos: readonly Punto[]): Punto | null {
  let cual: Punto | null = null;
  for (const m of muertos) {
    if (cercaniaDelTramo(a, b, m) >= 1) continue;
    if (!cual || distancia(a, m) < distancia(a, cual)) cual = m;
  }
  return cual;
}

/** Un paso por el borde, de octavo en octavo de vuelta, hacia el lado corto. */
function pasoAlrededor(
  aqui: Punto,
  destino: Punto,
  muerto: Punto,
  muertos: readonly Punto[],
  suelo: Suelo
): Punto {
  const desde = anguloDesde(muerto, aqui);
  const hasta = anguloDesde(muerto, destino);
  let giro = hasta - desde;
  while (giro > Math.PI) giro -= Math.PI * 2;
  while (giro < -Math.PI) giro += Math.PI * 2;
  const corto = giro >= 0 ? 1 : -1;
  // Primero, sin cruzar tampoco por encima de otro muerto; si están tan juntos
  // que no hay manera, al menos sin pisar a éste.
  for (const vigilados of [muertos, [muerto]]) {
    for (const sentido of [corto, -corto]) {
      // El más adelantado al que se llega en línea recta sin pisarlo.
      for (const cuanto of [3, 2, 1]) {
        const sitio = bordeDe(muerto, desde + (sentido * cuanto * Math.PI) / 8, 1.3);
        const dentro = dentroDelSuelo(sitio, suelo);
        if (distancia(sitio, dentro) > 1 || pisaAlguno(sitio, muertos)) continue;
        if (vigilados.every((m) => cercaniaDelTramo(aqui, sitio, m) >= 0.98)) return sitio;
      }
    }
  }
  return fueraDeMuertos(aqui, muertos, suelo);
}

/** Al azar por el suelo, sin caer encima de nadie que ya no se mueve. */
export function sitioAlAzar(suelo: Suelo, muertos: readonly Punto[], dado: () => number): Punto {
  return fueraDeMuertos(
    { x: entre(dado, suelo.x0, suelo.x1), y: entre(dado, suelo.y0, suelo.y1) },
    muertos,
    suelo
  );
}
