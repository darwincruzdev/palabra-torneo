import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { comprarAccesorio } from '../../src/game/accesorios';
import { comprarMueble } from '../../src/game/casa';
import {
  COSTE_VENENO,
  alDia,
  donar,
  hacer,
  hacerAjena,
  mudar,
  readoptar,
  resucitar,
  type Mascota,
} from '../../src/game/mascotas';
import { asientoDe } from '../../src/game/visitas';
import {
  AHORA,
  CARGADA,
  HOY,
  IDS,
  OTRO_CONJUNTO,
  TODOS_LOS_MUEBLES,
  TORNEO,
  TORNEO_BASE,
  comoLaApp,
} from './cargada';

/**
 * Cuánto margen le queda a cada escritura antes de pasarse de las mil
 * expresiones de Firestore.
 *
 * El emulador no dice lo que gasta una petición: sólo revienta al pasarse, y
 * entonces lo que rebota no es una trampa, es alguien dándole de comer a su
 * mascota. Así que el margen se mide por fuera. A la regla del dueño se le
 * mete relleno y se busca por bisección el mayor relleno que todavía pasa.
 *
 * El relleno **lee el documento** (`resource.data.medida >= 0`) a propósito:
 * un `1 == 1` se pliega antes de evaluarse y no gastaría nada, con lo que la
 * medida diría que sobra sitio para siempre.
 *
 * Cuánto vale una cláusula se sabe vaciando la regla del dueño entera: así
 * lo único que gasta la petición es el relleno, y lo que aguanta son
 * `PRESUPUESTO` cláusulas. De ahí sale el porcentaje que imprime cada
 * medida, que es lo que de verdad se quiere saber: cuánto del presupuesto
 * queda libre.
 *
 * Va primero del todo en la regla, antes de `esMia()`, para que lo pague
 * también lo que escribe una visita: el presupuesto es de la petición entera
 * y las dos reglas, la del dueño y la de la visita, salen de la misma bolsa.
 */

const PROYECTO = 'palabra-torneo-margen';
const MARCA = 'allow update: if esMia() && datosEnUpdate()';
const REGLAS = readFileSync('firestore.rules', 'utf8');

/**
 * El margen mínimo que se exige, en cláusulas de relleno.
 *
 * Es el suelo, no la medida: la prueba imprime lo que hay de verdad. Subirlo
 * cuando se gane margen es lo que impide que se pierda otra vez sin enterarse.
 */
const SUELO = 34;

/** El tope de la bisección: más que esto no hace falta saberlo. */
const TECHO = 256;

/**
 * Las mil expresiones de Firestore, en cláusulas de relleno.
 *
 * Medido con la regla del dueño vaciada del todo: entonces aguanta 136, así
 * que cada cláusula sale a unas siete expresiones. Es una referencia para
 * leer los porcentajes, no un número exacto.
 */
const PRESUPUESTO = 136;

/**
 * Cláusulas por función de relleno.
 *
 * Partido en trozos porque Firestore tiene **dos** límites y no uno: además
 * de las mil expresiones al evaluar, no deja ni compilar una expresión muy
 * larga. Doscientas cláusulas seguidas no compilan; de dieciséis en dieciséis,
 * sí, y lo que se mide sigue siendo lo mismo.
 */
const POR_FUNCION = 16;

function conRelleno(n: number): string {
  if (n === 0) return REGLAS;
  const trozos = Array.from({ length: Math.ceil(n / POR_FUNCION) }, (_, i) =>
    Math.min(POR_FUNCION, n - i * POR_FUNCION)
  );
  const funciones = trozos
    .map(
      (cuantas, i) =>
        `        function relleno${i}() {\n          return ${Array.from(
          { length: cuantas },
          () => 'resource.data.medida >= 0'
        ).join('\n            && ')};\n        }`
    )
    .join('\n');
  const llamadas = trozos.map((_, i) => `relleno${i}()`).join(' && ');
  return REGLAS.replace(
    MARCA,
    `${funciones.trimStart()}\n\n        ${MARCA.replace('if esMia()', `if ${llamadas} && esMia()`)}`
  );
}

/** Un emulador por cantidad de relleno; se reaprovechan entre medidas. */
const entornos = new Map<number, Promise<RulesTestEnvironment>>();

function entornoCon(n: number): Promise<RulesTestEnvironment> {
  const hecho = entornos.get(n);
  if (hecho) return hecho;
  const nuevo = initializeTestEnvironment({
    projectId: `${PROYECTO}-${n}`,
    firestore: { rules: conRelleno(n), host: '127.0.0.1', port: 8080 },
  });
  entornos.set(n, nuevo);
  return nuevo;
}

/** Lo que se escribe: desde qué mascotas y qué lote manda la app. */
type Escritura = {
  nombre: string;
  /** La de Ana, la que recibe. */
  ana: Mascota;
  /** La de Bea, cuando hace falta que exista (las visitas). */
  bea?: Mascota;
  /** El lote, tal y como lo manda la app. */
  manda: (db: ReturnType<RulesTestEnvironment['authenticatedContext']>) => Promise<unknown>;
  /** Quién firma: el dueño o quien pasa de visita. */
  quien?: 'ana' | 'bea';
};

