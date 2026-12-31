import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds as pasa,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { aLaResidencia, idDeJubilada } from '../../src/game/residencia';
import { AHORA, CARGADA, TORNEO, TORNEO_BASE } from './cargada';

/**
 * La residencia de las jubiladas.
 *
 * Lo que el servidor cierra: que cada cual escriba sólo en la suya, que la
 * jubilada tenga forma de jubilada, que el nombre del documento sea el momento
 * en que se adoptó —de ahí que reintentar no deje gemelas— y que una visita no
 * pueda tocar más que un contador de mimos, de uno en uno. Y que de la
 * residencia no se echa a nadie.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8');
// Con pelotazos de su vida anterior: la residencia los hereda, y así se
// prueba que el contador sube desde donde estaba y no desde cero.
const JUBILADA = aLaResidencia({ ...CARGADA, pelotazos: 7 }, AHORA);
const PELOTAZOS = JUBILADA.pelotazos ?? 0;
const CUAL = idDeJubilada(JUBILADA);

async function rebota(intento: Promise<unknown>) {
  const error = await assertFails(intento);
  assert.doesNotMatch(String(error?.message), /maximum of 1000/, 'rebota por cansancio');
}

let entorno: RulesTestEnvironment;

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'palabra-torneo-residencia',
    firestore: { rules: REGLAS, host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await entorno.cleanup();
});

beforeEach(async () => {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
  });
});

const como = (uid: string) =>
  entorno.authenticatedContext(uid).firestore() as unknown as Firestore;

const suResidencia = (quien: string, duenyo: string, cual = CUAL) =>
  doc(como(quien), 'torneos', TORNEO, 'mascotas', duenyo, 'residencia', cual);

/** La jubilada ya instalada, para probar lo que pasa después. */
async function instalada() {
  await setDoc(suResidencia('ana', 'ana'), JUBILADA as unknown as Record<string, unknown>);
}

describe('mudar una mascota a la residencia', () => {
  it('cada cual escribe en la suya', async () => {
    await pasa(
      setDoc(suResidencia('ana', 'ana'), JUBILADA as unknown as Record<string, unknown>)
    );
  });

  it('nadie mete una jubilada en la residencia de otro', async () => {
    await rebota(
      setDoc(suResidencia('bea', 'ana'), JUBILADA as unknown as Record<string, unknown>)
    );
  });

  it('el nombre del documento es el momento en que se adoptó', async () => {
    await rebota(
      setDoc(
        suResidencia('ana', 'ana', 'tomate'),
        JUBILADA as unknown as Record<string, unknown>
      )
    );
  });

  it('reintentar escribe encima y no deja gemelas', async () => {
    await instalada();
    await pasa(
      setDoc(suResidencia('ana', 'ana'), {
        ...(JUBILADA as unknown as Record<string, unknown>),
        jubilada: AHORA + 1000,
      })
    );
  });

  it('tiene que parecer una mascota', async () => {
    for (const roto of [
      { ...JUBILADA, especie: 'dragon' },
      { ...JUBILADA, nombre: '' },
      { ...JUBILADA, nombre: 'un nombre larguísimo de más' },
      { ...JUBILADA, adoptada: 'ayer' },
      { ...JUBILADA, jubilada: 'hoy' },
      { ...JUBILADA, sorpresa: true },
    ]) {
      await rebota(
        setDoc(suResidencia('ana', 'ana'), roto as unknown as Record<string, unknown>)
      );
    }
  });

  it('la ve toda la liga: para eso se va de visita', async () => {
    await instalada();
    await pasa(getDoc(suResidencia('bea', 'ana')));
    const fuera = entorno.unauthenticatedContext().firestore() as unknown as Firestore;
    await rebota(
      getDoc(doc(fuera, 'torneos', TORNEO, 'mascotas', 'ana', 'residencia', CUAL))
    );
  });
});

describe('las visitas a la residencia', () => {
  beforeEach(instalada);

  it('cualquiera de la liga le tira la pelota o le hace una caricia', async () => {
    await pasa(updateDoc(suResidencia('bea', 'ana'), { pelotazos: PELOTAZOS + 1 }));
    await pasa(updateDoc(suResidencia('bea', 'ana'), { caricias: 1 }));
  });

  it('de uno en uno, y hacia arriba', async () => {
    await rebota(updateDoc(suResidencia('bea', 'ana'), { caricias: 5 }));
    await rebota(updateDoc(suResidencia('bea', 'ana'), { caricias: -1 }));
    await rebota(
      updateDoc(suResidencia('bea', 'ana'), { pelotazos: PELOTAZOS - 1 })
    );
  });

  it('una visita no toca nada más', async () => {
    await rebota(updateDoc(suResidencia('bea', 'ana'), { nombre: 'Otro' }));
    await rebota(updateDoc(suResidencia('bea', 'ana'), { adoptada: AHORA }));
    await rebota(
      updateDoc(suResidencia('bea', 'ana'), { caricias: 1, salud: 10 })
    );
  });

  it('ni dos contadores a la vez', async () => {
    await rebota(
      updateDoc(suResidencia('bea', 'ana'), {
        caricias: 1,
        pelotazos: PELOTAZOS + 1,
      })
    );
  });

  it('quien no es de la liga no entra', async () => {
    const fuera = entorno.authenticatedContext('forastero').firestore() as unknown as Firestore;
    await rebota(
      updateDoc(
        doc(fuera, 'torneos', TORNEO, 'mascotas', 'ana', 'residencia', CUAL),
        { caricias: 1 }
      )
    );
  });

  it('de la residencia no se echa a nadie', async () => {
    await rebota(deleteDoc(suResidencia('ana', 'ana')));
    await rebota(deleteDoc(suResidencia('bea', 'ana')));
  });
});
