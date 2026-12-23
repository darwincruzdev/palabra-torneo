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
import { ACCESORIOS, comprarAccesorio, type IdAccesorio } from '../../src/game/accesorios';
import { comprarMueble, MUEBLES, type IdMueble } from '../../src/game/casa';
import {
  adoptar,
  alDia,
  cambioPromocional,
  ESPECIES,
  hacer,
  jubilar,
  readoptar,
  resucitar,
  type Mascota,
} from '../../src/game/mascotas';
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

describe('datos imposibles', () => {
  const BUENA = alCuidarla(VIEJA);
  const FALSOS: Record<string, unknown[]> = {
    hambre: [-1, 101, 'cien', null],
    limpieza: [101, '50'],
    felicidad: [-0.5, true],
    salud: [100.1, []],
    peso: [54, 151, '100'],
    medida: ['ahora'],
    gastado: ['9999', -1],
    racha: [-1, 1.5, '3'],
    etapa: [4, '3'],
    crecimiento: [1.31, '1.2'],
    ayunos: [-1, '0'],
    ayunosTotales: [-1, 0.5],
    cerrado: ['2026-06-1', 20260614],
    ultimoDia: ['hoy', 7],
    comido: ['nada', []],
    nombre: ['', 'Un nombre larguísimo', 4],
    regalado: ['nada'],
    donado: [3],
    curadaEl: ['ayer'],
    coloresV: [3, '2'],
    inventado: [1],
  };

  for (const [campo, valores] of Object.entries(FALSOS)) {
    it(`${campo}: ${valores.map((v) => JSON.stringify(v)).join(', ')}`, async () => {
      await sembrar(BUENA);
      for (const valor of valores) {
        await assertFails(setDoc(suMascota(), { ...BUENA, [campo]: valor }));
      }
      if (campo in BUENA && campo !== 'ayunosTotales') {
        const { [campo as keyof Mascota]: _fuera, ...sin } = BUENA;
        await assertFails(setDoc(suMascota(), sin));
      }
    });
  }

  it('y la buena, sí', async () => {
    await sembrar(BUENA);
    await assertSucceeds(setDoc(suMascota(), BUENA));
  });
});

