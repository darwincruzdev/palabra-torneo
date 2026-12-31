import type { EstadoSprite } from '../components/hojasMascota';
import { vueltas } from '../components/ritmos';
import {
  bordeDe,
  fueraDeMuertos,
  huecoEnZona,
  type Entorno,
} from './entornoParque';
import type { Edad } from './edad';
import { gestoDeHumor, llantoConstante, tramoDe } from './llanto';
import type { Especie, Hechura } from './mascotas';
import {
  ARRANQUE_VIEJA_MS,
  CARACTER,
  cercania,
  CURIOSIDAD_POR_EDAD,
  descansoTrasAndar,
  destinoLibre,
  distancia,
  entre,
  escalaPorCercania,
  ESTILO,
  jadeaTrasCorrer,
  QUIETA_MS,
  SIESTA_MS,
  SIESTA_POR_EDAD,
  TROPIEZA,
  type Accion,
  type FaseVida,
  type Humor,
  type Icono,
  type Interaccion,
  type Punto,
  type Suelo,
} from './parque';

/**
 * Los guiones del parque: qué hace, paso a paso, cada cosa que le apetece.
 *
 * Una acción no es una pose, es una escena corta con principio y final. Una
 * siesta es ir a la sombra, tumbarse, dormir, despertarse y desperezarse; un
 * gato que caza se sienta a mirar, se acerca despacio, se agacha y salta. Aquí
 * se escribe eso y nada más: devuelven la lista de pasos, y `mundoParque.ts`
 * la va cumpliendo.
 *
 * Los pasos duran vueltas enteras de su hoja, para que ninguna pose se corte
 * por la mitad.
 */

export type Lado = 'izq' | 'der';

/** Lo que las demás pueden ver u oír, y a lo que reaccionan. */
export type Suceso = 'canto' | 'rugido' | 'juego' | 'estiron' | 'fiesta' | 'lucirse' | 'susto';

export type Marcha = 'paseo' | 'sigilo' | 'trote' | 'carrera';

export type Paso =
  /** Ir a un sitio, rodeando lo que haya que rodear. */
  | { haz: 'ir'; a: Punto; marcha?: Marcha; icono?: Icono }
  /** Ir al lado de otra, esté donde esté cuando le toque. */
  | {
      haz: 'junto';
      a: string;
      marcha?: Marcha;
      hueco?: number;
      /** Por dónde se le pone. Sin él, al lado por el que venga. */
      angulo?: number;
    }
  /** Un salto, en el sitio o hasta otro. */
  | {
      haz: 'brinco';
      a?: Punto;
      /** Con qué hoja vuela, si no es la de saltar. */
      pose?: EstadoSprite;
      icono?: Icono;
      suceso?: Suceso;
    }
  | {
      haz: 'pose';
      /** Sin pose, de pie y con la cara que tenga. */
      pose?: EstadoSprite;
      ms: number;
      /** Hacia dónde mira: un lado, un punto o la otra. */
      mira?: Lado | Punto | string;
      icono?: Icono;
      suceso?: Suceso;
      duerme?: boolean;
    }
  /** Perseguir o seguir a otra, o a lo que vuela. */
  | { haz: 'tras'; a: string; ms: number; marcha: Marcha; cerca: number; pilla?: boolean }
  | { haz: 'huir'; de: string; ms: number }
  /** Esperar a que la otra llegue al mismo punto del guion. */
  | { haz: 'cita'; tope: number };

/** El que vuela, para `tras`. */
export const VOLADOR = '@volador';

export type Vecina = {
  uid: string;
  punto: Punto;
  especie: Especie;
  humor: Humor;
  durmiendo: boolean;
  /** Sin nada entre manos que no se pueda interrumpir. */
  libre: boolean;
  /** Cuánto destaca su ropa: de -1 (envidia) a 1 (la envidian). */
  realce: number;
};

export type Contexto = {
  uid: string;
  punto: Punto;
  especie: Especie;
  hechura: Hechura;
  edad: Edad;
  humor: Humor;
  /** La barra de felicidad: de ella sale cada cuánto llora. */
  felicidad: number;
  fase: FaseVida;
  dado: () => number;
  suelo: Suelo;
  entorno: Entorno;
  /** Las vivas, sin contarse a sí misma. */
  vecinas: Vecina[];
  muertos: Punto[];
};

/* ------------------------------------------------------------ piezas sueltas */

function gesto(
  c: Contexto,
  pose: EstadoSprite,
  veces: number,
  mas: Omit<Extract<Paso, { haz: 'pose' }>, 'haz' | 'pose' | 'ms'> = {}
): Paso {
  return { haz: 'pose', pose, ms: vueltas(pose, c.hechura, veces, c.edad), ...mas };
}

function parada(ms: number, mas: { mira?: Lado | Punto | string; icono?: Icono } = {}): Paso {
  return { haz: 'pose', ms, ...mas };
}

/** Un número entero entre los dos, contando los extremos. */
function varias(c: Contexto, min: number, max: number): number {
  return min + Math.floor(c.dado() * (max - min + 1));
}

function suerte(c: Contexto, probabilidad: number): boolean {
  return c.dado() < probabilidad;
}

/** Un sitio en esa dirección, achatado por la perspectiva y dentro del parque. */
function haciaAlla(c: Contexto, desde: Punto, angulo: number, lejos: number): Punto {
  return fueraDeMuertos(
    {
      x: desde.x + Math.cos(angulo) * lejos,
      y: desde.y + Math.sin(angulo) * lejos * 0.55,
    },
    c.muertos,
    c.suelo
  );
}

