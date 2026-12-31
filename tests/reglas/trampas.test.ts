import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds as pasa,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { fechaJuego, sumarDias } from '../../src/game/fecha';
import { REGLAS_POR_DEFECTO } from '../../src/game/reglas';
import { mesDe } from '../../src/game/temporada';

/**
 * Las trampas de la auditoría, una a una, contra las reglas de verdad.
 *
 * Cada bloque prueba las dos caras: que la trampa rebota y que quien juega
 * limpio pasa, que es lo que se rompe sin querer al cerrar una puerta.
 *
 * El emulador sólo sabe la hora de ahora, y aquí casi todo depende de la hora:
 * el cuarto de hora de medianoche, el día 1, el cambio de hora. Para eso se
 * despliegan las mismas reglas con `ahora()` clavado en otro instante.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8');
const AHORA = 'return request.time;\n    }';
const T = 'liga';
const PUNTOS = [7, 5, 4, 3, 2, 1];
const PALABRAS = ['coral', 'limon', 'bruma', 'pleno', 'sauce', 'tarde'];

const HOY = fechaJuego();
const AYER = sumarDias(HOY, -1);
const MANANA = sumarDias(HOY, 1);

/**
 * Que rebote, y por lo que tiene que rebotar.
 *
 * Pasarse de las mil expresiones también deniega, y entonces la prueba saldría
 * verde sin que la regla haya dicho nada.
 */
async function rebota(intento: Promise<unknown>) {
  const error = await assertFails(intento);
  assert.doesNotMatch(String(error?.message), /maximum of 1000/, 'rebota por cansancio');
}

const entornos: RulesTestEnvironment[] = [];

async function montar(cuando?: string): Promise<RulesTestEnvironment> {
  const reglas = REGLAS.replace(/\r\n/g, '\n');
  assert.ok(reglas.includes(AHORA), 'no encuentro dónde clavar la hora');
  const entorno = await initializeTestEnvironment({
    projectId: `palabra-torneo-trampas-${entornos.length}`,
    firestore: {
      rules: cuando
        ? reglas.replace(AHORA, `return timestamp.value(${Date.parse(cuando)});\n    }`)
        : reglas,
      host: '127.0.0.1',
      port: 8080,
    },
  });
  entornos.push(entorno);
  return entorno;
}

const LIGA = {
  id: T,
  nombre: 'Los de prueba',
  codigo: 'ABC123',
  semilla: 'semilla-de-prueba',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: { ana: { nombre: 'Ana', avatar: 0 }, bea: { nombre: 'Bea', avatar: 1 } },
  reglas: { ...REGLAS_POR_DEFECTO },
  fechaInicio: '2026-01-01',
  creado: 1767225600000,
};

let real: RulesTestEnvironment;

/** Lo que hay antes de empezar, escrito sin pasar por las reglas. */
async function sembrar(
  entorno: RulesTestEnvironment = real,
  extra?: (db: Firestore) => Promise<unknown>
) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'torneos', T), LIGA);
    await setDoc(doc(db, 'codigos', 'ABC123'), {
      codigo: 'ABC123',
      torneoId: T,
      nombre: LIGA.nombre,
    });
    await extra?.(db);
  });
}

const como = (uid: string, entorno = real) =>
  entorno.authenticatedContext(uid).firestore() as unknown as Firestore;
const elDia = (db: Firestore, fecha: string) => doc(db, 'torneos', T, 'dias', fecha);
const laPartida = (db: Firestore, uid: string, fecha: string) =>
  doc(db, 'usuarios', uid, 'partidas', `${T}_${fecha}`);
const elArsenal = (db: Firestore, uid: string, mes: string) =>
  doc(db, 'torneos', T, 'arsenal', uid, 'meses', mes);

/** Guarda una partida como la app: los intentos y cómo va. */
function guardar(
  uid: string,
  cuantos: number,
  { fecha = HOY as string, gana = true, entorno = real, palabras = PALABRAS } = {}
) {
  return setDoc(laPartida(como(uid, entorno), uid, fecha), {
    intentos: palabras.slice(0, cuantos),
    estado: gana ? 'ganada' : cuantos === 6 ? 'perdida' : 'jugando',
    actualizada: serverTimestamp(),
  });
}