describe('mascota cargada al máximo (límite de 1.000 expresiones)', () => {
  const IDS = Object.keys(ACCESORIOS) as IdAccesorio[];
  const TODOS_LOS_MUEBLES = Object.keys(MUEBLES) as IdMueble[];
  const dias = (n: number, v: number) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [sumarDias(HOY, -(i + 1)), v])
    );

  const CARGADA: Mascota = {
    ...adoptar('panda', 'Osito', Date.parse('2026-05-01T10:00:00Z'), '2026-05-01', {
      principal: '#112233',
      secundario: '#445566',
      ojos: '#778899',
    }),
    hambre: 46,
    limpieza: 60,
    felicidad: 70,
    salud: 90,
    peso: 100,
    medida: AHORA - 3600_000,
    gastado: 500,
    ultimoDia: sumarDias(HOY, -1),
    cerrado: sumarDias(HOY, -1),
    ayunosTotales: 0,
    curadaEl: sumarDias(HOY, -2),
    visita: { quien: 'bea', que: 'alimentar', cuando: AHORA - 7200_000, dia: HOY },
    comido: dias(30, 3),
    regalado: dias(30, 1),
    donado: dias(30, 1),
    comprado: dias(30, 5),
    desbloqueados: [...IDS],
    accesorios: {
      cabeza: 'corona',
      ojos: 'monoculo',
      cuello: 'cadena_oro',
      espalda: 'aura_dorada',
    },
    // La casa entera: los cincuenta muebles y las cinco ranuras llenas.
    casaDesbloqueada: [...TODOS_LOS_MUEBLES],
    casa: {
      fondo: 'fondo_palacio',
      alfombra: 'alfombra_real',
      cama: 'cama_real',
      cuenco: 'cuenco_oro',
      adorno: 'adorno_vitrina',
    },
    jubiladas: 3,
    codigosUsados: ['POLLA'],
    cambioLibre: 1,
  };

  /** Otra cosa en cada una de las nueve ranuras. */
  const OTRO_CONJUNTO: Pick<Mascota, 'accesorios' | 'casa'> = {
    accesorios: {
      cabeza: 'corona_cristal',
      ojos: 'gafas_estrella',
      cuello: 'collar_diamantes',
      espalda: 'alas_dragon',
    },
    casa: {
      fondo: 'fondo_atico',
      alfombra: 'alfombra_persa',
      cama: 'cama_dosel',
      cuenco: 'cuenco_marmol',
      adorno: 'adorno_chimenea',
    },
  };

  it('darle de comer pasa sin tocar el tope de expresiones', async () => {
    await sembrar(CARGADA);
    const despues = hacer(alDia(CARGADA, HOY), 'alimentar', AHORA, HOY, { alimento: 'galleta' });
    await assertSucceeds(setDoc(suMascota(), despues));
  });

  it('comprar el último accesorio con todos los campos llenos también pasa', async () => {
    const casi = {
      ...CARGADA,
      desbloqueados: IDS.slice(0, -1),
      accesorios: {
        cabeza: 'corona',
        ojos: 'monoculo',
        cuello: 'cadena_oro',
        espalda: 'alas_angel',
      },
    } as Mascota;
    await sembrar(casi);
    const compra = comprarAccesorio(alDia(casi, HOY), IDS[IDS.length - 1], 1000, HOY);
    assert.equal(compra.ok, true);
    if (!compra.ok) return;
    await assertSucceeds(setDoc(suMascota(), compra.mascota));
  });

  it('comprar el último mueble con todo lo demás lleno también pasa', async () => {
    const ultimo = TODOS_LOS_MUEBLES[TODOS_LOS_MUEBLES.length - 1];
    const casi: Mascota = {
      ...CARGADA,
      casaDesbloqueada: TODOS_LOS_MUEBLES.slice(0, -1),
      casa: { ...CARGADA.casa, adorno: 'adorno_chimenea' },
    };
    await sembrar(casi);
    const compra = comprarMueble(alDia(casi, HOY), ultimo, 1000, HOY);
    assert.equal(compra.ok, true);
    if (!compra.ok) return;
    await assertSucceeds(setDoc(suMascota(), compra.mascota));
    // Y que rebote por la regla, no por quedarse sin expresiones.
    await sembrar(casi);
    await assertFails(setDoc(suMascota(), { ...compra.mascota, gastado: casi.gastado + MUEBLES[ultimo].precio - 1 }));
  });

  it('comprar lo más caro de cada ranura, con lo demás comprado, pasa; con un punto menos, no', async () => {
    for (const id of ['corona_cristal', 'gafas_estrella', 'collar_diamantes'] as IdAccesorio[]) {
      const casi: Mascota = { ...CARGADA, desbloqueados: IDS.filter((x) => x !== id) };
      const compra = comprarAccesorio(alDia(casi, HOY), id, 1000, HOY);
      assert.equal(compra.ok, true);
      if (!compra.ok) return;
      await sembrar(casi);
      await assertFails(setDoc(suMascota(), { ...compra.mascota, gastado: compra.mascota.gastado - 1 }));
      await assertSucceeds(setDoc(suMascota(), compra.mascota));
    }
  });

  it('cambiar las nueve ranuras de golpe, con los cien objetos, pasa', async () => {
    assert.equal(IDS.length + TODOS_LOS_MUEBLES.length, 100);
    await sembrar(CARGADA);
    await assertSucceeds(setDoc(suMascota(), { ...CARGADA, ...OTRO_CONJUNTO }));
  });

  // Que pase no basta: tiene que sobrar. A la regla de verdad se le añaden
  // cuarenta comparaciones, unas doscientas expresiones de las mil, y todo lo
  // que se hace a diario con una mascota al máximo tiene que seguir pasando.
  it('comer, comprar y equipar dejan libre una quinta parte del presupuesto', async () => {
    const marca = 'allow update: if esMia() && datosEnUpdate()';
    const reglas = readFileSync('firestore.rules', 'utf8');
    assert.ok(reglas.includes(marca));
    const relleno = `function relleno() { return ${Array(10).fill('1 == 1').join(' && ')}; }`;
    const cargadas = await initializeTestEnvironment({
      projectId: `${PROYECTO}-justo`,
      firestore: {
        rules: reglas.replace(
          marca,
          `${relleno}\n${marca.replace('esMia()', 'relleno() && relleno() && relleno() && relleno() && esMia()')}`
        ),
        host: '127.0.0.1',
        port: 8080,
      },
    });
    try {
      const casiRopa: Mascota = { ...CARGADA, desbloqueados: IDS.slice(0, -1) };
      const casiCasa: Mascota = { ...CARGADA, casaDesbloqueada: TODOS_LOS_MUEBLES.slice(0, -1), casa: { ...CARGADA.casa, adorno: null } };
      const ropa = comprarAccesorio(alDia(casiRopa, HOY), IDS[IDS.length - 1], 1000, HOY);
      const mueble = comprarMueble(alDia(casiCasa, HOY), TODOS_LOS_MUEBLES[TODOS_LOS_MUEBLES.length - 1], 1000, HOY);
      assert.ok(ropa.ok && mueble.ok);
      const pasos: [string, Mascota, Mascota][] = [
        ['comer', CARGADA, hacer(alDia(CARGADA, HOY), 'alimentar', AHORA, HOY, { alimento: 'galleta' })],
        ['comprar ropa', casiRopa, ropa.mascota],
        ['comprar un mueble', casiCasa, mueble.mascota],
        ['equipar', CARGADA, { ...CARGADA, ...OTRO_CONJUNTO }],
      ];
      for (const [nombre, antes, despues] of pasos) {
        await cargadas.withSecurityRulesDisabled(async (libre) => {
          await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
          await setDoc(doc(libre.firestore(), 'torneos', TORNEO, 'mascotas', 'ana'), antes);
        });
        const suya = doc(cargadas.authenticatedContext('ana').firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
        await assert.doesNotReject(assertSucceeds(setDoc(suya, despues)), nombre);
      }
    } finally {
      await cargadas.cleanup();
    }
  });

  it('cambiar los cinco muebles de golpe pasa', async () => {
    await sembrar(CARGADA);
    await assertSucceeds(
      setDoc(suMascota(), {
        ...CARGADA,
        casa: {
          fondo: 'fondo_atico',
          alfombra: 'alfombra_persa',
          cama: 'cama_dosel',
          cuenco: 'cuenco_marmol',
          adorno: 'adorno_chimenea',
        },
      })
    );
  });

  it('jubilarla y cambiarla por código, cargada, pasan', async () => {
    const colores = { principal: '#FFFFFF', secundario: '#FF88CC', ojos: '#4488FF' };
    await sembrar(CARGADA);
    await assertSucceeds(
      setDoc(suMascota(), jubilar(alDia(CARGADA, HOY), 'unicornio', 'Chispa', AHORA, HOY, colores))
    );
    await sembrar(CARGADA);
    await assertSucceeds(
      setDoc(suMascota(), cambioPromocional(alDia(CARGADA, HOY), 'tortuga', 'Bruno', AHORA, HOY, colores))
    );
  });

  it('cambiar accesorios en una mascota cargada pasa', async () => {
    await sembrar(CARGADA);
    await assertSucceeds(
      setDoc(suMascota(), {
        ...CARGADA,
        accesorios: { ...CARGADA.accesorios, cabeza: 'casco_vikingo' },
      })
    );
  });

  it('repintar en ronda 2 sobre una mascota cargada pasa, y con hex malo falla', async () => {
    const ronda1: Mascota = { ...CARGADA, coloresV: 1 };
    await sembrar(ronda1);
    await assertSucceeds(
      setDoc(suMascota(), {
        ...ronda1,
        colores: { principal: '#AABBCC', secundario: '#DDEEFF', ojos: '#112233' },
        coloresV: 2,
      })
    );
    await sembrar(ronda1);
    await assertFails(
      setDoc(suMascota(), {
        ...ronda1,
        colores: { principal: 'rojo', secundario: '#DDEEFF', ojos: '#112233' },
        coloresV: 2,
      })
    );
  });

  it('resucitar y readoptar una mascota cargada pasan', async () => {
    await sembrar(CARGADA);
    await assertSucceeds(setDoc(suMascota(), resucitar(alDia(CARGADA, HOY), AHORA, HOY)));
    await sembrar(CARGADA);
    await assertSucceeds(
      setDoc(
        suMascota(),
        readoptar(alDia(CARGADA, HOY), 'gatito', 'Mishi', AHORA, HOY, {
          principal: '#FFFFFF',
          secundario: '#FF88CC',
          ojos: '#4488FF',
        })
      )
    );
  });
});
