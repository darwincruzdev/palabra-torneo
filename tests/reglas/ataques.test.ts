import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ACCESORIOS, type IdAccesorio } from '../../src/game/accesorios';
import { MUEBLES, type IdMueble } from '../../src/game/casa';
import {
  AYUNOS_MORTALES,
  COSTE_VENENO,
  TOPE_PELOTAZOS,
  adoptar,
  alDia,
  donar,
  hacer,
  hacerAjena,
  type Mascota,
} from '../../src/game/mascotas';
import { sumarDias } from '../../src/game/fecha';
import { asientoDe } from '../../src/game/visitas';

/**
 * Lo que una visita puede hacerle **en contra** a la mascota de otro, contra
 * las reglas de verdad: los pelotazos, la manzana envenenada y el candado de
 * tener la tuya muerta.
 *
 * Son las tres cosas que rompen la promesa vieja de que «lo peor que puede
 * hacer quien pasa de visita es mejorarla», así que son justo las que no se
 * pueden sostener sólo desde el cliente.
 */

const PROYECTO = 'palabra-torneo-ataques';
const TORNEO = 'torneo-de-prueba';
const AHORA = Date.now();
const DIA = 86_400_000;
const HOY = new Date(AHORA).toISOString().slice(0, 10);
const AYER = new Date(AHORA - DIA).toISOString().slice(0, 10);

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

/** Una mascota corriente, medida hace una hora. */
function bicho(nombre: string, cambios: Partial<Mascota> = {}): Mascota {
  return alDia(
    {
      ...adoptar('gatito', nombre, AHORA - 40 * DIA, '2026-04-02'),
      medida: AHORA - 3_600_000,
      gastado: 40,
      racha: 20,
      etapa: 2,
      crecimiento: 1.1,
      cerrado: AYER,
      ultimoDia: AYER,
      ...cambios,
    },
    HOY
  );
}

const DE_ANA = bicho('Tomate');
const DE_BEA = bicho('Pelusa', { donado: { [HOY]: 0 } });

let entorno: RulesTestEnvironment;

async function sembrar(deAna: Mascota = DE_ANA, deBea: Mascota | null = DE_BEA) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(deAna));
    if (deBea) await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(deBea));
  });
}

