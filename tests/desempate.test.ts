import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aplicarDesempate,
  empatesPendientes,
  ganadorPorCriterios,
  palmares,
  puedeDesempatar,
  trofeosDeResumenes,
  trofeosPorJugador,
} from '../src/game/clasificacion';
import { REGLAS_POR_DEFECTO } from '../src/game/reglas';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import { marcoDe, tituloPorDefecto } from '../src/game/rangos';
import type { DiaTorneo, FilaClasificacion, ResultadoDia, ResumenMes, Torneo } from '../src/tipos';

const TORNEO: Torneo = {
  id: 't1',
  nombre: 'Familia',
  codigo: 'ABC123',
  semilla: 'semilla',
  propietario: 'ana',
  miembros: ['ana', 'bea', 'caj'],
  perfiles: {
    ana: { nombre: 'Ana', avatar: AVATAR_POR_DEFECTO },
    bea: { nombre: 'Bea', avatar: AVATAR_POR_DEFECTO },
    caj: { nombre: 'Carlos', avatar: AVATAR_POR_DEFECTO },
  },
  fechaInicio: '2026-07-01',
  creado: 0,
  reglas: { ...REGLAS_POR_DEFECTO, desempateManual: true, faltaPorNoJugar: false },
};

function fila(
  uid: string,
  puntos: number,
  aciertos: number,
  mediaIntentos: number | null
): FilaClasificacion {
  return {
    uid,
    nombre: uid,
    avatar: AVATAR_POR_DEFECTO,
    puntos,
    jugadas: aciertos,
    faltas: 0,
    aciertos,
    intentosTotales: mediaIntentos === null ? 0 : Math.round(mediaIntentos * aciertos),
    mediaIntentos,
  };
}

function resumen(filas: FilaClasificacion[], ganadores: string[]): ResumenMes {
  return { mes: '2026-07', filas, ganadores, pendiente: true, jornadas: 10 };
}

describe('quién puede resolver un empate', () => {
  it('sólo el fundador', () => {
    assert.equal(puedeDesempatar(TORNEO, 'ana'), true);
    assert.equal(puedeDesempatar(TORNEO, 'bea'), false);
    assert.equal(puedeDesempatar(TORNEO, 'caj'), false);
  });

  it('nadie sin sesión', () => {
    assert.equal(puedeDesempatar(TORNEO, null), false);
  });

  it('es la misma condición que exige el servidor', () => {
    // La regla de Firestore deja tocar `desempates` sólo al propietario, así
    // que enseñar el botón a otro sería prometer algo que va a fallar.
    assert.equal(puedeDesempatar(TORNEO, TORNEO.propietario), true);
  });
});

describe('resuelto por duelo: lo marca el fundador', () => {
  /** Empate absoluto: mismos puntos, aciertos y media. */
  const empatado: DiaTorneo[] = [
    {
      fecha: '2026-07-01',
      resultados: {
        ana: res('ana', 5),
        bea: res('bea', 5),
      },
    },
  ];

  it('sin decidir, el mes queda pendiente y no da copa a nadie', () => {
    const trofeos = palmares(TORNEO, empatado, '2026-08-01');
    assert.equal(trofeos[0].pendiente, true);
    assert.deepEqual(trofeosPorJugador(trofeos), {});
  });

  it('decidido, la copa es de quien diga el fundador', () => {
    const decidido: Torneo = { ...TORNEO, desempates: { '2026-07': 'bea' } };
    const trofeos = palmares(decidido, empatado, '2026-08-01');
    assert.deepEqual(trofeos, [{ mes: '2026-07', uids: ['bea'] }]);
    assert.deepEqual(trofeosPorJugador(trofeos), { bea: 1 });
  });

  it('el resumen en pantalla se actualiza sin recargar', () => {
    // El palmarés se calculó al traer el historial y el historial ya no está.
    const antes = [resumen([fila('ana', 10, 2, 4), fila('bea', 10, 2, 4)], ['ana', 'bea'])];
    assert.equal(empatesPendientes(antes).length, 1);

    const despues = aplicarDesempate(antes, '2026-07', 'bea');
    assert.deepEqual(despues[0].ganadores, ['bea']);
    assert.equal(despues[0].pendiente, undefined);
    assert.deepEqual(empatesPendientes(despues), []);
  });

  it('no se toca un mes que no empató, ni se corona a quien no estaba', () => {
    const otros = [resumen([fila('ana', 10, 2, 4)], ['ana', 'bea'])];
    assert.deepEqual(aplicarDesempate(otros, '2026-09', 'bea'), otros);
    assert.deepEqual(aplicarDesempate(otros, '2026-07', 'caj'), otros);
  });
});

