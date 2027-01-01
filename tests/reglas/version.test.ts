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
import { VERSION_CLIENTE } from '../../src/game/constantes';
import { adoptar, alDia, hacer, type Mascota } from '../../src/game/mascotas';
import { comprarAccesorio } from '../../src/game/accesorios';

/**
 * La puerta de la versión: quien gasta comida viene con el programa al día.
 *
 * La despensa se calcula en el cliente —el servidor no puede saber cuánta
 * comida tiene nadie sin recorrerle el historial entero—, así que una pestaña
 * abierta desde antes de un arreglo sigue creyéndose su saldo viejo y compra
 * con comida que ya no existe. Esto es lo que lo corta.
 *
 * Lo que **no** se le pide versión: cuidarla. Bañar, jugar o acariciar no
 * cuestan comida, y un aparato que no puede actualizarse tiene que poder
 * seguir cuidando a su bicho.
 */

/**
 * El suelo que exigen las reglas, leído de las reglas.
 *
 * No es lo mismo que `VERSION_CLIENTE`: esa sube en cada despliegue de la web,
 * para que las pestañas abiertas se recarguen, y el suelo sólo sube cuando hay
 * que dejar fuera a los clientes viejos. Leerlo de aquí evita que la prueba dé
 * por hecho que van juntos.
 */
const SUELO = (() => {
  const encontrado = readFileSync('firestore.rules', 'utf8').match(
    /function versionMinima\(\) \{\s*return (\d+);/
  );
  if (!encontrado) throw new Error('no encuentro versionMinima() en firestore.rules');
  return Number(encontrado[1]);
})();

const PROYECTO = 'palabra-torneo-version';
const TORNEO = 'torneo-de-prueba';
const HOY = '2026-12-19';
const AHORA = Date.parse(`${HOY}T12:00:00Z`);

const TORNEO_BASE = {
  id: TORNEO,
  nombre: 'Los de prueba',
  codigo: 'ABC123',
  semilla: 'semilla-de-prueba',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: { ana: { nombre: 'Ana', avatar: 0 }, bea: { nombre: 'Bea', avatar: 1 } },
  fechaInicio: '2026-01-01',
  creado: 1767225600000,
};

/** Con comida de sobra apuntada y un día cerrado, lista para gastar. */
const BASE: Mascota = alDia(
  {
    ...adoptar('gatito', 'Bigotes', AHORA - 40 * 86400000, '2026-11-09'),
    medida: AHORA - 3600_000,
    gastado: 10,
    racha: 20,
    etapa: 2,
    crecimiento: 1.1,
    cerrado: '2026-12-18',
    ultimoDia: '2026-12-18',
  },
  HOY
);

let entorno: RulesTestEnvironment;

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await entorno.cleanup();
});

/** Siembra la liga y la mascota. Con `sinOta`, Ana queda exenta. */
async function sembrar(sinOta: string[] = []) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'torneos', TORNEO), { ...TORNEO_BASE, ...(sinOta.length ? { sinOta } : {}) });
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), {
      ...BASE,
      cliente: VERSION_CLIENTE,
    });
  });
}

const suMascota = () =>
  doc(
    entorno.authenticatedContext('ana').firestore() as unknown as Firestore,
    'torneos',
    TORNEO,
    'mascotas',
    'ana'
  );

/**
 * Rebota.
 *
 * Aquí no se mira el motivo, a diferencia de otras pruebas de reglas. Cuando
 * la puerta dice que no, Firestore sigue probando las demás ramas que encajan
 * —la de crear, la de la visita— y ésas sí se dejan el presupuesto de
 * expresiones por el camino, así que el emulador acaba diciendo que se cansó.
 * Da igual: lo que importa es que la escritura no entra, y que la legítima,
 * la de aquí al lado, sí entra sin cansar a nadie.
 */
async function rebota(intento: Promise<unknown>) {
  await assertFails(intento);
}

