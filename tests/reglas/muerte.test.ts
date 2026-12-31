import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { doc, setDoc } from 'firebase/firestore';
import {
  COSTE_READOPTAR,
  COSTE_RESUCITAR,
  adoptar,
  alDia,
  readoptar,
  resucitar,
  type Mascota,
} from '../../src/game/mascotas';

/**
 * La otra puerta de las reglas: la que se abre cuando se ha muerto.
 *
 * Que esté muerta de verdad no se puede comprobar en una regla —hay que
 * integrar las barras hora a hora desde `medida`—, así que lo único que se
 * cierra aquí es el precio y el estropicio: se paga, se vuelve a cachorro y se
 * pierde el armario. Esto comprueba justo eso, contra las reglas de verdad.
 */

const PROYECTO = 'palabra-torneo-muerte';
const TORNEO = 'torneo-de-prueba';
const HOY = '2026-06-15';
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

/**
 * Un cadáver con historia: crecida, con la etapa alta y con el armario lleno.
 *
 * Es lo que hace la prueba interesante. Todo eso es lo que tiene que
 * desaparecer al volver a empezar, y lo que `etapaSoloSube` y
 * `compradoSeQueda` impedirían tocar por la puerta de cada día.
 */
const COLORES_VIEJOS = { principal: '#2B2B2B', secundario: '#F5F0E6', ojos: '#3C8DDB' };
const COLORES_NUEVOS = { principal: '#4EA854', secundario: '#D7F2B8', ojos: '#F2C94C' };

const MUERTA: Mascota = {
  ...adoptar('panda', 'Tomate', Date.parse('2026-04-02T10:00:00Z'), '2026-04-02', COLORES_VIEJOS),
  hambre: 0,
  limpieza: 0,
  felicidad: 0,
  salud: 0,
  peso: 75,
  medida: Date.parse('2026-06-10T12:00:00Z'),
  gastado: 40,
  racha: 12,
  etapa: 3,
  crecimiento: 1.3,
  cerrado: '2026-06-14',
  ayunos: 4,
  ayunosTotales: 2,
  desbloqueados: ['gafas_sol', 'gorro_navidad', 'panuelo_rojo', 'alas_angel'],
  accesorios: {
    ojos: 'gafas_sol',
    cabeza: 'gorro_navidad',
    cuello: 'panuelo_rojo',
    espalda: 'alas_angel',
  },
};

let entorno: RulesTestEnvironment;

async function sembrar(mascota: Mascota = MUERTA) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota as object));
  });
}

function suMascota(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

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
  await entorno?.cleanup();
});

