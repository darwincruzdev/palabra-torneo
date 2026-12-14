import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Medida } from '../src/game/logros';
import { logrosDeHoy, sprayRecomendado } from '../src/game/recomendado';

const HOY = '2026-08-15';

/** Una medida ya desbloqueada, con la fecha en que se consiguió. */
function hecho(fecha: string | null): Medida {
  return { hechos: 1, meta: 1, desbloqueado: true, fecha };
}

function pendiente(): Medida {
  return { hechos: 0, meta: 1, desbloqueado: false, fecha: null };
}

const BIEN = { intentos: 2, acertada: true };
const REGULAR = { intentos: 4, acertada: true };
const MAL = { intentos: 6, acertada: true };
const FALLADA = { intentos: 6, acertada: false };

describe('el spray que se recomienda al terminar', () => {
  it('sin sprays desbloqueados no recomienda nada, que es lo que impide abrir el selector', () => {
    assert.equal(sprayRecomendado([], BIEN), null);
    assert.equal(sprayRecomendado([], FALLADA, ['gg']), null);
  });

  it('un logro conseguido hoy manda sobre todo lo demás', () => {
    // Acertó a la primera, que pediría celebración, pero hoy ha estrenado
    // CEREBRITO: se estrena.
    const elegido = sprayRecomendado(['gg', 'ez', 'cerebrito'], BIEN, ['cerebrito']);
    assert.equal(elegido, 'cerebrito');
  });

  it('entre varios estrenos de hoy se queda con el más raro', () => {
    const elegido = sprayRecomendado(
      ['gg', 'cerebrito', 'racha30'],
      REGULAR,
      ['gg', 'cerebrito', 'racha30']
    );
    // racha30 es épico; cerebrito, raro; gg, común.
    assert.equal(elegido, 'racha30');
  });

  it('un logro de hoy que no tiene desbloqueado no cuenta', () => {
    const elegido = sprayRecomendado(['gg', 'ez'], BIEN, ['racha30']);
    assert.equal(elegido, 'ez');
  });

  it('acertar pronto saca uno de celebración', () => {
    assert.equal(sprayRecomendado(['f', 'gg', 'ez'], { intentos: 1, acertada: true }), 'ez');
    assert.equal(sprayRecomendado(['f', 'gg', 'ez'], BIEN), 'ez');
  });

  it('sufrir saca uno de sufrimiento, se acierte o no', () => {
    assert.equal(sprayRecomendado(['ez', 'gg', 'f'], MAL), 'f');
    assert.equal(sprayRecomendado(['ez', 'gg', 'f'], FALLADA), 'f');
    assert.equal(sprayRecomendado(['ez', 'gg', 'f'], { intentos: 5, acertada: true }), 'f');
  });

  it('fallar es sufrir aunque se gaste un solo intento', () => {
    assert.equal(sprayRecomendado(['ez', 'f'], { intentos: 1, acertada: false }), 'f');
  });

  it('un día del montón no celebra ni sufre: tira del más raro', () => {
    // 3 y 4 intentos no cuentan nada, así que manda la rareza.
    assert.equal(sprayRecomendado(['gg', 'cerebrito', 'racha30'], REGULAR), 'racha30');
    assert.equal(
      sprayRecomendado(['gg', 'cerebrito', 'racha30'], { intentos: 3, acertada: true }),
      'racha30'
    );
  });

  it('si no tiene ninguno de la lista que tocaba, cae en el más raro', () => {
    // Ganó pronto, pero no tiene ni EZ ni CEREBRITO ni BRUJERÍA ni EL MÁS LISTO
    // ni GG: se queda con lo mejor que lleve.
    const elegido = sprayRecomendado(['novato', 'racha30'], BIEN);
    assert.equal(elegido, 'racha30');
  });

  it('con un solo spray, ése es', () => {
    assert.equal(sprayRecomendado(['novato'], FALLADA), 'novato');
  });

  it('un mítico gana a un legendario cuando manda la rareza', () => {
    assert.equal(sprayRecomendado(['pi', 'mesPerfecto'], REGULAR), 'mesPerfecto');
  });

  it('un id que no está en el catálogo no se cuela por encima de uno real', () => {
    assert.equal(sprayRecomendado(['inventado', 'cerebrito'], REGULAR), 'cerebrito');
  });
});

describe('los logros conseguidos hoy', () => {
  it('son los desbloqueados con la fecha de hoy', () => {
    const medido = new Map<string, Medida>([
      ['gg', hecho(null)],
      ['cerebrito', hecho(HOY)],
      ['racha7', hecho('2026-08-14')],
      ['racha30', pendiente()],
    ]);
    assert.deepEqual(logrosDeHoy(medido, HOY), ['cerebrito']);
  });

  it('los básicos, que no tienen fecha, no salen como estrenos de hoy', () => {
    const medido = new Map<string, Medida>([['gg', hecho(null)]]);
    assert.deepEqual(logrosDeHoy(medido, HOY), []);
  });

  it('sin nada de hoy, la lista va vacía', () => {
    const medido = new Map<string, Medida>([['racha7', hecho('2026-08-01')]]);
    assert.deepEqual(logrosDeHoy(medido, HOY), []);
  });
});