function resultado(uid: string, intentos: number, acertada = true) {
  return {
    uid,
    nombre: uid,
    avatar: 0,
    intentos,
    acertada,
    puntos: acertada ? PUNTOS[intentos - 1] : 0,
    patron: '🟩🟩🟩🟩🟩',
    publicado: serverTimestamp(),
    hora: 12,
  };
}

function publicar(
  uid: string,
  suyo: Record<string, unknown>,
  { fecha = HOY, entorno = real, enDoc = fecha }: {
    fecha?: string;
    entorno?: RulesTestEnvironment;
    enDoc?: string;
  } = {}
) {
  return setDoc(
    elDia(como(uid, entorno), enDoc),
    { fecha, resultados: { [uid]: suyo } },
    { merge: true }
  );
}

type Arma = 'balas' | 'escudos' | 'ultis';
const MAPA = { balas: 'blueshells', escudos: 'protecciones', ultis: 'ultis' } as const;

/** Gasta algo del arsenal como la app: apuntarlo y ponerlo, en una tanda. */
function gastar(
  uid: string,
  arma: Arma,
  {
    entorno = real,
    hoy = HOY,
    para = arma === 'escudos' ? hoy : sumarDias(hoy, 1),
    llevaba = [],
    apunta = true,
    casilla = (arma === 'escudos'
      ? true
      : {
          palabra: 'zebra',
          lanzada: hoy,
          ...(arma === 'balas' ? { mes: mesDe(hoy) } : {}),
        }) as unknown,
  }: {
    entorno?: RulesTestEnvironment;
    hoy?: string;
    para?: string;
    llevaba?: string[];
    apunta?: boolean;
    casilla?: unknown;
  } = {}
) {
  const db = como(uid, entorno);
  const lote = writeBatch(db);
  if (apunta) {
    lote.set(
      elArsenal(db, uid, mesDe(hoy)),
      { [arma]: [...llevaba, para] },
      { merge: true }
    );
  }
  lote.set(elDia(db, para), { fecha: para, [MAPA[arma]]: { [uid]: casilla } }, { merge: true });
  return lote.commit();
}

before(async () => {
  real = await montar();
});

after(async () => {
  for (const entorno of entornos) await entorno.cleanup();
});

/* ------------------------------------------------------------------- 1 */

