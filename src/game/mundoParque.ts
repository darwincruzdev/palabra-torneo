import type { EstadoSprite } from '../components/hojasMascota';
import { DURACION, vueltas } from '../components/ritmos';
import { entornoDe, fueraDeMuertos, pisaAlguno, rodear, type Entorno } from './entornoParque';
import {
  ALCANCE,
  anteElVolador,
  cabenEnElCorro,
  CORRO,
  duelo,
  envidiarla,
  escenaDe,
  guionDe,
  huecoEntreDos,
  pavonearse,
  reaccionDe,
  VOLADOR,
  type Contexto,
  type Lado,
  type Marcha,
  type Paso,
  type Suceso,
} from './guionesParque';
import type { Edad } from './edad';
import type { Especie, Estado, Hechura } from './mascotas';
import {
  cabeOtraDormida,
  CARACTER,
  CORRER_HACIA,
  CORRIENDO,
  CURIOSIDAD_POR_EDAD,
  dadoDe,
  dentroDelSuelo,
  direccionHacia,
  distancia,
  duraLaFase,
  elegirPorPeso,
  emparejar,
  entre,
  ESTILO,
  iconoDe,
  leRugenLasTripas,
  PAUSA,
  PAUSA_POR_EDAD,
  pesosDe,
  rumboHacia,
  SOLEDAD_POR_EDAD,
  velocidadDe,
  type Accion,
  type FaseVida,
  type Humor,
  type Icono,
  type Interaccion,
  type Punto,
  type Rumbo,
  type Suelo,
} from './parque';

/**
 * El parque en marcha: quién hace qué ahora mismo.
 *
 * `parque.ts` decide qué apetece, `guionesParque.ts` lo escribe paso a paso y
 * esto lo cumple. No sabe pintar ni animar: cuando algo se mueve, avisa por
 * `efectos` con el tramo y lo que dura, y la pantalla lo anima. La hora le
 * entra siempre desde fuera, así que en una prueba pasan diez minutos de
 * parque en un suspiro, y siempre los mismos.
 *
 * Dónde está cada una en un instante **se calcula, no se consulta**: los
 * tramos son rectos y se sabe cuándo empiezan y cuándo acaban, así que sale de
 * una regla de tres.
 *
 * Nada de lo que pasa aquí se guarda.
 */

export type Fase = Accion | Interaccion | 'saludada' | 'cuidada' | 'reaccion' | 'duelo' | 'envidia' | 'pavoneo';

export type Ser = {
  uid: string;
  especie: Especie;
  hechura: Hechura;
  edad: Edad;
  humor: Humor;
  estado: Estado;
  destacada: boolean;
  /** Cuánto destaca su ropa: de -1 (envidia a las demás) a 1 (la envidian). */
  realce: number;
  dado: () => number;

  /** El tramo recto que está recorriendo ahora mismo. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  t1: number;
  mira: Lado;
  /** Hacia dónde va el tramo: corriendo se la ve también de espaldas y de frente. */
  rumbo: Rumbo;

  que: Fase;
  paso: Paso | null;
  /** Cuándo empezó el paso de ahora. */
  inicio: number;
  finPaso: number;
  pasos: Paso[];
  /** Cuándo vuelve a decidir, una vez que ha acabado. */
  finPausa: number;
  /** Con quién comparte escena. */
  pareja: string | null;
  /** Por qué punto del guion compartido va. */
  marca: number;
  /** En una persecución, cuándo toca volver a apuntar, y las veces que la ha pillado. */
  reapunta: number;
  quiebro: number;
  pilladas: number;
  /** Lo que va a hacer dentro de un momento, por algo que ha visto. */
  pendiente: { cuando: number; pasos: Paso[] } | null;

  fase: FaseVida;
  finFase: number;
  ultima: Accion | null;

  /** Hasta cuándo no le apetece volver a hacer cada cosa. */
  proxEncuentro: number;
  proxReaccion: number;
  proxVolador: number;
  proxDuelo: number;
  proxIcono: number;
  /** Cuándo vuelve a ir a mirar a otra, o a lucirse. */
  proxEnvidia: number;
  /** A quién anda mirando, y qué sitio ha cogido a su alrededor. */
  admira: { uid: string; sitio: number } | null;

  durmiendo: boolean;
  /**
   * La cara que le manda poner quien la está cuidando. Mientras dura, manda
   * sobre todo lo demás.
   */
  poseFija: EstadoSprite | null;
  poseFijaHasta: number;
  icono: Icono | null;
  iconoHasta: number;
};

/** Lo que cruza el parque volando. */
export type Volador = {
  tipo: 'mariposa' | 'libelula';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  t1: number;
  /** Los vuelos que le quedan antes de irse. */
  quedan: number;
  yendose: boolean;
  /** Cuándo empezó a escapar de quien la persigue. */
  asustadoHasta: number;
};

export type Efectos<S extends Ser> = {
  /** Se mueve en línea recta de donde está a ahí, en `ms`. */
  alMover(ser: S, desde: Punto, hasta: Punto, ms: number): void;
  alPlantar(ser: S, aqui: Punto): void;
  /** Un salto que dura `ms`, el tercio de en medio en el aire. */
  alBrincar(ser: S, desde: Punto, hasta: Punto, ms: number): void;
  alTemblar(ser: S): void;
  alVolar(volador: Volador, ms: number): void;
};

export type Mundo<S extends Ser> = {
  seres: Map<string, S>;
  suelo: Suelo;
  entorno: Entorno;
  dado: () => number;
  volador: Volador | null;
  proxVolador: number;
  efectos: Efectos<S>;
};

/** Cada cuánto se piensa, como mucho y como poco. */
export const TIC_MS = 125;
const TIC_MIN = 16;
/** Lo que dura un icono en pantalla, y los que caben a la vez. */
export const DURA_ICONO = 2200;
export const TOPE_ICONOS = 3;
/**
 * Las poses se relevan un pelín antes de acabar. La hoja da la vuelta sola, y
 * si React llega un fotograma tarde se ve el primero otra vez, de un parpadeo.
 */