/** Hacia dónde tirar para no darse con la valla: más o menos hacia dentro. */
function rumboLibre(c: Contexto): number {
  const centro = { x: (c.suelo.x0 + c.suelo.x1) / 2, y: (c.suelo.y0 + c.suelo.y1) / 2 };
  const alCentro = Math.atan2((centro.y - c.punto.y) / 0.55, centro.x - c.punto.x);
  return alCentro + entre(c.dado, -1.2, 1.2);
}

/** Lo que se deja entre dos que están juntas: lo que abultan ahí donde estén. */
export function huecoEntreDos(punto: Punto, suelo: Suelo): number {
  return 52 * escalaPorCercania(cercania(punto.y, suelo));
}

function masCercana(c: Contexto, min: number, max: number, vale: (v: Vecina) => boolean): Vecina | null {
  let mejor: Vecina | null = null;
  for (const v of c.vecinas) {
    const lejos = distancia(c.punto, v.punto);
    if (lejos < min || lejos > max || !vale(v)) continue;
    if (!mejor || lejos < distancia(c.punto, mejor.punto)) mejor = v;
  }
  return mejor;
}

/** A su rincón: al sol o a la sombra, si queda sitio. */
function aSuRincon(c: Contexto, probabilidad: number): Paso[] {
  if (!suerte(c, probabilidad)) return [];
  const zona = c.entorno[CARACTER[c.especie].prefiere];
  const sitio = huecoEnZona(zona, c.suelo, [...c.vecinas.map((v) => v.punto), ...c.muertos], c.dado);
  if (!sitio || distancia(sitio, c.punto) < 24) return [];
  return [{ haz: 'ir', a: sitio }];
}

/** Sin fuerzas ni para estirarse. */
function floja(c: Contexto): boolean {
  return c.humor === 'enferma' || c.humor === 'agonia';
}

/**
 * A quién mira si le sale la cara de envidia: la que más destaca, y a
 * igualdad, la más cerca. Sin nadie a quien envidiar, se queda como está.
 */
export function aQuienEnvidia(c: Contexto): string | undefined {
  let mejor: Vecina | null = null;
  for (const v of c.vecinas) {
    if (v.realce <= 0 || v.durmiendo || v.humor === 'enferma' || v.humor === 'agonia') continue;
    if (
      !mejor ||
      v.realce > mejor.realce ||
      (v.realce === mejor.realce && distancia(c.punto, v.punto) < distancia(c.punto, mejor.punto))
    ) {
      mejor = v;
    }
  }
  return mejor?.uid;
}

/** Un gesto de humor; si es envidia y hay a quién, mira hacia ella. */
function gestoDeHumorEnParque(c: Contexto, humor: 'sad' | 'envidia'): Paso {
  if (humor !== 'envidia') return gesto(c, humor, 2);
  const a = aQuienEnvidia(c);
  return a ? gesto(c, 'envidia', 2, { mira: a }) : gesto(c, 'envidia', 2);
}

/** Enferma o agonizando no llora por la barra: ya se le ve otra cosa. */
function puedeLlorar(c: Contexto): boolean {
  return c.humor !== 'enferma' && c.humor !== 'agonia' && c.humor !== 'muerta';
}

/** El cierre de la escena de envidia: nunca `sad` si la barra está en 59 o más. */
function poseDeEnvidia(c: Contexto, cuanta: number): 'angry' | 'sad' | 'envidia' | 'sit' {
  if (llantoConstante(c.felicidad)) return 'sad';
  if (cuanta > 0.6 && suerte(c, 0.5)) return 'angry';
  if (tramoDe(c.felicidad) === 'bien') return 'envidia';
  return suerte(c, 0.5) ? 'sad' : 'envidia';
}

/** Tumbarse, dormir y despertar, con su desperezo. */
export function dormir(c: Contexto, ms: number): Paso[] {
  const vuelta = vueltas('sleeping', c.hechura, 1, c.edad);
  const suyo = ms * SIESTA_POR_EDAD[c.edad];
  const pasos: Paso[] = [
    gesto(c, 'sleep', 1, { duerme: true }),
    gesto(c, 'sleeping', Math.max(1, Math.round(suyo / vuelta)), {
      duerme: true,
      icono: 'zzz',
    }),
    gesto(c, 'wake', 1, { duerme: true }),
  ];
  if (!floja(c)) pasos.push(gesto(c, 'stretch', 1, { suceso: 'estiron' }));
  return pasos;
}

const ICONO_DE_VOZ: Partial<Record<Especie, Icono>> = { ninfa: 'nota', unicornio: 'destello', rana: 'nota' };

function voz(c: Contexto, veces: number): Paso {
  return gesto(c, 'call', veces, {
    icono: ICONO_DE_VOZ[c.especie],
    suceso: c.especie === 'dinosaurio' ? 'rugido' : 'canto',
  });
}

/* ------------------------------------------------------- lo que hace ella sola */

/** Va a una planta que le quede cerca, o a un sitio cualquiera, y lo huele. */
function olisquear(c: Contexto): Paso[] {
  const planta = c.entorno.plantas
    .filter((p) => distancia(p, c.punto) < 170)
    .sort((a, b) => distancia(a, c.punto) - distancia(b, c.punto))[0];
  const pasos: Paso[] = [];
  let mira: Punto | undefined;
  if (planta && suerte(c, 0.75)) {
    const lado = c.punto.x <= planta.x ? -1 : 1;
    const sitio = fueraDeMuertos({ x: planta.x + lado * 30, y: planta.y + 3 }, c.muertos, c.suelo);
    if (c.vecinas.every((v) => distancia(v.punto, sitio) > 36)) {
      pasos.push({ haz: 'ir', a: sitio });
      mira = planta;
    }
  }
  pasos.push(
    gesto(c, 'sniff', varias(c, 2, 3), {
      mira,
      icono: c.humor === 'hambrienta' ? 'manzana' : undefined,
    })
  );
  // A veces le pica la nariz, y a veces le gusta.
  if (!floja(c) && c.humor !== 'triste' && suerte(c, 0.3)) {
    pasos.push(gesto(c, suerte(c, 0.5) ? 'surprised' : 'happy', 1));
  }
  return pasos;
}

