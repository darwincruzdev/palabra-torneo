import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, describe, it } from 'node:test';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { fechaJuego, sumarDias } from '../../src/game/fecha';
import { mesDe } from '../../src/game/temporada';

/**
 * El margen de `margen.test.ts`, para las escrituras de la jornada.
 *
 * Mismo relleno y misma idea: que publicar o disparar no se acerque a las mil
 * expresiones sin que nadie se entere. El calendario de Madrid es lo que más
 * gasta aquí, y se paga en cada escritura.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8').replace(/\r\n/g, '\n');
const MARCA = 'allow update: if esMiembro(torneoId) && cambiaBien(calendario());';
const SUELO = 34;
const POR_FUNCION = 16;

const T = 'liga';
const HOY = fechaJuego();
const MANANA = sumarDias(HOY, 1);
const VEINTE = Array.from({ length: 20 }, (_, i) => `jugador${i}`);

const entornos: RulesTestEnvironment[] = [];

async function entornoCon(n: number) {
  const trozos = Array.from({ length: Math.ceil(n / POR_FUNCION) }, (_, i) =>
    Math.min(POR_FUNCION, n - i * POR_FUNCION)
  );
  const funciones = trozos
    .map(
      (cuantas, i) =>
        `function relleno${i}() { return ${Array.from({ length: cuantas }, () => 'resource.data.medida >= 0').join(' && ')}; }`
    )
    .join('\n');
  const llamadas = trozos.map((_, i) => `relleno${i}() && `).join('');
  const entorno = await initializeTestEnvironment({
    projectId: `palabra-torneo-margen-jornada-${n}`,
    firestore: {
      rules: REGLAS.replace(MARCA, `${funciones}\n${MARCA.replace('if ', `if ${llamadas}`)}`),
      host: '127.0.0.1',
      port: 8080,
    },
  });
  entornos.push(entorno);
  return entorno;
}

/** Una liga de veinte, con la jornada llena de todo lo de los demás. */
async function pasa(n: number, manda: (db: Firestore) => Promise<unknown>) {
  const entorno = await entornoCon(n);
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'torneos', T), { propietario: 'ana', miembros: [...VEINTE, 'ana'] });
    const deTodos = <V>(v: V) => Object.fromEntries(VEINTE.map((uid) => [uid, v]));
    for (const fecha of [HOY, MANANA]) {
      await setDoc(doc(db, 'torneos', T, 'dias', fecha), {
        fecha,
        medida: 1,
        resultados: deTodos({ intentos: 3 }),
        blueshells: deTodos({ palabra: 'zebra', lanzada: HOY }),
        protecciones: deTodos(true),
        sprays: deTodos('lider'),
      });
    }
    await setDoc(doc(db, 'usuarios', 'ana', 'partidas', `${T}_${HOY}`), {
      intentos: ['coral', 'limon', 'bruma', 'pleno', 'sauce', 'tarde'],
      estado: 'ganada',
    });
  });
  try {
    await manda(entorno.authenticatedContext('ana').firestore() as unknown as Firestore);
    return true;
  } catch {
    return false;
  }
}

const elDia = (db: Firestore, fecha: string) => doc(db, 'torneos', T, 'dias', fecha);

function gastar(db: Firestore, arma: string, mapa: string, para: string, casilla: unknown) {
  const lote = writeBatch(db);
  lote.set(
    doc(db, 'torneos', T, 'arsenal', 'ana', 'meses', mesDe(HOY)),
    { [arma]: [HOY, para].slice(arma === 'ultis' ? 1 : 0) },
    { merge: true }
  );
  lote.set(elDia(db, para), { fecha: para, [mapa]: { ana: casilla } }, { merge: true });
  return lote.commit();
}

const ESCRITURAS: [string, (db: Firestore) => Promise<unknown>][] = [
  [
    'publicar el resultado',
    (db) =>
      setDoc(
        elDia(db, HOY),
        {
          fecha: HOY,
          resultados: {
            ana: {
              uid: 'ana',
              nombre: 'Ana',
              avatar: 0,
              intentos: 6,
              acertada: true,
              puntos: 1,
              patron: '🟩🟩🟩🟩🟩',
              publicado: serverTimestamp(),
              hora: 12,
            },
          },
        },
        { merge: true }
      ),
  ],
  [
    'lanzar una bala',
    (db) =>
      gastar(db, 'balas', 'blueshells', MANANA, {
        palabra: 'zebra',
        lanzada: HOY,
        mes: mesDe(HOY),
      }),
  ],
  [
    'gastar la ulti',
    (db) => gastar(db, 'ultis', 'ultis', MANANA, { palabra: 'zebra', lanzada: HOY }),
  ],
  ['gastar el escudo', (db) => gastar(db, 'escudos', 'protecciones', HOY, true)],
];

after(async () => {
  for (const entorno of entornos) await entorno.cleanup();
});

describe('el margen de las escrituras de la jornada', () => {
  it('las reglas son las que se van a desplegar', () => {
    assert.ok(REGLAS.includes(MARCA), 'no encuentro dónde meter el relleno');
  });

  for (const [nombre, manda] of ESCRITURAS) {
    it(`${nombre}, con veinte jugadores`, async () => {
      assert.equal(await pasa(0, manda), true, `${nombre} no pasa ni sin relleno`);
      assert.equal(await pasa(SUELO, manda), true, `${nombre} se queda sin margen`);
    });
  }
});
