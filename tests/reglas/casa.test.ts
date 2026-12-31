import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { comprarAccesorio } from '../../src/game/accesorios';
import { comprarMueble, conMueble, MUEBLES, type IdMueble } from '../../src/game/casa';
import {
  adoptar,
  alDia,
  cambioPromocional,
  canjearCodigo,
  hacer,
  hacerAjena,
  jubilar,
  readoptar,
  resucitar,
  type Mascota,
} from '../../src/game/mascotas';
import { asientoDe } from '../../src/game/visitas';

/**
 * La casa contra las reglas de verdad: cada mueble se paga, va en su sitio, y
 * no se pierde ni se cuela ninguno al cambiar de mascota.
 */

const PROYECTO = 'palabra-torneo-casa';
const TORNEO = 'torneo-de-prueba';
const AHORA = Date.now();
const DIA = 86_400_000;
const HOY = new Date(AHORA).toISOString().slice(0, 10);
const AYER = new Date(AHORA - DIA).toISOString().slice(0, 10);
const IDS = Object.keys(MUEBLES) as IdMueble[];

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

/** De las de antes: ni `casa` ni `casaDesbloqueada`. */
const BASE = alDia(
  {
    ...adoptar('gatito', 'Bigotes', AHORA - 40 * DIA, '2026-04-02'),
    medida: AHORA - 3_600_000,
    gastado: 40,
    racha: 20,
    etapa: 2,
    crecimiento: 1.1,
    cerrado: AYER,
    ultimoDia: AYER,
  },
  HOY
);

let entorno: RulesTestEnvironment;

async function sembrar(mascota: object = BASE) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota));
    // Y la de Bea, que es la que va de visita: sin mascota propia y viva no
    // se le toca la de nadie (ver `tengoMascotaEnPie` en firestore.rules).
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(BASE));
  });
}

function suMascota(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

function comprado(m: Mascota, ...ids: IdMueble[]): Mascota {
  return ids.reduce((actual, id) => {
    const compra = comprarMueble(actual, id, 10_000, HOY);
    if (!compra.ok) throw new Error(compra.motivo);
    return compra.mascota;
  }, m);
}

const AMUEBLADA = comprado(BASE, 'fondo_cabana', 'alfombra_persa', 'cama_caja', 'cama_real', 'cuenco_oro', 'adorno_lava');

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await entorno?.cleanup();
});

describe('comprar cada mueble', () => {
  beforeEach(() => sembrar());

  for (const id of IDS) {
    const { precio } = MUEBLES[id];
    it(`${id} se compra pagando ${precio}, y no con uno menos`, async () => {
      const m = comprado(BASE, id);
      await assertFails(setDoc(suMascota(), comoLaApp({ ...m, gastado: m.gastado - 1 })));
      await assertSucceeds(setDoc(suMascota(), comoLaApp(m)));
    });
  }

  it('el segundo se añade al primero', async () => {
    const uno = comprado(BASE, 'cama_caja');
    await sembrar(uno);
    await assertSucceeds(setDoc(suMascota(), comoLaApp(comprado(uno, 'cuenco_lata'))));
  });

  it('gratis no: ni añadido a la lista ni puesto sin comprar', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp({ ...BASE, casaDesbloqueada: ['cama_real'] })));
    await assertFails(setDoc(suMascota(), comoLaApp({ ...BASE, casa: { cama: 'cama_real' } })));
  });

  it('de uno en uno: dos a la vez no pasan, ni pagando los dos', async () => {
    await assertFails(setDoc(suMascota(), comoLaApp(comprado(BASE, 'cama_caja', 'cuenco_lata'))));
  });

  it('un mueble y un accesorio con un solo pago, tampoco', async () => {
    const conRopa = comprarAccesorio(comprado(BASE, 'cama_real'), 'gafas_sol', 999, HOY);
    if (!conRopa.ok) throw new Error(conRopa.motivo);
    await assertFails(setDoc(suMascota(), comoLaApp({ ...conRopa.mascota, gastado: BASE.gastado + MUEBLES.cama_real.precio })));
  });

  it('ni repetido, ni inventado, ni de otra tienda', async () => {
    const m = comprado(BASE, 'cama_caja');
    await sembrar(m);
    for (const falso of ['cama_caja', 'cama_espacial', 'corona', 7, null]) {
      await assertFails(
        setDoc(suMascota(), comoLaApp({ ...m, gastado: m.gastado + 500, casaDesbloqueada: ['cama_caja', falso] }))
      );
    }
  });
});