describe('resucitarla', () => {
  it('pasa: paga, vuelve a cachorro y se queda sin armario', async () => {
    await sembrar();
    const viva = resucitar(alDia(MUERTA, HOY), AHORA, HOY);
    /* La prueba no vale si no es de verdad un reinicio pagado. */
    assert.equal(viva.gastado, MUERTA.gastado + COSTE_RESUCITAR);
    assert.equal(viva.etapa, 0);
    assert.equal(viva.crecimiento, 0.6);
    assert.deepEqual(viva.desbloqueados, []);
    assert.deepEqual(viva.accesorios, {});
    /* Y sigue siendo ella. */
    assert.equal(viva.especie, MUERTA.especie);
    assert.equal(viva.nombre, MUERTA.nombre);

    await assertSucceeds(setDoc(suMascota(), comoLaApp(viva)));
  });

  it('sin pagar, no', async () => {
    await sembrar();
    const gratis = { ...resucitar(alDia(MUERTA, HOY), AHORA, HOY), gastado: MUERTA.gastado };
    await assertFails(setDoc(suMascota(), comoLaApp(gratis)));
  });

  it('pagando de menos, tampoco', async () => {
    await sembrar();
    const barata = {
      ...resucitar(alDia(MUERTA, HOY), AHORA, HOY),
      gastado: MUERTA.gastado + COSTE_RESUCITAR - 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(barata)));
  });

  it('cambiando de especie sin cambiar la fecha de adopción, no', async () => {
    await sembrar();
    /* Resucitar cuesta más que empezar de nuevo, así que sin este cerrojo la
       rama barata se tragaría también las resurrecciones y los quince no
       valdrían nada. Lo que las separa es `adoptada`: la que vuelve es la de
       siempre y conserva su fecha; la otra es nueva y la estrena. */
    const otra = { ...resucitar(alDia(MUERTA, HOY), AHORA, HOY), especie: 'rana' as const };
    await assertFails(setDoc(suMascota(), comoLaApp(otra)));
  });

  it('resucitarla sin perder la etapa, no', async () => {
    await sembrar();
    const tramposa = { ...resucitar(alDia(MUERTA, HOY), AHORA, HOY), etapa: 3 };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('ni quedándose los accesorios', async () => {
    await sembrar();
    const tramposa = {
      ...resucitar(alDia(MUERTA, HOY), AHORA, HOY),
      desbloqueados: MUERTA.desbloqueados,
      accesorios: MUERTA.accesorios,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('ni moviendo el día desde el que cobra comida', async () => {
    await sembrar();
    const tramposa = { ...resucitar(alDia(MUERTA, HOY), AHORA, HOY), desde: '2026-01-01' };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('resucitar conserva los colores y no deja cambiarlos ni bajar coloresV', async () => {
    await sembrar();
    const viva = resucitar(alDia(MUERTA, HOY), AHORA, HOY);
    assert.deepEqual(viva.colores, COLORES_VIEJOS);
    assert.equal(viva.coloresV, 2);
    await assertFails(setDoc(suMascota(), comoLaApp({ ...viva, colores: COLORES_NUEVOS })));
    await assertFails(setDoc(suMascota(), comoLaApp({ ...viva, coloresV: 1 })));
  });

  it('y la de otro no se resucita sola', async () => {
    await sembrar();
    await assertFails(setDoc(suMascota('bea'), comoLaApp(resucitar(alDia(MUERTA, HOY), AHORA, HOY))));
  });
});

describe('empezar con otra', () => {
  it('pasa: se paga, cambia de especie y de colores y limpia las 4 ranuras', async () => {
    await sembrar();
    const nueva = readoptar(alDia(MUERTA, HOY), 'rana', 'Croqueta', AHORA, HOY, COLORES_NUEVOS);
    assert.equal(nueva.gastado, MUERTA.gastado + COSTE_READOPTAR);
    assert.equal(nueva.especie, 'rana');
    assert.equal(nueva.nombre, 'Croqueta');
    assert.deepEqual(nueva.colores, COLORES_NUEVOS);
    assert.equal(nueva.coloresV, 2);
    assert.deepEqual(nueva.desbloqueados, []);
    assert.deepEqual(nueva.accesorios, {});
    assert.equal(nueva.etapa, 0);
    /* Lo que no cambia: de ahí cuelga la despensa de la liga. */
    assert.equal(nueva.desde, MUERTA.desde);

    await assertSucceeds(setDoc(suMascota(), comoLaApp(nueva)));
  });

  it('re-adoptar con colores exige coloresV == 2 (fijados al adoptar)', async () => {
    await sembrar();
    const tramposa = {
      ...readoptar(alDia(MUERTA, HOY), 'rana', 'Croqueta', AHORA, HOY, COLORES_NUEVOS),
      coloresV: 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('sin pagar, no', async () => {
    await sembrar();
    const gratis = {
      ...readoptar(alDia(MUERTA, HOY), 'rana', 'Croqueta', AHORA, HOY),
      gastado: MUERTA.gastado,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(gratis)));
  });

  it('y moviendo `desde` para cobrar comida vieja, tampoco', async () => {
    await sembrar();
    const tramposa = {
      ...readoptar(alDia(MUERTA, HOY), 'rana', 'Croqueta', AHORA, HOY),
      desde: '2026-01-01',
    };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('una visita no puede cambiarle la especie', async () => {
    await sembrar();
    await assertFails(
      setDoc(suMascota('bea'), comoLaApp(readoptar(alDia(MUERTA, HOY), 'rana', 'Croqueta', AHORA, HOY)))
    );
  });
});

describe('el campo de los ayunos totales', () => {
  it('se guarda', async () => {
    await sembrar();
    const viva = resucitar(alDia(MUERTA, HOY), AHORA, HOY);
    assert.equal(viva.ayunosTotales, 0);
    await assertSucceeds(setDoc(suMascota(), comoLaApp(viva)));
  });

  it('pero no vale cualquier cosa', async () => {
    await sembrar();
    const rota = { ...resucitar(alDia(MUERTA, HOY), AHORA, HOY), ayunosTotales: -1 };
    await assertFails(setDoc(suMascota(), comoLaApp(rota as Mascota)));
  });
});