describe('1 · cambiar la hora del aparato', () => {
  beforeEach(() => sembrar());

  it('la jornada de hoy se juega y se publica', async () => {
    await pasa(guardar('ana', 3));
    await pasa(publicar('ana', resultado('ana', 3)));
  });

  it('la de mañana no se empieza ni se publica', async () => {
    await rebota(guardar('ana', 1, { fecha: MANANA }));
    await rebota(publicar('ana', resultado('ana', 1), { fecha: MANANA }));
  });

  it('ni con la partida ya metida: el día no es', async () => {
    await sembrar(real, (db) =>
      setDoc(laPartida(db, 'ana', MANANA), { intentos: ['coral'], estado: 'ganada' })
    );
    await rebota(publicar('ana', resultado('ana', 1), { fecha: MANANA }));
  });

  it('las cerradas no se rellenan, ni las de meses pasados', async () => {
    const viejas = [sumarDias(HOY, -2), sumarDias(HOY, -40)];
    await sembrar(real, async (db) => {
      for (const fecha of viejas) {
        await setDoc(laPartida(db, 'ana', fecha), { intentos: ['coral'], estado: 'ganada' });
      }
    });
    for (const fecha of viejas) {
      await rebota(guardar('bea', 1, { fecha }));
      await rebota(publicar('ana', resultado('ana', 1), { fecha }));
    }
  });

  it('ultis y balas, sólo para mañana', async () => {
    for (const arma of ['ultis', 'balas'] as const) {
      await rebota(gastar('ana', arma, { para: HOY }));
      await rebota(gastar('ana', arma, { para: sumarDias(HOY, 2) }));
      await pasa(gastar('ana', arma));
    }
  });

  describe('el cuarto de hora de medianoche', () => {
    // En diciembre Madrid va una hora por delante: las 23:10 UTC son las 00:10.
    let aTiempo: RulesTestEnvironment;
    let tarde: RulesTestEnvironment;
    const empezada = (fecha: string) => (db: Firestore) =>
      setDoc(laPartida(db, 'ana', fecha), { intentos: ['coral', 'limon'], estado: 'jugando' });

    before(async () => {
      aTiempo = await montar('2026-12-10T23:14:00Z');
      tarde = await montar('2026-12-10T23:15:01Z');
    });

    it('hasta las 00:14, la de ayer ya empezada se termina y se publica', async () => {
      await sembrar(aTiempo, empezada('2026-12-10'));
      await pasa(guardar('ana', 3, { fecha: '2026-12-10', entorno: aTiempo }));
      await pasa(
        publicar('ana', resultado('ana', 3), { fecha: '2026-12-10', entorno: aTiempo })
      );
    });

    it('pero no se empieza, y la de anteayer tampoco se toca', async () => {
      await sembrar(aTiempo, empezada('2026-12-09'));
      await rebota(guardar('ana', 1, { fecha: '2026-12-10', entorno: aTiempo }));
      await rebota(guardar('ana', 3, { fecha: '2026-12-09', entorno: aTiempo }));
    });

    it('y la de hoy ya está abierta', async () => {
      await sembrar(aTiempo);
      await pasa(guardar('ana', 1, { fecha: '2026-12-11', entorno: aTiempo }));
    });

    it('a las 00:15 se acabó', async () => {
      await sembrar(tarde, empezada('2026-12-10'));
      await rebota(guardar('ana', 3, { fecha: '2026-12-10', entorno: tarde }));
      await sembrar(tarde, (db) =>
        setDoc(laPartida(db, 'ana', '2026-12-10'), { intentos: ['coral'], estado: 'ganada' })
      );
      await rebota(
        publicar('ana', resultado('ana', 1), { fecha: '2026-12-10', entorno: tarde })
      );
    });
  });

  it('la medianoche es la de Madrid, en verano, en invierno y al cambiar la hora', async () => {
    // Instante UTC → la jornada que toca. Los de en medio son los dos cambios.
    const casos: [string, string][] = [
      ['2026-07-15T21:59:00Z', '2026-07-15'],
      ['2026-07-15T22:20:00Z', '2026-07-16'],
      ['2026-12-31T22:59:00Z', '2026-12-31'],
      ['2026-12-31T23:20:00Z', '2027-01-01'],
      ['2027-03-28T00:30:00Z', '2027-03-28'],
      ['2027-03-28T22:20:00Z', '2027-03-29'],
      ['2027-10-30T22:20:00Z', '2027-10-31'],
      ['2027-10-31T22:20:00Z', '2027-10-31'],
      ['2027-10-31T23:20:00Z', '2027-11-01'],
      ['2028-02-28T23:20:00Z', '2028-02-29'],
    ];
    for (const [cuando, toca] of casos) {
      assert.equal(fechaJuego(new Date(cuando)), toca, `la app, a ${cuando}`);
      const entorno = await montar(cuando);
      await sembrar(entorno);
      await pasa(guardar('ana', 1, { fecha: toca, entorno }));
      await rebota(guardar('bea', 1, { fecha: sumarDias(toca, 1), entorno }));
      await rebota(guardar('bea', 1, { fecha: sumarDias(toca, -1), entorno }));
      await pasa(gastar('ana', 'ultis', { hoy: toca, entorno }));
    }
  });

  it('la hora que lee la app es la del servidor, y sólo la suya', async () => {
    const hora = (db: Firestore, de: string) => doc(db, 'usuarios', de, 'reloj', 'hora');
    await pasa(setDoc(hora(como('ana'), 'ana'), { hora: serverTimestamp() }));
    await pasa(getDoc(hora(como('ana'), 'ana')));
    await rebota(setDoc(hora(como('ana'), 'ana'), { hora: new Date(0) }));
    await rebota(setDoc(hora(como('bea'), 'ana'), { hora: serverTimestamp() }));
  });
});

/* ------------------------------------------------------------------- 2 */