const RELEVO_MS = 24;
/** Lo mínimo que aguanta una pose antes de que algo la distraiga. */
export const ASIENTO_MS = 700;
/** Lo que se tarda en rectificar en una persecución. */
const REAPUNTA_MS = 420;
/** Lo que tarda en levantarse: su hoja y desperezarse. */
export const LEVANTARSE_MS = DURACION.lento;

export function mundoNuevo<S extends Ser>(semilla: string, suelo: Suelo, efectos: Efectos<S>): Mundo<S> {
  return {
    seres: new Map(),
    suelo,
    entorno: entornoDe(suelo),
    dado: dadoDe(`parque:${semilla}`),
    volador: null,
    proxVolador: 0,
    efectos,
  };
}

/** Si cambia el tamaño, cambia el sitio, y la que se quede fuera vuelve dentro. */
export function cambiarSuelo<S extends Ser>(m: Mundo<S>, suelo: Suelo, ahora: number) {
  m.suelo = suelo;
  m.entorno = entornoDe(suelo);
  for (const v of m.seres.values()) {
    const aqui = posicionDe(v, ahora);
    const dentro = dentroDelSuelo(aqui, suelo);
    const meta = dentroDelSuelo({ x: v.x1, y: v.y1 }, suelo);
    if (distancia(aqui, dentro) < 1 && distancia(meta, { x: v.x1, y: v.y1 }) < 1) continue;
    // Se la pone de un salto: el parque entero acaba de cambiar de tamaño.
    if (v.que !== 'cuidada') interrumpir(m, v, 'quieta', [], ahora);
    v.x0 = v.x1 = dentro.x;
    v.y0 = v.y1 = dentro.y;
    v.t0 = v.t1 = ahora;
    m.efectos.alPlantar(v, dentro);
  }
}

/** Una recién llegada, plantada en un sitio donde no pise a nadie. */
export function serNuevo(
  datos: Pick<Ser, 'uid' | 'especie' | 'hechura' | 'edad' | 'humor' | 'estado' | 'destacada' | 'dado'> &
    Partial<Pick<Ser, 'realce'>>,
  donde: Punto,
  ahora: number
): Ser {
  const { dado, especie, humor, hechura, edad } = datos;
  const fase: FaseVida = dado() < 0.5 ? 'activa' : 'calma';
  return {
    realce: 0,
    ...datos,
    x0: donde.x,
    y0: donde.y,
    x1: donde.x,
    y1: donde.y,
    t0: ahora,
    t1: ahora,
    mira: dado() > 0.5 ? 'der' : 'izq',
    rumbo: 'der',
    que: 'quieta',
    paso: null,
    inicio: ahora,
    finPaso: ahora,
    pasos: [],
    // Cada una arranca cuando le toca: si todas deciden a la vez, se ve el
    // latido y el parque parece una coreografía.
    finPausa: ahora + entre(dado, 0, 2500),
    pareja: null,
    marca: 0,
    reapunta: 0,
    quiebro: 1,
    pilladas: 0,
    pendiente: null,
    fase,
    // Entra ya a mitad de su rato, no recién estrenado.
    finFase: ahora + duraLaFase(fase, especie, humor, hechura, dado, edad) * entre(dado, 0.3, 1),
    ultima: null,
    proxEncuentro: ahora + entre(dado, 1500, 9000),
    proxReaccion: ahora + 2000,
    proxVolador: ahora,
    proxDuelo: ahora + entre(dado, 8000, 110_000),
    proxIcono: ahora + entre(dado, 0, 5000),
    proxEnvidia: ahora + (datos.realce ? entre(dado, 2500, 14_000) : 3000),
    admira: null,
    durmiendo: false,
    poseFija: null,
    poseFijaHasta: 0,
    icono: null,
    iconoHasta: 0,
  };
}

/* --------------------------------------------------------------- dónde está */

type Tramo = Pick<Ser, 'x0' | 'y0' | 'x1' | 'y1' | 't0' | 't1'>;

/** Dónde está en este instante. Sale de la cuenta, no del valor animado. */
export function posicionDe(v: Tramo, ahora: number): Punto {
  if (v.t1 <= v.t0 || ahora >= v.t1) return { x: v.x1, y: v.y1 };
  if (ahora <= v.t0) return { x: v.x0, y: v.y0 };
  const k = (ahora - v.t0) / (v.t1 - v.t0);
  return { x: v.x0 + (v.x1 - v.x0) * k, y: v.y0 + (v.y1 - v.y0) * k };
}

const DE_MARCHA: Record<Marcha, number> = { sigilo: 0.65, paseo: 1, trote: 2, carrera: CORRIENDO };

function velocidadA(v: Ser, marcha: Marcha): number {
  // A la enferma y a la que se muere les cuesta hasta andar.
  const flojera = v.humor === 'enferma' || v.humor === 'agonia' ? 0.75 : 1;
  return velocidadDe(v.especie, v.hechura, v.edad) * DE_MARCHA[marcha] * flojera;
}

/** La manda en línea recta a un sitio. Devuelve lo que va a tardar. */
export function irA<S extends Ser>(m: Mundo<S>, v: S, a: Punto, velocidad: number, ahora: number): number {
  const desde = posicionDe(v, ahora);
  const destino = dentroDelSuelo(a, m.suelo);
  const ms = Math.max(140, (distancia(desde, destino) / velocidad) * 1000);
  v.x0 = desde.x;
  v.y0 = desde.y;
  v.x1 = destino.x;
  v.y1 = destino.y;
  v.t0 = ahora;
  v.t1 = ahora + ms;
  v.mira = direccionHacia(desde, destino, v.mira);
  v.rumbo = rumboHacia(desde, destino, v.rumbo);
  m.efectos.alMover(v, desde, destino, ms);
  return ms;
}

/** La deja donde esté, sin tramo pendiente. */
export function plantar<S extends Ser>(m: Mundo<S>, v: S, ahora: number) {
  const aqui = posicionDe(v, ahora);
  const quieta = v.t1 <= ahora;
  v.x0 = v.x1 = aqui.x;
  v.y0 = v.y1 = aqui.y;
  v.t0 = v.t1 = ahora;
  if (!quieta) m.efectos.alPlantar(v, aqui);
}