function sentarse(c: Contexto): Paso[] {
  const pasos = aSuRincon(c, 0.5);
  const mirando: Lado = suerte(c, 0.5) ? 'izq' : 'der';
  // La vieja, cuando se sienta, se sienta.
  const rato = c.edad === 'vieja' ? varias(c, 5, 8) : varias(c, 2, 4);
  pasos.push(gesto(c, 'sit', rato, { mira: mirando }));
  const humor = puedeLlorar(c) ? gestoDeHumor(c.felicidad, c.dado) : null;
  if (humor) pasos.push(gestoDeHumorEnParque(c, humor));
  else if (suerte(c, 0.45)) {
    // Se cansa de mirar hacia allí y mira hacia el otro lado.
    pasos.push(gesto(c, 'sit', varias(c, 1, 3), { mira: mirando === 'izq' ? 'der' : 'izq' }));
  }
  return pasos;
}

/** Perros y zorros: la nariz al suelo, unos pasos, otra vez la nariz. */
function rastro(c: Contexto): Paso[] {
  const pasos: Paso[] = [gesto(c, 'sniff', 2, { icono: 'huella' })];
  let rumbo = rumboLibre(c);
  let aqui = c.punto;
  const tramos = varias(c, 2, 4);
  for (let i = 0; i < tramos; i += 1) {
    rumbo += entre(c.dado, -0.6, 0.6);
    aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 30, 58));
    pasos.push({ haz: 'ir', a: aqui });
    pasos.push(gesto(c, 'sniff', 1));
  }
  if (c.especie === 'zorro') {
    // El zorro lo remata de un salto, de cabeza a por lo que sea.
    aqui = haciaAlla(c, aqui, rumbo, 60);
    pasos.push({ haz: 'ir', a: aqui, marcha: 'carrera' }, { haz: 'brinco' });
  } else {
    pasos.push(suerte(c, 0.5) ? voz(c, 1) : gesto(c, 'happy', 2, { icono: 'destello' }));
  }
  return pasos;
}

/** El gato: mira desde lejos, se acerca despacio, se agacha y salta. */
function acecho(c: Contexto): Paso[] {
  const presa = masCercana(c, 80, 240, (v) => v.libre && !v.durmiendo);
  if (!presa) return [...aSuRincon(c, 0.4), gesto(c, 'sit', varias(c, 3, 5)), gesto(c, 'groom', 2)];
  const medio = fueraDeMuertos(
    {
      x: c.punto.x + (presa.punto.x - c.punto.x) * 0.5,
      y: c.punto.y + (presa.punto.y - c.punto.y) * 0.5,
    },
    c.muertos,
    c.suelo
  );
  return [
    gesto(c, 'sit', 2, { mira: presa.uid }),
    { haz: 'ir', a: medio, marcha: 'sigilo' },
    gesto(c, 'sniff', 1, { mira: presa.uid }),
    { haz: 'junto', a: presa.uid, marcha: 'carrera', hueco: 1.15 },
    { haz: 'brinco', suceso: 'susto' },
    gesto(c, suerte(c, 0.5) ? 'happy' : 'groom', 2),
  ];
}

/** El hámster: arranca, frena en seco, mira y vuelve a arrancar. */
function carreritas(c: Contexto): Paso[] {
  const pasos: Paso[] = [];
  let rumbo = rumboLibre(c);
  let aqui = c.punto;
  const cuantas = varias(c, 3, 5);
  for (let i = 0; i < cuantas; i += 1) {
    aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 38, 82));
    pasos.push({ haz: 'ir', a: aqui, marcha: 'carrera' });
    pasos.push(parada(entre(c.dado, 260, 850)));
    rumbo += entre(c.dado, -1.3, 1.3);
  }
  pasos.push(gesto(c, 'groom', 2));
  return pasos;
}

/** Tortugas y pandas: buscan su sitio y de ahí no las mueve nadie. */
function descanso(c: Contexto): Paso[] {
  return [
    ...aSuRincon(c, 0.9),
    gesto(c, 'sit', varias(c, 4, 6)),
    gesto(c, 'groom', varias(c, 1, 2)),
    gesto(c, 'sit', varias(c, 2, 3)),
  ];
}

/** La ninfa: va a cotillear lo que tenga cerca y luego lo canta. */
function cotilleo(c: Contexto): Paso[] {
  const alguien = masCercana(c, 60, 220, (v) => v.libre || v.durmiendo);
  const pasos: Paso[] = alguien
    ? [{ haz: 'junto', a: alguien.uid, hueco: 1.2 }, gesto(c, 'sniff', 1, { mira: alguien.uid })]
    : olisquear(c).slice(0, 2);
  pasos.push(voz(c, varias(c, 2, 3)));
  return pasos;
}

/** El dinosaurio: se planta, ruge y mira a ver qué tal ha quedado. */
function rugido(c: Contexto): Paso[] {
  const publico = masCercana(c, 100, 260, () => true);
  const pasos: Paso[] = [];
  if (publico) {
    const angulo = Math.atan2((publico.punto.y - c.punto.y) / 0.55, publico.punto.x - c.punto.x);
    pasos.push({
      haz: 'ir',
      a: haciaAlla(c, c.punto, angulo, distancia(c.punto, publico.punto) - 85),
    });
  }
  pasos.push(parada(500), voz(c, 1), parada(700), gesto(c, 'happy', 2));
  return pasos;
}

