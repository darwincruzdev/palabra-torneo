import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds as pasa,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, type Firestore } from 'firebase/firestore';

/**
 * La temporada apuntada en el documento de cada uno.
 *
 * Es una caché de avisos, no la verdad de nada: si alguien se la borra, lo
 * único que consigue es que le vuelvan a salir los pop-ups de lo que ya tenía.
 * Aquí se cierra sólo la forma, para que no se convierta en un cajón donde
 * meter cualquier cosa.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8');

async function rebota(intento: Promise<unknown>) {
  const error = await assertFails(intento);
  assert.doesNotMatch(String(error?.message), /maximum of 1000/, 'rebota por cansancio');
}

let entorno: RulesTestEnvironment;

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'palabra-torneo-temporada',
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

const suDocumento = (quien: string, uid: string) => doc(como(quien), 'usuarios', uid);

describe('la temporada de los avisos', () => {
  it('se guarda junto a las copas avisadas', async () => {
    await pasa(
      setDoc(suDocumento('ana', 'ana'), { rangosAvisados: 7, temporadaAvisada: '2026' })
    );
    await pasa(
      setDoc(
        suDocumento('ana', 'ana'),
        { rangosAvisados: 0, temporadaAvisada: '2027' },
        { merge: true }
      )
    );
  });

  it('es un año de cuatro cifras y no cualquier cosa', async () => {
    for (const temporadaAvisada of ['26', '2026-01', 'siempre', 2026, true, '20267']) {
      await rebota(setDoc(suDocumento('ana', 'ana'), { temporadaAvisada }));
    }
  });

  it('un documento sin ella sigue valiendo: es lo que hay de antes', async () => {
    await pasa(setDoc(suDocumento('ana', 'ana'), { rangosAvisados: 3 }));
  });

  it('nadie la escribe en el documento de otro', async () => {
    await rebota(setDoc(suDocumento('bea', 'ana'), { temporadaAvisada: '2027' }));
  });
});

/**
 * Los años de campeón de los que ya se avisó.
 *
 * Van aparte de la marca de las copas porque el título de campeón no sale de un
 * número que crece, sino de haber ganado un año, y no caduca con la temporada.
 */
describe('los campeonatos avisados', () => {
  it('son una lista de años', async () => {
    await pasa(setDoc(suDocumento('ana', 'ana'), { campeonatosAvisados: [] }));
    await pasa(setDoc(suDocumento('ana', 'ana'), { campeonatosAvisados: ['2026', '2027'] }));
  });

  it('no son cualquier cosa', async () => {
    for (const campeonatosAvisados of ['2026', 2026, true, { '2026': true }]) {
      await rebota(setDoc(suDocumento('ana', 'ana'), { campeonatosAvisados }));
    }
  });

  it('nadie los escribe en el documento de otro', async () => {
    await rebota(setDoc(suDocumento('bea', 'ana'), { campeonatosAvisados: ['2026'] }));
  });
});