/* --------------------------------------------------------------- qué cara pone */

/**
 * La cara que pone cuando no está haciendo nada en concreto.
 *
 * Radiante también está de pie normal: antes ponía `happy`, que bota, y una
 * mascota bien cuidada se pasaba el parque entero dando saltitos. Lo contenta
 * que está ya se ve en el brillo y en que celebra más a menudo.
 *
 * Triste tampoco se queda en `sad`: esa hoja es el llanto, y de pie no para.
 * Llora de vez en cuando, según la felicidad, en los guiones del parque.
 */
export function poseParada(humor: Humor, felicidad = 100): EstadoSprite {
  if (humor === 'enferma') return 'sick';
  if (humor === 'hambrienta') return 'hungry';
  if (felicidad <= 39) return 'sad';
  return 'idle';
}

function andando(v: Ser, marcha: Marcha): EstadoSprite {
  if (marcha === 'trote' || marcha === 'carrera') return CORRER_HACIA[v.rumbo];
  return v.mira === 'der' ? 'walk_right' : 'walk_left';
}

export function poseDe(v: Ser, ahora: number): EstadoSprite {
  // Lo que mande quien la esté cuidando va por delante de todo.
  if (v.poseFija && ahora < v.poseFijaHasta) return v.poseFija;
  const paso = v.paso;
  if (!paso || v.que === 'cuidada') return poseParada(v.humor, v.estado.felicidad);
  const deCamino = ahora < v.t1;
  switch (paso.haz) {
    case 'ir':
      return deCamino ? andando(v, paso.marcha ?? 'paseo') : poseParada(v.humor, v.estado.felicidad);
    case 'tras':
      return deCamino ? andando(v, paso.marcha) : poseParada(v.humor, v.estado.felicidad);
    case 'huir':
      return deCamino ? andando(v, 'carrera') : poseParada(v.humor, v.estado.felicidad);
    case 'brinco':
      return paso.pose ?? 'jump';
    case 'pose':
      return paso.pose ?? poseParada(v.humor, v.estado.felicidad);
    default:
      return poseParada(v.humor, v.estado.felicidad);
  }
}

/** Las que están dibujadas mirando a la derecha y nada más. En `baile`, para que la pareja se haga de espejo. */
const DE_PERFIL: readonly EstadoSprite[] = ['sit', 'sniff', 'stretch', 'trip', 'envidia', 'feliz', 'juntas', 'rincon', 'baile'];

/** Si esa pose hay que pintarla dada la vuelta. */
export function espejoDe(v: Ser, pose: EstadoSprite): boolean {
  return v.mira === 'izq' && DE_PERFIL.includes(pose);
}

/* --------------------------------------------------------------- los iconos */

/** Le sale un icono, si no hay ya demasiados a la vista. */
export function ponerIcono<S extends Ser>(
  m: Mundo<S>,
  v: S,
  icono: Icono | null | undefined,
  ahora: number,
  siempre = false
) {
  if (!icono) return;
  if (!siempre) {
    if (ahora < v.proxIcono) return;
    let vistos = 0;
    for (const otra of m.seres.values()) if (ahora < otra.iconoHasta) vistos += 1;
    if (vistos >= TOPE_ICONOS) return;
  }
  v.icono = icono;
  v.iconoHasta = ahora + DURA_ICONO;
  v.proxIcono = v.iconoHasta + entre(v.dado, 3500, 8000);
}

/* ------------------------------------------------------------- empezar un paso */

function puntoDe<S extends Ser>(m: Mundo<S>, uid: string, ahora: number): Punto | null {
  if (uid === VOLADOR) return m.volador ? posicionDe(m.volador, ahora) : null;
  const otra = m.seres.get(uid);
  return otra ? posicionDe(otra, ahora) : null;
}

export function muertosDe<S extends Ser>(m: Mundo<S>, ahora: number): Punto[] {
  const donde: Punto[] = [];
  for (const v of m.seres.values()) if (v.humor === 'muerta') donde.push(posicionDe(v, ahora));
  return donde;
}

function encarar(v: Ser, aqui: Punto, a: Punto) {
  if (Math.abs(a.x - aqui.x) > 2) v.mira = a.x > aqui.x ? 'der' : 'izq';
}