/** El unicornio: una vuelta al trote, en curva, para que se le vea. */
function paseillo(c: Contexto): Paso[] {
  const pasos: Paso[] = [];
  const giro = suerte(c, 0.5) ? 1 : -1;
  let rumbo = rumboLibre(c) - giro * 0.8;
  let aqui = c.punto;
  for (let i = 0; i < 4; i += 1) {
    aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 55, 85));
    pasos.push({ haz: 'ir', a: aqui, marcha: 'trote' });
    rumbo += giro * 0.75;
  }
  pasos.push(gesto(c, 'groom', 1, { icono: 'destello', suceso: 'lucirse' }), gesto(c, 'happy', 2));
  return pasos;
}

/** El pingüino: donde haya alguien, allí va. */
function visita(c: Contexto): Paso[] {
  const amiga = masCercana(c, 50, 420, (v) => v.humor !== 'enferma');
  if (!amiga) return sentarse(c);
  const pasos: Paso[] = [{ haz: 'junto', a: amiga.uid }];
  if (amiga.durmiendo) return [...pasos, gesto(c, 'sit', varias(c, 2, 4), { mira: amiga.uid })];
  pasos.push(gesto(c, 'happy', 1, { icono: 'corazon' }));
  pasos.push(
    suerte(c, 0.5)
      ? { haz: 'tras', a: amiga.uid, ms: entre(c.dado, 4000, 7000), marcha: 'paseo', cerca: 40 }
      : gesto(c, 'sit', varias(c, 2, 3), { mira: amiga.uid })
  );
  return pasos;
}

/** Conejos y ranas: alerta, unos saltitos, y alerta otra vez. */
function saltitos(c: Contexto): Paso[] {
  const pasos: Paso[] = [];
  let rumbo = rumboLibre(c);
  let aqui = c.punto;
  const largo = c.especie === 'rana' ? 44 : 34;
  const tandas = varias(c, 1, 2);
  for (let t = 0; t < tandas; t += 1) {
    pasos.push(gesto(c, 'sit', 1, { mira: Math.cos(rumbo) >= 0 ? 'der' : 'izq' }));
    const saltos = varias(c, 2, 3);
    for (let i = 0; i < saltos; i += 1) {
      aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, largo * 0.8, largo * 1.15));
      pasos.push({ haz: 'brinco', a: aqui });
    }
    rumbo += entre(c.dado, -0.9, 0.9);
  }
  pasos.push(
    c.especie === 'rana' && suerte(c, 0.4) ? voz(c, 2) : gesto(c, c.especie === 'rana' ? 'sit' : 'sniff', 2)
  );
  return pasos;
}

/** Al suelo de morros, y arriba como si nada. */
function tropezon(c: Contexto): Paso[] {
  return [gesto(c, 'trip', 1), parada(entre(c.dado, 250, 600))];
}

/** Si tiene el cuerpo para corretear. */
function conCuerda(c: Contexto): boolean {
  const animada = c.humor !== 'triste' && c.humor !== 'hambrienta' && !floja(c);
  return animada && (c.hechura === 'normal' || c.hechura === 'flaca');
}

/**
 * La cachorra no pasea: arranca, se para, da un saltito, cambia de idea y de
 * vez en cuando se va al suelo.
 */
function corretear(c: Contexto, marcha: Marcha): Paso[] {
  const pasos: Paso[] = [];
  let rumbo = rumboLibre(c);
  let aqui = c.punto;
  const tramos = varias(c, 2, 4);
  for (let i = 0; i < tramos; i += 1) {
    if (suerte(c, 0.35)) {
      aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 20, 32));
      pasos.push({ haz: 'brinco', a: aqui });
    } else {
      aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 30, 62));
      pasos.push({ haz: 'ir', a: aqui, marcha });
      pasos.push(...(suerte(c, TROPIEZA) ? tropezon(c) : [parada(entre(c.dado, 200, 800))]));
    }
    rumbo += entre(c.dado, -1.1, 1.1);
  }
  pasos.push(gesto(c, suerte(c, 0.6) ? 'sniff' : 'sit', 1));
  return pasos;
}

/** La vieja se lo piensa antes de echar a andar, y al llegar se sienta. */
function conCalma(c: Contexto, pasos: Paso[]): Paso[] {
  if (pasos[0]?.haz !== 'ir' && pasos[0]?.haz !== 'junto') return pasos;
  const lentos = pasos.map((p) =>
    (p.haz === 'ir' || p.haz === 'junto') && p.marcha === 'carrera' ? { ...p, marcha: 'trote' as const } : p
  );
  return [parada(entre(c.dado, ...ARRANQUE_VIEJA_MS)), ...lentos];
}

/** Lo que sólo hace cada una. */
export const MANIA: Record<Especie, (c: Contexto) => Paso[]> = {
  perro: rastro,
  zorro: rastro,
  gatito: acecho,
  hamster: carreritas,
  tortuga: descanso,
  panda: descanso,
  ninfa: cotilleo,
  dinosaurio: rugido,
  unicornio: paseillo,
  pinguino: visita,
  conejo: saltitos,
  rana: saltitos,
};

/* ------------------------------------------------- contenta de verdad, o sola */

