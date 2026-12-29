import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMIDA_POR_INTENTO,
  cobroQueManda,
  comidaDePractica,
  conPractica,
  jugadaParaCobro,
  practicaPorDia,
} from '../src/game/practica';
import { despensaDe, TOPE_DESPENSA, type Mascota } from '../src/game/mascotas';

const HOY = '2026-08-15';

function mascota(desde: string): Mascota {
  return {
    especie: 'conejo',
    nombre: 'Pip',
    adoptada: 1,
    hambre: 80,
    limpieza: 100,
    felicidad: 90,
    salud: 100,
    peso: 100,
    medida: 1,
    gastado: 0,
    desde,
    comido: {},
    crecimiento: 0.6,
    cerrado: '2026-08-14',
    ayunos: 0,
    ultimoDia: HOY,
    racha: 1,
    etapa: 0,
  };
}

describe('la comida de La diaria', () => {
  it('da 5, 4, 3, 2, 1 y 0 según el intento', () => {
    assert.deepEqual([...COMIDA_POR_INTENTO], [5, 4, 3, 2, 1, 0]);
    assert.equal(comidaDePractica(1, true), 5);
    assert.equal(comidaDePractica(2, true), 4);
    assert.equal(comidaDePractica(3, true), 3);
    assert.equal(comidaDePractica(4, true), 2);
    assert.equal(comidaDePractica(5, true), 1);
    assert.equal(comidaDePractica(6, true), 0);
  });

  it('fallar no da nada, se llegue al intento que se llegue', () => {
    assert.equal(comidaDePractica(6, false), 0);
    assert.equal(comidaDePractica(1, false), 0);
  });

  it('un intento imposible no inventa comida', () => {
    assert.equal(comidaDePractica(0, true), 0);
    assert.equal(comidaDePractica(7, true), 0);
  });
});

describe('el cobro diario único', () => {
  const primero = { fecha: HOY, intentos: 2, acertada: true, comida: 4 };
  const segundo = { fecha: HOY, intentos: 1, acertada: true, comida: 5 };

  it('el primer cobro se queda, aunque el segundo sea mejor', () => {
    assert.deepEqual(cobroQueManda(null, primero), primero);
    assert.deepEqual(cobroQueManda(primero, segundo), primero);
  });

  it('la despensa no suma dos veces el mismo día', () => {
    const una = practicaPorDia([primero]);
    const otra = practicaPorDia([cobroQueManda(primero, segundo)]);
    assert.deepEqual(una, { [HOY]: 4 });
    assert.deepEqual(otra, { [HOY]: 4 });
  });
});

describe('la partida con la que se cobra', () => {
  const ganada = { intentos: ['junto'], estado: 'ganada' as const };
  const aMedias = { intentos: ['coral'], estado: 'jugando' as const };

  it('si el servidor ya la tiene cerrada, manda esa', () => {
    assert.deepEqual(jugadaParaCobro(ganada, { intentos: ['junto', 'coral'], estado: 'ganada' }), {
      intentos: ['junto', 'coral'],
      estado: 'ganada',
    });
  });

  it('si sólo está en el móvil, se cobra con esa: es el caso de antes del despliegue', () => {
    assert.deepEqual(jugadaParaCobro(ganada, null), ganada);
  });

  it('una partida a medias no cobra', () => {
    assert.equal(jugadaParaCobro(aMedias, null), null);
    assert.equal(jugadaParaCobro(null, aMedias), null);
  });
});

describe('la práctica en la despensa', () => {
  it('se suma a la comida de la jornada, en cada mascota', () => {
    const ganado = conPractica({ [HOY]: 3 }, { [HOY]: 5 });
    assert.equal(despensaDe(ganado, mascota(HOY), HOY), 8);
  });

  it('respeta el tope de 150 al cruzar la medianoche', () => {
    const ganado: Record<string, number> = {};
    const practica: Record<string, number> = {};
    for (let d = 1; d <= 20; d += 1) {
      const fecha = `2026-07-${String(d).padStart(2, '0')}`;
      ganado[fecha] = 7;
      practica[fecha] = 5;
    }
    const junto = conPractica(ganado, practica);
    assert.equal(despensaDe(junto, mascota('2026-07-01'), HOY), TOPE_DESPENSA);
  });
});
