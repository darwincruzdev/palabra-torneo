import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds as pasa,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { BAREMO_ACTUAL, TOTAL_MAXIMO } from '../../src/game/arcade';
import { fechaJuego, sumarDias } from '../../src/game/fecha';
import { mesDe } from '../../src/game/temporada';
import type { RecordArcade } from '../../src/tipos';

/**
 * La marca de arcade de cada mes.
 *
 * Lo que el servidor puede comprobar: la forma, el techo de una ronda, que la
 * fecha caiga dentro del mes y no en el futuro, que cada cual escriba en el
 * suyo y que la marca sólo mejore. Que la ronda se jugara de verdad no, y por
 * eso no se prueba: no hay nada contra lo que contrastarla.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8');
const HOY = fechaJuego();
const MES = mesDe(HOY);
const MANANA = sumarDias(HOY, 1);

async function rebota(intento: Promise<unknown>) {
  const error = await assertFails(intento);
  assert.doesNotMatch(String(error?.message), /maximum of 1000/, 'rebota por cansancio');
}

let entorno: RulesTestEnvironment;

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'palabra-torneo-arcade-meses',
    firestore: { rules: REGLAS, host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await entorno.cleanup();
});

beforeEach(async () => {
  await entorno.clearFirestore();
});

const como = (uid: string) =>
  entorno.authenticatedContext(uid).firestore() as unknown as Firestore;

const laMarca = (quien: string, uid: string, mes: string) =>
  doc(como(quien), 'usuarios', uid, 'arcadeMeses', mes);

function marca(extra: Partial<RecordArcade> = {}): Record<string, unknown> {
  return {
    puntos: 120,
    total: 120,
    segundos: 180,
    acertadas: 5,
    intentos: 12,
    fecha: HOY,
    baremo: BAREMO_ACTUAL,
    ...extra,
  };
}

const apuntar = (
  uid: string,
  extra: Partial<RecordArcade> = {},
  { mes = MES, quien = uid } = {}
) => setDoc(laMarca(quien, uid, mes), marca(extra));

describe('la marca de arcade de un mes', () => {
  it('se apunta en el mes de su fecha', async () => {
    await pasa(apuntar('ana'));
  });

  it('con el desglose de las cinco palabras también', async () => {
    await pasa(
      apuntar('ana', {
        palabras: [
          { intentos: 1, acertada: true, segundos: 12.5, multiplicador: 4.5, puntos: 45 },
          { intentos: 3, acertada: true, segundos: 40, multiplicador: 3, puntos: 18 },
        ],
      })
    );
  });

  it('nadie escribe en el mes de otro', async () => {
    await rebota(apuntar('ana', {}, { quien: 'bea' }));
  });

  it('sin sesión tampoco se lee', async () => {
    const fuera = entorno.unauthenticatedContext().firestore() as unknown as Firestore;
    await rebota(setDoc(doc(fuera, 'usuarios', 'ana', 'arcadeMeses', MES), marca()));
  });

  it('la fecha tiene que caer dentro del mes', async () => {
    await rebota(apuntar('ana', { fecha: '2026-03-04' }, { mes: '2026-04' }));
    await rebota(apuntar('ana', { fecha: 'cuando sea' }));
  });

  it('no se puede reservar un mes que no ha llegado', async () => {
    await rebota(apuntar('ana', { fecha: MANANA }, { mes: mesDe(MANANA) }));
  });

  it('el mes tiene que ser un mes', async () => {
    await rebota(apuntar('ana', {}, { mes: 'diciembre' }));
  });

  it('no se puede pasar del techo de una ronda', async () => {
    await pasa(apuntar('ana', { puntos: TOTAL_MAXIMO, total: TOTAL_MAXIMO }));
    await entorno.clearFirestore();
    await rebota(apuntar('ana', { puntos: TOTAL_MAXIMO + 1, total: TOTAL_MAXIMO + 1 }));
    await rebota(apuntar('ana', { puntos: 9999, total: 9999 }));
  });

  it('el total y los puntos tienen que decir lo mismo', async () => {
    await rebota(apuntar('ana', { total: 200 }));
  });

  it('las barras de la ronda tienen que ser creíbles', async () => {
    await rebota(apuntar('ana', { acertadas: 6 }));
    await rebota(apuntar('ana', { intentos: 31 }));
    await rebota(apuntar('ana', { segundos: 0 }));
    await rebota(apuntar('ana', { puntos: -5, total: -5 }));
  });

  it('las del baremo viejo no se apuntan por meses', async () => {
    await rebota(apuntar('ana', { baremo: 1 }));
  });

  it('no caben campos de más', async () => {
    await rebota(setDoc(laMarca('ana', 'ana', MES), { ...marca(), premio: 10 }));
  });

  it('la marca mejora, pero no empeora', async () => {
    await pasa(apuntar('ana', { puntos: 120, total: 120, segundos: 180 }));
    await pasa(apuntar('ana', { puntos: 160, total: 160, segundos: 200 }));
    await rebota(apuntar('ana', { puntos: 90, total: 90, segundos: 60 }));
  });

  it('a igualdad de puntos sólo entra la más rápida', async () => {
    await pasa(apuntar('ana', { puntos: 120, total: 120, segundos: 180 }));
    await pasa(apuntar('ana', { puntos: 120, total: 120, segundos: 100 }));
    await rebota(apuntar('ana', { puntos: 120, total: 120, segundos: 300 }));
  });

  it('no se borra: el premio del mes sale de aquí', async () => {
    await pasa(apuntar('ana'));
    await rebota(deleteDoc(laMarca('ana', 'ana', MES)));
  });

  it('cualquiera con sesión la lee: es el ladder de la liga', async () => {
    await pasa(apuntar('ana'));
    await pasa(getDoc(laMarca('bea', 'ana', MES)));
  });
});