describe('2 · dos aparatos o dos pestañas', () => {
  beforeEach(() => sembrar());

  it('los intentos se van sumando', async () => {
    for (let n = 1; n < 6; n++) await pasa(guardar('ana', n, { gana: false }));
    await pasa(guardar('ana', 6, { gana: false }));
  });

  it('el segundo aparato no los borra ni los cambia', async () => {
    await pasa(guardar('ana', 5, { gana: false }));
    await rebota(guardar('ana', 1));
    await rebota(guardar('ana', 6, { palabras: ['tarde', ...PALABRAS.slice(1)] }));
    await rebota(deleteDoc(laPartida(como('ana'), 'ana', HOY)));
    await rebota(
      updateDoc(laPartida(como('ana'), 'ana', HOY), { intentos: deleteField() })
    );
  });

  it('una partida terminada no se reabre', async () => {
    await pasa(guardar('ana', 2));
    await rebota(guardar('ana', 3, { gana: false }));
  });

  it('ni más de seis, ni un final que no cuadre', async () => {
    const mia = laPartida(como('ana'), 'ana', HOY);
    const actualizada = serverTimestamp();
    await rebota(setDoc(mia, { intentos: [...PALABRAS, 'otra'], estado: 'ganada', actualizada }));
    await rebota(setDoc(mia, { intentos: ['coral'], estado: 'perdida', actualizada }));
    await rebota(setDoc(mia, { intentos: PALABRAS, estado: 'jugando', actualizada }));
    await rebota(setDoc(mia, { intentos: [], estado: 'ganada', actualizada }));
    await pasa(setDoc(mia, { intentos: ['señor'], estado: 'jugando', actualizada }));
  });

  it('la partida de otro ni se lee ni se toca', async () => {
    await pasa(guardar('ana', 1));
    await rebota(getDoc(laPartida(como('bea'), 'ana', HOY)));
    await rebota(deleteDoc(laPartida(como('bea'), 'ana', HOY)));
  });
});

/* ------------------------------------------------------------------- 3 */

describe('3 · jugar sin conexión y contar lo que se quiera', () => {
  beforeEach(() => sembrar());

  it('sin partida guardada no hay resultado', async () => {
    await rebota(publicar('ana', resultado('ana', 1)));
  });

  it('ni con otros intentos, ni con otro final, ni a medias', async () => {
    await pasa(guardar('ana', 5));
    await rebota(publicar('ana', resultado('ana', 1)));
    await rebota(publicar('ana', resultado('ana', 6)));
    await rebota(publicar('ana', resultado('ana', 5, false)));
    await pasa(publicar('ana', resultado('ana', 5)));

    await pasa(guardar('bea', 3, { gana: false }));
    await rebota(publicar('bea', resultado('bea', 3)));
    await rebota(publicar('bea', resultado('bea', 3, false)));
  });

  it('fallar las seis se publica con cero', async () => {
    await pasa(guardar('ana', 6, { gana: false }));
    await pasa(publicar('ana', resultado('ana', 6, false)));
  });
});

/* ------------------------------------------------------------------- 5 */