function empezar<S extends Ser>(m: Mundo<S>, v: S, paso: Paso, ahora: number, muertos: Punto[], ecos: Eco[]) {
  v.paso = paso;
  v.inicio = ahora;
  v.durmiendo = paso.haz === 'pose' && Boolean(paso.duerme);
  const aqui = posicionDe(v, ahora);

  switch (paso.haz) {
    case 'junto': {
      const otra = puntoDe(m, paso.a, ahora);
      if (!otra) {
        v.finPaso = ahora;
        return;
      }
      const hueco = huecoEntreDos(otra, m.suelo) * (paso.hueco ?? 1);
      if (paso.angulo !== undefined) {
        // Si por ese lado se sale del parque, por el de enfrente.
        const x = Math.cos(paso.angulo) * hueco;
        const cabe = otra.x + x >= m.suelo.x0 && otra.x + x <= m.suelo.x1;
        const a = {
          x: otra.x + (cabe ? x : -x),
          y: otra.y + 2 + Math.sin(paso.angulo) * hueco * 0.7,
        };
        empezar(m, v, { haz: 'ir', a, marcha: paso.marcha }, ahora, muertos, ecos);
        return;
      }
      // Por el lado por el que viene, y si ahí no cabe, por el otro.
      const lado = aqui.x <= otra.x ? -1 : 1;
      const cabe = (s: number) => otra.x + s * hueco >= m.suelo.x0 && otra.x + s * hueco <= m.suelo.x1;
      const s = cabe(lado) || !cabe(-lado) ? lado : -lado;
      const sitio = { x: otra.x + s * hueco, y: otra.y + 2 };
      empezar(m, v, { haz: 'ir', a: sitio, marcha: paso.marcha }, ahora, muertos, ecos);
      return;
    }
    case 'ir': {
      const [primero, ...resto] = rodear(aqui, paso.a, muertos, m.suelo);
      if (resto.length > 0) {
        v.pasos.unshift(...resto.map((a): Paso => ({ haz: 'ir', a, marcha: paso.marcha })));
      }
      if (distancia(aqui, primero) < 3) {
        plantar(m, v, ahora);
        v.finPaso = ahora;
        return;
      }
      v.finPaso = ahora + irA(m, v, primero, velocidadA(v, paso.marcha ?? 'paseo'), ahora);
      ponerIcono(m, v, paso.icono, ahora);
      return;
    }
    case 'brinco': {
      plantar(m, v, ahora);
      const dura = vueltas(paso.pose ?? 'jump', v.hechura, 1, v.edad);
      const hasta = paso.a ? dentroDelSuelo(rodear(aqui, paso.a, muertos, m.suelo)[0], m.suelo) : aqui;
      if (paso.a) {
        // Los dos primeros fotogramas coge impulso, los dos siguientes vuela.
        v.x1 = hasta.x;
        v.y1 = hasta.y;
        v.t0 = ahora + dura / 3;
        v.t1 = v.t0 + dura / 3;
        v.mira = direccionHacia(aqui, hasta, v.mira);
      }
      v.finPaso = ahora + dura - RELEVO_MS;
      m.efectos.alBrincar(v, aqui, hasta, dura);
      ponerIcono(m, v, paso.icono, ahora);
      if (paso.suceso) ecos.push({ suceso: paso.suceso, uid: v.uid, donde: hasta });
      return;
    }
    case 'pose': {
      plantar(m, v, ahora);
      v.finPaso = ahora + paso.ms - (paso.pose ? RELEVO_MS : 0);
      if (paso.mira === 'izq' || paso.mira === 'der') v.mira = paso.mira;
      else if (paso.mira) {
        const a = typeof paso.mira === 'string' ? puntoDe(m, paso.mira, ahora) : paso.mira;
        if (a) encarar(v, aqui, a);
      }
      ponerIcono(m, v, paso.icono, ahora);
      if (paso.suceso) ecos.push({ suceso: paso.suceso, uid: v.uid, donde: aqui });
      return;
    }
    case 'tras':
    case 'huir':
      v.finPaso = ahora + paso.ms;
      v.reapunta = ahora;
      return;
    case 'cita':
      plantar(m, v, ahora);
      v.finPaso = ahora + paso.tope;
      v.marca += 1;
      return;
  }
}

/* --------------------------------------------------------------- soltar y parar */

/** Deja lo que estuviera haciendo y suelta a su pareja, que también para. */
export function soltar<S extends Ser>(m: Mundo<S>, v: S, ahora: number) {
  const otra = v.pareja ? m.seres.get(v.pareja) : undefined;
  if (otra && otra.pareja === v.uid) {
    otra.pareja = null;
    otra.pasos = [];
    otra.paso = null;
    plantar(m, otra, ahora);
    otra.finPaso = ahora;
    otra.finPausa = ahora + 400;
    otra.que = 'quieta';
  }
  v.pareja = null;
}

/** Corta lo que haga y la pone con otra cosa. */
export function interrumpir<S extends Ser>(m: Mundo<S>, v: S, que: Fase, pasos: Paso[], ahora: number) {
  soltar(m, v, ahora);
  plantar(m, v, ahora);
  v.que = que;
  v.pasos = pasos;
  v.paso = null;
  v.finPaso = ahora;
  v.finPausa = ahora + 200;
  v.pendiente = null;
  v.durmiendo = false;
  v.admira = null;
}

/** La tocan: saluda, y si dormía, primero se despierta. */
export function saludarla<S extends Ser>(m: Mundo<S>, v: S, ahora: number) {
  if (v.humor === 'muerta') return;
  const dormia = v.durmiendo;
  interrumpir(
    m,
    v,
    'saludada',
    dormia
      ? [{ haz: 'pose', pose: 'wake', ms: vueltas('wake', v.hechura, 1, v.edad) }, { haz: 'pose', pose: 'stretch', ms: vueltas('stretch', v.hechura, 1, v.edad) }]
      : [{ haz: 'pose', pose: 'happy', ms: vueltas('happy', v.hechura, 2, v.edad) }],
    ahora
  );
  ponerIcono(m, v, dormia ? 'zzz' : 'corazon', ahora, true);
}

/** Se queda quieta y a disposición de quien la cuida, hasta `dejarDeCuidar`. */
export function ponerACuidar<S extends Ser>(m: Mundo<S>, v: S, ahora: number) {
  interrumpir(m, v, 'cuidada', [], ahora);
  v.poseFija = 'surprised';
  v.poseFijaHasta = ahora + 800;
  v.icono = null;
  v.iconoHasta = 0;
  v.finPausa = Infinity;
}

export function dejarDeCuidar<S extends Ser>(m: Mundo<S>, v: S, ahora: number) {
  interrumpir(m, v, 'quieta', [], ahora);
  v.poseFija = null;
  v.poseFijaHasta = 0;
  v.finPausa = ahora + 700;
}

/* ------------------------------------------------------------------ disponible */

/**
 * Si se la puede sacar de lo que está haciendo sin que quede feo: de pie,
 * sentada, oliendo o paseando. En mitad de un salto, de un desperezo o de una
 * escena con otra, no.
 */
export function disponible(v: Ser, ahora = Infinity): boolean {
  if (v.humor === 'muerta' || v.humor === 'agonia') return false;
  if (v.pareja || v.durmiendo || v.pendiente) return false;
  if (v.que === 'cuidada' || v.que === 'saludada' || v.que === 'reaccion' || v.que === 'duelo') return false;
  if ((v.que === 'envidia' || v.que === 'pavoneo') && v.paso) return false;
  if (!v.paso) return true;
  if (v.paso.haz === 'ir') return (v.paso.marcha ?? 'paseo') === 'paseo' && v.que !== 'siesta';
  if (v.paso.haz !== 'pose') return false;
  if (v.paso.pose && ahora - v.inicio < ASIENTO_MS) return false;
  return [undefined, 'sit', 'sniff', 'idle'].includes(v.paso.pose);
}