function laDeAna(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

/**
 * Bea le hace algo a la de Ana, igual que la app: la mascota, el asiento en su
 * libro y —si lo que le da se paga— su propia despensa, todo en un lote.
 *
 * `cambios` es para forzar a mano lo que un cliente honrado no escribiría: es
 * lo que hay que probar aquí.
 */
function visita(
  suya: Mascota,
  mia: Mascota | null = null,
  cambios: Partial<Mascota> = {}
) {
  const db = entorno.authenticatedContext('bea').firestore();
  const { id, cuando: _fuera, ...asiento } = asientoDe(suya);
  const lote = writeBatch(db);
  const ref = doc(db, 'torneos', TORNEO, 'mascotas', 'ana');
  lote.set(ref, comoLaApp({ ...suya, ...cambios }));
  if (mia) lote.set(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(mia));
  lote.set(doc(ref, 'visitas', id), { ...asiento, cuando: serverTimestamp() });
  return lote.commit();
}

/** La de Ana tras un envenenamiento, y la de Bea con los ocho pagados. */
function envenenada(deAna: Mascota = DE_ANA, deBea: Mascota = DE_BEA) {
  return {
    suya: hacerAjena(deAna, 'envenenar', AHORA, HOY, 'bea'),
    mia: donar(deBea, HOY, COSTE_VENENO),
  };
}

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

after(async () => {
  await entorno.cleanup();
});

describe('los pelotazos', () => {
  beforeEach(() => sembrar());

  it('jugar con la de otro se los apunta', async () => {
    const suya = hacerAjena(DE_ANA, 'jugar', AHORA, HOY, 'bea', { cobros: 4 });
    await assertSucceeds(visita(suya));
  });

  it('y no pasan del tope, por mucho que se insista', async () => {
    const suya = hacerAjena(DE_ANA, 'jugar', AHORA, HOY, 'bea', { cobros: 4 });
    await assertFails(visita(suya, null, { pelotazos: TOPE_PELOTAZOS + 1 }));
  });

  it('bañarla no se los apunta: cada visita firma lo suyo', async () => {
    const suya = hacerAjena(DE_ANA, 'banar', AHORA, HOY, 'bea');
    await assertFails(visita(suya, null, { pelotazos: 6 }));
  });

  it('ni se los quita quien pasa: eso cuesta bocados de su dueño', async () => {
    await sembrar(bicho('Tomate', { pelotazos: 12 }));
    const suya = hacerAjena(
      bicho('Tomate', { pelotazos: 12 }),
      'jugar',
      AHORA,
      HOY,
      'bea',
      { cobros: 1 }
    );
    await assertFails(visita(suya, null, { pelotazos: 0 }));
  });

  it('pero su dueña sí, dándole de comer', async () => {
    const conPelotazos = bicho('Tomate', { pelotazos: 12 });
    await sembrar(conPelotazos);
    const despues = hacer(conPelotazos, 'alimentar', AHORA, HOY, { alimento: 'manzana' });
    await assertSucceeds(setDoc(laDeAna(), comoLaApp(despues)));
  });
});

describe('la manzana envenenada', () => {
  beforeEach(() => sembrar());

  it('se la da quien paga los ocho puntos', async () => {
    const { suya, mia } = envenenada();
    await assertSucceeds(visita(suya, mia));
  });

  it('sin pagarlos, no', async () => {
    const { suya } = envenenada();
    await assertFails(visita(suya));
  });

  it('ni pagando de menos', async () => {
    const { suya } = envenenada();
    await assertFails(visita(suya, donar(DE_BEA, HOY, COSTE_VENENO - 1)));
  });

  it('la hora del veneno es la de la firma y no otra', async () => {
    const { suya, mia } = envenenada();
    await assertFails(visita(suya, mia, { veneno: AHORA + 6 * 3_600_000 }));
  });

  it('a una ya envenenada no se le echa otro frasco', async () => {
    /*
      El cliente ni lo intenta —`hacerAjena` devuelve la mascota tal cual y se
      queda sin firma—, así que el ataque se arma contra una sana y se escribe
      encima de la que ya lo tiene dentro. Es justo lo que haría quien se
      saltara la app para estirar el día de veneno a dos.
    */
    const yaLoTiene = bicho('Tomate', { veneno: AHORA - 2 * 3_600_000 });
    await sembrar(yaLoTiene);
    const { suya, mia } = envenenada(bicho('Tomate'));
    await assertFails(visita(suya, mia));
  });

  it('cuando se le ha pasado, sí: veinticuatro horas y fuera', async () => {
    const caducado = bicho('Tomate', { veneno: AHORA - 25 * 3_600_000 });
    await sembrar(caducado);
    const { suya, mia } = envenenada(caducado);
    await assertSucceeds(visita(suya, mia));
  });

  it('bañarla no la envenena de paso', async () => {
    const suya = hacerAjena(DE_ANA, 'banar', AHORA, HOY, 'bea');
    await assertFails(visita(suya, donar(DE_BEA, HOY, COSTE_VENENO), { veneno: AHORA }));
  });

  it('y a una sana no se le baja la salud desde fuera', async () => {
    const suya = hacerAjena(DE_ANA, 'acariciar', AHORA, HOY, 'bea');
    await assertFails(visita(suya, null, { salud: 0 }));
  });

  it('una vieja gasta un 30 % más, y la visita honrada pasa aun flaca y última', async () => {
    // Medida hace una hora: lo que le ha bajado a la que peor lo tiene.
    const llena = bicho('Tomate', { hambre: 90, limpieza: 90, felicidad: 90, salud: 90 });
    await sembrar(llena);
    const suya = hacerAjena(llena, 'acariciar', AHORA, HOY, 'bea', { mimo: 5 });
    const baja = (horas: number, veces: number) => 90 - ((100 * veces) / horas) * 1;
    const vieja = { hambre: baja(24, 2 * 1.3), limpieza: baja(36, 2 * 1.3) };
    await assertSucceeds(visita(suya, null, vieja));
    await sembrar(llena);
    await assertFails(visita(suya, null, { ...vieja, hambre: baja(24, 2 * 1.3) - 5 }));
    await sembrar(llena);
    await assertFails(visita(suya, null, { ...vieja, limpieza: baja(36, 2 * 1.3) - 5 }));
  });

  it('pero envenenada sí baja, que la bajan las bajadas', async () => {
    // Medida hace seis horas y envenenada hace siete: le ha caído una bajada
    // entera, y la visita escribe la salud que de verdad tiene.
    const conVeneno = bicho('Tomate', {
      medida: AHORA - 6 * 3_600_000,
      veneno: AHORA - 7 * 3_600_000,
    });
    await sembrar(conVeneno);
    const suya = hacerAjena(conVeneno, 'acariciar', AHORA, HOY, 'bea');
    await assertSucceeds(visita(suya));
  });
});

describe('con la tuya muerta no se toca la de nadie', () => {
  it('sin mascota en la liga, nada', async () => {
    await sembrar(DE_ANA, null);
    const suya = hacerAjena(DE_ANA, 'acariciar', AHORA, HOY, 'bea');
    await assertFails(visita(suya));
  });

  it('con la salud guardada a cero, tampoco', async () => {
    await sembrar(DE_ANA, bicho('Pelusa', { salud: 0 }));
    const suya = hacerAjena(DE_ANA, 'acariciar', AHORA, HOY, 'bea');
    await assertFails(visita(suya));
  });

  it('ni muerta de hambre', async () => {
    await sembrar(DE_ANA, bicho('Pelusa', { ayunosTotales: AYUNOS_MORTALES }));
    const suya = hacerAjena(DE_ANA, 'acariciar', AHORA, HOY, 'bea');
    await assertFails(visita(suya));
  });

  it('ni para tirarle la pelota, que es lo que apetece', async () => {
    await sembrar(DE_ANA, bicho('Pelusa', { salud: 0 }));
    const suya = hacerAjena(DE_ANA, 'jugar', AHORA, HOY, 'bea', { cobros: 5 });
    await assertFails(visita(suya));
  });

  it('ni para envenenarla, pagando y todo', async () => {
    const muerta = bicho('Pelusa', { salud: 0, donado: { [HOY]: 0 } });
    await sembrar(DE_ANA, muerta);
    const { suya, mia } = envenenada(DE_ANA, muerta);
    await assertFails(visita(suya, mia));
  });

  it('y con la tuya en pie, sí', async () => {
    await sembrar();
    const suya = hacerAjena(DE_ANA, 'acariciar', AHORA, HOY, 'bea');
    await assertSucceeds(visita(suya));
  });
});

/**
 * Y lo de siempre: que todo esto quepa en las mil expresiones que tiene de
 * presupuesto una petición, con la mascota más cargada que puede existir.
 *
 * El presupuesto es **por petición**, no por regla, y una visita dispara la
 * del dueño y la de la visita. Si esto revienta, lo que rebota no es una
 * trampa: es una manzana envenenada legítima, con un error de evaluación.
 */
describe('una visita a la mascota más cargada (límite de 1.000 expresiones)', () => {
  const CARGADA = bicho('Tomate', {
    desbloqueados: Object.keys(ACCESORIOS) as IdAccesorio[],
    accesorios: {
      cabeza: 'corona',
      ojos: 'monoculo',
      cuello: 'cadena_oro',
      espalda: 'aura_dorada',
    },
    casaDesbloqueada: Object.keys(MUEBLES) as IdMueble[],
    casa: {
      fondo: 'fondo_palacio',
      alfombra: 'alfombra_real',
      cama: 'cama_real',
      cuenco: 'cuenco_oro',
      adorno: 'adorno_vitrina',
    },
    comido: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [sumarDias(HOY, -(i + 1)), 3])
    ),
    regalado: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [sumarDias(HOY, -(i + 1)), 1])
    ),
    donado: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [sumarDias(HOY, -(i + 1)), 1])
    ),
    comprado: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [sumarDias(HOY, -(i + 1)), 5])
    ),
    jubiladas: 3,
    codigosUsados: ['POLLA'],
    cambioLibre: 1,
    curadaEl: sumarDias(HOY, -2),
    pelotazos: 8,
    veneno: 0,
  });

  it('envenenarla pasa sin tocar el tope', async () => {
    await sembrar(CARGADA);
    const { suya, mia } = envenenada(CARGADA);
    await assertSucceeds(visita(suya, mia));
  });

  it('y tirarle la pelota, también', async () => {
    await sembrar(CARGADA);
    const suya = hacerAjena(CARGADA, 'jugar', AHORA, HOY, 'bea', { cobros: 6 });
    await assertSucceeds(visita(suya));
  });

  it('y darle de comer, que es lo que más se hace', async () => {
    await sembrar(CARGADA);
    const suya = hacerAjena(CARGADA, 'alimentar', AHORA, HOY, 'bea', { alimento: 'manzana' });
    await assertSucceeds(visita(suya, donar(DE_BEA, HOY, 1), {}));
  });
});