/** Unos brincos con su hoja, hacia donde haya sitio. */
function aBrincos(c: Contexto, cuantos: number, largo: number): Paso[] {
  const pasos: Paso[] = [];
  let rumbo = rumboLibre(c);
  let aqui = c.punto;
  for (let i = 0; i < cuantos; i += 1) {
    aqui = haciaAlla(c, aqui, rumbo, largo);
    pasos.push({ haz: 'brinco', a: aqui, pose: 'feliz', suceso: i === 0 ? 'fiesta' : undefined });
    rumbo += entre(c.dado, -1.2, 1.2);
  }
  return pasos;
}

/** Su gracia: la hoja `feliz`, a la manera de cada especie. */
export function deAlegria(c: Contexto): Paso[] {
  const enElSitio = (veces: number, suceso: Suceso) => gesto(c, 'feliz', veces, { suceso });
  switch (c.especie) {
    case 'conejo':
      return [...aBrincos(c, varias(c, 2, 3), 34), gesto(c, 'happy', 1)];
    case 'zorro':
      return [gesto(c, 'sit', 1), ...aBrincos(c, 2, 46), gesto(c, 'happy', 1, { icono: 'destello' })];
    case 'rana': {
      // Canta, da sus saltos y vuelve a cantar.
      const rumbo = rumboLibre(c);
      const alli = haciaAlla(c, c.punto, rumbo, 40);
      return [
        enElSitio(2, 'canto'),
        { haz: 'brinco', a: alli },
        { haz: 'brinco', a: haciaAlla(c, alli, rumbo, 40) },
        gesto(c, 'feliz', 1),
      ];
    }
    case 'perro':
      // Tantas vueltas marean.
      return [enElSitio(varias(c, 3, 4), 'juego'), gesto(c, 'sit', 1)];
    case 'gatito':
    case 'hamster':
      return [gesto(c, 'feliz', varias(c, 2, 4))];
    case 'ninfa':
    case 'pinguino':
      return [enElSitio(varias(c, 2, 3), 'canto')];
    default:
      return [enElSitio(varias(c, 2, 3), 'fiesta')];
  }
}

/** El sitio más apartado de las demás que no le pille lejísimos. */
function rinconApartado(c: Contexto): Punto {
  const { x0, x1, y0, y1 } = c.suelo;
  const medio = (y0 + y1) / 2;
  let mejor = c.punto;
  let nota = -Infinity;
  for (const x of [x0 + 6, x1 - 6]) {
    for (const y of [y0 + 8, medio, y1 - 8]) {
      const sitio = fueraDeMuertos({ x, y }, c.muertos, c.suelo);
      const hueco = Math.min(...c.vecinas.map((v) => distancia(sitio, v.punto)), 400);
      const suya = hueco - distancia(sitio, c.punto) * 0.5;
      if (suya > nota) {
        nota = suya;
        mejor = sitio;
      }
    }
  }
  return mejor;
}

/**
 * La que tienen abandonada. Con la barra a medias, un suspiro o una mirada; en
 * rojo, además, se aparta a ver cómo juegan las demás o se acerca al borde a
 * buscar a su dueño.
 */
export function deAbandono(c: Contexto): Paso[] {
  if (!llantoConstante(c.felicidad)) {
    return [gesto(c, suerte(c, 0.5) ? 'suspiro' : 'espera', varias(c, 1, 2))];
  }
  const que = c.dado();
  const despierta = masCercana(c, 0, Infinity, (v) => !v.durmiendo);
  if (despierta && que < 0.45) {
    return [
      { haz: 'ir', a: rinconApartado(c) },
      gesto(c, 'rincon', varias(c, 3, 5), { mira: despierta.uid }),
      gesto(c, 'suspiro', varias(c, 1, 2)),
    ];
  }
  if (que < 0.8) {
    const cerca = { x: c.punto.x + entre(c.dado, -50, 50), y: c.suelo.y1 - entre(c.dado, 0, 14) };
    return [
      { haz: 'ir', a: fueraDeMuertos(cerca, c.muertos, c.suelo) },
      gesto(c, 'espera', varias(c, 2, 4)),
      ...(suerte(c, 0.5) ? [gesto(c, 'suspiro', 1)] : []),
    ];
  }
  return [gesto(c, 'suspiro', varias(c, 2, 3))];
}

/** Los pasos de lo que le ha apetecido, a la manera de su edad. */
export function guionDe(accion: Accion, c: Contexto): Paso[] {
  const seMueve = accion === 'deambular' || accion === 'correr';
  if (c.edad === 'cachorra' && seMueve && conCuerda(c)) {
    return corretear(c, accion === 'correr' ? 'carrera' : 'trote');
  }
  const pasos = guionPropio(accion, c);
  if (c.edad !== 'vieja') return pasos;
  if (seMueve && suerte(c, 0.6)) pasos.push(gesto(c, 'sit', varias(c, 1, 3)));
  return conCalma(c, pasos);
}

