import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adoptar, hacerAjena } from '../src/game/mascotas';
import {
  VISITAS_A_LA_VISTA,
  asientoDe,
  comidasDeHoy,
  cuandoFue,
  fraseDeVisita,
  idDeVisita,
  ultimasVisitas,
  type VisitaGuardada,
} from '../src/game/visitas';

const HOY = '2026-08-14';
const AYER = '2026-08-13';
const T0 = Date.UTC(2026, 7, 14, 12);
const HORA = 3_600_000;

function visita(extra: Partial<VisitaGuardada> = {}): VisitaGuardada {
  return { id: 'x', quien: 'lucia', que: 'jugar', cuando: T0, dia: HOY, ...extra };
}

describe('el libro de visitas', () => {
  it('el asiento sale de la firma de la mascota recién cuidada', () => {
    const cuidada = hacerAjena(adoptar('panda', 'Nube', T0 - HORA, HOY), 'alimentar', T0, HOY, 'lucia', {
      alimento: 'tarta',
    });
    assert.deepEqual(asientoDe(cuidada, 'tarta'), {
      id: idDeVisita('lucia', T0),
      quien: 'lucia',
      que: 'alimentar',
      alimento: 'tarta',
      cuando: T0,
      dia: HOY,
    });
  });

  it('si no fue de comer, no lleva comida', () => {
    const cuidada = hacerAjena(adoptar('panda', 'Nube', T0 - HORA, HOY), 'banar', T0, HOY, 'lucia');
    assert.equal('alimento' in asientoDe(cuidada, 'tarta'), false);
  });

  it('dice qué comida fue', () => {
    assert.equal(
      fraseDeVisita(visita({ que: 'alimentar', alimento: 'tarta' }), 'Lucía'),
      'Lucía le dio 🍰 tarta'
    );
    assert.equal(fraseDeVisita(visita({ que: 'jugar' }), 'Pepe'), 'Pepe jugó con ella');
    assert.equal(fraseDeVisita(visita({ que: 'banar' }), 'Pepe'), 'Pepe la bañó');
    assert.equal(fraseDeVisita(visita({ que: 'acariciar' }), 'Pepe'), 'Pepe le hizo mimos');
  });

  it('cuándo fue, en palabras', () => {
    assert.equal(cuandoFue(T0, T0 + 30_000), 'ahora mismo');
    assert.equal(cuandoFue(T0, T0 + 25 * 60_000), 'hace 25 min');
    assert.equal(cuandoFue(T0, T0 + HORA), 'hace una hora');
    assert.equal(cuandoFue(T0, T0 + 2 * HORA), 'hace 2 h');
    assert.equal(cuandoFue(T0, T0 + 30 * HORA), 'ayer');
    assert.equal(cuandoFue(T0, T0 + 80 * HORA), 'hace 3 días');
  });

  it('las más nuevas primero, y no más de las que caben', () => {
    const muchas = Array.from({ length: 35 }, (_, i) => visita({ id: `v${i}`, cuando: T0 + i }));
    const vistas = ultimasVisitas(muchas);
    assert.equal(vistas.length, VISITAS_A_LA_VISTA);
    assert.equal(vistas[0].id, 'v34');
    assert.equal(vistas[1].id, 'v33');
  });

  it('quién le ha dado de comer hoy, y cuántas veces', () => {
    const visitas = [
      visita({ quien: 'lucia', que: 'alimentar', alimento: 'tarta' }),
      visita({ quien: 'pepe', que: 'alimentar', alimento: 'manzana' }),
      visita({ quien: 'lucia', que: 'alimentar', alimento: 'galleta' }),
      // Jugar no es dar de comer, y lo de ayer no es de hoy.
      visita({ quien: 'pepe', que: 'jugar' }),
      visita({ quien: 'pepe', que: 'alimentar', dia: AYER }),
    ];
    assert.deepEqual(comidasDeHoy(visitas, HOY), [
      { quien: 'lucia', veces: 2 },
      { quien: 'pepe', veces: 1 },
    ]);
    assert.deepEqual(comidasDeHoy([], HOY), []);
  });
});