describe('poner, cambiar y quitar', () => {
  beforeEach(() => sembrar(AMUEBLADA));
  const poner = (casa: unknown) => setDoc(suMascota(), comoLaApp({ ...AMUEBLADA, casa }));

  it('lo comprado se pone y se quita sin pagar', async () => {
    const tiene = AMUEBLADA.casaDesbloqueada!;
    await assertSucceeds(poner(conMueble(AMUEBLADA.casa, 'cama', 'cama_caja', tiene)));
    await assertSucceeds(poner(conMueble(AMUEBLADA.casa, 'adorno', null, tiene)));
    await assertSucceeds(poner({ fondo: null, alfombra: null, cama: null, cuenco: null, adorno: null }));
  });

  it('lo no comprado, no', async () => {
    await assertFails(poner({ ...AMUEBLADA.casa, fondo: 'fondo_palacio' }));
    await assertFails(poner({ ...AMUEBLADA.casa, cama: 'cama_espacial' }));
  });

  it('cada cosa en su ranura, y no hay más ranuras', async () => {
    await assertFails(poner({ ...AMUEBLADA.casa, cama: 'cuenco_oro' }));
    await assertFails(poner({ ...AMUEBLADA.casa, cuenco: 'cama_caja' }));
    await assertFails(poner({ ...AMUEBLADA.casa, techo: 'cama_caja' }));
    await assertFails(poner('cama_caja'));
  });

  it('los comprados ni se quitan ni se cambian por otros', async () => {
    const sin = AMUEBLADA.casaDesbloqueada!.slice(0, -1);
    await assertFails(setDoc(suMascota(), comoLaApp({ ...AMUEBLADA, casaDesbloqueada: sin })));
    await assertFails(setDoc(suMascota(), comoLaApp({ ...AMUEBLADA, casaDesbloqueada: [...sin, 'adorno_vitrina'] })));
    // Ni aprovechando que se paga uno para cambiar otro por el camino.
    await assertFails(
      setDoc(suMascota(), comoLaApp({
        ...AMUEBLADA,
        gastado: AMUEBLADA.gastado + MUEBLES.adorno_bombilla.precio,
        casaDesbloqueada: [...sin, 'adorno_vitrina', 'adorno_bombilla'],
      }))
    );
    const { casaDesbloqueada: _fuera, ...pelada } = AMUEBLADA;
    await assertFails(setDoc(suMascota(), comoLaApp(pelada)));
  });

  it('la de otro, no', async () => {
    await assertFails(setDoc(suMascota('bea'), comoLaApp({ ...AMUEBLADA, casa: {} })));
  });
});

describe('las de antes y las recién adoptadas', () => {
  it('sin los campos de la casa se cuida igual', async () => {
    await sembrar();
    await assertSucceeds(setDoc(suMascota(), comoLaApp(hacer(BASE, 'jugar', AHORA, HOY))));
  });

  it('con la casa puesta, también', async () => {
    await sembrar(AMUEBLADA);
    await assertSucceeds(setDoc(suMascota(), comoLaApp(hacer(AMUEBLADA, 'jugar', AHORA, HOY))));
  });

  it('se adopta con la habitación vacía, sin muebles de regalo', async () => {
    await entorno.clearFirestore();
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
    });
    const cria = adoptar('rana', 'Pepa', AHORA, HOY);
    await assertFails(setDoc(suMascota(), comoLaApp({ ...cria, casaDesbloqueada: ['cama_real'] })));
    await assertFails(setDoc(suMascota(), comoLaApp({ ...cria, casa: { cama: 'cama_real' } })));
    await assertSucceeds(setDoc(suMascota(), comoLaApp(cria)));
  });
});

