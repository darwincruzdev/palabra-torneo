import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MINIMO_PARA_BRONCE,
  MINIMO_PARA_PLATA,
  medallasPorJugador,
  palmares,
  podios,
  podiosDeResumenes,
  puntosDeVitrina,
  resumirMeses,
} from '../src/game/clasificacion';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import { REGLAS_POR_DEFECTO } from '../src/game/reglas';
import type { DiaTorneo, ResultadoDia, Torneo } from '../src/tipos';

/**
 * El podio de cada mes: oro, plata y bronce.
 *
 * Todo sale de la misma tabla que ya se veía, mirada entera en vez de sólo por
 * arriba. Por eso los meses de antes del podio también lo tienen: no hay nada
 * que reconstruir.
 */

const QUIENES = ['ana', 'bea', 'caj', 'dan', 'eva'];

const TORNEO: Torneo = {
  id: 't1',
  nombre: 'Familia',
  codigo: 'ABC123',
  semilla: 'semilla',
  propietario: 'ana',
  miembros: QUIENES,
  perfiles: Object.fromEntries(
    QUIENES.map((uid) => [uid, { nombre: uid, avatar: AVATAR_POR_DEFECTO }])
  ),
  fechaInicio: '2026-08-01',
  creado: 0,
  reglas: { ...REGLAS_POR_DEFECTO, faltaPorNoJugar: false },
};

/** Un mes cerrado: el de agosto, visto desde septiembre. */
const HOY = '2026-09-02';

function resultado(uid: string, puntos: number, intentos = 3): ResultadoDia {
  return {
    uid,
    nombre: uid,
    avatar: AVATAR_POR_DEFECTO,
    intentos,
    acertada: puntos > 0,
    puntos,
    patron: '',
  };
}

/** Una jornada con lo que sacó cada uno: `{ana: 7, bea: 5}`. */
function jornada(fecha: string, puntos: Record<string, number>): DiaTorneo {
  return {
    fecha,
    resultados: Object.fromEntries(
      Object.entries(puntos).map(([uid, p]) => [uid, resultado(uid, p)])
    ),
  };
}

/** El podio de agosto con esos puntos, en un torneo con las normas que sea. */
function podioDeAgosto(puntos: Record<string, number>, torneo: Torneo = TORNEO) {
  return podios(torneo, [jornada('2026-08-10', puntos)], HOY)[0];
}

describe('el podio de un mes', () => {
  it('reparte los tres metales por orden de tabla', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 5, caj: 4, dan: 3 });
    assert.deepEqual(podio.oro, ['ana']);
    assert.deepEqual(podio.plata, ['bea']);
    assert.deepEqual(podio.bronce, ['caj']);
  });

  it('el cuarto no se lleva nada', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 5, caj: 4, dan: 3 });
    assert.ok(![...podio.oro, ...podio.plata, ...podio.bronce].includes('dan'));
  });

  it('con dos jugando sólo hay oro: ir segundo de dos no es plata', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 5 });
    assert.deepEqual(podio.oro, ['ana']);
    assert.deepEqual(podio.plata, []);
    assert.deepEqual(podio.bronce, []);
  });

  it('con tres hay plata, pero no bronce: el tercero de tres es el último', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 5, caj: 4 });
    assert.deepEqual(podio.plata, ['bea']);
    assert.deepEqual(podio.bronce, []);
  });

  it('los mínimos son los que dicen las constantes', () => {
    assert.equal(MINIMO_PARA_PLATA, 3);
    assert.equal(MINIMO_PARA_BRONCE, 4);
  });

  it('sólo cuentan los que sumaron algo', () => {
    // Cuatro en la tabla, pero dos sin puntuar: no hay cuatro candidatos, así
    // que no hay bronce.
    const podio = podioDeAgosto({ ana: 7, bea: 5, caj: 4, dan: 0 });
    assert.deepEqual(podio.bronce, []);
    const conCero = podioDeAgosto({ ana: 7, bea: 0, caj: 0 });
    assert.deepEqual(conCero.oro, ['ana']);
    assert.deepEqual(conCero.plata, []);
  });

  it('un mes en el que nadie sumó no tiene podio', () => {
    assert.equal(podios(TORNEO, [jornada('2026-08-10', { ana: 0, bea: 0 })], HOY).length, 0);
  });

  it('dos oros se comen la plata y el siguiente coge el bronce', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 7, caj: 4, dan: 3 });
    assert.deepEqual(podio.oro.sort(), ['ana', 'bea']);
    assert.deepEqual(podio.plata, []);
    assert.deepEqual(podio.bronce, ['caj']);
  });

  it('dos platas dejan el mes sin bronce', () => {
    const podio = podioDeAgosto({ ana: 9, bea: 5, caj: 5, dan: 3 });
    assert.deepEqual(podio.oro, ['ana']);
    assert.deepEqual(podio.plata.sort(), ['bea', 'caj']);
    assert.deepEqual(podio.bronce, []);
  });

  it('el bronce también se comparte', () => {
    const podio = podioDeAgosto({ ana: 9, bea: 7, caj: 5, dan: 5 });
    assert.deepEqual(podio.bronce.sort(), ['caj', 'dan']);
  });

  it('el mes en curso no reparte nada', () => {
    const dias = [jornada('2026-09-01', { ana: 7, bea: 5, caj: 4, dan: 3 })];
    assert.equal(podios(TORNEO, dias, HOY).length, 0);
  });
});