describe('5 · el fundador y sus normas', () => {
  const liga = (db: Firestore) => doc(db, 'torneos', T);
  const SIN_FALTAS = { ...REGLAS_POR_DEFECTO, faltaPorNoJugar: false };
  beforeEach(() => sembrar());

  it('las cambia para mañana, y se puede arrepentir', async () => {
    const mia = liga(como('ana'));
    await pasa(updateDoc(mia, { [`cambiosReglas.${MANANA}`]: SIN_FALTAS }));
    await pasa(updateDoc(mia, { [`cambiosReglas.${MANANA}`]: { ...SIN_FALTAS, ulti: false } }));
    await pasa(updateDoc(mia, { [`cambiosReglas.${MANANA}`]: deleteField() }));
  });

  it('pero ni para hoy, ni para atrás, ni tocando las de siempre', async () => {
    const mia = liga(como('ana'));
    await rebota(updateDoc(mia, { reglas: SIN_FALTAS }));
    for (const fecha of [HOY, AYER, sumarDias(HOY, 2)]) {
      await rebota(updateDoc(mia, { [`cambiosReglas.${fecha}`]: SIN_FALTAS }));
    }
  });

  it('un cambio que ya rige no se quita', async () => {
    await sembrar(real, (db) => updateDoc(liga(db), { [`cambiosReglas.${HOY}`]: SIN_FALTAS }));
    await rebota(updateDoc(liga(como('ana')), { [`cambiosReglas.${HOY}`]: deleteField() }));
    await rebota(updateDoc(liga(como('ana')), { cambiosReglas: {} }));
    await pasa(
      updateDoc(liga(como('ana')), { [`cambiosReglas.${MANANA}`]: REGLAS_POR_DEFECTO })
    );
  });

  it('las normas son síes y noes', async () => {
    const mia = liga(como('ana'));
    for (const cambio of [{ ...SIN_FALTAS, ulti: 'x' }, { ...SIN_FALTAS, otra: true }]) {
      await rebota(updateDoc(mia, { [`cambiosReglas.${MANANA}`]: cambio }));
    }
  });

  it('la fecha de inicio no se mueve', async () => {
    for (const fechaInicio of [HOY, MANANA, '2025-01-01']) {
      await rebota(updateDoc(liga(como('ana')), { fechaInicio }));
    }
  });

  it('el nombre y los desempates siguen siendo suyos, y sólo suyos', async () => {
    await pasa(updateDoc(liga(como('ana')), { nombre: 'Otro' }));
    await pasa(updateDoc(liga(como('ana')), { 'desempates.2026-11': 'bea' }));
    await rebota(updateDoc(liga(como('bea')), { nombre: 'De Bea' }));
    await rebota(updateDoc(liga(como('bea')), { [`cambiosReglas.${MANANA}`]: SIN_FALTAS }));
    await rebota(updateDoc(liga(como('ana')), { semilla: 'otra' }));
  });

  it('el campeón del año lo apunta el fundador, de uno en uno', async () => {
    const mia = liga(como('ana'));
    await pasa(updateDoc(mia, { 'campeones.2026': 'bea' }));
    // Rectificar vale: el duelo puede repetirse.
    await pasa(updateDoc(mia, { 'campeones.2026': 'ana' }));
    // De dos en dos no: un descuido no puede reescribir el palmarés entero.
    await rebota(updateDoc(mia, { campeones: { '2024': 'ana', '2025': 'bea' } }));
    // Ni señalando a alguien que no está en la liga.
    await rebota(updateDoc(mia, { 'campeones.2026': 'forastero' }));
  });

  it('el campeón del año no lo apunta cualquiera', async () => {
    await rebota(updateDoc(liga(como('bea')), { 'campeones.2026': 'bea' }));
  });

  it('en una liga vieja, sin normas guardadas, también', async () => {
    await sembrar(real, (db) => updateDoc(liga(db), { reglas: deleteField() }));
    await pasa(
      updateDoc(liga(como('ana')), { [`cambiosReglas.${MANANA}`]: SIN_FALTAS })
    );
  });
});

/* ------------------------------------------------------------------- 6 */

describe('6 · puntos inventados', () => {
  beforeEach(() => sembrar());

  it('los puntos son los de los intentos, y ninguno más', async () => {
    await pasa(guardar('ana', 2));
    for (const puntos of [1000, 7, 6, -1, '5']) {
      await rebota(publicar('ana', { ...resultado('ana', 2), puntos }));
    }
    await pasa(publicar('ana', resultado('ana', 2)));
  });

  it('cada intento vale lo suyo', async () => {
    for (let n = 1; n <= 6; n++) {
      await sembrar();
      await pasa(guardar('ana', n));
      await pasa(publicar('ana', resultado('ana', n)));
    }
  });

  it('el documento se llama como su fecha', async () => {
    await pasa(guardar('ana', 1));
    await rebota(publicar('ana', resultado('ana', 1), { enDoc: 'otro' }));
    await rebota(publicar('ana', resultado('ana', 1), { enDoc: AYER }));
    await rebota(publicar('ana', resultado('ana', 1), { fecha: AYER, enDoc: HOY }));
  });

  it('y no se publica dos veces', async () => {
    await pasa(guardar('ana', 1));
    await pasa(publicar('ana', resultado('ana', 1)));
    await rebota(publicar('ana', resultado('ana', 1)));
  });
});

/* ------------------------------------------------------------------- 8 */