function contextoDe<S extends Ser>(m: Mundo<S>, v: S, ahora: number, muertos: Punto[]): Contexto {
  const vecinas: Contexto['vecinas'] = [];
  for (const otra of m.seres.values()) {
    if (otra.uid === v.uid || otra.humor === 'muerta') continue;
    vecinas.push({
      uid: otra.uid,
      // Donde va a estar, no donde está: si no, dos eligen el mismo sitio.
      punto: otra.paso?.haz === 'ir' ? { x: otra.x1, y: otra.y1 } : posicionDe(otra, ahora),
      especie: otra.especie,
      humor: otra.humor,
      durmiendo: otra.durmiendo,
      libre: disponible(otra, ahora),
      realce: otra.realce,
    });
  }
  return {
    uid: v.uid,
    punto: posicionDe(v, ahora),
    especie: v.especie,
    hechura: v.hechura,
    edad: v.edad,
    humor: v.humor,
    felicidad: v.estado.felicidad,
    fase: v.fase,
    dado: v.dado,
    suelo: m.suelo,
    entorno: m.entorno,
    vecinas,
    muertos,
  };
}

/* -------------------------------------------------------------------- decidir */

function decidir<S extends Ser>(m: Mundo<S>, v: S, ahora: number, muertos: Punto[]) {
  if (v.humor === 'muerta') {
    v.que = 'quieta';
    v.finPausa = Infinity;
    return;
  }
  if (ahora >= v.finFase) {
    v.fase = v.fase === 'activa' ? 'calma' : 'activa';
    v.finFase = ahora + duraLaFase(v.fase, v.especie, v.humor, v.hechura, v.dado, v.edad);
  }
  const c = contextoDe(m, v, ahora, muertos);

  // De vez en cuando, una visita a la que ya no está.
  if (ahora >= v.proxDuelo && v.humor !== 'agonia') {
    const cerca = muertos.find((p) => distancia(p, c.punto) < 260);
    if (cerca) {
      v.proxDuelo = ahora + entre(v.dado, 110_000, 240_000);
      v.que = 'duelo';
      v.pasos = duelo(c, cerca);
      return;
    }
  }

  let dormidas = 0;
  for (const otra of m.seres.values()) if (otra.durmiendo || otra.que === 'siesta') dormidas += 1;
  const pesos = pesosDe({
    humor: v.humor,
    especie: v.especie,
    hechura: v.hechura,
    edad: v.edad,
    estado: v.estado,
    puedeDormir: cabeOtraDormida(dormidas, m.seres.size),
    destacada: v.destacada,
    fase: v.fase,
  });
  // Lo que acaba de hacer le apetece bastante menos, salvo pasear y estarse quieta.
  if (v.ultima && v.ultima !== 'deambular' && v.ultima !== 'quieta') pesos[v.ultima] *= 0.25;

  const accion = elegirPorPeso(pesos, v.dado());
  v.ultima = accion;
  v.que = accion;
  v.pasos = guionDe(accion, c);
  ponerIcono(m, v, accion === 'siesta' ? null : iconoDe(v.humor, accion, v.dado, v.hechura), ahora);

  // Y si está en los huesos y con el estómago vacío, le suenan.
  if (accion === 'quieta' && leRugenLasTripas(v.hechura, v.estado.hambre, v.dado)) {
    m.efectos.alTemblar(v);
    ponerIcono(m, v, 'manzana', ahora);
  }
}

/** Las pone a hacer algo juntas. */
export function juntar<S extends Ser>(m: Mundo<S>, una: S, otra: S, que: Interaccion, ahora: number) {
  const muertos = muertosDe(m, ahora);
  const escena = escenaDe(que, contextoDe(m, una, ahora, muertos), contextoDe(m, otra, ahora, muertos));
  interrumpir(m, una, que, escena.una, ahora);
  una.proxEncuentro = ahora + entre(una.dado, 18_000, 40_000) * SOLEDAD_POR_EDAD[una.edad];
  otra.proxEncuentro = ahora + entre(otra.dado, 18_000, 40_000) * SOLEDAD_POR_EDAD[otra.edad];
  if (!escena.otra) return;
  interrumpir(m, otra, que === 'pillar' ? 'huir' : que, escena.otra, ahora);
  for (const [v, con] of [
    [una, otra],
    [otra, una],
  ]) {
    v.pareja = con.uid;
    v.marca = 0;
    v.pilladas = 0;
  }
}

/* --------------------------------------------------------------- persecuciones */

/**
 * Por dónde se escapa: de unas cuantas salidas, la que más la aleja de quien
 * la persigue. Así no se queda corriendo contra la valla.
 */
function escapatoria<S extends Ser>(m: Mundo<S>, v: S, yo: Punto, suya: Punto, muertos: Punto[]): Punto {
  const lejos = distancia(yo, suya);
  const recto = lejos < 4 ? v.dado() * Math.PI * 2 : Math.atan2((yo.y - suya.y) / 0.55, yo.x - suya.x);
  let mejor = yo;
  let nota = -Infinity;
  for (const abre of [0.5 * v.quiebro, 0, -0.5 * v.quiebro, 1.1, -1.1, 1.7, -1.7]) {
    const sitio = fueraDeMuertos(
      { x: yo.x + Math.cos(recto + abre) * 110, y: yo.y + Math.sin(recto + abre) * 60 },
      muertos,
      m.suelo
    );
    const gana = distancia(sitio, suya) + distancia(sitio, yo) * 0.8 - Math.abs(abre) * 6;
    if (gana > nota) {
      nota = gana;
      mejor = sitio;
    }
  }
  return mejor;
}