function guionPropio(accion: Accion, c: Contexto): Paso[] {
  switch (accion) {
    case 'deambular':
    case 'correr': {
      const a = destinoLibre(
        c.punto,
        ESTILO[c.especie],
        c.suelo,
        [...c.vecinas.map((v) => v.punto), ...c.muertos],
        c.dado,
        46
      );
      if (accion === 'deambular') {
        // La que no tiene fondo, si el paseo ha sido largo, coge aire.
        const aire = descansoTrasAndar(c.hechura, distancia(c.punto, a) * 60);
        return aire ? [{ haz: 'ir', a }, parada(aire, { icono: 'gota' })] : [{ haz: 'ir', a }];
      }
      const jadeo = jadeaTrasCorrer(c.hechura);
      return jadeo
        ? [{ haz: 'ir', a, marcha: 'carrera' }, gesto(c, 'sit', Math.ceil(jadeo / 1800), { icono: 'gota' })]
        : [{ haz: 'ir', a, marcha: 'carrera' }];
    }
    case 'olisquear':
      return olisquear(c);
    case 'saltar':
      return [{ haz: 'brinco' }];
    case 'jugar':
      return [gesto(c, 'play', varias(c, 2, 3), { suceso: 'juego' })];
    case 'siesta':
      return [...aSuRincon(c, c.edad === 'cachorra' ? 0.3 : 0.75), ...dormir(c, entre(c.dado, SIESTA_MS.min, SIESTA_MS.max))];
    case 'rascarse':
      return [gesto(c, 'groom', varias(c, 2, 3))];
    case 'acicalarse':
      return [gesto(c, 'groom', varias(c, 2, 4)), parada(400)];
    case 'celebrar':
      return [gesto(c, 'celebrate', 2, { suceso: 'fiesta' })];
    case 'sentarse':
      return sentarse(c);
    case 'cantar':
      return [voz(c, c.especie === 'dinosaurio' ? 1 : varias(c, 2, 3))];
    case 'mania':
      return MANIA[c.especie](c);
    case 'feliz':
      return deAlegria(c);
    case 'abandono':
      return deAbandono(c);
    case 'quieta':
    default: {
      const pasos: Paso[] = [parada(entre(c.dado, QUIETA_MS[0], QUIETA_MS[1]))];
      const humor = puedeLlorar(c) ? gestoDeHumor(c.felicidad, c.dado) : null;
      if (humor) pasos.push(gestoDeHumorEnParque(c, humor));
      return pasos;
    }
  }
}

/* ------------------------------------------------------------- lo que comparten */

export type Escena = {
  una: Paso[];
  /** Null si la otra ni se entera: la siguen, o duerme. */
  otra: Paso[] | null;
};

/** Cómo acaba una carrera: cansada si le pesa, contenta si no. */
function finDeCarrera(c: Contexto): Paso[] {
  if (c.edad === 'cachorra' && suerte(c, 0.4)) return tropezon(c);
  const cansada = c.hechura !== 'normal' || suerte(c, 0.4);
  return cansada
    ? [gesto(c, 'sit', 2, { icono: 'gota' })]
    : [gesto(c, 'happy', 2, { icono: 'corazon' })];
}

export function escenaDe(que: Interaccion, una: Contexto, otra: Contexto): Escena {
  const llegar: Paso = { haz: 'junto', a: otra.uid };
  const cita: Paso = { haz: 'cita', tope: 9000 };
  switch (que) {
    case 'seguir':
      return {
        una: [
          { haz: 'tras', a: otra.uid, ms: entre(una.dado, 4500, 8000), marcha: 'paseo', cerca: 40 },
          gesto(una, suerte(una, 0.5) ? 'sit' : 'sniff', 2, { mira: otra.uid }),
        ],
        otra: null,
      };
    case 'dormirJunto':
      // Se acerca, la huele y se tumba al lado. La dormida ni se mueve.
      return {
        una: [
          llegar,
          gesto(una, 'sniff', 2, { mira: otra.uid }),
          ...dormir(una, entre(una.dado, SIESTA_MS.min, SIESTA_MS.max * 0.7)),
        ],
        otra: null,
      };
    case 'sentarseJuntas': {
      const mirando: Lado = suerte(una, 0.5) ? 'izq' : 'der';
      const veces = varias(una, 3, 5);
      return {
        una: [llegar, cita, gesto(una, 'sit', veces, { mira: mirando, icono: 'corazon' })],
        otra: [
          parada(300, { mira: una.uid }),
          cita,
          gesto(otra, 'sit', veces, { mira: mirando }),
        ],
      };
    }
    case 'mimarse':
      return mimarse(una, otra);
    case 'bailar':
      return bailar(una, otra);
    case 'enfadarse':
      return {
        una: [llegar, cita, gesto(una, 'angry', 2, { mira: otra.uid, icono: 'enfado' }), alejarse(una, otra)],
        otra: [cita, gesto(otra, 'angry', 2, { mira: una.uid }), alejarse(otra, una)],
      };
    case 'jugarJuntas':
      return {
        una: [llegar, { haz: 'brinco' }, cita, gesto(una, 'play', 3, { suceso: 'juego' }), gesto(una, 'happy', 2, { icono: 'corazon' })],
        otra: [parada(300, { mira: una.uid }), cita, gesto(otra, 'play', 3), gesto(otra, 'happy', 2)],
      };
    case 'pillar':
    case 'huir': {
      const dura = entre(una.dado, 6000, 9500);
      return {
        // Se le acerca, la invita con un salto, le da ventaja y a por ella.
        una: [
          { haz: 'junto', a: otra.uid, hueco: 1.35 },
          { haz: 'brinco', icono: 'destello' },
          cita,
          parada(450),
          { haz: 'tras', a: otra.uid, ms: dura, marcha: 'carrera', cerca: 0, pilla: true },
          ...finDeCarrera(una),
        ],
        otra: [
          parada(300, { mira: una.uid }),
          cita,
          { haz: 'huir', de: una.uid, ms: dura + 450 },
          ...finDeCarrera(otra),
        ],
      };
    }
    case 'saludar':
    default:
      return {
        una: [
          llegar,
          cita,
          gesto(una, 'sniff', 1, { mira: otra.uid }),
          gesto(una, 'happy', 1, { icono: 'corazon' }),
        ],
        otra: [
          parada(300, { mira: una.uid }),
          cita,
          gesto(otra, 'sit', 1, { mira: una.uid }),
          ...(floja(otra) || otra.humor === 'hambrienta' ? [] : [gesto(otra, 'happy', 1)]),
        ],
      };
  }
}

