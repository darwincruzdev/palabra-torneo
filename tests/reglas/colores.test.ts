import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import type { ColoresMascota } from '../../src/game/colores';
import { adoptar, alDia, hacer, type Mascota } from '../../src/game/mascotas';

/**
 * Los colores de una mascota: se eligen al adoptarla, las de antes se pintan
 * una vez, y luego ya no se cambian. Contra las reglas de verdad.
 */

const PROYECTO = 'palabra-torneo-colores';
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

const NEGRO: ColoresMascota = { principal: '#3A3640', secundario: '#5A5560', ojos: '#E3B52E' };
const AZUL: ColoresMascota = { principal: '#5FB4E8', secundario: '#E8F6FF', ojos: '#141A22' };

/** Una de antes de los colores: como las que ya hay en Firestore. */
const { coloresV: _ronda, ...SIN_COLORES } = adoptar('gatito', 'Bigotes', AHORA - 86400000, '2026-12-18');

let entorno: RulesTestEnvironment;

async function sembrar(mascota?: object) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    if (mascota) await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota));
  });
}

function suMascota(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

/** Lo que escribe la app al cuidarla, con lo que se le añada. */
function cuidada(m: Mascota, extra: object = {}): object {
  return { ...hacer(alDia(m, HOY), 'jugar', AHORA, HOY), ...extra };
}

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await entorno?.cleanup();
});

describe('al adoptar', () => {
  beforeEach(() => sembrar());

  it('se adopta con sus colores', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(adoptar('gatito', 'Hollín', AHORA, HOY, NEGRO))));
  });

  it('y sin ellos también, como siempre', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(adoptar('gatito', 'Hollín', AHORA, HOY))));
  });

  for (const [caso, colores] of [
    ['un hex corto', { ...NEGRO, principal: '#FFF' }],
    ['un nombre de color', { ...NEGRO, ojos: 'azul' }],
    ['letras que no son hex', { ...NEGRO, secundario: '#GG0000' }],
    ['sin almohadilla', { ...NEGRO, principal: '3A3640' }],
    ['un hex largo', { ...NEGRO, principal: '#3A3640FF' }],
    ['un número', { ...NEGRO, principal: 0x3a3640 }],
    ['una zona de menos', { principal: NEGRO.principal, ojos: NEGRO.ojos }],
    ['una zona de más', { ...NEGRO, cola: '#FFFFFF' }],
    ['que no son un mapa', '#3A3640'],
  ] as const) {
    it(`rechaza ${caso}`, async () => {
      await assertFails(
        setDoc(suMascota(), comoLaApp({ ...adoptar('gatito', 'Hollín', AHORA, HOY), colores }))
      );
    });
  }
});

describe('una de antes, sin colores', () => {
  beforeEach(() => sembrar(SIN_COLORES));

  it('se pinta una vez, dejando la ronda 2', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(SIN_COLORES, { colores: NEGRO, coloresV: 2 }))));
  });

  it('sin marcar la ronda, no', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(SIN_COLORES, { colores: NEGRO }))));
  });

  it('y se sigue cuidando sin pintarla', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(SIN_COLORES))));
  });

  it('con un hex malo, no', async () => {
    await assertFails(
      setDoc(suMascota(), comoLaApp(cuidada(SIN_COLORES, { colores: { ...NEGRO, ojos: '#12345' }, coloresV: 2 })))
    );
  });

  it('la de otro no la pinta nadie más', async () => {
    await assertFails(setDoc(suMascota('bea'), comoLaApp(cuidada(SIN_COLORES, { colores: NEGRO, coloresV: 2 }))));
  });
});

for (const [caso, PRIMERA] of [
  ['sin ronda', { ...SIN_COLORES, colores: NEGRO }],
  ['con coloresV 1', { ...SIN_COLORES, colores: NEGRO, coloresV: 1 }],
] as const) {
  describe(`pintada en la primera ronda (${caso})`, () => {
    beforeEach(() => sembrar(PRIMERA));

    it('se cuida igual, con los mismos colores', async () => {
      await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(PRIMERA))));
    });

    it('se repinta una vez más con coloresV 2', async () => {
      await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(PRIMERA, { colores: AZUL, coloresV: 2 }))));
    });

    it('sin subir la ronda, no se cambian', async () => {
      await assertFails(setDoc(suMascota(), comoLaApp(cuidada(PRIMERA, { colores: AZUL }))));
    });

    it('ni se quitan', async () => {
      const { colores: _, ...sin } = cuidada(PRIMERA) as Mascota;
      await assertFails(setDoc(suMascota(), comoLaApp(sin)));
    });
  });
}

describe('fijada en la ronda 2', () => {
  const FIJADA = { ...SIN_COLORES, colores: NEGRO, coloresV: 2 };
  beforeEach(() => sembrar(FIJADA));

  it('se cuida igual, con los mismos colores', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(FIJADA))));
  });

  it('no se cambian', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { colores: AZUL }))));
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { colores: AZUL, coloresV: 2 }))));
  });

  it('ni una sola zona', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { colores: { ...NEGRO, ojos: '#3C8DDB' } }))));
  });

  it('ni se quitan', async () => {
    const { colores: _, ...sin } = cuidada(FIJADA) as Mascota;
    await assertFails(setDoc(suMascota(), comoLaApp(sin)));
  });

  it('ni se baja ni se quita la ronda', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { coloresV: 1 }))));
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { colores: AZUL, coloresV: 1 }))));
    const { coloresV: _, ...sin } = cuidada(FIJADA) as Mascota;
    await assertFails(setDoc(suMascota(), comoLaApp(sin)));
  });

  it('ni una ronda inventada', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(FIJADA, { colores: AZUL, coloresV: 3 }))));
  });

  it('pero al adoptar otra (borrar y volver a adoptar) se eligen de nuevo', async () => {
    await assertSucceeds(deleteDoc(suMascota()));
    await assertSucceeds(setDoc(suMascota(), comoLaApp(adoptar('rana', 'Pepa', AHORA, HOY, AZUL))));
  });
});

describe('recién adoptada', () => {
  const NUEVA = adoptar('gatito', 'Hollín', AHORA, HOY, NEGRO);
  beforeEach(() => sembrar(NUEVA));

  it('nace en la ronda 2 y ya fijada', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(cuidada(NUEVA))));
    await assertFails(setDoc(suMascota(), comoLaApp(cuidada(NUEVA, { colores: AZUL, coloresV: 2 }))));
  });
});
