import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { adoptar, alDia, ESPECIES, hacer, type Mascota } from '../../src/game/mascotas';
import { sumarDias } from '../../src/game/fecha';
import { NIVEL_DE, POR_NIVEL } from '../../src/game/tiers';

/**
 * Que una mascota de las de antes se pueda seguir cuidando.
 *
 * Las adoptadas antes de que existiera la comida no traen `desde` ni
 * `cerrado`. Las reglas los comparaban contra el documento guardado, y en
 * Firestore leer una clave que no está **no da vacío: da error**, así que la
 * regla entera se caía y esas mascotas no podían guardar ni un cuidado. Desde
 * fuera parecía que la app se había quedado muda.
 *
 * Aquí se prueba contra las reglas de verdad, con la mascota vieja puesta al
 * día por el mismo `alDia` + `hacer` que usa la app.
 */

const PROYECTO = 'palabra-torneo-mascotas';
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
 * Una mascota adoptada con las reglas viejas.
 *
 * Esto es literalmente lo que hay en Firestore de quien adoptó en abril: sin
 * `desde`, sin `comido`, sin `crecimiento`, sin `cerrado` y sin `ayunos`.
 */
const VIEJA = {
  especie: 'panda',
  nombre: 'Tomate',
  adoptada: Date.parse('2026-04-02T10:00:00Z'),
  hambre: 62,
  limpieza: 71,
  felicidad: 80,
  salud: 100,
  peso: 100,
  medida: Date.parse('2026-06-14T21:00:00Z'),
  gastado: 9,
  ultimoDia: '2026-06-14',
  racha: 5,
  etapa: 2,
} as unknown as Mascota;

let entorno: RulesTestEnvironment;

async function sembrar(mascota: unknown = VIEJA) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), mascota as object);
  });
}

function suMascota(uid = 'ana') {
  return doc(
    entorno.authenticatedContext(uid).firestore(),
    'torneos',
    TORNEO,
    'mascotas',
    'ana'
  );
}

/** Lo que la app escribiría al cuidarla: la pone al día y la toca. */
function alCuidarla(cruda: Mascota): Mascota {
  return hacer(alDia(cruda, HOY), 'jugar', AHORA, HOY);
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

describe('una mascota de las de antes', () => {
  it('le faltan de verdad los campos nuevos', () => {
    for (const campo of ['desde', 'comido', 'crecimiento', 'cerrado', 'ayunos']) {
      assert.equal(campo in (VIEJA as object), false, `la prueba no vale: trae ${campo}`);
    }
  });

  it('se deja cuidar: la migración pasa', async () => {
    await sembrar();
    await assertSucceeds(setDoc(suMascota(), alCuidarla(VIEJA)));
  });

  it('y queda guardada con sus campos nuevos', async () => {
    await sembrar();
    const puesta = alCuidarla(VIEJA);
    await setDoc(suMascota(), puesta);
    const leida = (await getDoc(suMascota())).data() as Mascota;
    assert.equal(typeof leida.desde, 'string');
    assert.equal(leida.desde.length, 10);
    assert.equal(typeof leida.cerrado, 'string');
    assert.equal(typeof leida.crecimiento, 'number');
    assert.deepEqual(typeof leida.comido, 'object');
    assert.equal(typeof leida.ayunos, 'number');
    /* No se le quita lo que ya tenía: la etapa 2 vale 1,15 de tamaño. */
    assert.equal(leida.crecimiento, 1.15);
    /* Y la fecha de adopción sale de `adoptada`, no del día de hoy. */
    assert.equal(leida.desde.startsWith('2026-04'), true);
  });

  it('la de otro no se migra sola: sigue siendo suya', async () => {
    await sembrar();
    await assertFails(setDoc(suMascota('bea'), alCuidarla(VIEJA)));
  });

  it('sin sesión, tampoco', async () => {
    await sembrar();
    const fuera = doc(
      entorno.unauthenticatedContext().firestore(),
      'torneos',
      TORNEO,
      'mascotas',
      'ana'
    );
    await assertFails(setDoc(fuera, alCuidarla(VIEJA)));
  });
});

describe('una vez migrada, los cerrojos vuelven a echarse', () => {
  /** La mascota ya puesta al día, como queda tras el primer cuidado. */
  const MIGRADA = alCuidarla(VIEJA);

  it('mover el día de adopción, no', async () => {
    await sembrar(MIGRADA);
    await assertFails(
      setDoc(suMascota(), { ...MIGRADA, desde: '2026-01-01', medida: AHORA + 1000 })
    );
  });

  it('ni hacia delante', async () => {
    await sembrar(MIGRADA);
    await assertFails(
      setDoc(suMascota(), { ...MIGRADA, desde: HOY, medida: AHORA + 1000 })
    );
  });

  it('retroceder el día cerrado, no', async () => {
    await sembrar(MIGRADA);
    await assertFails(
      setDoc(suMascota(), {
        ...MIGRADA,
        cerrado: sumarDias(MIGRADA.cerrado, -3),
        medida: AHORA + 1000,
      })
    );
  });

  it('avanzarlo, sí', async () => {
    await sembrar(MIGRADA);
    await assertSucceeds(
      setDoc(suMascota(), {
        ...MIGRADA,
        cerrado: sumarDias(MIGRADA.cerrado, 1),
        medida: AHORA + 1000,
      })
    );
  });

  it('seguir cuidándola con el mismo `desde`, sí', async () => {
    await sembrar(MIGRADA);
    await assertSucceeds(setDoc(suMascota(), hacer(MIGRADA, 'acariciar', AHORA + 1000, HOY)));
  });

  it('y bajar lo gastado sigue sin colar', async () => {
    await sembrar(MIGRADA);
    await assertFails(
      setDoc(suMascota(), { ...MIGRADA, gastado: 0, medida: AHORA + 1000 })
    );
  });
});

describe('adoptar, por especie', () => {
  const hoy = new Date().toISOString().slice(0, 10);

  /** Ana adopta sin tener ninguna antes. */
  async function adopta(mascota: unknown) {
    await entorno.clearFirestore();
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
    });
    return setDoc(suMascota(), mascota as object);
  }

  /*
    La primera mascota es siempre de nivel 1. Las demás se desbloquean
    jubilando a una adulta, una vez al mes; adoptarlas de salida sería
    saltarse la progresión entera. Ver `tiers.ts`.
  */
  for (const especie of POR_NIVEL[1]) {
    it(`se puede adoptar de salida: ${especie}`, async () => {
      await assertSucceeds(adopta(adoptar(especie, 'Nueva', Date.now(), hoy)));
    });
  }

  for (const especie of ESPECIES.filter((e) => NIVEL_DE[e] > 1)) {
    it(`no se adopta de salida: ${especie}`, async () => {
      await assertFails(adopta(adoptar(especie, 'Nueva', Date.now(), hoy)));
    });
  }

  it('una especie inventada, no', async () => {
    await assertFails(adopta({ ...adoptar('panda', 'Nueva', Date.now(), hoy), especie: 'dragon' }));
  });
});