describe('8 · sabotear la jornada', () => {
  beforeEach(() => sembrar());

  it('mañana no se crea con otra fecha, ni un día cualquiera', async () => {
    await rebota(setDoc(elDia(como('bea'), MANANA), { fecha: '2000-01-01' }));
    await rebota(setDoc(elDia(como('bea'), MANANA), { sprays: {} }));
    await rebota(setDoc(elDia(como('bea'), '2030-01-01'), { fecha: '2030-01-01' }));
    await rebota(setDoc(elDia(como('bea'), MANANA), { fecha: MANANA, otro: 1 }));
  });

  it('si ya estaba estropeada, quien juega la arregla', async () => {
    await sembrar(real, (db) => setDoc(elDia(db, HOY), { fecha: '2000-01-01' }));
    await pasa(guardar('ana', 1));
    await pasa(publicar('ana', resultado('ana', 1)));
  });

  it('el resultado no trae nada de más ni de otro tipo', async () => {
    await pasa(guardar('ana', 1));
    for (const cambio of [
      { otro: 1 },
      { uid: 'bea' },
      { nombre: 'x'.repeat(200) },
      { patron: 'x'.repeat(1000) },
      { acertada: 'sí' },
      { hora: 40 },
      { publicado: new Date(0) },
    ]) {
      await rebota(publicar('ana', { ...resultado('ana', 1), ...cambio }));
    }
  });

  it('una bala mal hecha no entra', async () => {
    const buena = { palabra: 'zebra', lanzada: HOY, mes: mesDe(HOY) };
    const { lanzada: _fuera, ...sinFecha } = buena;
    for (const casilla of [
      sinFecha,
      { ...buena, palabra: 'z3bra' },
      { ...buena, palabra: 5 },
      { ...buena, mes: '2020-01' },
      { ...buena, objetivo: 'bea' },
      { ...buena, otro: 1 },
      'zebra',
    ]) {
      await rebota(gastar('ana', 'balas', { casilla }));
    }
    await pasa(gastar('ana', 'balas'));
  });

  it('el spray, sólo en la jornada abierta que has jugado', async () => {
    const poner = (fecha: string, spray: unknown) =>
      setDoc(elDia(como('ana'), fecha), { fecha, sprays: { ana: spray } }, { merge: true });
    await rebota(poner(HOY, 'lider'));
    await pasa(guardar('ana', 1));
    await pasa(publicar('ana', resultado('ana', 1)));
    await pasa(poner(HOY, 'lider'));
    await pasa(poner(HOY, 'buho'));
    await pasa(poner(HOY, deleteField()));
    const vieja = sumarDias(HOY, -3);
    await sembrar(real, (db) =>
      setDoc(elDia(db, vieja), { fecha: vieja, resultados: { ana: { intentos: 1 } } })
    );
    await rebota(poner(vieja, 'lider'));
  });
});

/* ------------------------------------------------------------------- 9 */