/** Lo que escribe el programa al darle de comer: gasta comida. */
function comiendo(firma: number | undefined) {
  const despues = hacer(alDia(BASE, HOY), 'alimentar', AHORA, HOY, { alimento: 'manzana' });
  return firma === undefined ? despues : { ...despues, cliente: firma };
}

/** Comprar también gasta. */
function comprando(firma: number | undefined) {
  const compra = comprarAccesorio(alDia(BASE, HOY), 'pajarita', 1000, HOY);
  if (!compra.ok) throw new Error(`la compra de prueba no sale: ${compra.motivo}`);
  return firma === undefined ? compra.mascota : { ...compra.mascota, cliente: firma };
}

/** Bañarla no cuesta nada. */
function banando(firma: number | undefined) {
  const despues = hacer(alDia(BASE, HOY), 'banar', AHORA, HOY);
  return firma === undefined ? despues : { ...despues, cliente: firma };
}

describe('gastar comida pide el programa al día', () => {
  beforeEach(() => sembrar());

  it('con la versión de ahora, se come y se compra', async () => {
    await pasa(setDoc(suMascota(), comiendo(VERSION_CLIENTE)));
    await sembrar();
    await pasa(setDoc(suMascota(), comprando(VERSION_CLIENTE)));
  });

  it('una versión más nueva también vale: el que va por delante no molesta', async () => {
    await pasa(setDoc(suMascota(), comiendo(VERSION_CLIENTE + 100)));
  });

  it('sin firma, no', async () => {
    await rebota(setDoc(suMascota(), comiendo(undefined)));
    await rebota(setDoc(suMascota(), comprando(undefined)));
  });

  it('con una firma vieja, tampoco', async () => {
    await rebota(setDoc(suMascota(), comiendo(SUELO - 1)));
    await rebota(setDoc(suMascota(), comiendo(1)));
  });

  it('la web va por delante del suelo, y el suelo es el que manda', () => {
    assert.ok(
      VERSION_CLIENTE >= SUELO,
      `la web firma ${VERSION_CLIENTE} y las reglas piden ${SUELO}: nadie podría comprar`
    );
  });

  it('justo en el suelo, se pasa', async () => {
    await pasa(setDoc(suMascota(), comiendo(SUELO)));
  });

  it('ni con una firma que no es un número', async () => {
    await rebota(
      setDoc(suMascota(), { ...comiendo(undefined), cliente: 'la última, lo juro' })
    );
    await rebota(setDoc(suMascota(), { ...comiendo(undefined), cliente: true }));
  });
});

describe('lo que no cuesta comida no pide nada', () => {
  beforeEach(() => sembrar());

  it('bañarla pasa sin firma: un aparato viejo sigue cuidando a su bicho', async () => {
    await pasa(setDoc(suMascota(), banando(undefined)));
  });

  it('y con firma vieja, igual', async () => {
    await pasa(setDoc(suMascota(), banando(1)));
  });
});

describe('los aparatos que no se actualizan solos', () => {
  it('con `sinOta` en la liga, se come sin firma', async () => {
    await sembrar(['ana']);
    await pasa(setDoc(suMascota(), comiendo(undefined)));
  });

  it('la exención es de quien es: a otro no le vale', async () => {
    await sembrar(['bea']);
    await rebota(setDoc(suMascota(), comiendo(undefined)));
  });

  it('nadie se apunta solo a la lista', async () => {
    await sembrar();
    const db = entorno.authenticatedContext('ana').firestore() as unknown as Firestore;
    // Ni el dueño de la liga: `fundar()` no deja ese campo.
    await rebota(
      setDoc(doc(db, 'torneos', TORNEO), { ...TORNEO_BASE, sinOta: ['ana'] })
    );
  });

  it('ni se cuela en la mascota, donde nadie la mira', async () => {
    await sembrar();
    await rebota(
      setDoc(suMascota(), { ...comiendo(undefined), sinOta: true })
    );
  });
});
