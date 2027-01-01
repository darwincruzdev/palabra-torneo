import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  campeonDelAno,
  campeonatosDe,
  puedeDecidirCampeon,
  resumenDelAno,
  resumirMeses,
} from '../src/game/clasificacion';
import {
  anoDeCampeon,
  eleccionValida,
  idDeCampeon,
  mandaMasQue,
  marcoDeTitulo,
  tituloDeCampeon,
  tituloPorDefecto,
  tituloPorId,
  titulosDesbloqueados,
} from '../src/game/rangos';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import { REGLAS_POR_DEFECTO } from '../src/game/reglas';
import type { DiaTorneo, ResultadoDia, Torneo } from '../src/tipos';

/**
 * El campeonato del año y el título que deja.
 *
 * El año se decide por medallas: más oros, luego más platas, luego más
 * bronces. Sólo si siguen empatados se mira el año entero, y si ni así, lo
 * resuelve el grupo fuera del juego.
 */

const QUIENES = ['ana', 'bea', 'caj', 'dan'];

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
  fechaInicio: '2026-01-01',
  creado: 0,
  reglas: { ...REGLAS_POR_DEFECTO, faltaPorNoJugar: false },
};

/** Ya estamos en 2027: 2026 está cerrado y reparte título. */
const HOY = '2027-01-15';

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

function jornada(fecha: string, puntos: Record<string, number>, intentos = 3): DiaTorneo {
  return {
    fecha,
    resultados: Object.fromEntries(
      Object.entries(puntos).map(([uid, p]) => [uid, resultado(uid, p, intentos)])
    ),
  };
}

/** Un año con un mes por entrada: `{'2026-01': {ana: 7, bea: 5}}`. */
function anoDe2026(meses: Record<string, Record<string, number>>, torneo = TORNEO) {
  const dias = Object.entries(meses).map(([mes, puntos]) => jornada(`${mes}-10`, puntos));
  return resumirMeses(torneo, dias, HOY);
}

describe('quién gana el año', () => {
  it('manda quien más meses ganó', () => {
    const resumenes = anoDe2026({
      '2026-01': { ana: 7, bea: 5, caj: 4, dan: 3 },
      '2026-02': { ana: 7, bea: 5, caj: 4, dan: 3 },
      '2026-03': { bea: 7, ana: 5, caj: 4, dan: 3 },
    });
    const campeonato = campeonDelAno(TORNEO, resumenes, '2026', HOY);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'oros');
    assert.equal(campeonato.medallas.oro, 2);
  });

  it('empatados a oros, manda la plata', () => {
    const resumenes = anoDe2026({
      // Ana gana enero con Bea segunda; Bea gana febrero con Caj segundo: un
      // oro cada una, pero Bea se llevó además la plata de enero.
      '2026-01': { ana: 7, bea: 5, caj: 4, dan: 3 },
      '2026-02': { bea: 7, caj: 5, dan: 4, ana: 3 },
    });
    const campeonato = campeonDelAno(TORNEO, resumenes, '2026', HOY);
    assert.deepEqual(campeonato.uids, ['bea'], 'un oro cada una, pero Bea tiene una plata');
    assert.equal(campeonato.criterio, 'platas');
  });

  it('empatados a oros y platas, manda el bronce', () => {
    const resumenes = anoDe2026({
      '2026-01': { ana: 7, bea: 5, caj: 4, dan: 3 },
      '2026-02': { bea: 7, ana: 5, dan: 4, caj: 3 },
      // Un mes más para que Ana sume un bronce y Bea no.
      '2026-03': { caj: 7, dan: 5, ana: 4, bea: 3 },
    });
    const campeonato = campeonDelAno(TORNEO, resumenes, '2026', HOY);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'bronces');
  });

  it('con las mismas medallas gana quien más palabras acertó en el año', () => {
    const dias = [
      jornada('2026-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
      jornada('2026-02-10', { bea: 7, ana: 5, caj: 4, dan: 3 }),
      // Un día más en el que sólo acierta Ana: mismo podio, más aciertos.
      jornada('2026-02-11', { ana: 1 }),
    ];
    const campeonato = campeonDelAno(TORNEO, resumirMeses(TORNEO, dias, HOY), '2026', HOY);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'aciertos');
  });

  it('y si también empatan, quien las sacó en menos intentos', () => {
    const dias = [
      { ...jornada('2026-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }) },
      { ...jornada('2026-02-10', { bea: 7, ana: 5, caj: 4, dan: 3 }) },
    ];
    // Ana acierta en dos intentos; Bea, en cinco.
    dias[0].resultados.ana = { ...dias[0].resultados.ana, intentos: 2 };
    dias[1].resultados.ana = { ...dias[1].resultados.ana, intentos: 2 };
    dias[0].resultados.bea = { ...dias[0].resultados.bea, intentos: 5 };
    dias[1].resultados.bea = { ...dias[1].resultados.bea, intentos: 5 };
    const campeonato = campeonDelAno(TORNEO, resumirMeses(TORNEO, dias, HOY), '2026', HOY);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'media');
  });

  it('un año sin nada jugado no tiene campeón', () => {
    assert.deepEqual(campeonDelAno(TORNEO, [], '2026', HOY).uids, []);
  });
});

