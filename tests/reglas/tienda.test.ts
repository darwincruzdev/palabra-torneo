import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ACCESORIOS, comprarAccesorio, type IdAccesorio } from '../../src/game/accesorios';
import { adoptar, alDia, donar, hacer, hacerAjena, type Mascota } from '../../src/game/mascotas';
import { asientoDe } from '../../src/game/visitas';
import { comoLaApp } from './cargada';

/**
 * La tienda ampliada contra las reglas de verdad: dieciocho ids, cuatro
 * ranuras, y cada uno a su precio. Ni se compra sin pagar, ni se lleva lo que
 * no se ha comprado, ni lo que no existe.
 */

const PROYECTO = 'palabra-torneo-tienda';
const TORNEO = 'torneo-de-prueba';
const HOY = '2026-12-19';
const AHORA = Date.parse(`${HOY}T12:00:00Z`);
const IDS = Object.keys(ACCESORIOS) as IdAccesorio[];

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

const BASE = comoLaApp(adoptar('gatito', 'Bigotes', AHORA - 86400000, '2026-12-18'));

let entorno: RulesTestEnvironment;

async function sembrar(mascota: object = BASE) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota));
  });
}

function suMascota(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

/** Lo que escribe la app al comprar, con lo que se le cambie encima. */
function comprada(m: Mascota, id: IdAccesorio, cambios: Partial<Mascota> = {}): Mascota {
  const compra = comprarAccesorio(alDia(m, HOY), id, 1000, HOY);
  if (!compra.ok) throw new Error(compra.motivo);
  return { ...compra.mascota, ...cambios };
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

describe('comprar cada cosmético', () => {
  beforeEach(() => sembrar());

  for (const id of IDS) {
    const { precio, ranura } = ACCESORIOS[id];
    it(`${id} (${ranura}) se compra pagando ${precio}`, async () => {
      await assertSucceeds(setDoc(suMascota(), comoLaApp(comprada(BASE, id))));
    });
    it(`${id} con un punto menos, no`, async () => {
      const m = comprada(BASE, id);
      await assertFails(setDoc(suMascota(), comoLaApp({ ...m, gastado: m.gastado - 1 })));
    });
  }

  it('de uno en uno: dos a la vez no pasan, ni pagando los dos', async () => {
    const dos = comprada(comprada(BASE, 'capa_roja'), 'cadena_oro');
    await assertFails(setDoc(suMascota(), comoLaApp(dos)));
  });

  it('ni uno repetido para cobrarlo otra vez', async () => {
    const m = comprada(BASE, 'pajarita');
    await sembrar(m);
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...m, desbloqueados: [...m.desbloqueados!, 'pajarita'], gastado: m.gastado + ACCESORIOS.pajarita.precio }))
    );
  });
});

describe('lo que no existe o no va ahí', () => {
  beforeEach(() => sembrar());

  it('un id inventado no se compra, aunque se pague', async () => {
    const m = comprada(BASE, 'corona');
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...m, desbloqueados: [...m.desbloqueados!, 'corona_diamantes'] }))
    );
  });

  it('ni se lleva puesto', async () => {
    const m = comprada(BASE, 'corona');
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, cabeza: 'corona_diamantes' } }))
    );
  });

  it('cada cosa en su ranura: la capa no va al cuello, ni la pajarita a la espalda', async () => {
    const m = comprada(comprada(BASE, 'capa_roja'), 'pajarita');
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, cuello: 'capa_roja', espalda: null } }))
    );
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, cuello: null, espalda: 'pajarita' } }))
    );
  });

  it('no hay más ranuras que las cuatro', async () => {
    const m = comprada(BASE, 'panuelo_rojo');
    await assertFails(setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, cola: 'panuelo_rojo' } })));
  });

  it('no se pone lo que no se ha comprado', async () => {
    const m = comprada(BASE, 'gafas_sol');
    await assertFails(setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, espalda: 'aura_dorada' } })));
    await assertFails(setDoc(suMascota(), comoLaApp({ ...m, accesorios: { ...m.accesorios, cuello: 'cadena_oro' } })));
  });
});