describe('9 · entrar en las ligas', () => {
  const liga = (db: Firestore) => doc(db, 'torneos', T);
  const entrar = (uid: string, codigo?: string) =>
    updateDoc(liga(como(uid)), {
      miembros: arrayUnion(uid),
      [`perfiles.${uid}`]: { nombre: uid, avatar: 2, ...(codigo ? { codigo } : {}) },
    });
  beforeEach(() => sembrar());

  it('un código se consulta, pero la lista no se da', async () => {
    await pasa(getDoc(doc(como('caj'), 'codigos', 'ABC123')));
    await pasa(getDoc(doc(como('caj'), 'codigos', 'ZZZ999')));
    await rebota(getDocs(collection(como('caj'), 'codigos')));
  });

  it('se entra con el código y no sin él', async () => {
    await rebota(entrar('caj'));
    await rebota(entrar('caj', 'ZZZ999'));
    await rebota(updateDoc(liga(como('caj')), { miembros: arrayUnion('caj') }));
    await pasa(entrar('caj', 'ABC123'));
  });

  it('con el enlace estando dentro no pasa nada', async () => {
    await pasa(entrar('bea', 'ABC123'));
  });

  it('no se mete a otro ni se le echa', async () => {
    await rebota(
      updateDoc(liga(como('caj')), {
        miembros: arrayUnion('caj', 'dani'),
        'perfiles.caj': { nombre: 'Caj', avatar: 2, codigo: 'ABC123' },
      })
    );
    await rebota(updateDoc(liga(como('bea')), { miembros: arrayRemove('ana') }));
    await rebota(updateDoc(liga(como('caj')), { miembros: arrayRemove('ana') }));
  });

  it('cada uno edita su perfil y ninguno más, ni entrando, ni saliendo', async () => {
    const feo = { nombre: 'Tonta', avatar: 0 };
    await pasa(
      updateDoc(liga(como('bea')), { 'perfiles.bea': { nombre: 'Beatriz', avatar: 3, titulo: null } })
    );
    await rebota(updateDoc(liga(como('bea')), { 'perfiles.ana': feo }));
    await rebota(updateDoc(liga(como('caj')), { 'perfiles.ana': feo }));
    await rebota(updateDoc(liga(como('caj')), { 'perfiles.caj': feo }));
    await rebota(
      updateDoc(liga(como('caj')), {
        miembros: arrayUnion('caj'),
        'perfiles.caj': { nombre: 'Caj', avatar: 2, codigo: 'ABC123' },
        'perfiles.ana': feo,
      })
    );
    await rebota(
      updateDoc(liga(como('bea')), { miembros: arrayRemove('bea'), 'perfiles.ana': feo })
    );
    await rebota(
      updateDoc(liga(como('bea')), { 'perfiles.bea': { nombre: 'Bea', avatar: 1, copas: 9 } })
    );
  });

  it('salir, volver y borrar la cuenta siguen funcionando', async () => {
    await pasa(updateDoc(liga(como('bea')), { miembros: arrayRemove('bea') }));
    await rebota(entrar('bea'));
    await pasa(entrar('bea', 'ABC123'));
    await pasa(
      updateDoc(liga(como('bea')), {
        miembros: arrayRemove('bea'),
        'perfiles.bea': deleteField(),
      })
    );
  });

  it('fundar una liga crea su código, y nadie le pone otro a una ajena', async () => {
    const db = como('caj');
    const nueva = (cambios = {}) => ({
      ...LIGA,
      id: 'nueva',
      codigo: 'NEW234',
      propietario: 'caj',
      miembros: ['caj'],
      perfiles: { caj: { nombre: 'Caj', avatar: 2 } },
      fechaInicio: HOY,
      ...cambios,
    });
    const fundar = (torneo: ReturnType<typeof nueva>) => {
      const lote = writeBatch(db);
      lote.set(doc(db, 'codigos', 'NEW234'), { codigo: 'NEW234', torneoId: 'nueva', nombre: 'N' });
      lote.set(doc(db, 'torneos', 'nueva'), torneo);
      return lote.commit();
    };
    await rebota(fundar(nueva({ fechaInicio: sumarDias(HOY, 20) })));
    await pasa(fundar(nueva()));
    await rebota(
      setDoc(doc(db, 'codigos', 'MIO234'), { codigo: 'MIO234', torneoId: T, nombre: 'x' })
    );
    await rebota(deleteDoc(doc(db, 'codigos', 'ABC123')));
    await pasa(deleteDoc(doc(db, 'codigos', 'NEW234')));
  });
});

/* ------------------------------------------------------------------ 10 */