function perseguir<S extends Ser>(m: Mundo<S>, v: S, ahora: number, muertos: Punto[]) {
  const paso = v.paso;
  if (!paso || (paso.haz !== 'tras' && paso.haz !== 'huir')) return;
  const yo = posicionDe(v, ahora);
  const suya = puntoDe(m, paso.haz === 'tras' ? paso.a : paso.de, ahora);
  if (!suya) {
    v.finPaso = ahora;
    return;
  }

  if (paso.haz === 'huir') {
    if (ahora < v.reapunta) return;
    // Cada poco cambia de rumbo: en línea recta no hay quien juegue.
    if (v.dado() < 0.45) v.quiebro *= -1;
    const sitio = rodear(yo, escapatoria(m, v, yo, suya, muertos), muertos, m.suelo)[0];
    irA(m, v, sitio, velocidadA(v, 'carrera') * 0.96, ahora);
    v.reapunta = ahora + REAPUNTA_MS;
    return;
  }

  if (paso.pilla) {
    const otra = m.seres.get(paso.a);
    if (otra?.paso?.haz === 'huir' && distancia(yo, suya) < 30) {
      pillada(m, v, otra, ahora);
      return;
    }
  }
  if (ahora < v.reapunta) return;
  v.reapunta = ahora + REAPUNTA_MS;

  const lejos = distancia(yo, suya);
  if (paso.cerca > 0 && lejos <= paso.cerca) {
    plantar(m, v, ahora);
    if (paso.a === VOLADOR) v.finPaso = ahora;
    return;
  }
  // Siguiendo, no arranca por un pasito de la otra.
  if (paso.cerca > 20 && ahora >= v.t1 && lejos < paso.cerca + 14) return;
  const meta =
    paso.cerca > 20
      ? {
          x: suya.x + ((yo.x - suya.x) / lejos) * paso.cerca * 0.95,
          y: suya.y + ((yo.y - suya.y) / lejos) * paso.cerca * 0.95,
        }
      : suya;
  const sitio = rodear(yo, meta, muertos, m.suelo)[0];
  if (distancia(yo, sitio) < 3) {
    plantar(m, v, ahora);
    return;
  }
  irA(m, v, sitio, velocidadA(v, paso.marcha) * (paso.pilla ? 1.12 : 1), ahora);
}

/**
 * ¡Pillada! La primera vez se cambian los papeles, que es lo que convierte una
 * persecución en un pilla-pilla. A la segunda se acabó.
 */
function pillada<S extends Ser>(m: Mundo<S>, v: S, otra: S, ahora: number) {
  const queda = v.finPaso - ahora;
  v.pilladas += 1;
  if (v.pilladas + otra.pilladas >= 2 || queda < 1800) {
    v.finPaso = ahora;
    otra.finPaso = ahora;
    return;
  }
  const brinco = vueltas('jump', otra.hechura, 1, otra.edad);
  v.que = 'huir';
  v.paso = { haz: 'huir', de: otra.uid, ms: queda };
  v.reapunta = ahora;
  otra.que = 'pillar';
  otra.pasos.unshift({ haz: 'tras', a: v.uid, ms: queda - brinco, marcha: 'carrera', cerca: 0, pilla: true });
  otra.pasos.unshift({ haz: 'brinco', icono: 'sorpresa' });
  otra.paso = null;
  otra.finPaso = ahora;
}

/* ------------------------------------------------------------------- el que vuela */

const VUELO = { mariposa: 26, libelula: 58 } as const;

function moverVolador<S extends Ser>(m: Mundo<S>, hasta: Punto, velocidad: number, ahora: number) {
  const vol = m.volador!;
  const desde = posicionDe(vol, ahora);
  const ms = Math.max(200, (distancia(desde, hasta) / velocidad) * 1000);
  Object.assign(vol, { x0: desde.x, y0: desde.y, x1: hasta.x, y1: hasta.y, t0: ahora, t1: ahora + ms });
  m.efectos.alVolar(vol, ms);
}

function volar<S extends Ser>(m: Mundo<S>, ahora: number) {
  const { suelo, dado } = m;
  if (!m.volador) {
    if (m.proxVolador === 0) m.proxVolador = ahora + entre(dado, 2500, 7000);
    if (ahora < m.proxVolador) return;
    const deIzq = dado() < 0.5;
    const x = deIzq ? suelo.x0 - 80 : suelo.x1 + 80;
    const y = entre(dado, suelo.y0, suelo.y1);
    m.volador = {
      tipo: dado() < 0.65 ? 'mariposa' : 'libelula',
      x0: x, y0: y, x1: x, y1: y, t0: ahora, t1: ahora,
      quedan: 4 + Math.floor(dado() * 4),
      yendose: false,
      asustadoHasta: 0,
    };
  }
  const vol = m.volador;
  const aqui = posicionDe(vol, ahora);

  // Con alguien encima, se escapa de un quiebro.
  if (!vol.yendose && ahora >= vol.asustadoHasta) {
    for (const v of m.seres.values()) {
      if (v.paso?.haz !== 'tras' || v.paso.a !== VOLADOR) continue;
      const suya = posicionDe(v, ahora);
      if (distancia(aqui, suya) > 34) continue;
      vol.asustadoHasta = ahora + 1300;
      const angulo = Math.atan2(aqui.y - suya.y, aqui.x - suya.x) + entre(dado, -0.9, 0.9);
      const a = { x: aqui.x + Math.cos(angulo) * 95, y: aqui.y + Math.sin(angulo) * 55 };
      moverVolador(m, dentroDelSuelo(a, suelo), 88, ahora);
      return;
    }
  }
  if (ahora < vol.t1) return;
  if (vol.yendose) {
    m.volador = null;
    m.proxVolador = ahora + entre(dado, 9000, 22_000);
    return;
  }
  vol.quedan -= 1;
  if (vol.quedan <= 0) {
    vol.yendose = true;
    const porIzq = aqui.x < (suelo.x0 + suelo.x1) / 2;
    moverVolador(m, { x: porIzq ? suelo.x0 - 90 : suelo.x1 + 90, y: aqui.y - 30 }, VUELO[vol.tipo] * 1.2, ahora);
    return;
  }
  const a = dentroDelSuelo(
    { x: aqui.x + entre(dado, -150, 150), y: aqui.y + entre(dado, -80, 80) },
    suelo
  );
  moverVolador(m, a, VUELO[vol.tipo], ahora);
}