describe('resuelto por criterios: lo decide la tabla', () => {
  it('gana quien más aciertos tiene', () => {
    const filas = [fila('ana', 10, 2, 4), fila('bea', 10, 3, 4.5)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea']), 'bea');
  });

  it('a igualdad de aciertos, la mejor media', () => {
    const filas = [fila('ana', 10, 3, 3.2), fila('bea', 10, 3, 4.1)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea']), 'ana');
  });

  it('iguales en todo: la tabla no puede decidirlo', () => {
    const filas = [fila('ana', 10, 3, 4), fila('bea', 10, 3, 4)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea']), null);
  });

  it('no mira a quien no empató', () => {
    // Carlos tiene mejor media, pero no está empatado arriba.
    const filas = [fila('ana', 10, 3, 4), fila('bea', 10, 2, 3), fila('caj', 4, 4, 2)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea']), 'ana');
  });

  it('sin media con la que comparar, no inventa un ganador', () => {
    const filas = [fila('ana', 0, 0, null), fila('bea', 0, 0, null)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea']), null);
  });

  it('con tres empatados sale uno solo si destaca', () => {
    const filas = [fila('ana', 9, 2, 4), fila('bea', 9, 3, 4), fila('caj', 9, 2, 3)];
    assert.equal(ganadorPorCriterios(filas, ['ana', 'bea', 'caj']), 'bea');
  });
});

describe('la copa asignada cuenta como cualquier otra', () => {
  const empatado: DiaTorneo[] = [
    { fecha: '2026-07-01', resultados: { ana: res('ana', 5), bea: res('bea', 5) } },
  ];

  it('suma en el recuento que pinta la tabla', () => {
    const decidido: Torneo = { ...TORNEO, desempates: { '2026-07': 'bea' } };
    const resumenes: ResumenMes[] = [
      {
        mes: '2026-07',
        filas: [fila('ana', 5, 1, 2), fila('bea', 5, 1, 2)],
        ganadores: ['bea'],
        jornadas: 1,
      },
    ];
    // Lo que la tabla pinta sale de aquí, no de un contador aparte.
    assert.deepEqual(trofeosPorJugador(trofeosDeResumenes(resumenes)), { bea: 1 });
    assert.deepEqual(trofeosPorJugador(palmares(decidido, empatado, '2026-08-01')), {
      bea: 1,
    });
  });

  it('cuenta para avatares y títulos como las demás', () => {
    // Tres copas, una de ellas la del empate: desbloquea el primer título.
    const resumenes: ResumenMes[] = [
      { mes: '2026-05', filas: [], ganadores: ['bea'], jornadas: 1 },
      { mes: '2026-06', filas: [], ganadores: ['bea'], jornadas: 1 },
      { mes: '2026-07', filas: [], ganadores: ['bea'], jornadas: 1 },
    ];
    const copas = trofeosPorJugador(trofeosDeResumenes(resumenes))['bea'];
    assert.equal(copas, 3);
    assert.equal(tituloPorDefecto(copas)?.id, 'leyenda');
    assert.equal(marcoDe(copas), 'aura');
  });

  it('mientras siga pendiente no desbloquea nada', () => {
    const pendiente: ResumenMes[] = [
      { mes: '2026-05', filas: [], ganadores: ['bea'], jornadas: 1 },
      { mes: '2026-06', filas: [], ganadores: ['bea'], jornadas: 1 },
      { mes: '2026-07', filas: [], ganadores: ['bea', 'ana'], pendiente: true, jornadas: 1 },
    ];
    const copas = trofeosPorJugador(trofeosDeResumenes(pendiente))['bea'];
    assert.equal(copas, 2);
    assert.equal(tituloPorDefecto(copas), null);
  });
});

function res(uid: string, puntos: number): ResultadoDia {
  return {
    uid,
    nombre: uid,
    avatar: AVATAR_POR_DEFECTO,
    intentos: 2,
    acertada: true,
    puntos,
    patron: 'XXXXX',
  };
}