describe('la casa se conserva pase lo que pase', () => {
  const conCodigo = canjearCodigo(AMUEBLADA, 'POLLA');
  if (!conCodigo.ok) throw new Error(conCodigo.motivo);

  const PUERTAS: [string, Mascota, (m: Mascota) => Mascota][] = [
    ['resucitar', AMUEBLADA, (m) => resucitar(m, AHORA, HOY)],
    ['empezar con otra', AMUEBLADA, (m) => readoptar(m, 'panda', 'Otra', AHORA, HOY)],
    ['jubilar', AMUEBLADA, (m) => jubilar(m, 'perro', 'Otra', AHORA, HOY)],
    ['cambiar por código', conCodigo.mascota, (m) => cambioPromocional(m, 'unicornio', 'Otra', AHORA, HOY)],
  ];

  for (const [nombre, antes, cruzar] of PUERTAS) {
    it(`${nombre}: pasa y la deja igual`, async () => {
      await sembrar(antes);
      await assertSucceeds(setDoc(suMascota(), comoLaApp(cruzar(antes))));
      const queda = (await getDoc(suMascota())).data() as Mascota;
      if (JSON.stringify(queda.casaDesbloqueada) !== JSON.stringify(antes.casaDesbloqueada)) {
        throw new Error('ha perdido muebles');
      }
    });

    it(`${nombre}: ni pierde la casa ni cuela un mueble`, async () => {
      await sembrar(antes);
      const m = cruzar(antes);
      const { casa: _c, casaDesbloqueada: _d, ...pelada } = m;
      await assertFails(setDoc(suMascota(), comoLaApp(pelada)));
      await assertFails(
        setDoc(suMascota(), comoLaApp({ ...m, casaDesbloqueada: [...m.casaDesbloqueada!, 'adorno_vitrina'] }))
      );
      await assertFails(setDoc(suMascota(), comoLaApp({ ...m, casa: { ...m.casa, fondo: 'fondo_palacio' } })));
    });

    it(`${nombre}: sin casa, como siempre`, async () => {
      const { casa: _c, casaDesbloqueada: _d, ...vieja } = antes;
      await sembrar(vieja);
      await assertSucceeds(setDoc(suMascota(), comoLaApp(cruzar(vieja as Mascota))));
    });
  }

  it('canjear el código no toca la casa', async () => {
    await sembrar(AMUEBLADA);
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...conCodigo.mascota, casaDesbloqueada: [...AMUEBLADA.casaDesbloqueada!, 'cama_dosel'] }))
    );
    await assertSucceeds(setDoc(suMascota(), comoLaApp(conCodigo.mascota)));
  });
});

describe('las visitas', () => {
  /** Bea la mima, con el asiento en el libro como hace la app. */
  function visita(cambios: Partial<Mascota> = {}) {
    const db = entorno.authenticatedContext('bea').firestore();
    const suya = hacerAjena(AMUEBLADA, 'jugar', Date.now(), HOY, 'bea');
    const { id, cuando: _, ...asiento } = asientoDe(suya);
    const lote = writeBatch(db);
    const ref = doc(db, 'torneos', TORNEO, 'mascotas', 'ana');
    lote.set(ref, { ...suya, ...cambios });
    lote.set(doc(ref, 'visitas', id), { ...asiento, cuando: serverTimestamp() });
    return lote.commit();
  }

  it('la ven decorada y la cuidan, pero no le mueven un mueble', async () => {
    await sembrar(AMUEBLADA);
    const vista = (await getDoc(suMascota('bea'))).data() as Mascota;
    if (vista.casa?.cama !== 'cama_real') throw new Error('no se ve la casa');
    await assertFails(visita({ casa: { ...AMUEBLADA.casa, cama: null } }));
    await assertFails(visita({ casaDesbloqueada: [] }));
    await assertSucceeds(visita());
  });
});