/** Quién se fija en lo que vuela. */
function fijarseEnElVolador<S extends Ser>(m: Mundo<S>, ahora: number, muertos: Punto[]) {
  if (!m.volador || m.volador.yendose) return;
  const donde = posicionDe(m.volador, ahora);
  for (const v of m.seres.values()) {
    if (ahora < v.proxVolador || !disponible(v, ahora)) continue;
    if (distancia(posicionDe(v, ahora), donde) > 115) continue;
    v.proxVolador = ahora + entre(v.dado, 14_000, 32_000);
    if (v.humor === 'enferma' || v.dado() > CARACTER[v.especie].curiosa * CURIOSIDAD_POR_EDAD[v.edad]) continue;
    const yaHay = [...m.seres.values()].some((o) =>
      [o.paso, ...o.pasos].some((p) => p?.haz === 'tras' && p.a === VOLADOR)
    );
    const pasos = anteElVolador(contextoDe(m, v, ahora, muertos), donde, !yaHay);
    interrumpir(m, v, 'reaccion', pasos, ahora);
  }
}

/* ------------------------------------------------------------------ lo que se oye */

type Eco = { suceso: Suceso; uid: string; donde: Punto };

/** Las que lo tienen cerca reaccionan, como mucho tres, y no todas a la vez. */
function correrLaVoz<S extends Ser>(m: Mundo<S>, eco: Eco, ahora: number, muertos: Punto[]) {
  const cerca = [...m.seres.values()]
    .filter((v) => v.uid !== eco.uid && ahora >= v.proxReaccion)
    .map((v) => ({ v, lejos: distancia(posicionDe(v, ahora), eco.donde) }))
    .filter(({ lejos }) => lejos <= ALCANCE[eco.suceso])
    .sort((a, b) => a.lejos - b.lejos);
  let cuantas = 0;
  for (const { v, lejos } of cerca) {
    if (cuantas >= 3) break;
    // Un rugido al lado despierta a cualquiera.
    if (
      eco.suceso === 'rugido' && v.durmiendo && lejos < 95 && !v.pareja &&
      v.paso?.haz === 'pose' && v.paso.pose === 'sleeping' && v.dado() < 0.4
    ) {
      v.proxReaccion = ahora + entre(v.dado, 12_000, 25_000);
      interrumpir(m, v, 'reaccion', [
        { haz: 'pose', pose: 'wake', ms: vueltas('wake', v.hechura, 1, v.edad), duerme: true },
        { haz: 'pose', pose: 'surprised', ms: vueltas('surprised', v.hechura, 1, v.edad), icono: 'sorpresa' },
      ], ahora);
      // Ya, sin esperar al siguiente latido: si no, se la ve un instante de pie.
      empezar(m, v, v.pasos.shift()!, ahora, muertos, []);
      cuantas += 1;
      continue;
    }
    if (!disponible(v, ahora)) continue;
    const pasos = reaccionDe(eco.suceso, contextoDe(m, v, ahora, muertos), eco.donde);
    v.proxReaccion = ahora + entre(v.dado, 12_000, 25_000);
    if (!pasos) continue;
    v.pendiente = { cuando: ahora + 160 + cuantas * 260 + v.dado() * 200, pasos };
    cuantas += 1;
  }
}

/* ---------------------------------------------------------------------- el latido */

/**
 * Un latido del parque. Devuelve lo que falta para que pase algo, para no
 * despertar antes ni pasarse: un paso que acaba a los 40 ms no espera al
 * siguiente octavo de segundo con la animación ya terminada.
 */
export function latir<S extends Ser>(m: Mundo<S>, ahora: number): number {
  const muertos = muertosDe(m, ahora);
  const ecos: Eco[] = [];
  volar(m, ahora);

  for (const v of m.seres.values()) {
    if (v.humor === 'muerta') {
      // Se ha muerto a mitad de algo: ahí se queda.
      if (v.paso || v.pasos.length || v.pareja) interrumpir(m, v, 'quieta', [], ahora);
      v.finPausa = Infinity;
      continue;
    }
    if (v.que === 'cuidada') continue;

    if (v.pendiente && ahora >= v.pendiente.cuando) {
      const { pasos } = v.pendiente;
      v.pendiente = null;
      if (disponible(v, ahora)) interrumpir(m, v, 'reaccion', pasos, ahora);
    }

    // Lo de la cita acaba en cuanto llega la otra.
    if (v.paso?.haz === 'cita') {
      const otra = v.pareja ? m.seres.get(v.pareja) : undefined;
      if (!otra || otra.pareja !== v.uid || otra.marca >= v.marca) v.finPaso = Math.min(v.finPaso, ahora);
    }

    for (let vuelta = 0; vuelta < 8 && ahora >= v.finPaso; vuelta += 1) {
      const siguiente = v.pasos.shift();
      if (siguiente) {
        empezar(m, v, siguiente, ahora, muertos, ecos);
        continue;
      }
      if (v.paso) {
        // Ha terminado: se queda un momento de pie antes de otra cosa.
        plantar(m, v, ahora);
        v.paso = null;
        v.pareja = null;
        v.admira = null;
        v.durmiendo = false;
        v.que = 'quieta';
        const [corta, larga] = PAUSA[ESTILO[v.especie]];
        v.finPausa = Math.max(v.finPausa, ahora + entre(v.dado, corta, larga) * PAUSA_POR_EDAD[v.edad]);
      }
      if (ahora < v.finPausa) break;
      decidir(m, v, ahora, muertos);
      if (v.pasos.length === 0) break;
    }
    perseguir(m, v, ahora, muertos);

    // Se le ha muerto una al lado: no se queda encima.
    if (disponible(v, ahora) && v.paso?.haz !== 'ir' && muertos.length) {
      const aqui = posicionDe(v, ahora);
      if (pisaAlguno(aqui, muertos)) {
        interrumpir(m, v, 'reaccion', [{ haz: 'ir', a: fueraDeMuertos(aqui, muertos, m.suelo) }], ahora);
      }
    }
  }

  for (const eco of ecos) correrLaVoz(m, eco, ahora, muertos);
  fijarseEnElVolador(m, ahora, muertos);
  envidiarse(m, ahora, muertos);
  encontrarse(m, ahora);

  return hastaLoSiguiente(m, ahora);
}

/** Con el cuerpo para andar pendiente de la ropa de nadie. */
function presumida(v: Ser): boolean {
  return v.humor !== 'muerta' && v.humor !== 'agonia' && v.humor !== 'enferma' && v.que !== 'cuidada';
}