describe('las cuatro ranuras, cada una a lo suyo', () => {
  const VESTIDA = ['gorra_atras', 'monoculo', 'bufanda_rayas', 'alas_angel'].reduce(
    (m, id) => comprada(m, id as IdAccesorio),
    BASE
  );
  beforeEach(() => sembrar(VESTIDA));

  it('con todo puesto se sigue cuidando', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(hacer(alDia(VESTIDA, HOY), 'jugar', AHORA, HOY))));
  });

  it('se quita lo de la espalda sin tocar lo demás', async () => {
    const sin = { ...alDia(VESTIDA, HOY), accesorios: { ...VESTIDA.accesorios, espalda: null } };
    await assertSucceeds(setDoc(suMascota(), comoLaApp(sin)));
  });

  it('lo comprado no se devuelve', async () => {
    await assertFails(
      setDoc(suMascota(), comoLaApp({ ...alDia(VESTIDA, HOY), desbloqueados: ['gorra_atras'], accesorios: {} }))
    );
  });

  it('una visita no le cambia la ropa', async () => {
    const otra = { ...VESTIDA, accesorios: { ...VESTIDA.accesorios, espalda: null } };
    await assertFails(setDoc(suMascota('bea'), comoLaApp(otra)));
  });
});

describe('las de antes, con sólo cabeza y ojos', () => {
  const VIEJA = {
    ...comprada(comprada(BASE, 'gorro_navidad'), 'gafas_sol'),
    accesorios: { cabeza: 'gorro_navidad', ojos: 'gafas_sol' },
  };
  beforeEach(() => sembrar(VIEJA));

  it('se siguen cuidando tal cual', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(hacer(alDia(VIEJA as Mascota, HOY), 'jugar', AHORA, HOY))));
  });

  it('y compran lo nuevo, que les completa las ranuras', async () => {
    await assertSucceeds(setDoc(suMascota(), comoLaApp(comprada(VIEJA as Mascota, 'capa_roja'))));
  });
});

describe('las visitas, con las dos mascotas vestidas del todo', () => {
  // Con la hora de verdad: la regla de visitas no deja adelantar el reloj.
  const hoy = new Date().toISOString().slice(0, 10);
  const hace2h = Date.now() - 2 * 3600_000;
  const vestida = (especie: Mascota['especie'], nombre: string, accesorios: Mascota['accesorios']) => ({
    ...adoptar(especie, nombre, hace2h, hoy),
    hambre: 50, limpieza: 50, felicidad: 50, salud: 80, medida: hace2h,
    gastado: 500, desbloqueados: [...IDS], accesorios,
  });
  const SUYA = vestida('zorro', 'Nube', { cabeza: 'corona', ojos: 'monoculo', cuello: 'cadena_oro', espalda: 'aura_dorada' });
  const MIA = vestida('ninfa', 'Mia', { cabeza: 'casco_vikingo', ojos: 'gafas_3d', cuello: 'pajarita', espalda: 'alas_angel' });

  beforeEach(async () => {
    await sembrar(SUYA);
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(MIA));
    });
  });

  /** Lo que escribe la app cuando Bea cuida la de Ana. */
  function visitar(accion: 'alimentar' | 'jugar', cambio: (m: Mascota) => Mascota = (m) => m) {
    const db = entorno.authenticatedContext('bea').firestore();
    const alimento = accion === 'alimentar' ? ('manzana' as const) : undefined;
    const despues = hacerAjena(SUYA as Mascota, accion, Date.now(), hoy, 'bea', alimento ? { alimento } : {});
    const { id, cuando: _, ...asiento } = asientoDe(despues, alimento, despues.curadaEl !== SUYA.curadaEl);
    const lote = writeBatch(db);
    lote.set(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(cambio(despues)));
    if (alimento) lote.set(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(donar(MIA as Mascota, hoy, 1)));
    lote.set(doc(db, 'torneos', TORNEO, 'mascotas', 'ana', 'visitas', id), { ...asiento, cuando: serverTimestamp() });
    return lote.commit();
  }

  it('le da de comer, pagando de su despensa', async () => {
    await assertSucceeds(visitar('alimentar'));
  });

  it('juega con ella', async () => {
    await assertSucceeds(visitar('jugar'));
  });

  it('pero no le quita la corona', async () => {
    await assertFails(
      visitar('jugar', (m) => ({ ...m, accesorios: { ...m.accesorios, cabeza: null } }))
    );
  });
});