describe('10 · ultis, balas y escudos', () => {
  const DIA_10 = '2026-12-10';
  let dic10: RulesTestEnvironment;
  let dic11: RulesTestEnvironment;
  let dic12: RulesTestEnvironment;

  before(async () => {
    dic10 = await montar('2026-12-10T12:00:00Z');
    dic11 = await montar('2026-12-11T12:00:00Z');
    dic12 = await montar('2026-12-12T12:00:00Z');
  });

  /** Deja un entorno como quedó otro día: lo gastado y dónde. */
  const conGastado = (arma: Arma, fechas: string[]) => async (db: Firestore) => {
    await setDoc(elArsenal(db, 'ana', '2026-12'), { [arma]: fechas });
    for (const fecha of fechas) {
      await setDoc(elDia(db, fecha), { fecha, [MAPA[arma]]: { ana: true } });
    }
  };

  beforeEach(() => sembrar());

  it('gastarlos bien, pasa', async () => {
    for (const arma of ['balas', 'escudos', 'ultis'] as const) {
      await pasa(gastar('ana', arma));
    }
    await pasa(gastar('bea', 'balas'));
  });

  it('una vez puestos, ni se cambian ni se recogen', async () => {
    for (const arma of ['balas', 'escudos', 'ultis'] as const) {
      await sembrar();
      await pasa(gastar('ana', arma));
      const para = arma === 'escudos' ? HOY : MANANA;
      const otra = arma === 'escudos' ? false : { palabra: 'queso', lanzada: HOY };
      await rebota(gastar('ana', arma, { casilla: otra }));
      await rebota(
        updateDoc(elDia(como('ana'), para), { [`${MAPA[arma]}.ana`]: deleteField() })
      );
    }
  });

  it('la fecha es la del servidor', async () => {
    const mal = { palabra: 'zebra', lanzada: '2026-01-01' };
    await rebota(gastar('ana', 'ultis', { casilla: mal }));
    await rebota(gastar('ana', 'balas', { casilla: mal }));
    await rebota(gastar('ana', 'escudos', { para: AYER }));
    await rebota(gastar('ana', 'escudos', { para: MANANA }));
  });

  it('sin apuntarlos no entran, y lo apuntado no se borra', async () => {
    for (const arma of ['balas', 'escudos', 'ultis'] as const) {
      await rebota(gastar('ana', arma, { apunta: false }));
    }
    await pasa(gastar('ana', 'ultis'));
    const mio = elArsenal(como('ana'), 'ana', mesDe(HOY));
    await rebota(setDoc(mio, comoLaApp({ ultis: [] })));
    await rebota(setDoc(mio, comoLaApp({ balas: [] })));
    await rebota(updateDoc(mio, { ultis: deleteField() }));
    await rebota(deleteDoc(mio));
  });

  it('una ulti al mes', async () => {
    await sembrar(dic12, conGastado('ultis', ['2026-12-05']));
    const segunda = { entorno: dic12, hoy: '2026-12-12' };
    await rebota(gastar('ana', 'ultis', { ...segunda, llevaba: ['2026-12-05'] }));
    await rebota(gastar('ana', 'ultis', segunda));
    await pasa(gastar('bea', 'ultis', segunda));
  });

  it('dos balas y dos escudos, y la tercera no', async () => {
    for (const arma of ['balas', 'escudos'] as const) {
      await sembrar(dic11, conGastado(arma, ['2026-12-04']));
      await pasa(
        gastar('ana', arma, { entorno: dic11, hoy: '2026-12-11', llevaba: ['2026-12-04'] })
      );
      const dos = ['2026-12-04', '2026-12-06'];
      await sembrar(dic12, conGastado(arma, dos));
      await rebota(gastar('ana', arma, { entorno: dic12, hoy: '2026-12-12', llevaba: dos }));
      await rebota(gastar('ana', arma, { entorno: dic12, hoy: '2026-12-12' }));
    }
  });

  it('una ulti por jornada en toda la liga', async () => {
    await sembrar(dic10);
    await pasa(gastar('ana', 'ultis', { entorno: dic10, hoy: DIA_10 }));
    await rebota(gastar('bea', 'ultis', { entorno: dic10, hoy: DIA_10 }));
  });

  it('lo del día 31 es de diciembre, y el 1 se recarga', async () => {
    const dia31 = await montar('2026-12-31T12:00:00Z');
    await sembrar(dia31, conGastado('balas', ['2026-12-04']));
    await pasa(
      gastar('ana', 'balas', { entorno: dia31, hoy: '2026-12-31', llevaba: ['2026-12-04'] })
    );
    const dia1 = await montar('2027-01-01T12:00:00Z');
    await sembrar(dia1, conGastado('balas', ['2026-12-04', '2027-01-01']));
    await pasa(gastar('ana', 'balas', { entorno: dia1, hoy: '2027-01-01' }));
    // Y la jornada del 1, que nació el 31 con la bala, se juega igual.
    await pasa(guardar('bea', 1, { entorno: dia1, fecha: '2027-01-01' }));
    await pasa(
      publicar('bea', resultado('bea', 1), { entorno: dia1, fecha: '2027-01-01' })
    );
  });

  it('las balas viejas, con su víctima escrita, no estorban a nadie', async () => {
    const vieja = { palabra: 'zebra', lanzada: AYER, objetivo: 'ana' };
    await sembrar(real, (db) =>
      setDoc(elDia(db, HOY), { fecha: HOY, blueshells: { bea: vieja } })
    );
    await pasa(gastar('ana', 'escudos'));
    await pasa(guardar('ana', 2));
    await pasa(publicar('ana', resultado('ana', 2)));
  });

  it('el arsenal de otro ni se mira ni se toca', async () => {
    await pasa(gastar('ana', 'balas'));
    await rebota(getDoc(elArsenal(como('bea'), 'ana', mesDe(HOY))));
    await rebota(setDoc(elArsenal(como('bea'), 'ana', mesDe(HOY)), { ultis: [HOY] }));
  });
});