/**
 * Las que van peor vestidas se acercan a mirar a las que destacan, y éstas,
 * en cuanto se ven rodeadas, se lucen.
 */
function envidiarse<S extends Ser>(m: Mundo<S>, ahora: number, muertos: Punto[]) {
  const admiradas = [...m.seres.values()].filter((v) => v.realce > 0 && presumida(v) && !v.durmiendo);
  const corro = new Map<string, S[]>();
  for (const v of m.seres.values()) {
    if (!v.admira) continue;
    // Se ha muerto, la están cuidando o ya no destaca: se acabó el espectáculo.
    if (v.realce >= 0 || !admiradas.some((a) => a.uid === v.admira?.uid)) {
      interrumpir(m, v, 'quieta', [], ahora);
      continue;
    }
    corro.set(v.admira.uid, [...(corro.get(v.admira.uid) ?? []), v]);
  }

  for (const v of m.seres.values()) {
    if (v.realce >= 0 || ahora < v.proxEnvidia || !presumida(v) || !disponible(v, ahora)) continue;
    const aqui = posicionDe(v, ahora);
    // La que más llama la atención, y a igualdad, la que pille más cerca.
    const [mejor] = admiradas
      .filter((a) => (corro.get(a.uid)?.length ?? 0) < cabenEnElCorro(a.realce))
      .map((a) => ({ a, tira: a.realce - distancia(aqui, posicionDe(a, ahora)) / 900 }))
      .sort((x, y) => y.tira - x.tira);
    if (!mejor) {
      v.proxEnvidia = ahora + entre(v.dado, 4000, 9000);
      continue;
    }
    const { a } = mejor;
    const cogidos = corro.get(a.uid) ?? [];
    const libres = CORRO.map((_, i) => i).filter((i) => !cogidos.some((o) => o.admira?.sitio === i));
    // De los dos lados, por el que viene.
    const izquierda = aqui.x <= posicionDe(a, ahora).x;
    const sitio = libres.find((i) => Math.cos(CORRO[i]) < 0 === izquierda) ?? libres[0];
    const pasos = envidiarla(contextoDe(m, v, ahora, muertos), a.uid, CORRO[sitio], -v.realce);
    interrumpir(m, v, 'envidia', pasos, ahora);
    v.admira = { uid: a.uid, sitio };
    v.proxIcono = ahora;
    // Cuanta más envidia, antes vuelve.
    v.proxEnvidia = ahora + entre(v.dado, 38_000, 70_000) * (1.5 + v.realce);
    corro.set(a.uid, [...cogidos, v]);
  }

  for (const a of admiradas) {
    if (ahora < a.proxEnvidia || !disponible(a, ahora)) continue;
    const aqui = posicionDe(a, ahora);
    const lados = corro.get(a.uid)?.filter((v) => distancia(posicionDe(v, ahora), aqui) < 105) ?? [];
    if (lados.length === 0) continue;
    interrumpir(m, a, 'pavoneo', pavonearse(contextoDe(m, a, ahora, muertos)), ahora);
    a.proxIcono = ahora;
    a.proxEnvidia = ahora + entre(a.dado, 14_000, 26_000);
  }
}

/** Las que están libres y cerca, se encuentran. */
function encontrarse<S extends Ser>(m: Mundo<S>, ahora: number) {
  const candidatas = [...m.seres.values()]
    .filter((v) => ahora >= v.proxEncuentro)
    .filter((v) =>
      v.durmiendo
        ? // Dormida del todo y para rato: si no, la visita llega cuando se levanta.
          v.paso?.haz === 'pose' && v.paso.pose === 'sleeping' && v.finPaso - ahora > 9000
        : disponible(v, ahora)
    )
    .map((v) => ({
      uid: v.uid,
      punto: posicionDe(v, ahora),
      humor: v.humor,
      durmiendo: v.durmiendo,
      ocupada: false,
      especie: v.especie,
      edad: v.edad,
      felicidad: v.estado.felicidad,
      fase: v.fase,
    }));
  if (candidatas.length < 2) return;

  let dormidas = 0;
  for (const v of m.seres.values()) if (v.durmiendo || v.que === 'siesta' || v.que === 'dormirJunto') dormidas += 1;

  const parejas = emparejar(candidatas, m.dado, undefined, (una, otra) => {
    // Se han visto y nada: que no lo vuelvan a tirar a suertes al instante.
    for (const uid of [una, otra]) {
      const v = m.seres.get(uid)!;
      v.proxEncuentro = ahora + entre(v.dado, 3000, 7000);
    }
  });
  for (const { una, otra, que } of parejas) {
    const a = m.seres.get(una)!;
    const b = m.seres.get(otra)!;
    if (que === 'dormirJunto') {
      if (!cabeOtraDormida(dormidas, m.seres.size)) {
        a.proxEncuentro = ahora + 5000;
        continue;
      }
      dormidas += 1;
      // Que no se levante según se le tumba la otra al lado.
      const falta = ahora + 9000 + vueltas('sleeping', b.hechura, 6, b.edad) - b.finPaso;
      const vuelta = vueltas('sleeping', b.hechura, 1, b.edad);
      if (falta > 0) b.finPaso += Math.ceil(falta / vuelta) * vuelta;
    }
    juntar(m, a, b, que, ahora);
  }
}

function hastaLoSiguiente<S extends Ser>(m: Mundo<S>, ahora: number): number {
  let falta = TIC_MS;
  const mirar = (cuando: number) => {
    if (cuando > ahora) falta = Math.min(falta, cuando - ahora);
  };
  for (const v of m.seres.values()) {
    if (v.humor === 'muerta' || v.que === 'cuidada') continue;
    mirar(v.finPaso);
    mirar(v.finPausa);
    if (v.pendiente) mirar(v.pendiente.cuando);
    if (v.paso?.haz === 'tras' || v.paso?.haz === 'huir') mirar(Math.min(v.reapunta, v.t1 > ahora ? v.t1 : Infinity));
  }
  return Math.max(TIC_MIN, Math.ceil(falta));
}