async function pasa(escritura: Escritura, n: number): Promise<boolean> {
  const entorno = await entornoCon(n).catch((e) => {
    throw new Error(`con ${n} de relleno las reglas ni compilan: ${e}`);
  });
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(escritura.ana));
    if (escritura.bea) {
      await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(escritura.bea));
    }
  });
  try {
    await escritura.manda(entorno.authenticatedContext(escritura.quien ?? 'ana'));
    return true;
  } catch {
    return false;
  }
}

/** El mayor relleno que aguanta esa escritura. */
async function margen(escritura: Escritura): Promise<number> {
  assert.equal(await pasa(escritura, 0), true, `${escritura.nombre} no pasa ni sin relleno`);
  if (await pasa(escritura, TECHO)) return TECHO;
  let bajo = 0;
  let alto = TECHO;
  while (bajo + 1 < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (await pasa(escritura, medio)) bajo = medio;
    else alto = medio;
  }
  return bajo;
}

/** Lo que escribe el dueño: la mascota entera, de una. */
function suya(nombre: string, ana: Mascota, despues: Mascota): Escritura {
  return {
    nombre,
    ana,
    manda: (contexto) =>
      setDoc(doc(contexto.firestore(), 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(despues)),
  };
}

/** Lo que escribe quien pasa de visita: la mascota, su asiento y su despensa. */
function deVisita(nombre: string, ana: Mascota, bea: Mascota, accion: 'jugar' | 'envenenar'): Escritura {
  const despues = hacerAjena(alDia(ana, HOY), accion, AHORA, HOY, 'bea', { cobros: 4 });
  const miDespensa = accion === 'envenenar' ? donar(bea, HOY, COSTE_VENENO) : null;
  return {
    nombre,
    ana,
    bea,
    quien: 'bea',
    manda: (contexto) => {
      const db = contexto.firestore();
      const { id, cuando: _fuera, ...asiento } = asientoDe(despues);
      const ref = doc(db, 'torneos', TORNEO, 'mascotas', 'ana');
      const lote = writeBatch(db);
      lote.set(ref, despues);
      if (miDespensa) lote.set(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(miDespensa));
      lote.set(doc(ref, 'visitas', id), { ...asiento, cuando: serverTimestamp() });
      return lote.commit();
    },
  };
}

const casiRopa: Mascota = { ...CARGADA, desbloqueados: IDS.slice(0, -1) };
const casiCasa: Mascota = {
  ...CARGADA,
  casaDesbloqueada: TODOS_LOS_MUEBLES.slice(0, -1),
  casa: { ...CARGADA.casa, adorno: null },
};
const ropa = comprarAccesorio(alDia(casiRopa, HOY), IDS[IDS.length - 1], 1000, HOY);
const mueble = comprarMueble(
  alDia(casiCasa, HOY),
  TODOS_LOS_MUEBLES[TODOS_LOS_MUEBLES.length - 1],
  1000,
  HOY
);
if (!ropa.ok || !mueble.ok) throw new Error('la compra de la prueba no sale');

/** La de Bea: cargada también, y con la despensa del día abierta. */
const DE_BEA: Mascota = { ...CARGADA, donado: { ...CARGADA.donado, [HOY]: 0 } };

const ESCRITURAS: Escritura[] = [
  suya('darle de comer', CARGADA, hacer(alDia(CARGADA, HOY), 'alimentar', AHORA, HOY, { alimento: 'galleta' })),
  suya('comprar el último accesorio', casiRopa, ropa.mascota),
  suya(
    'comprar el último mueble',
    casiCasa,
    mudar(alDia(casiCasa, HOY), mueble.mascota, AHORA, HOY)
  ),
  suya('cambiar las nueve ranuras', CARGADA, { ...CARGADA, ...OTRO_CONJUNTO }),
  suya('resucitarla', CARGADA, resucitar(alDia(CARGADA, HOY), AHORA, HOY)),
  suya('readoptar', CARGADA, readoptar(alDia(CARGADA, HOY), 'gatito', 'Mishi', AHORA, HOY)),
  deVisita('tirarle la pelota', CARGADA, DE_BEA, 'jugar'),
  deVisita('darle la manzana envenenada', CARGADA, DE_BEA, 'envenenar'),
];

before(() => {
  // Que las reglas sean las que se van a desplegar, y no un retal viejo.
  assert.ok(REGLAS.includes(MARCA), 'no encuentro dónde meter el relleno');
});

after(async () => {
  for (const entorno of entornos.values()) await (await entorno).cleanup();
});

describe('el margen que queda del presupuesto de expresiones', () => {
  for (const escritura of ESCRITURAS) {
    it(`${escritura.nombre}, con la mascota al máximo`, async () => {
      const cuanto = await margen(escritura);
      const parte = Math.round((cuanto / PRESUPUESTO) * 100);
      console.log(`    ${escritura.nombre}: ${cuanto} cláusulas libres, un ${parte}% del presupuesto`);
      assert.ok(
        cuanto >= SUELO,
        `${escritura.nombre} se queda en ${cuanto} cláusulas de margen, y el suelo es ${SUELO}`
      );
    });
  }
});
