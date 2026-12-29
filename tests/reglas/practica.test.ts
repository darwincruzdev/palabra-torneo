import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds as pasa,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { fechaJuego, sumarDias } from '../../src/game/fecha';
import { comidaDePractica } from '../../src/game/practica';

/**
 * El cobro de La diaria: fecha del servidor y escritura única.
 *
 * Igual que el resultado de un torneo, la comida no se cree: sale de la
 * partida `libre_{fecha}` y sólo se puede apuntar una vez.
 */

const REGLAS = readFileSync('firestore.rules', 'utf8');
const HOY = fechaJuego();
const AYER = sumarDias(HOY, -1);
const MANANA = sumarDias(HOY, 1);
const PALABRAS = ['coral', 'limon', 'bruma', 'pleno', 'sauce', 'tarde'];

async function rebota(intento: Promise<unknown>) {
  const error = await assertFails(intento);
  assert.doesNotMatch(String(error?.message), /maximum of 1000/, 'rebota por cansancio');
}

let entorno: RulesTestEnvironment;

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'palabra-torneo-practica',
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

const laPartida = (uid: string, fecha: string) =>
  doc(como(uid), 'usuarios', uid, 'partidas', `libre_${fecha}`);

const elCobro = (uid: string, fecha: string) =>
  doc(como(uid), 'usuarios', uid, 'practica', fecha);

function guardar(uid: string, cuantos: number, { fecha = HOY, gana = true } = {}) {
  return setDoc(laPartida(uid, fecha), {
    intentos: PALABRAS.slice(0, cuantos),
    estado: gana ? 'ganada' : cuantos === 6 ? 'perdida' : 'jugando',
    actualizada: serverTimestamp(),
  });
}

function cobro(
  uid: string,
  intentos: number,
  acertada: boolean,
  extra: Record<string, unknown> = {},
  fecha = HOY
) {
  return setDoc(elCobro(uid, fecha), {
    intentos,
    acertada,
    comida: comidaDePractica(intentos, acertada),
    cobrado: serverTimestamp(),
    ...extra,
  });
}

describe('el cobro de La diaria', () => {
  it('se cobra una vez, con la comida que toca', async () => {
    await pasa(guardar('ana', 1));
    await pasa(cobro('ana', 1, true));
  });

  it('la tabla entera: 5, 4, 3, 2, 1 y 0', async () => {
    for (const intentos of [1, 2, 3, 4, 5, 6]) {
      await entorno.clearFirestore();
      await pasa(guardar('ana', intentos));
      await pasa(cobro('ana', intentos, true));
    }
  });

  it('fallar deja el cobro a cero, y también es único', async () => {
    await pasa(guardar('ana', 6, { gana: false }));
    await pasa(cobro('ana', 6, false));
    await rebota(cobro('ana', 6, false));
  });

  it('no se puede cobrar dos veces el mismo día', async () => {
    await pasa(guardar('ana', 2));
    await pasa(cobro('ana', 2, true));
    await rebota(cobro('ana', 2, true));
    await rebota(
      updateDoc(elCobro('ana', HOY), {
        intentos: 1,
        acertada: true,
        comida: 5,
        cobrado: serverTimestamp(),
      })
    );
  });

  it('una diaria jugada antes, subida de golpe al reabrir, sí se cobra', async () => {
    // El caso de producción: la partida sólo estaba en el móvil. Al abrir,
    // se escribe terminada y entonces el cobro pasa. El segundo rebota.
    await pasa(guardar('ana', 3));
    await pasa(cobro('ana', 3, true));
    await rebota(cobro('ana', 3, true));
    await rebota(cobro('ana', 1, true, { comida: 5, intentos: 1 }));
  });

  it('sin partida terminada no hay cobro', async () => {
    await rebota(cobro('ana', 1, true));
    await pasa(guardar('ana', 1, { gana: true }).then(() => {}));
    // Un intento a medias no cierra la partida.
    await entorno.clearFirestore();
    await pasa(
      setDoc(laPartida('ana', HOY), {
        intentos: ['coral'],
        estado: 'jugando',
        actualizada: serverTimestamp(),
      })
    );
    await rebota(cobro('ana', 1, true));
  });

  it('la comida tiene que cuadrar con los intentos', async () => {
    await pasa(guardar('ana', 3));
    await rebota(cobro('ana', 3, true, { comida: 5 }));
    await rebota(cobro('ana', 1, true));
  });

  it('la fecha es la del servidor, no la de mañana', async () => {
    await pasa(guardar('ana', 1));
    await rebota(cobro('ana', 1, true, {}, MANANA));
    await rebota(cobro('ana', 1, true, {}, AYER));
  });

  it('el sello de cobro tiene que ser la hora del servidor', async () => {
    await pasa(guardar('ana', 1));
    await rebota(cobro('ana', 1, true, { cobrado: new Date() }));
  });

  it('nadie cobra en la cuenta de otro', async () => {
    await pasa(guardar('ana', 1));
    await rebota(
      setDoc(doc(como('bea'), 'usuarios', 'ana', 'practica', HOY), {
        intentos: 1,
        acertada: true,
        comida: 5,
        cobrado: serverTimestamp(),
      })
    );
  });
});
