import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BAREMO_ACTUAL, TOTAL_MAXIMO } from '../src/game/arcade';
import {
  LADDER_DESDE,
  PLAZAS_CON_PREMIO,
  comidaDelLadder,
  diaDelPremio,
  ladder,
  miPuesto,
  premioDe,
  premiosDelLadder,
} from '../src/game/ladder';
import { TOPE_DESPENSA, despensaDe, type Mascota } from '../src/game/mascotas';
import type { RecordArcade } from '../src/tipos';

/**
 * El ladder de arcade: la carrera mensual de cada liga.
 *
 * No se guarda ningún ranking: se ordenan las marcas que cada cual apuntó en
 * su mes, y el premio se deriva del puesto. Por eso no hay nada que cerrar a
 * medianoche ni forma de cobrar dos veces.
 */

const MIEMBROS = ['ana', 'bea', 'caj', 'dan'];

function marca(
  total: number,
  { segundos = 200, acertadas = 5, fecha = '2026-12-10' } = {}
): RecordArcade {
  return {
    puntos: total,
    total,
    segundos,
    acertadas,
    intentos: 12,
    fecha,
    baremo: BAREMO_ACTUAL,
  };
}

/** Una marca del baremo viejo: no compite. */
const vieja = (puntos: number): RecordArcade => ({
  puntos,
  segundos: 100,
  acertadas: 5,
  intentos: 10,
  fecha: '2026-12-02',
});

describe('el premio de cada puesto', () => {
  it('del 1.º al 10.º: de diez a uno', () => {
    assert.equal(premioDe(1), 10);
    assert.equal(premioDe(2), 9);
    assert.equal(premioDe(10), 1);
  });

  it('del 11.º en adelante no se cobra nada', () => {
    assert.equal(premioDe(11), 0);
    assert.equal(premioDe(40), 0);
  });

  it('las plazas con premio son diez', () => {
    assert.equal(PLAZAS_CON_PREMIO, 10);
    assert.equal(premioDe(PLAZAS_CON_PREMIO), 1);
  });

  it('un puesto que no existe no paga', () => {
    assert.equal(premioDe(0), 0);
    assert.equal(premioDe(-3), 0);
  });
});

describe('el orden del ladder', () => {
  it('manda la puntuación', () => {
    const filas = ladder({ ana: marca(80), bea: marca(140), caj: marca(100) }, MIEMBROS);
    assert.deepEqual(
      filas.map((f) => f.uid),
      ['bea', 'caj', 'ana']
    );
    assert.deepEqual(
      filas.map((f) => f.puesto),
      [1, 2, 3]
    );
  });

  it('a igualdad de puntos, quien acertó más palabras', () => {
    const filas = ladder(
      { ana: marca(100, { acertadas: 4 }), bea: marca(100, { acertadas: 5 }) },
      MIEMBROS
    );
    assert.equal(filas[0].uid, 'bea');
  });

  it('luego el reloj', () => {
    const filas = ladder(
      { ana: marca(100, { segundos: 300 }), bea: marca(100, { segundos: 90 }) },
      MIEMBROS
    );
    assert.equal(filas[0].uid, 'bea');
  });

  it('y por último quien llegó antes a esa marca', () => {
    const filas = ladder(
      {
        ana: marca(100, { fecha: '2026-12-20' }),
        bea: marca(100, { fecha: '2026-12-03' }),
      },
      MIEMBROS
    );
    assert.equal(filas[0].uid, 'bea');
  });

  it('dos marcas idénticas comparten puesto y se comen el siguiente', () => {
    const filas = ladder(
      { ana: marca(100), bea: marca(100), caj: marca(50) },
      MIEMBROS
    );
    assert.deepEqual(
      filas.map((f) => f.puesto),
      [1, 1, 3]
    );
    // Las dos cobran lo del primero; el tercero cobra lo del tercero.
    assert.deepEqual(
      filas.map((f) => f.premio),
      [10, 10, 8]
    );
  });

  it('quien no jugó ese mes no sale', () => {
    const filas = ladder({ ana: marca(100) }, MIEMBROS);
    assert.deepEqual(
      filas.map((f) => f.uid),
      ['ana']
    );
  });

  it('las marcas de quien no es de la liga no entran', () => {
    const filas = ladder({ ana: marca(100), forastero: marca(250) }, MIEMBROS);
    assert.deepEqual(
      filas.map((f) => f.uid),
      ['ana']
    );
  });

  it('las del baremo viejo tampoco: salían de otra fórmula', () => {
    const filas = ladder({ ana: marca(60), bea: vieja(300) }, MIEMBROS);
    assert.deepEqual(
      filas.map((f) => f.uid),
      ['ana']
    );
  });

  it('un mes sin nadie es un ladder vacío', () => {
    assert.deepEqual(ladder({}, MIEMBROS), []);
  });

  it('nadie puede pasar del techo de una ronda', () => {
    const filas = ladder({ ana: marca(TOTAL_MAXIMO) }, MIEMBROS);
    assert.equal(filas[0].total, TOTAL_MAXIMO);
  });
});

describe('lo que paga el mes', () => {
  const filas = ladder(
    { ana: marca(200), bea: marca(150), caj: marca(100), dan: marca(50) },
    MIEMBROS
  );

  it('cada uno cobra lo de su puesto', () => {
    assert.deepEqual(premiosDelLadder(filas), { ana: 10, bea: 9, caj: 8, dan: 7 });
  });

  it('con pocos jugadores se cobra igual: el puesto manda, no el tamaño', () => {
    // Decidido así a propósito: en una liga de cuatro, el cuarto cobra siete.
    assert.equal(premiosDelLadder(filas).dan, 7);
  });

  it('se cobra el día 1 del mes siguiente', () => {
    assert.equal(diaDelPremio('2026-12'), '2027-01-01');
    assert.equal(diaDelPremio('2026-08'), '2026-09-01');
  });

  it('la comida sale fechada, lista para la despensa', () => {
    assert.deepEqual(comidaDelLadder('2026-12', filas, 'bea'), { '2027-01-01': 9 });
  });

  it('quien no cobró no recibe nada que sumar', () => {
    assert.deepEqual(comidaDelLadder('2026-12', [], 'ana'), {});
  });

  it('el premio pasa por el tope de la despensa como todo lo demás', () => {
    const bicho = { desde: '2027-01-01', comido: {}, donado: {}, comprado: {} } as Mascota;
    const premio = comidaDelLadder('2026-12', filas, 'ana');
    // Diez raciones el día 1, y ni una más por haberlas ganado en diciembre.
    assert.equal(despensaDe(premio, bicho, '2027-01-01'), 10);
    assert.ok(despensaDe(premio, bicho, '2027-01-01') <= TOPE_DESPENSA);
  });

  it('mi puesto se encuentra, y no se inventa', () => {
    assert.equal(miPuesto(filas, 'caj')?.puesto, 3);
    assert.equal(miPuesto(filas, 'nadie'), null);
    assert.equal(miPuesto(filas, null), null);
  });
});

describe('desde cuándo hay ladder', () => {
  it('empieza en diciembre de 2026, que es cuando se apuntan las marcas', () => {
    assert.equal(LADDER_DESDE, '2026-12');
  });
});