describe('el podio y los empates a mano', () => {
  const A_MANO: Torneo = {
    ...TORNEO,
    reglas: { ...TORNEO.reglas!, desempateManual: true },
  };

  it('mientras no se decida, el mes no reparte ni plata ni bronce', () => {
    const podio = podioDeAgosto({ ana: 7, bea: 7, caj: 4, dan: 3 }, A_MANO);
    assert.equal(podio.pendiente, true);
    assert.deepEqual(podio.oro.sort(), ['ana', 'bea']);
    assert.deepEqual(podio.plata, []);
    assert.deepEqual(podio.bronce, []);
  });

  it('decidido el duelo, quien lo pierde se queda la plata', () => {
    const decidido: Torneo = { ...A_MANO, desempates: { '2026-08': 'ana' } };
    const podio = podioDeAgosto({ ana: 7, bea: 7, caj: 4, dan: 3 }, decidido);
    assert.equal(podio.pendiente, undefined);
    assert.deepEqual(podio.oro, ['ana']);
    assert.deepEqual(podio.plata, ['bea']);
    assert.deepEqual(podio.bronce, ['caj']);
  });

  it('un desempate a dedo, de alguien que no empató, no cuela', () => {
    const inventado: Torneo = { ...A_MANO, desempates: { '2026-08': 'caj' } };
    const podio = podioDeAgosto({ ana: 7, bea: 7, caj: 4, dan: 3 }, inventado);
    assert.equal(podio.pendiente, true);
    assert.ok(!podio.oro.includes('caj'));
  });
});

describe('el palmarés sigue siendo el oro', () => {
  it('palmares devuelve los primeros, no el podio entero', () => {
    const dias = [jornada('2026-08-10', { ana: 7, bea: 5, caj: 4, dan: 3 })];
    assert.deepEqual(palmares(TORNEO, dias, HOY), [{ mes: '2026-08', uids: ['ana'] }]);
  });

  it('un mes pendiente sigue marcándose como pendiente', () => {
    const aMano: Torneo = { ...TORNEO, reglas: { ...TORNEO.reglas!, desempateManual: true } };
    const dias = [jornada('2026-08-10', { ana: 7, bea: 7 })];
    const [trofeo] = palmares(aMano, dias, HOY);
    assert.equal(trofeo.pendiente, true);
  });
});

describe('el medallero', () => {
  const dias = [
    jornada('2026-08-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
    jornada('2026-09-10', { bea: 7, ana: 5, caj: 4, dan: 3 }),
  ];
  const lista = podios(TORNEO, dias, '2026-10-02');

  it('cuenta las medallas de cada metal', () => {
    const medallas = medallasPorJugador(lista);
    assert.deepEqual(medallas.ana, { oro: 1, plata: 1, bronce: 0 });
    assert.deepEqual(medallas.bea, { oro: 1, plata: 1, bronce: 0 });
    assert.deepEqual(medallas.caj, { oro: 0, plata: 0, bronce: 2 });
  });

  it('quien no tiene ninguna no sale', () => {
    assert.equal(medallasPorJugador(lista).dan, undefined);
  });

  it('un mes compartido cuenta entero para cada uno', () => {
    const compartido = podios(TORNEO, [jornada('2026-08-10', { ana: 7, bea: 7 })], HOY);
    const medallas = medallasPorJugador(compartido);
    assert.equal(medallas.ana.oro, 1);
    assert.equal(medallas.bea.oro, 1);
  });

  it('un mes pendiente no cuenta para nadie', () => {
    const aMano: Torneo = { ...TORNEO, reglas: { ...TORNEO.reglas!, desempateManual: true } };
    const pendiente = podios(aMano, [jornada('2026-08-10', { ana: 7, bea: 7 })], HOY);
    assert.deepEqual(medallasPorJugador(pendiente), {});
  });

  it('la vitrina vale 3, 2 y 1', () => {
    assert.equal(puntosDeVitrina({ oro: 1, plata: 0, bronce: 0 }), 3);
    assert.equal(puntosDeVitrina({ oro: 0, plata: 1, bronce: 0 }), 2);
    assert.equal(puntosDeVitrina({ oro: 0, plata: 0, bronce: 1 }), 1);
    assert.equal(puntosDeVitrina({ oro: 2, plata: 3, bronce: 4 }), 16);
    assert.equal(puntosDeVitrina(undefined), 0);
  });
});

describe('el podio sobrevive al resumen de los meses', () => {
  const dias = [jornada('2026-08-10', { ana: 7, bea: 5, caj: 4, dan: 3 })];

  it('el resumen guarda los tres metales', () => {
    const [resumen] = resumirMeses(TORNEO, dias, HOY);
    assert.deepEqual(resumen.ganadores, ['ana']);
    assert.deepEqual(resumen.plata, ['bea']);
    assert.deepEqual(resumen.bronce, ['caj']);
  });

  it('y se vuelve a sacar de él sin el historial', () => {
    const resumenes = resumirMeses(TORNEO, dias, HOY);
    assert.deepEqual(podiosDeResumenes(resumenes), podios(TORNEO, dias, HOY));
  });

  it('un resumen viejo, sin plata ni bronce, no revienta', () => {
    const viejo = resumirMeses(TORNEO, dias, HOY).map(({ plata: _p, bronce: _b, ...resto }) => resto);
    const [podio] = podiosDeResumenes(viejo);
    assert.deepEqual(podio.oro, ['ana']);
    assert.deepEqual(podio.plata, []);
    assert.deepEqual(podio.bronce, []);
  });
});