/**
 * Lo que hace su especie con una amiga, y a veces la otra se lo devuelve. La
 * que lo recibe se queda sentada, encantada.
 */
function mimarse(una: Contexto, otra: Contexto): Escena {
  const cita: Paso = { haz: 'cita', tope: 9000 };
  const devuelve = tramoDe(otra.felicidad) === 'bien' && suerte(una, 0.5);
  const recibe = (c: Contexto, de: Contexto): Paso[] => [
    gesto(c, 'sit', 2, { mira: de.uid }),
    gesto(c, 'happy', 1),
  ];
  const da = (c: Contexto, a: Contexto): Paso[] => {
    // La rana juega a pídola: por encima, y otra vez de vuelta.
    if (c.especie === 'rana' && c === una) {
      const hueco = huecoEntreDos(a.punto, c.suelo);
      const lado = c.punto.x <= a.punto.x ? -1 : 1;
      const alOtro = { x: a.punto.x - lado * hueco, y: a.punto.y + 2 };
      const aEste = { x: a.punto.x + lado * hueco, y: a.punto.y + 2 };
      if (Math.min(alOtro.x, aEste.x) >= c.suelo.x0 && Math.max(alOtro.x, aEste.x) <= c.suelo.x1) {
        return [
          { haz: 'brinco', a: alOtro, pose: 'juntas', icono: 'corazon', suceso: 'juego' },
          gesto(c, 'sit', 1, { mira: a.uid }),
          { haz: 'brinco', a: aEste, pose: 'juntas' },
          gesto(c, 'happy', 1),
        ];
      }
    }
    return [gesto(c, 'juntas', 4, { mira: a.uid, icono: 'corazon', suceso: 'juego' }), gesto(c, 'happy', 1)];
  };
  return {
    una: [
      { haz: 'junto', a: otra.uid, hueco: 0.86 },
      cita,
      ...da(una, otra),
      ...(devuelve ? [cita, ...recibe(una, otra)] : []),
    ],
    otra: [
      parada(300, { mira: una.uid }),
      cita,
      ...recibe(otra, una),
      ...(devuelve ? [cita, ...da(otra, una)] : []),
    ],
  };
}

/**
 * Un baile en pareja: cada una el de su especie, a la vez y mirándose. A la
 * mitad pegan un bote las dos y siguen.
 */
function bailar(una: Contexto, otra: Contexto): Escena {
  const cita: Paso = { haz: 'cita', tope: 9000 };
  const antes = varias(una, 3, 4);
  const luego = varias(una, 2, 3);
  const baila = (c: Contexto, con: Contexto): Paso[] => [
    cita,
    gesto(c, 'baile', antes, { mira: con.uid, icono: 'nota', suceso: 'juego' }),
    { haz: 'brinco' },
    cita,
    gesto(c, 'baile', luego, { mira: con.uid, icono: 'nota' }),
    gesto(c, 'happy', 1, { icono: 'corazon' }),
  ];
  return {
    una: [{ haz: 'junto', a: otra.uid, hueco: 1.05 }, ...baila(una, otra)],
    otra: [parada(300, { mira: una.uid }), ...baila(otra, una)],
  };
}

function alejarse(c: Contexto, de: Contexto): Paso {
  const angulo = Math.atan2((c.punto.y - de.punto.y) / 0.55, c.punto.x - de.punto.x);
  return { haz: 'ir', a: haciaAlla(c, c.punto, angulo + entre(c.dado, -0.5, 0.5), 110) };
}

/* ---------------------------------------------------------------- la envidia */

/**
 * Los sitios de alrededor de una admirada, por orden: a los lados primero, y
 * luego un poco por delante, que por detrás no se las vería.
 */
export const CORRO: readonly number[] = [Math.PI, 0, Math.PI * 0.74, Math.PI * 0.26];

/** Cuántas caben a su alrededor: cuanto más destaca, más. */
export function cabenEnElCorro(realce: number): number {
  return Math.min(CORRO.length, 1 + Math.round((CORRO.length - 1) * realce));
}

/**
 * La que envidia: la ve, se acerca a mirarla, la sigue un rato y se queda con
 * las ganas. `cuanta` va de 0 a 1: a la que más le pica, le sienta peor.
 */
export function envidiarla(c: Contexto, a: string, angulo: number, cuanta: number): Paso[] {
  const pasos: Paso[] = [
    gesto(c, 'sit', 1, { mira: a }),
    { haz: 'junto', a, angulo, hueco: 1.45, marcha: cuanta > 0.6 && c.edad !== 'vieja' ? 'trote' : 'paseo' },
    gesto(c, 'sit', 2, { mira: a, icono: 'envidia' }),
    { haz: 'tras', a, ms: entre(c.dado, 5000, 9000), marcha: 'paseo', cerca: 66 },
    gesto(c, 'sit', varias(c, 1, 2), { mira: a }),
    gesto(c, poseDeEnvidia(c, cuanta), 2, { mira: a, icono: 'envidia' }),
  ];
  return c.edad === 'vieja' ? conCalma(c, pasos.slice(1)) : pasos;
}

