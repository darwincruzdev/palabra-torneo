import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { deleteDoc, doc, getDoc, setDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { apuntarEstilo, TOPE_TRAMOS, type HistorialEstilo } from '../../src/game/estilo';
import {
  adoptar,
  alDia,
  estadoAhora,
  hacerAjena,
  mudar,
  resucitar,
  SIN_SUERTE,
  type Mascota,
  type Suerte,
} from '../../src/game/mascotas';
import { comprarMueble } from '../../src/game/casa';
import { asientoDe } from '../../src/game/visitas';

/**
 * El historial de estilo contra las reglas de verdad: cada cual apunta lo suyo,
 * sin mentir sobre lo que lleva ni reescribir lo de antes. Y las visitas, que
 * siguen entrando con la envidia y la casa a tope.
 */

const TORNEO = 'torneo-de-prueba';
const HORA = 3_600_000;
const DIA = 24 * HORA;
const AHORA = Date.now();
const HOY = new Date(AHORA).toISOString().slice(0, 10);
const AYER = new Date(AHORA - DIA).toISOString().slice(0, 10);

const BASE: Mascota = {
  ...alDia(adoptar('gatito', 'Bigotes', AHORA - 60 * DIA, AYER), HOY),
  medida: AHORA - 6 * HORA,
  hambre: 90,
  limpieza: 90,
  felicidad: 90,
  gastado: 40,
  cerrado: AYER,
  ultimoDia: AYER,
  desbloqueados: ['corona', 'alas_dragon', 'corbata'],
};
const DESNUDA: Mascota = { ...BASE, accesorios: { cabeza: null, ojos: null, cuello: null, espalda: null } };
const CON_ALAS: Mascota = { ...BASE, accesorios: { cabeza: null, ojos: null, cuello: null, espalda: 'alas_dragon' } };

let entorno: RulesTestEnvironment;

async function sembrar(mascota: Mascota, historial?: HistorialEstilo) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), {
      id: TORNEO, nombre: 'Los de prueba', codigo: 'ABC123', semilla: 's', propietario: 'ana',
      miembros: ['ana', 'bea'],
      perfiles: { ana: { nombre: 'Ana', avatar: 0 }, bea: { nombre: 'Bea', avatar: 1 } },
      fechaInicio: '2026-01-01', creado: 1767225600000,
    });
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota));
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'bea'), comoLaApp(BASE));
    if (historial) await setDoc(doc(db, 'torneos', TORNEO, 'estilos', 'ana'), historial);
  });
}

const suyo = (uid = 'ana') =>
  doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'estilos', 'ana');

const VIEJO: HistorialEstilo = { tramos: [{ desde: AHORA - 9 * DIA, ropa: DESNUDA.accesorios! }] };

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'palabra-torneo-estilo',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => {
  await entorno?.cleanup();
});