/**
 * Desde 2027 el metal lo decide todo.
 *
 * Las cuentas del año entero —aciertos y media— resolvían en silencio empates
 * que nadie podía seguir desde la tabla: el título de 2026 se decidió por un
 * acierto de diferencia. Ahora, empatados los tres metales, el año espera a
 * que el fundador diga quién gana.
 */
describe('desde 2027 manda sólo el metal', () => {
  const MANANA = '2028-01-15';

  /** Los mismos casos de antes, jugados en 2027. */
  const masAciertos = [
    jornada('2027-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
    jornada('2027-02-10', { bea: 7, ana: 5, caj: 4, dan: 3 }),
    // Un día más en el que sólo acierta Ana: antes esto la coronaba.
    jornada('2027-02-11', { ana: 1 }),
  ];

  it('más aciertos ya no desempata: el año queda pendiente', () => {
    const campeonato = campeonDelAno(
      TORNEO,
      resumirMeses(TORNEO, masAciertos, MANANA),
      '2027',
      MANANA
    );
    assert.deepEqual(campeonato.uids, ['ana', 'bea']);
    assert.equal(campeonato.criterio, 'empate');
    assert.equal(campeonato.pendiente, true);
  });

  it('ni la media de intentos', () => {
    const dias = [
      { ...jornada('2027-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }) },
      { ...jornada('2027-02-10', { bea: 7, ana: 5, caj: 4, dan: 3 }) },
    ];
    dias[0].resultados.ana = { ...dias[0].resultados.ana, intentos: 2 };
    dias[1].resultados.ana = { ...dias[1].resultados.ana, intentos: 2 };
    dias[0].resultados.bea = { ...dias[0].resultados.bea, intentos: 5 };
    dias[1].resultados.bea = { ...dias[1].resultados.bea, intentos: 5 };
    const campeonato = campeonDelAno(TORNEO, resumirMeses(TORNEO, dias, MANANA), '2027', MANANA);
    assert.deepEqual(campeonato.uids, ['ana', 'bea']);
    assert.equal(campeonato.criterio, 'empate');
  });

  it('pero el metal sigue mandando igual que siempre', () => {
    const dias = [
      jornada('2027-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
      jornada('2027-02-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
      jornada('2027-03-10', { bea: 7, ana: 5, caj: 4, dan: 3 }),
    ];
    const campeonato = campeonDelAno(TORNEO, resumirMeses(TORNEO, dias, MANANA), '2027', MANANA);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'oros');
  });

  it('el fundador lo decide, y sólo entre los que empataron', () => {
    const resumenes = resumirMeses(TORNEO, masAciertos, MANANA);
    const conElegido = { ...TORNEO, campeones: { '2027': 'bea' } };
    const suyo = campeonDelAno(conElegido, resumenes, '2027', MANANA);
    assert.deepEqual(suyo.uids, ['bea']);
    assert.equal(suyo.criterio, 'mano');
    assert.equal(suyo.pendiente, undefined);

    // Caj no empató: señalarlo no cuela, y el año sigue pendiente.
    const aDedo = { ...TORNEO, campeones: { '2027': 'caj' } };
    const colado = campeonDelAno(aDedo, resumenes, '2027', MANANA);
    assert.deepEqual(colado.uids, ['ana', 'bea']);
    assert.equal(colado.pendiente, true);
  });

  it('el título de 2026 no se recalcula: se ganó con las normas de entonces', () => {
    const dias2026 = [
      jornada('2026-01-10', { ana: 7, bea: 5, caj: 4, dan: 3 }),
      jornada('2026-02-10', { bea: 7, ana: 5, caj: 4, dan: 3 }),
      jornada('2026-02-11', { ana: 1 }),
    ];
    const campeonato = campeonDelAno(TORNEO, resumirMeses(TORNEO, dias2026, HOY), '2026', HOY);
    assert.deepEqual(campeonato.uids, ['ana']);
    assert.equal(campeonato.criterio, 'aciertos');
  });
});

describe('el empate absoluto del año', () => {
  /** Dos meses clavados: un oro cada una, mismos aciertos y misma media. */
  const empatado = anoDe2026({
    '2026-01': { ana: 7, bea: 5 },
    '2026-02': { bea: 7, ana: 5 },
  });

  it('queda pendiente, y mientras tanto no es de nadie', () => {
    const campeonato = campeonDelAno(TORNEO, empatado, '2026', HOY);
    assert.deepEqual(campeonato.uids.sort(), ['ana', 'bea']);
    assert.equal(campeonato.criterio, 'empate');
    assert.equal(campeonato.pendiente, true);
  });

  it('en el año en curso no hay nada pendiente: quedan meses', () => {
    const campeonato = campeonDelAno(TORNEO, empatado, '2026', '2026-03-05');
    assert.equal(campeonato.pendiente, undefined);
  });

  it('el fundador lo decide, y entonces el título es suyo', () => {
    const decidido: Torneo = { ...TORNEO, campeones: { '2026': 'bea' } };
    const campeonato = campeonDelAno(decidido, empatado, '2026', HOY);
    assert.deepEqual(campeonato.uids, ['bea']);
    assert.equal(campeonato.criterio, 'mano');
    assert.equal(campeonato.pendiente, undefined);
  });

  it('señalar a quien no empató no cuela', () => {
    const inventado: Torneo = { ...TORNEO, campeones: { '2026': 'caj' } };
    const campeonato = campeonDelAno(inventado, empatado, '2026', HOY);
    assert.ok(!campeonato.uids.includes('caj'));
    assert.equal(campeonato.pendiente, true);
  });

  it('tampoco se puede señalar a alguien cuando no hay empate', () => {
    const resumenes = anoDe2026({
      '2026-01': { ana: 7, bea: 5 },
      '2026-02': { ana: 7, bea: 5 },
    });
    const aDedo: Torneo = { ...TORNEO, campeones: { '2026': 'bea' } };
    assert.deepEqual(campeonDelAno(aDedo, resumenes, '2026', HOY).uids, ['ana']);
  });

  it('lo decide el fundador, como los meses', () => {
    assert.equal(puedeDecidirCampeon(TORNEO, 'ana'), true);
    assert.equal(puedeDecidirCampeon(TORNEO, 'bea'), false);
    assert.equal(puedeDecidirCampeon(TORNEO, null), false);
  });
});

describe('los años ganados de alguien', () => {
  const resumenes = anoDe2026({
    '2026-01': { ana: 7, bea: 5 },
    '2026-02': { ana: 7, bea: 5 },
  });

  it('salen los años cerrados que ganó', () => {
    assert.deepEqual(campeonatosDe(TORNEO, resumenes, 'ana', HOY), ['2026']);
    assert.deepEqual(campeonatosDe(TORNEO, resumenes, 'bea', HOY), []);
  });

  it('el año en curso no cuenta: aún puede perderlo', () => {
    assert.deepEqual(campeonatosDe(TORNEO, resumenes, 'ana', '2026-03-05'), []);
  });
});

describe('lo que hizo cada uno en el año', () => {
  it('suma los meses, no los días', () => {
    const resumenes = anoDe2026({
      '2026-01': { ana: 7, bea: 5 },
      '2026-02': { ana: 7, bea: 5 },
    });
    const resumen = resumenDelAno(resumenes, '2026');
    assert.equal(resumen.ana.aciertos, 2);
    assert.equal(resumen.ana.mediaIntentos, 3);
  });

  it('otro año no se mezcla', () => {
    const resumenes = anoDe2026({ '2026-01': { ana: 7 } });
    assert.deepEqual(resumenDelAno(resumenes, '2025'), {});
  });
});

describe('el título de campeón', () => {
  it('se llama por su año', () => {
    assert.equal(idDeCampeon('2026'), 'campeon2026');
    assert.equal(tituloDeCampeon('2026').nombre, 'Campeón 2026');
    assert.equal(anoDeCampeon('campeon2026'), '2026');
    assert.equal(anoDeCampeon('leyenda'), null);
    assert.equal(anoDeCampeon(null), null);
  });

  it('se reconoce sin estar en ninguna lista: el de 2030 ya funciona', () => {
    assert.equal(tituloPorId('campeon2030')?.nombre, 'Campeón 2030');
  });

  it('trae marco de oro, se tengan las copas que se tengan', () => {
    assert.equal(marcoDeTitulo('campeon2026'), 'oro');
    assert.equal(marcoDeTitulo('leyenda'), 'aura');
  });

  it('no se puede llevar un año que no se ganó', () => {
    const elegido = { avatar: AVATAR_POR_DEFECTO, titulo: 'campeon2026' };
    assert.equal(eleccionValida(0, elegido, []).titulo, null);
    assert.equal(eleccionValida(0, elegido, ['2026']).titulo?.id, 'campeon2026');
  });

  it('va por delante de los títulos de copas, que es lo más alto que hay', () => {
    const suyos = titulosDesbloqueados(7, ['2026']);
    assert.equal(suyos[suyos.length - 1].id, 'campeon2026');
    assert.equal(tituloPorDefecto(7, ['2026'])?.id, 'campeon2026');
  });

  it('en enero, sin copas de la temporada, lo que queda es el título del año', () => {
    // El caso de quien ganó 2026: el 1 de enero sus copas vuelven a cero, pero
    // el título de campeón sigue ahí y es el que se le pinta sin elegir nada.
    const sinElegir = { avatar: AVATAR_POR_DEFECTO, titulo: null };
    assert.equal(eleccionValida(0, sinElegir, ['2026']).titulo?.id, 'campeon2026');
    assert.equal(eleccionValida(0, sinElegir, []).titulo, null);
  });

  it('manda sobre cualquier título de copas, y el año nuevo sobre el viejo', () => {
    // Es lo que decide si una liga se queda con el título que ya tenía
    // guardado o se le escribe el nuevo: sólo se escribe lo que manda más.
    assert.equal(mandaMasQue(tituloDeCampeon('2026'), tituloPorId('indiscutible')), true);
    assert.equal(mandaMasQue(tituloPorId('indiscutible'), tituloDeCampeon('2026')), false);
    assert.equal(mandaMasQue(tituloDeCampeon('2027'), tituloDeCampeon('2026')), true);
    assert.equal(mandaMasQue(tituloPorId('azote'), tituloPorId('leyenda')), true);
    // Con el historial a medias el cálculo se queda corto: eso no se propaga.
    assert.equal(mandaMasQue(null, tituloPorId('leyenda')), false);
    assert.equal(mandaMasQue(tituloPorId('leyenda'), null), true);
    assert.equal(mandaMasQue(tituloDeCampeon('2026'), tituloDeCampeon('2026')), false);
  });

  it('sin años ganados, todo sigue como siempre', () => {
    assert.equal(tituloPorDefecto(7)?.id, 'indiscutible');
    assert.equal(tituloPorDefecto(0), null);
  });

  it('el título de copas se respeta aunque se pida un año que no es suyo', () => {
    const elegido = { avatar: AVATAR_POR_DEFECTO, titulo: 'campeon2026' };
    assert.equal(eleccionValida(5, elegido, []).titulo?.id, 'azote');
  });
});