/** La admirada, que sabe que la miran: se arregla, se pasea y vuelve a arreglarse. */
export function pavonearse(c: Contexto): Paso[] {
  const arreglo = gesto(c, 'groom', 1, { icono: 'destello', suceso: 'lucirse' });
  if (c.humor === 'triste' || c.humor === 'hambrienta') return [arreglo];
  const giro = suerte(c, 0.5) ? 1 : -1;
  const pasos: Paso[] = [arreglo];
  let rumbo = rumboLibre(c) - giro * 0.6;
  let aqui = c.punto;
  for (let i = 0; i < (c.edad === 'vieja' ? 1 : 3); i += 1) {
    aqui = haciaAlla(c, aqui, rumbo, entre(c.dado, 38, 60));
    pasos.push({ haz: 'ir', a: aqui });
    rumbo += giro * 0.7;
  }
  pasos.push(gesto(c, 'groom', 1, { icono: 'destello' }), gesto(c, c.edad === 'vieja' ? 'sit' : 'happy', 2));
  return pasos;
}

/* -------------------------------------------------------------- las reacciones */

/** Hasta dónde llega cada cosa. */
export const ALCANCE: Record<Suceso, number> = {
  canto: 150,
  rugido: 190,
  juego: 140,
  estiron: 90,
  fiesta: 150,
  lucirse: 170,
  susto: 80,
};

/**
 * Cómo le sienta lo que acaba de pasar al lado, o null si le da igual.
 *
 * Ninguna reacción provoca otra: con que una lo hiciera, un ladrido daría la
 * vuelta al parque para siempre.
 */
export function reaccionDe(suceso: Suceso, c: Contexto, foco: Punto): Paso[] | null {
  const { asustadiza } = CARACTER[c.especie];
  const curiosa = Math.min(1, CARACTER[c.especie].curiosa * CURIOSIDAD_POR_EDAD[c.edad]);
  const mirar = (veces = 1) => gesto(c, 'sit', veces, { mira: foco });

  if (suceso === 'susto' || (suceso === 'rugido' && asustadiza)) {
    const susto = gesto(c, 'surprised', 1, { icono: 'sorpresa' });
    if (suceso === 'susto' && !asustadiza) return [susto];
    // Del brinco sale corriendo unos pasos, y desde allí mira.
    const angulo = Math.atan2((c.punto.y - foco.y) / 0.55, c.punto.x - foco.x);
    const lejos = haciaAlla(c, c.punto, angulo + entre(c.dado, -0.5, 0.5), 75);
    const corre = c.hechura === 'enclenque' || c.especie === 'tortuga' || c.edad === 'vieja' ? 'paseo' : 'carrera';
    return [susto, { haz: 'ir', a: lejos, marcha: corre }, mirar()];
  }
  if (suceso === 'rugido') return suerte(c, 0.6) ? [gesto(c, 'surprised', 1, { icono: 'sorpresa' })] : [mirar()];

  // En rojo no se apunta: mira desde donde está cómo se divierten.
  if ((suceso === 'juego' || suceso === 'fiesta') && puedeLlorar(c) && llantoConstante(c.felicidad)) {
    return suerte(c, 0.7) ? [gesto(c, 'rincon', 2, { mira: foco }), gesto(c, 'suspiro', 1)] : null;
  }

  if (!suerte(c, 0.25 + curiosa * 0.6)) return null;
  if (suceso === 'estiron') return [mirar()];
  // A la curiosa, si le pilla lejos, le compensa el paseo.
  const lejos = distancia(c.punto, foco);
  if (lejos > 85 && suerte(c, curiosa * 0.6)) {
    const k = (lejos - 66) / lejos;
    const cerca = fueraDeMuertos(
      { x: c.punto.x + (foco.x - c.punto.x) * k, y: c.punto.y + (foco.y - c.punto.y) * k },
      c.muertos,
      c.suelo
    );
    if (c.vecinas.every((v) => distancia(v.punto, cerca) > 40)) {
      const pasos: Paso[] = [{ haz: 'ir', a: cerca }, mirar(2)];
      if (suceso !== 'canto' && c.fase === 'activa') pasos.push(gesto(c, 'happy', 1));
      return pasos;
    }
  }
  return suerte(c, 0.35) ? [gesto(c, 'surprised', 1)] : [mirar(varias(c, 1, 2))];
}

/** Ha visto la mariposa: la mira, y si tiene ganas echa a correr detrás. */
export function anteElVolador(c: Contexto, donde: Punto, libre: boolean): Paso[] {
  const conGanas =
    c.fase === 'activa' && c.hechura !== 'enclenque' && c.humor !== 'triste' && c.humor !== 'enferma' && c.especie !== 'tortuga' && c.edad !== 'vieja';
  if (!libre || !conGanas) return [gesto(c, 'sit', 2, { mira: donde })];
  return [
    gesto(c, 'sit', 1, { mira: donde, icono: 'sorpresa' }),
    { haz: 'tras', a: VOLADOR, ms: entre(c.dado, 2600, 4800), marcha: c.especie === 'panda' ? 'paseo' : 'trote', cerca: 10 },
    { haz: 'brinco' },
    gesto(c, 'sit', 1, { mira: donde }),
  ];
}

/** Se acerca a la que ya no está, se queda un momento y sigue con lo suyo. */
export function duelo(c: Contexto, muerto: Punto): Paso[] {
  const angulo =
    Math.atan2(c.punto.y - muerto.y, c.punto.x - muerto.x) + entre(c.dado, -0.4, 0.4);
  const borde = fueraDeMuertos(bordeDe(muerto, angulo, 1.25), c.muertos, c.suelo);
  const pasos: Paso[] = [
    { haz: 'ir', a: borde },
    gesto(c, tramoDe(c.felicidad) === 'bien' ? 'sit' : 'sad', 2),
    { haz: 'ir', a: haciaAlla(c, borde, angulo, 90) },
  ];
  if (suerte(c, 0.5)) pasos.splice(1, 0, gesto(c, 'sniff', 1, { mira: muerto }));
  return pasos;
}