describe('apuntar cómo va vestida', () => {
  beforeEach(() => sembrar(CON_ALAS, VIEJO));

  it('la primera vez, al cambiarse y al retocar', async () => {
    await sembrar(CON_ALAS);
    await assertSucceeds(setDoc(suyo(), apuntarEstilo(undefined, CON_ALAS, CON_ALAS, AHORA)!));
    await sembrar(CON_ALAS);
    const h = apuntarEstilo(undefined, DESNUDA, CON_ALAS, Date.now())!;
    await assertSucceeds(setDoc(suyo(), h));
    const corbata = { ...CON_ALAS, accesorios: { ...CON_ALAS.accesorios, cuello: 'corbata' as const } };
    await entorno.withSecurityRulesDisabled((libre) =>
      setDoc(doc(libre.firestore(), 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(corbata))
    );
    await assertSucceeds(setDoc(suyo(), apuntarEstilo(h, CON_ALAS, corbata, Date.now())!));
    await assertFails(setDoc(suyo(), h));
  });

  it('una de las de antes, sin nada que ponerse', async () => {
    const { accesorios: _, ...antigua } = BASE;
    await sembrar(antigua);
    await assertSucceeds(setDoc(suyo(), apuntarEstilo(undefined, antigua, antigua, AHORA)!));
  });

  it('un cambio se añade detrás de lo que había', async () => {
    await assertSucceeds(setDoc(suyo(), apuntarEstilo(VIEJO, DESNUDA, CON_ALAS, Date.now())!));
  });

  it('y al resucitarla, con el rato que estuvo muerta', async () => {
    const vuelta = resucitar(CON_ALAS, Date.now(), HOY);
    await sembrar(vuelta, VIEJO);
    await assertSucceeds(setDoc(suyo(), apuntarEstilo(VIEJO, DESNUDA, vuelta, Date.now(), AHORA - 5 * HORA)!));
  });

  it('lleno, se cae lo más viejo y nada más', async () => {
    const lleno: HistorialEstilo = {
      tramos: Array.from({ length: TOPE_TRAMOS }, (_, i) => ({
        desde: AHORA - (TOPE_TRAMOS - i) * HORA,
        ropa: { ...DESNUDA.accesorios, cabeza: i % 2 ? 'corona' : null },
      })),
    };
    await sembrar(CON_ALAS, lleno);
    const nuevo = apuntarEstilo(lleno, null, CON_ALAS, Date.now())!;
    await assertFails(setDoc(suyo(), { tramos: nuevo.tramos.slice(5) }));
    await assertSucceeds(setDoc(suyo(), nuevo));
  });

  it('ni mentir, ni reescribir, ni cambiar la hora', async () => {
    const ahora = Date.now();
    const alas = CON_ALAS.accesorios!;
    const bueno = VIEJO.tramos[0];
    const malos: unknown[] = [
      // Lo que no lleva puesto.
      { tramos: [bueno, { desde: ahora, ropa: { ...alas, cabeza: 'corona' } }] },
      // Haber ido siempre así.
      { tramos: [{ desde: bueno.desde, ropa: alas }] },
      { tramos: [{ desde: ahora, ropa: alas }] },
      { tramos: [{ ...bueno, desde: bueno.desde - DIA }, { desde: ahora, ropa: alas }] },
      // Desde hace dos días, o desde mañana.
      { tramos: [bueno, { desde: ahora - 2 * DIA, ropa: alas }] },
      { tramos: [bueno, { desde: ahora + DIA, ropa: alas }] },
      // Dos de golpe sin haberse muerto, o cosas de más.
      { tramos: [bueno, { desde: ahora, ropa: DESNUDA.accesorios }, { desde: ahora, ropa: alas }] },
      { tramos: [bueno, { desde: ahora, ropa: alas, extra: 1 }] },
      { tramos: [bueno, { desde: ahora, ropa: alas }], extra: 1 },
      { tramos: [] },
    ];
    for (const malo of malos) await assertFails(setDoc(suyo(), malo as HistorialEstilo));
  });

  it('cada cual lo suyo; lo ven los de la liga', async () => {
    await assertFails(setDoc(suyo('bea'), apuntarEstilo(VIEJO, DESNUDA, CON_ALAS, Date.now())!));
    await assertSucceeds(getDoc(suyo('bea')));
    await assertFails(getDoc(suyo('carla')));
    await assertFails(deleteDoc(suyo('bea')));
    await assertSucceeds(deleteDoc(suyo()));
  });
});

describe('las visitas, con envidia y con casa', () => {
  const LUJO = { fondo: 'fondo_palacio', alfombra: 'alfombra_real', cama: 'cama_real', cuenco: 'cuenco_oro', adorno: 'adorno_vitrina' } as const;

  async function visita(suya: Mascota, accion: 'jugar' | 'banar', suerte: Suerte) {
    await sembrar(suya);
    const ahora = Date.now();
    const despues = hacerAjena(suya, accion, ahora, HOY, 'bea', { cobros: 1 }, suerte);
    const db = entorno.authenticatedContext('bea').firestore();
    const { id, cuando: _, ...asiento } = asientoDe(despues);
    const ref = doc(db, 'torneos', TORNEO, 'mascotas', 'ana');
    const lote = writeBatch(db);
    lote.set(ref, despues);
    lote.set(doc(ref, 'visitas', id), { ...asiento, cuando: serverTimestamp() });
    return { lote, despues, ahora };
  }

  // Las reglas nuevas de la app aún no rigen antes de su fecha: se mide ya con ellas.
  const toda = (ritmo: number): Suerte => ({ ...SIN_SUERTE, animo: [{ desde: 0, hasta: Infinity, ritmo }] });

  it('a una vieja muerta de envidia se la puede bañar', async () => {
    const { lote } = await visita(BASE, 'banar', toda(1.3));
    await assertSucceeds(lote.commit());
  });

  it('con el mejor comedero también, y sin colarle comida', async () => {
    const joven = { ...BASE, adoptada: AHORA - 20 * DIA, casa: LUJO };
    const { lote, despues, ahora } = await visita(joven, 'banar', SIN_SUERTE);
    await assertSucceeds(lote.commit());
    await sembrar(joven);
    const tope = estadoAhora(joven, ahora).hambre;
    const db = entorno.authenticatedContext('bea').firestore();
    await assertFails(
      setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp({ ...despues, hambre: Math.min(100, tope + 9) }))
    );
  });

  it('colocar un mueble recién comprado, con lo de antes ya cobrado', async () => {
    await sembrar(BASE);
    const compra = comprarMueble(BASE, 'cuenco_oro', 1000, HOY);
    if (!compra.ok) throw new Error(compra.motivo);
    const despues = mudar(BASE, compra.mascota, Date.now(), HOY);
    const db = entorno.authenticatedContext('ana').firestore();
    await assertSucceeds(setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(despues)));
  });
});
