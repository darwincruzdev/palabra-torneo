import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import { puntosDe } from '../src/game/evaluar';
import { sumarDias } from '../src/game/fecha';
import {
  COMIDA_POR_RAREZA,
  PRIMER_DIA_DE_PAGA,
  comidaDeLogro,
  comidaDeLogros,
  pagaElLogro,
} from '../src/game/logros';
import { TOPE_DESPENSA, adoptar, despensaDe } from '../src/game/mascotas';
import {
  LOGROS,
  MITICOS,
  avisadosTrasVer,
  claveDeMitico,
  diasFirmes,
  giroDelSpray,
  indiceDeLiga,
  logrosSinAvisar,
  logrosVisiblesDe,
  medirLiga,
  medirLogros,
  miticosSinAvisar,
  pendientesPorCercania,
  primerosMiticos,
  resumenDeLogros,
  sprayValido,
  spraysDe,
  type Medida,
} from '../src/game/logros';
import type { DiaTorneo, ReglasTorneo, ResultadoDia, Torneo } from '../src/tipos';

/**
 * El día en que se hacen las cuentas.
 *
 * Fijo, porque de él dependen qué meses están cerrados y por tanto los trofeos.
 * Sin fijarlo, estos tests cambiarían de resultado cada mes que pasara.
 */
const HOY = '2026-08-15';

/**
 * Las faltas van apagadas en casi todos los casos a propósito.
 *
 * Con ellas, alguien que juega una jornada de un mes y se salta las otras
 * treinta acaba con puntos negativos y no gana el mes, y entonces montar un
 * trofeo para probar las copas exigiría rellenar meses enteros.
 */
const REGLAS: ReglasTorneo = {
  penalizacionLider: true,
  blueshells: true,
  faltaPorNoJugar: false,
  desempateManual: false,
  sinVocalesAlAbrir: true,
  ayudaAlUltimo: true,
  ulti: true,
};

function liga(cambios: Partial<Torneo> = {}): Torneo {
  return {
    id: 't1',
    nombre: 'Familia',
    codigo: 'ABC123',
    semilla: 'semilla-de-prueba',
    propietario: 'ana',
    miembros: ['ana', 'bea', 'caj'],
    perfiles: {
      ana: { nombre: 'Ana', avatar: AVATAR_POR_DEFECTO },
      bea: { nombre: 'Bea', avatar: AVATAR_POR_DEFECTO },
      caj: { nombre: 'Carlos', avatar: AVATAR_POR_DEFECTO },
    },
    reglas: REGLAS,
    fechaInicio: '2026-01-01',
    creado: 0,
    ...cambios,
  };
}

type Jugada = {
  uid: string;
  intentos?: number;
  acertada?: boolean;
  patron?: string;
  hora?: number;
  publicado?: number;
};

function res(jugada: Jugada): ResultadoDia {
  const intentos = jugada.intentos ?? 3;
  const acertada = jugada.acertada ?? true;
  return {
    uid: jugada.uid,
    nombre: jugada.uid,
    avatar: AVATAR_POR_DEFECTO,
    intentos,
    acertada,
    puntos: puntosDe(intentos, acertada),
    patron: jugada.patron ?? '',
    ...(jugada.hora !== undefined ? { hora: jugada.hora } : {}),
    ...(jugada.publicado !== undefined ? { publicado: jugada.publicado } : {}),
  };
}

function dia(
  fecha: string,
  jugadas: Jugada[],
  extra: Partial<DiaTorneo> = {}
): DiaTorneo {
  return {
    fecha,
    resultados: Object.fromEntries(jugadas.map((j) => [j.uid, res(j)])),
    ...extra,
  };
}

/** Días seguidos, con lo que juegue cada uno. */
function seguidos(
  desde: string,
  cuantos: number,
  jugadas: (n: number, fecha: string) => Jugada[]
): DiaTorneo[] {
  const dias: DiaTorneo[] = [];
  for (let n = 0; n < cuantos; n += 1) {
    const fecha = sumarDias(desde, n);
    dias.push(dia(fecha, jugadas(n, fecha)));
  }
  return dias;
}

function medir(
  dias: DiaTorneo[],
  uid = 'ana',
  torneo = liga(),
  hoy = HOY
): Map<string, Medida> {
  return medirLogros(indiceDeLiga(torneo, dias, hoy), uid);
}

function tiene(
  dias: DiaTorneo[],
  id: string,
  uid = 'ana',
  torneo = liga(),
  hoy = HOY
): boolean {
  return medir(dias, uid, torneo, hoy).get(id)?.desbloqueado === true;
}

function medida(dias: DiaTorneo[], id: string, uid = 'ana'): Medida {
  const encontrada = medir(dias, uid).get(id);
  assert.ok(encontrada, `no se ha medido ${id}`);
  return encontrada;
}

/** Un mes entero que gana Ana, para fabricar copas. */
function mesGanado(mes: string, uid = 'ana'): DiaTorneo {
  return dia(`${mes}-05`, [{ uid, intentos: 1 }]);
}

/* ------------------------------------------------------------- básicos */

describe('los sprays básicos', () => {
  it('los tiene todo el mundo desde el primer día', () => {
    const medido = medir([]);
    for (const id of ['gg', 'ez', 'f']) {
      assert.equal(medido.get(id)?.desbloqueado, true);
    }
  });

  it('no traen fecha, porque no se consiguieron ningún día', () => {
    assert.equal(medir([]).get('gg')?.fecha, null);
  });

  it('no cuentan para el recuento de logros', () => {
    const resumen = resumenDeLogros(medir([]));
    assert.equal(resumen.hechos, 0);
    assert.equal(resumen.total, LOGROS.length - 3);
  });
});

/* ---------------------------------------------------------- constancia */

describe('constancia', () => {
  it('novato: con la primera jornada, y antes no', () => {
    assert.equal(tiene([dia('2026-02-01', [{ uid: 'ana' }])], 'novato'), true);
    assert.equal(tiene([dia('2026-02-01', [{ uid: 'bea' }])], 'novato'), false);
  });

  it('novato: la fecha es la de su primera jornada, no la última', () => {
    const dias = seguidos('2026-02-01', 5, () => [{ uid: 'ana' }]);
    assert.equal(medida(dias, 'novato').fecha, '2026-02-01');
  });

  it('habitual: 30 jornadas sí, 29 no', () => {
    const treinta = seguidos('2026-02-01', 30, () => [{ uid: 'ana' }]);
    assert.equal(tiene(treinta, 'habitual'), true);
    assert.equal(tiene(treinta.slice(0, 29), 'habitual'), false);
  });

  it('habitual: la fecha es el día en que llegó a 30', () => {
    const dias = seguidos('2026-02-01', 40, () => [{ uid: 'ana' }]);
    assert.equal(medida(dias, 'habitual').fecha, '2026-03-02');
  });

  it('veterano: 100 jornadas sí, 99 no', () => {
    const cien = seguidos('2026-01-01', 100, () => [{ uid: 'ana' }]);
    assert.equal(tiene(cien, 'veterano'), true);
    assert.equal(tiene(cien.slice(0, 99), 'veterano'), false);
  });

  it('eterno: 365 jornadas sí, 364 no', () => {
    const ano = seguidos('2026-01-01', 365, () => [{ uid: 'ana' }]);
    assert.equal(tiene(ano, 'eterno'), true);
    assert.equal(tiene(ano.slice(0, 364), 'eterno'), false);
  });

  it('las jornadas no tienen que ser seguidas para "de la casa"', () => {
    const salteadas: DiaTorneo[] = [];
    for (let n = 0; n < 30; n += 1) {
      salteadas.push(dia(sumarDias('2026-02-01', n * 2), [{ uid: 'ana' }]));
    }
    assert.equal(tiene(salteadas, 'habitual'), true);
    assert.equal(tiene(salteadas, 'racha7'), false);
  });

  it('racha7: siete seguidas sí, y con un hueco en medio no', () => {
    assert.equal(
      tiene(
        seguidos('2026-02-01', 7, () => [{ uid: 'ana' }]),
        'racha7'
      ),
      true
    );
    const conHueco = seguidos('2026-02-01', 8, () => [{ uid: 'ana' }]).filter(
      (d) => d.fecha !== '2026-02-04'
    );
    assert.equal(tiene(conHueco, 'racha7'), false);
  });

  it('racha30: enseña la racha que lleva ahora, no los días sueltos', () => {
    // Veintitrés seguidas que llegan hasta hoy.
    const dias = seguidos(sumarDias(HOY, -22), 23, () => [{ uid: 'ana' }]);
    const suya = medida(dias, 'racha30');
    assert.equal(suya.desbloqueado, false);
    assert.equal(suya.hechos, 23);
    assert.equal(suya.meta, 30);
  });

  it('racha30: una racha vieja ya cortada no se enseña como progreso', () => {
    const vieja = seguidos('2026-02-01', 23, () => [{ uid: 'ana' }]);
    assert.equal(medida(vieja, 'racha30').hechos, 0);
  });

  it('madrugador: diez veces publicando el primero', () => {
    const dias = seguidos('2026-02-01', 10, () => [
      { uid: 'ana', publicado: 100 },
      { uid: 'bea', publicado: 200 },
    ]);
    assert.equal(tiene(dias, 'madrugador'), true);
    assert.equal(tiene(dias, 'madrugador', 'bea'), false);
  });

  it('madrugador: sin marca de tiempo no se lo lleva nadie', () => {
    const dias = seguidos('2026-02-01', 20, () => [{ uid: 'ana' }, { uid: 'bea' }]);
    assert.equal(tiene(dias, 'madrugador'), false);
  });

  it('madrugador: si a uno le falta la hora, esa jornada no cuenta', () => {
    // Pasa con quien va con una versión vieja de la app: no se puede afirmar
    // que otro fue el primero, así que la jornada se anula para este logro.
    const dias = seguidos('2026-02-01', 15, () => [
      { uid: 'ana', publicado: 100 },
      { uid: 'bea' },
    ]);
    assert.equal(tiene(dias, 'madrugador'), false);
  });

  it('buho: diez jornadas a partir de las 23:00, y a las 22:00 no', () => {
    const noctambulo = seguidos('2026-02-01', 10, () => [{ uid: 'ana', hora: 23 }]);
    assert.equal(tiene(noctambulo, 'buho'), true);
    const temprano = seguidos('2026-02-01', 20, () => [{ uid: 'ana', hora: 22 }]);
    assert.equal(tiene(temprano, 'buho'), false);
  });

  it('buho: las jornadas viejas sin hora no cuentan', () => {
    assert.equal(
      tiene(
        seguidos('2026-02-01', 20, () => [{ uid: 'ana' }]),
        'buho'
      ),
      false
    );
  });

  it('vuelta: siete días enteros fuera sí, seis no', () => {
    const volvio = [
      dia('2026-02-01', [{ uid: 'ana' }]),
      dia('2026-02-09', [{ uid: 'ana' }]),
    ];
    assert.equal(tiene(volvio, 'vuelta'), true);
    const nuncaSeFue = [
      dia('2026-02-01', [{ uid: 'ana' }]),
      dia('2026-02-08', [{ uid: 'ana' }]),
    ];
    assert.equal(tiene(nuncaSeFue, 'vuelta'), false);
  });
});

/* ------------------------------------------------------------- hazañas */

describe('hazañas en el tablero', () => {
  it('primera: acertar en un intento, y en dos no', () => {
    assert.equal(tiene([dia('2026-02-01', [{ uid: 'ana', intentos: 1 }])], 'primera'), true);
    assert.equal(tiene([dia('2026-02-01', [{ uid: 'ana', intentos: 2 }])], 'primera'), false);
  });

  it('primera: fallar en el primer intento no cuenta', () => {
    const fallada = [dia('2026-02-01', [{ uid: 'ana', intentos: 1, acertada: false }])];
    assert.equal(tiene(fallada, 'primera'), false);
  });

  it('brujo: tres veces en dos intentos, con dos no', () => {
    const tres = seguidos('2026-02-01', 3, () => [{ uid: 'ana', intentos: 2 }]);
    assert.equal(tiene(tres, 'brujo'), true);
    assert.equal(tiene(tres.slice(0, 2), 'brujo'), false);
  });

  it('cerebrito: diez veces en tres o menos; en cuatro no suma', () => {
    const diez = seguidos('2026-02-01', 10, (n) => [
      { uid: 'ana', intentos: (n % 3) + 1 },
    ]);
    assert.equal(tiene(diez, 'cerebrito'), true);
    const enCuatro = seguidos('2026-02-01', 20, () => [{ uid: 'ana', intentos: 4 }]);
    assert.equal(tiene(enCuatro, 'cerebrito'), false);
  });

  it('infarto: diez aciertos en el sexto; fallar en el sexto no cuenta', () => {
    const diez = seguidos('2026-02-01', 10, () => [{ uid: 'ana', intentos: 6 }]);
    assert.equal(tiene(diez, 'infarto'), true);
    const fallados = seguidos('2026-02-01', 20, () => [
      { uid: 'ana', intentos: 6, acertada: false },
    ]);
    assert.equal(tiene(fallados, 'infarto'), false);
  });

  it('remontada: primer intento todo gris y acierto en cuatro', () => {
    const gris = [
      dia('2026-02-01', [
        { uid: 'ana', intentos: 4, patron: '⬛⬛⬛⬛⬛\n🟨⬛⬛⬛⬛\n🟩🟩⬛⬛🟨\n🟩🟩🟩🟩🟩' },
      ]),
    ];
    assert.equal(tiene(gris, 'remontada'), true);
  });

  it('remontada: con una letra acertada de salida, no', () => {
    const conPista = [
      dia('2026-02-01', [
        { uid: 'ana', intentos: 4, patron: '🟨⬛⬛⬛⬛\n🟨⬛⬛⬛⬛\n🟩🟩⬛⬛🟨\n🟩🟩🟩🟩🟩' },
      ]),
    ];
    assert.equal(tiene(conPista, 'remontada'), false);
  });

  it('remontada: el gris viejo escrito en blanco también vale', () => {
    // La cuadrícula se ha guardado con dos grises distintos. Dos partidas
    // iguales no pueden dejar de serlo por el emoji que tocara ese día.
    const blanco = [
      dia('2026-02-01', [
        { uid: 'ana', intentos: 3, patron: '⬜⬜⬜⬜⬜\n🟨⬛⬛⬛⬛\n🟩🟩🟩🟩🟩' },
      ]),
    ];
    assert.equal(tiene(blanco, 'remontada'), true);
  });

  it('remontada: remontar pero acabar en cinco no cuenta', () => {
    const tarde = [
      dia('2026-02-01', [{ uid: 'ana', intentos: 5, patron: '⬛⬛⬛⬛⬛\n🟩🟩🟩🟩🟩' }]),
    ];
    assert.equal(tiene(tarde, 'remontada'), false);
  });

  it('unico: el único que acierta de tres que juegan', () => {
    const solo = [
      dia('2026-02-01', [
        { uid: 'ana' },
        { uid: 'bea', acertada: false, intentos: 6 },
        { uid: 'caj', acertada: false, intentos: 6 },
      ]),
    ];
    assert.equal(tiene(solo, 'unico'), true);
  });

  it('unico: si otro también acierta, no', () => {
    const acompanado = [
      dia('2026-02-01', [
        { uid: 'ana' },
        { uid: 'bea' },
        { uid: 'caj', acertada: false, intentos: 6 },
      ]),
    ];
    assert.equal(tiene(acompanado, 'unico'), false);
  });

  it('unico: jugando solo no sale gratis', () => {
    assert.equal(tiene([dia('2026-02-01', [{ uid: 'ana' }])], 'unico'), false);
    const dos = [
      dia('2026-02-01', [{ uid: 'ana' }, { uid: 'bea', acertada: false, intentos: 6 }]),
    ];
    assert.equal(tiene(dos, 'unico'), false);
  });

  it('mejor: diez jornadas con el mejor resultado', () => {
    const diez = seguidos('2026-02-01', 10, () => [
      { uid: 'ana', intentos: 2 },
      { uid: 'bea', intentos: 4 },
      { uid: 'caj', intentos: 5 },
    ]);
    assert.equal(tiene(diez, 'mejor'), true);
    assert.equal(tiene(diez, 'mejor', 'bea'), false);
  });

  it('mejor: empatados cuenta para todos los empatados', () => {
    const diez = seguidos('2026-02-01', 10, () => [
      { uid: 'ana', intentos: 2 },
      { uid: 'bea', intentos: 2 },
      { uid: 'caj', intentos: 5 },
    ]);
    assert.equal(tiene(diez, 'mejor'), true);
    assert.equal(tiene(diez, 'mejor', 'bea'), true);
    assert.equal(tiene(diez, 'mejor', 'caj'), false);
  });

  it('mejor: una jornada que no acierta nadie no tiene mejor resultado', () => {
    const nadie = seguidos('2026-02-01', 20, () => [
      { uid: 'ana', intentos: 6, acertada: false },
      { uid: 'bea', intentos: 6, acertada: false },
      { uid: 'caj', intentos: 6, acertada: false },
    ]);
    assert.equal(tiene(nadie, 'mejor'), false);
  });

  it('mejor: con menos de tres jugando tampoco', () => {
    const dos = seguidos('2026-02-01', 20, () => [
      { uid: 'ana', intentos: 1 },
      { uid: 'bea', intentos: 5 },
    ]);
    assert.equal(tiene(dos, 'mejor'), false);
  });

  it('fallos: diez palabras falladas, y nueve no', () => {
    const diez = seguidos('2026-02-01', 10, () => [
      { uid: 'ana', intentos: 6, acertada: false },
    ]);
    assert.equal(tiene(diez, 'fallos'), true);
    assert.equal(tiene(diez.slice(0, 9), 'fallos'), false);
  });
});

/* -------------------------------------------------- rivalidad y caos */

describe('rivalidad y caos', () => {
  /** Una jornada con una concha que le cae a quien lidere. */
  function conConcha(fecha: string, autor: string, extra: Partial<DiaTorneo> = {}) {
    return dia(
      fecha,
      [{ uid: 'bea', intentos: 4 }],
      {
        blueshells: { [autor]: { palabra: 'cielo', lanzada: sumarDias(fecha, -1) } },
        ...extra,
      }
    );
  }

  /** Bea lidera el mes porque es la única que puntúa el día anterior. */
  function conLider(fecha: string): DiaTorneo {
    return dia(sumarDias(fecha, -1), [{ uid: 'bea', intentos: 1 }]);
  }

  it('concha: cinco que le dan al líder', () => {
    const dias: DiaTorneo[] = [];
    for (let n = 0; n < 5; n += 1) {
      const fecha = sumarDias('2026-02-02', n * 3);
      dias.push(conLider(fecha), conConcha(fecha, 'ana'));
    }
    assert.equal(tiene(dias, 'concha'), true);
    assert.equal(tiene(dias, 'concha', 'caj'), false);
  });

  it('concha: la que se pierde porque no hay líder claro no cuenta', () => {
    // Un mes en el que no puntúa nadie no tiene líder, y la bala se pierde.
    // Las jornadas van sin resultados a propósito: basta con que alguien sume
    // un punto en el mes para que a partir de ahí haya a quién darle.
    const dias: DiaTorneo[] = [];
    for (let n = 0; n < 10; n += 1) {
      const fecha = sumarDias('2026-02-02', n * 3);
      dias.push(
        dia(fecha, [], {
          blueshells: { ana: { palabra: 'cielo', lanzada: sumarDias(fecha, -1) } },
        })
      );
    }
    assert.equal(tiene(dias, 'concha'), false);
  });

  it('concha: la que para un escudo no cuenta para quien la tiró', () => {
    const dias: DiaTorneo[] = [];
    for (let n = 0; n < 10; n += 1) {
      const fecha = sumarDias('2026-02-02', n * 3);
      dias.push(
        conLider(fecha),
        conConcha(fecha, 'ana', { protecciones: { bea: true } })
      );
    }
    assert.equal(tiene(dias, 'concha'), false);
  });

  it('conchaSufrida: cinco comidas, y con escudo no se comen', () => {
    const comidas: DiaTorneo[] = [];
    const paradas: DiaTorneo[] = [];
    for (let n = 0; n < 6; n += 1) {
      const fecha = sumarDias('2026-02-02', n * 3);
      comidas.push(conLider(fecha), conConcha(fecha, 'caj'));
      paradas.push(
        conLider(fecha),
        conConcha(fecha, 'caj', { protecciones: { bea: true } })
      );
    }
    assert.equal(tiene(comidas, 'conchaSufrida', 'bea'), true);
    assert.equal(tiene(paradas, 'conchaSufrida', 'bea'), false);
  });

  it('ulti: la primera que lanza, y quien no lanza ninguna no', () => {
    const conUlti = [
      dia('2026-02-01', [{ uid: 'bea' }], {
        ultis: { ana: { palabra: 'xilol', lanzada: '2026-02-01' } },
      }),
    ];
    assert.equal(tiene(conUlti, 'ulti'), true);
    assert.equal(tiene(conUlti, 'ulti', 'caj'), false);
  });

  it('ultiCruel: una ulti que no acierta nadie', () => {
    const cruel = [
      dia(
        '2026-02-01',
        [
          { uid: 'bea', intentos: 6, acertada: false },
          { uid: 'caj', intentos: 6, acertada: false },
        ],
        { ultis: { ana: { palabra: 'xilol', lanzada: '2026-02-01' } } }
      ),
    ];
    assert.equal(tiene(cruel, 'ultiCruel'), true);
  });

  it('ultiCruel: si alguien la saca, no', () => {
    const fallida = [
      dia('2026-02-01', [{ uid: 'bea' }, { uid: 'caj', intentos: 6, acertada: false }], {
        ultis: { ana: { palabra: 'xilol', lanzada: '2026-02-01' } },
      }),
    ];
    assert.equal(tiene(fallida, 'ultiCruel'), false);
  });

  it('ultiCruel: que no la juegue nadie no es mérito', () => {
    const sola = [
      dia('2026-02-01', [{ uid: 'ana' }], {
        ultis: { ana: { palabra: 'xilol', lanzada: '2026-02-01' } },
      }),
    ];
    assert.equal(tiene(sola, 'ultiCruel'), false);
  });

  it('penalizado: cinco aciertos abriendo como líder', () => {
    // Ana puntúa el día 1 y desde ahí lidera el mes en solitario.
    const dias = [dia('2026-02-01', [{ uid: 'ana', intentos: 1 }])];
    for (let n = 0; n < 5; n += 1) {
      dias.push(dia(sumarDias('2026-02-02', n), [{ uid: 'ana', intentos: 3 }]));
    }
    assert.equal(tiene(dias, 'penalizado'), true);
  });

  it('penalizado: con la norma apagada no cuenta ninguna', () => {
    const dias = [dia('2026-02-01', [{ uid: 'ana', intentos: 1 }])];
    for (let n = 0; n < 10; n += 1) {
      dias.push(dia(sumarDias('2026-02-02', n), [{ uid: 'ana', intentos: 3 }]));
    }
    const sinNorma = liga({ reglas: { ...REGLAS, penalizacionLider: false } });
    assert.equal(tiene(dias, 'penalizado', 'ana', sinNorma), false);
  });

  it('lider: diez jornadas acabadas como líder, y el que va detrás no', () => {
    const dias = seguidos('2026-02-01', 10, () => [
      { uid: 'ana', intentos: 1 },
      { uid: 'bea', intentos: 5 },
      { uid: 'caj', intentos: 6, acertada: false },
    ]);
    assert.equal(tiene(dias, 'lider'), true);
    assert.equal(tiene(dias, 'lider', 'bea'), false);
  });
});

/* ----------------------------------------------- lo que espera al cierre */

describe('lo que depende de los demás espera a que cierre la jornada', () => {
  /** La mañana de Luli: la única que acierta de tres, y luego acierta otra. */
  const LA_DE_HOY = '2027-01-02';
  const mañana = [
    dia(LA_DE_HOY, [
      { uid: 'ana' },
      { uid: 'bea', intentos: 6, acertada: false },
      { uid: 'caj', intentos: 6, acertada: false },
    ]),
  ];
  const medirEl = (dias: DiaTorneo[], hoy: string, abierta?: string, uid = 'ana') =>
    medirLogros(indiceDeLiga(liga(), dias, hoy, undefined, abierta), uid);

  it('unico: con la jornada abierta ni cuenta ni paga', () => {
    const medido = medirEl(mañana, LA_DE_HOY);
    assert.equal(medido.get('unico')?.desbloqueado, false);
    assert.equal(medido.get('unico')?.hechos, 0);
    // Lo suyo sí: la primera jornada es suya pase lo que pase.
    assert.deepEqual(comidaDeLogros(medido), { [LA_DE_HOY]: 2 });
  });

  it('unico: al cerrar paga, con la fecha del día en que fue', () => {
    const medido = medirEl(mañana, '2027-01-03');
    assert.equal(medido.get('unico')?.fecha, LA_DE_HOY);
    assert.deepEqual(comidaDeLogros(medido), { [LA_DE_HOY]: 12 });
  });

  it('unico: en el cuarto de hora de gracia la de ayer sigue abierta', () => {
    assert.equal(medirEl(mañana, '2027-01-03', LA_DE_HOY).get('unico')?.desbloqueado, false);
    assert.equal(medirEl(mañana, '2027-01-03', '2027-01-03').get('unico')?.desbloqueado, true);
  });

  it('la copa del mes también espera a que pase la gracia', () => {
    const dias = [mesGanado('2026-07')];
    assert.equal(medirEl(dias, '2026-08-01', '2026-07-31').get('copa1')?.desbloqueado, false);
    assert.equal(medirEl(dias, '2026-08-01', '2026-08-01').get('copa1')?.desbloqueado, true);
  });

  it('todo lo que sale de una copa o una medalla espera al cierre del mes', () => {
    for (const logro of LOGROS) {
      if (logro.categoria !== 'copas' && !['pacifista', 'dinastia'].includes(logro.id)) continue;
      assert.equal(logro.firme, 'alCierre', logro.id);
    }
  });

  it('la venganza espera: a la víctima aún le queda el escudo', () => {
    const concha = (fecha: string) => ({
      blueshells: { [fecha === '2026-02-03' ? 'ana' : 'caj']: { palabra: 'cielo', lanzada: sumarDias(fecha, -1) } },
    });
    const dias = [
      dia('2026-02-01', [{ uid: 'ana', intentos: 5 }]),
      dia('2026-02-02', [{ uid: 'bea', intentos: 1 }], concha('2026-02-02')),
      dia('2026-02-03', [], concha('2026-02-03')),
    ];
    assert.equal(medirEl(dias, '2026-02-03').get('venganza')?.desbloqueado, false);
    assert.equal(medirEl(dias, '2026-02-04').get('venganza')?.desbloqueado, true);
  });

  it('lo que depende de la víspera cuenta hoy, pero no en la gracia', () => {
    const ayer = '2026-02-09';
    const hoy = '2026-02-10';
    const dias = [
      dia('2026-02-02', [{ uid: 'ana', intentos: 1 }]),
      ...seguidos('2026-02-03', 4, () => [{ uid: 'ana' }]),
      dia(hoy, [{ uid: 'ana' }], {
        protecciones: { ana: true },
        blueshells: { bea: { palabra: 'cielo', lanzada: ayer } },
      }),
    ];
    const cuantos = (id: string, abierta: string) => medirEl(dias, hoy, abierta).get(id)?.hechos;
    assert.equal(cuantos('penalizado', ayer), 4);
    assert.equal(cuantos('penalizado', hoy), 5);
    assert.equal(cuantos('escudo', ayer), 0);
    assert.equal(cuantos('escudo', hoy), 1);
    const vuelve = [dia('2026-02-01', [{ uid: 'ana' }]), dia(hoy, [{ uid: 'ana' }])];
    assert.equal(medirEl(vuelve, hoy, ayer).get('vuelta')?.desbloqueado, false);
    assert.equal(medirEl(vuelve, hoy).get('vuelta')?.desbloqueado, true);
  });

  it('coleccionista no cuenta los que aún no son firmes', () => {
    const antes = medirEl(mañana, LA_DE_HOY).get('coleccionista')?.hechos ?? 0;
    const luego = medirEl(mañana, '2027-01-03').get('coleccionista')?.hechos ?? 0;
    assert.ok(luego > antes);
  });

  /**
   * La que de verdad vigila: ligas jugadas al azar, paso a paso.
   *
   * Después de cada jugada, escudo, concha o ulti se vuelve a medir todo, y
   * ningún día que ya contaba puede dejar de contar. Un logro nuevo que dependa
   * de los demás y no lleve su `firme` cae aquí.
   */
  for (const semilla of [1, 2, 3, 4]) {
    it(`nada de lo conseguido se revoca (liga al azar ${semilla})`, () => {
      let estado = semilla * 7919;
      const dado = () => {
        estado = (estado * 1103515245 + 12345) % 2147483648;
        return estado / 2147483648;
      };
      const gente = ['ana', 'bea', 'caj', 'dan'];
      const torneo = liga({ miembros: gente, fechaInicio: '2026-06-12' });
      const dias = new Map<string, DiaTorneo>();
      const delDia = (fecha: string) => {
        if (!dias.has(fecha)) dias.set(fecha, { fecha, resultados: {} });
        return dias.get(fecha) as DiaTorneo;
      };
      const contaba = new Map<string, Set<string>>();
      const comprobar = (hoy: string, abierta: string, que: string) => {
        const indice = indiceDeLiga(torneo, [...dias.values()], hoy, undefined, abierta);
        for (const uid of gente) {
          const medido = medirLogros(indice, uid);
          for (const logro of LOGROS) {
            const clave = `${uid}:${logro.id}`;
            const ahora = new Set(diasFirmes(indice, logro, uid, medido));
            for (const fecha of contaba.get(clave) ?? []) {
              // El estreno puede pasar a ser el de ayer, pero no se pierde.
              if (logro.id === 'novato' && ahora.size > 0) continue;
              assert.ok(ahora.has(fecha), `${logro.id} del ${fecha} se pierde: ${que} (${hoy})`);
            }
            contaba.set(clave, ahora);
          }
        }
      };
      const juega = (fecha: string, uid: string) => {
        const d = delDia(fecha);
        if (d.resultados?.[uid]) return;
        const acertada = dado() < 0.55;
        d.resultados = {
          ...d.resultados,
          [uid]: res({
            uid,
            acertada,
            intentos: acertada ? 1 + Math.floor(dado() * 6) : 6,
            patron: ['a', 'b', 'c'][Math.floor(dado() * 3)],
          }),
        };
      };
      for (let n = 0; n < 24; n += 1) {
        const hoy = sumarDias('2026-06-12', n);
        const ayer = sumarDias(hoy, -1);
        comprobar(hoy, ayer, 'medianoche');
        // Alguno estrena el día antes de que otro acabe la partida de ayer.
        const rezagado = gente[Math.floor(dado() * 4)];
        if (n > 0 && dado() < 0.5) {
          juega(hoy, rezagado);
          comprobar(hoy, ayer, 'juega hoy en la gracia');
          juega(ayer, rezagado);
          comprobar(hoy, ayer, 'acaba ayer en la gracia');
        }
        comprobar(hoy, hoy, 'pasa la gracia');
        for (const uid of [...gente].sort(() => dado() - 0.5)) {
          const suerte = dado();
          if (suerte < 0.3) {
            const d = delDia(sumarDias(hoy, 1));
            d.blueshells = { ...d.blueshells, [uid]: { palabra: 'cielo', lanzada: hoy } };
          } else if (suerte < 0.4) {
            const d = delDia(sumarDias(hoy, 1));
            d.ultis = d.ultis ?? { [uid]: { palabra: 'cielo', lanzada: hoy } };
          }
          // Hay quien juega casi siempre y quien desaparece una semana.
          if (dado() < (uid === 'dan' ? 0.15 : 0.85)) juega(hoy, uid);
          comprobar(hoy, hoy, `juega ${uid}`);
          if (dado() < 0.15) {
            const d = delDia(hoy);
            d.protecciones = { ...d.protecciones, [uid]: true };
            comprobar(hoy, hoy, `escudo de ${uid}`);
          }
        }
      }
    });
  }
});

/* --------------------------------------------------------------- copas */

describe('copas de la liga', () => {
  const siete = [
    '2026-01',
    '2026-02',
    '2026-03',
    '2026-04',
    '2026-05',
    '2026-06',
    '2026-07',
  ].map((mes) => mesGanado(mes));

  it('copa1 con una copa, y sin ninguna no', () => {
    assert.equal(tiene([mesGanado('2026-02')], 'copa1'), true);
    assert.equal(tiene([mesGanado('2026-02')], 'copa1', 'bea'), false);
  });

  it('copa3, copa5 y copa7 según cuántas lleve', () => {
    assert.equal(tiene(siete.slice(0, 3), 'copa3'), true);
    assert.equal(tiene(siete.slice(0, 2), 'copa3'), false);
    assert.equal(tiene(siete.slice(0, 5), 'copa5'), true);
    assert.equal(tiene(siete.slice(0, 4), 'copa5'), false);
    assert.equal(tiene(siete, 'copa7'), true);
    assert.equal(tiene(siete.slice(0, 6), 'copa7'), false);
  });

  it('la copa del mes en curso todavía no cuenta', () => {
    const enCurso = [mesGanado('2026-08')];
    assert.equal(tiene(enCurso, 'copa1'), false);
  });

  it('la fecha de la copa es el último día de ese mes', () => {
    assert.equal(medida([mesGanado('2026-02')], 'copa1').fecha, '2026-02-28');
  });

  it('desempate: la copa que decide el fundador cuenta como duelo ganado', () => {
    const torneo = liga({
      reglas: { ...REGLAS, desempateManual: true },
      desempates: { '2026-02': 'ana' },
    });
    const empate = [
      dia('2026-02-05', [
        { uid: 'ana', intentos: 1 },
        { uid: 'bea', intentos: 1 },
      ]),
    ];
    assert.equal(tiene(empate, 'desempate', 'ana', torneo), true);
    assert.equal(tiene(empate, 'desempate', 'bea', torneo), false);
    assert.equal(tiene(empate, 'copa1', 'ana', torneo), true);
  });

  it('desempate: una copa ganada sin empate no es un duelo', () => {
    assert.equal(tiene([mesGanado('2026-02')], 'desempate'), false);
  });

  it('un empate pendiente de decidir no da copa a nadie', () => {
    const torneo = liga({ reglas: { ...REGLAS, desempateManual: true } });
    const empate = [
      dia('2026-02-05', [
        { uid: 'ana', intentos: 1 },
        { uid: 'bea', intentos: 1 },
      ]),
    ];
    assert.equal(tiene(empate, 'copa1', 'ana', torneo), false);
  });
});

/* ------------------------------------------------------------ secretos */

describe('secretos', () => {
  const MISMA = '⬛🟨⬛⬛⬛\n🟩🟩⬛⬛🟨\n🟩🟩🟩🟩🟩';
  const OTRA = '🟨⬛⬛⬛⬛\n🟩🟩⬛⬛🟨\n🟩🟩🟩🟩🟩';

  it('telepatia: misma cuadrícula exacta que otro el mismo día', () => {
    const iguales = [
      dia('2026-02-01', [
        { uid: 'ana', patron: MISMA },
        { uid: 'bea', patron: MISMA },
      ]),
    ];
    assert.equal(tiene(iguales, 'telepatia'), true);
    assert.equal(tiene(iguales, 'telepatia', 'bea'), true);
  });

  it('telepatia: si cambia una sola casilla, no', () => {
    const distintas = [
      dia('2026-02-01', [
        { uid: 'ana', patron: MISMA },
        { uid: 'bea', patron: OTRA },
      ]),
    ];
    assert.equal(tiene(distintas, 'telepatia'), false);
  });

  it('telepatia: los resultados viejos sin cuadrícula no coinciden entre sí', () => {
    const vacias = [dia('2026-02-01', [{ uid: 'ana' }, { uid: 'bea' }])];
    assert.equal(tiene(vacias, 'telepatia'), false);
  });

  it('dejavu: misma cuadrícula que uno mismo el día anterior', () => {
    const repetida = [
      dia('2026-02-01', [{ uid: 'ana', patron: MISMA }]),
      dia('2026-02-02', [{ uid: 'ana', patron: MISMA }]),
    ];
    assert.equal(tiene(repetida, 'dejavu'), true);
  });

  it('dejavu: con un día de por medio ya no es el día anterior', () => {
    const salteada = [
      dia('2026-02-01', [{ uid: 'ana', patron: MISMA }]),
      dia('2026-02-03', [{ uid: 'ana', patron: MISMA }]),
    ];
    assert.equal(tiene(salteada, 'dejavu'), false);
  });

  it('pi: acertar en tres un día 14, y el 15 no', () => {
    assert.equal(
      tiene([dia('2026-02-14', [{ uid: 'ana', intentos: 3 }])], 'pi'),
      true
    );
    assert.equal(
      tiene([dia('2026-02-15', [{ uid: 'ana', intentos: 3 }])], 'pi'),
      false
    );
    assert.equal(
      tiene([dia('2026-02-14', [{ uid: 'ana', intentos: 4 }])], 'pi'),
      false
    );
  });

  it('los secretos salen marcados como tales en el catálogo', () => {
    for (const id of ['telepatia', 'dejavu', 'pi', 'coleccionista']) {
      assert.equal(LOGROS.find((l) => l.id === id)?.secreto, true, id);
    }
  });

  it('todos los secretos traen pista', () => {
    for (const logro of LOGROS.filter((l) => l.secreto)) {
      assert.ok(logro.pista, `${logro.id} no tiene pista`);
    }
  });
});

/* ------------------------------------------------------------- míticos */

/**
 * Cien jornadas seguidas ganadas en tres intentos, desde el 1 de enero.
 *
 * Da los tres míticos de una vez: enero, febrero y marzo salen perfectos, la
 * racha llega justo a cien y los cuatro meses dan copa.
 */
function cienSeguidas(uid = 'ana'): DiaTorneo[] {
  return seguidos('2026-01-01', 100, () => [{ uid, intentos: 3 }]);
}

describe('logros míticos', () => {
  it('mesPerfecto: un mes natural entero en tres o menos', () => {
    const marzo = seguidos('2026-03-01', 31, () => [{ uid: 'ana', intentos: 2 }]);
    assert.equal(tiene(marzo, 'mesPerfecto'), true);
  });

  it('mesPerfecto: falla por un solo día sin jugar', () => {
    const marzo = seguidos('2026-03-01', 31, () => [{ uid: 'ana', intentos: 2 }]).filter(
      (d) => d.fecha !== '2026-03-15'
    );
    assert.equal(tiene(marzo, 'mesPerfecto'), false);
  });

  it('mesPerfecto: falla por una sola palabra en cuatro intentos', () => {
    const marzo = seguidos('2026-03-01', 31, (n) => [
      { uid: 'ana', intentos: n === 20 ? 4 : 2 },
    ]);
    assert.equal(tiene(marzo, 'mesPerfecto'), false);
  });

  it('mesPerfecto: un día que no jugó nadie también lo rompe', () => {
    // Ese día no deja documento, y es justo el que hay que exigir: si se
    // miraran sólo los documentos, saltárselo saldría gratis.
    const marzo = seguidos('2026-03-01', 31, () => [{ uid: 'ana', intentos: 2 }]);
    marzo.splice(14, 1);
    assert.equal(tiene(marzo, 'mesPerfecto'), false);
  });

  it('mesPerfecto: el mes en curso no cuenta aunque vaya perfecto', () => {
    const agosto = seguidos('2026-08-01', 15, () => [{ uid: 'ana', intentos: 2 }]);
    assert.equal(tiene(agosto, 'mesPerfecto'), false);
  });

  it('centenario: cien seguidas ganadas, y noventa y nueve no', () => {
    assert.equal(tiene(cienSeguidas(), 'centenario'), true);
    assert.equal(tiene(cienSeguidas().slice(0, 99), 'centenario'), false);
  });

  it('centenario: un solo fallo por el medio lo rompe', () => {
    const conFallo = seguidos('2026-01-01', 100, (n) =>
      n === 50
        ? [{ uid: 'ana', intentos: 6, acertada: false }]
        : [{ uid: 'ana', intentos: 3 }]
    );
    assert.equal(tiene(conFallo, 'centenario'), false);
  });

  it('centenario: un solo día sin jugar lo rompe', () => {
    const conHueco = cienSeguidas().filter((d) => d.fecha !== '2026-02-20');
    assert.equal(tiene(conHueco, 'centenario'), false);
  });

  it('dinastia: tres meses seguidos de copa, y dos no', () => {
    const tres = [mesGanado('2026-02'), mesGanado('2026-03'), mesGanado('2026-04')];
    assert.equal(tiene(tres, 'dinastia'), true);
    assert.equal(tiene(tres.slice(0, 2), 'dinastia'), false);
  });

  it('dinastia: tres copas salteadas no son una dinastía', () => {
    const salteadas = [mesGanado('2026-02'), mesGanado('2026-04'), mesGanado('2026-06')];
    const suya = medida(salteadas, 'dinastia');
    assert.equal(suya.desbloqueado, false);
    assert.equal(suya.hechos, 1);
    assert.equal(suya.meta, 3);
  });

  it('dinastia: una copa decidida a mano no vale para la dinastía', () => {
    const torneo = liga({
      reglas: { ...REGLAS, desempateManual: true },
      desempates: { '2026-03': 'ana' },
    });
    const tres = [
      mesGanado('2026-02'),
      dia('2026-03-05', [
        { uid: 'ana', intentos: 1 },
        { uid: 'bea', intentos: 1 },
      ]),
      mesGanado('2026-04'),
    ];
    assert.equal(tiene(tres, 'copa3', 'ana', torneo), true);
    assert.equal(tiene(tres, 'dinastia', 'ana', torneo), false);
  });

  it('inmortal: con los tres míticos', () => {
    const medido = medir(cienSeguidas());
    for (const id of MITICOS) {
      assert.equal(medido.get(id)?.desbloqueado, true, id);
    }
    assert.equal(medido.get('inmortal')?.desbloqueado, true);
  });

  it('inmortal: con dos de tres, no', () => {
    // Un mes perfecto y una dinastía, pero sin los cien seguidos.
    const dias = [
      ...seguidos('2026-03-01', 31, () => [{ uid: 'ana', intentos: 2 }]),
      mesGanado('2026-04'),
      mesGanado('2026-05'),
    ];
    const medido = medir(dias);
    assert.equal(medido.get('mesPerfecto')?.desbloqueado, true);
    assert.equal(medido.get('dinastia')?.desbloqueado, true);
    assert.equal(medido.get('centenario')?.desbloqueado, false);
    assert.equal(medido.get('inmortal')?.desbloqueado, false);
  });

  it('inmortal: la fecha es la del último de los tres', () => {
    const medido = medir(cienSeguidas());
    const fechas = MITICOS.map((id) => medido.get(id)?.fecha as string);
    assert.equal(medido.get('inmortal')?.fecha, fechas.sort().pop());
  });
});

/* --------------------------------------------------- el #1 de cada liga */

describe('el primero de la liga en cada mítico', () => {
  /** Un mes perfecto para quien se le diga, con la hora que se le diga. */
  function marzoPerfecto(jugadas: (fecha: string) => Jugada[]): DiaTorneo[] {
    return seguidos('2026-03-01', 31, (_n, fecha) => jugadas(fecha));
  }

  it('lo tiene quien llegó antes por fecha', () => {
    const dias = [
      ...seguidos('2026-02-01', 28, () => [{ uid: 'ana', intentos: 2 }]),
      ...marzoPerfecto(() => [
        { uid: 'ana', intentos: 2 },
        { uid: 'bea', intentos: 2 },
      ]),
    ];
    const indice = indiceDeLiga(liga(), dias, HOY);
    const primeros = primerosMiticos(indice, medirLiga(indice));
    const perfecto = primeros.find((p) => p.logro === 'mesPerfecto');
    assert.deepEqual(perfecto?.uids, ['ana']);
    assert.equal(perfecto?.fecha, '2026-02-28');
  });

  it('empate el mismo día y sin hora: se comparte', () => {
    const dias = marzoPerfecto(() => [
      { uid: 'ana', intentos: 2 },
      { uid: 'bea', intentos: 2 },
    ]);
    const indice = indiceDeLiga(liga(), dias, HOY);
    const primeros = primerosMiticos(indice, medirLiga(indice));
    const perfecto = primeros.find((p) => p.logro === 'mesPerfecto');
    assert.deepEqual(perfecto?.uids.sort(), ['ana', 'bea']);
  });

  it('empate el mismo día y con hora: gana quien terminó antes', () => {
    const dias = marzoPerfecto((fecha) => [
      { uid: 'ana', intentos: 2, publicado: fecha === '2026-03-31' ? 500 : 100 },
      { uid: 'bea', intentos: 2, publicado: fecha === '2026-03-31' ? 200 : 100 },
    ]);
    const indice = indiceDeLiga(liga(), dias, HOY);
    const primeros = primerosMiticos(indice, medirLiga(indice));
    assert.deepEqual(
      primeros.find((p) => p.logro === 'mesPerfecto')?.uids,
      ['bea']
    );
  });

  it('nadie lo tiene: no sale en el salón de la fama', () => {
    const indice = indiceDeLiga(liga(), [dia('2026-02-01', [{ uid: 'ana' }])], HOY);
    assert.deepEqual(primerosMiticos(indice, medirLiga(indice)), []);
  });
});

/* ------------------------------------------------- retroactividad y ligas */

describe('retroactividad', () => {
  it('el historial viejo cuenta entero, con la fecha real', () => {
    // Treinta jornadas de hace medio año: al abrir la versión nueva ya las
    // tiene, y con el día en que las cumplió, no con el de hoy.
    const viejas = seguidos('2026-02-01', 30, () => [{ uid: 'ana', intentos: 2 }]);
    const suya = medida(viejas, 'habitual');
    assert.equal(suya.desbloqueado, true);
    assert.equal(suya.fecha, '2026-03-02');
  });

  it('reiniciar la competición no borra los logros', () => {
    // La tabla visible empieza de cero, pero lo desbloqueado es suyo para
    // siempre: las treinta jornadas siguen contando.
    const dias = seguidos('2026-01-01', 40, () => [{ uid: 'ana' }]);
    const reiniciada = liga({ fechaInicio: '2026-02-01' });
    assert.equal(tiene(dias, 'habitual'), true);
    assert.equal(tiene(dias, 'habitual', 'ana', reiniciada), true);
    assert.equal(medida(dias, 'novato').fecha, '2026-01-01');
  });

  it('las copas de antes de un reinicio siguen contando', () => {
    // Reiniciar sólo mueve `fechaInicio`; las jornadas viejas siguen ahí, así
    // que el trofeo de aquel mes se deriva igual que cualquier otro.
    const dias = [mesGanado('2026-02'), mesGanado('2026-03')];
    const reiniciada = liga({ fechaInicio: '2026-06-01' });
    assert.equal(tiene(dias, 'copa1', 'ana', reiniciada), true);
    assert.equal(medida(dias, 'copa1').fecha, '2026-02-28');
  });

  it('una dinastía anterior al reinicio no se pierde', () => {
    const dias = [mesGanado('2026-02'), mesGanado('2026-03'), mesGanado('2026-04')];
    const reiniciada = liga({ fechaInicio: '2026-07-01' });
    assert.equal(tiene(dias, 'dinastia', 'ana', reiniciada), true);
  });
});

describe('cada liga va por su cuenta', () => {
  it('lo desbloqueado en una no vale en la otra', () => {
    const treinta = seguidos('2026-02-01', 30, () => [{ uid: 'ana' }]);
    const otra = liga({ id: 't2', nombre: 'Trabajo' });

    assert.equal(tiene(treinta, 'habitual'), true);
    // La otra liga tiene su propio historial, y está vacío.
    assert.equal(tiene([], 'habitual', 'ana', otra), false);
  });
});

/* -------------------------------------------------------------- sprays */

describe('qué spray se pinta', () => {
  const treinta = seguidos('2026-02-01', 30, () => [{ uid: 'ana' }]);

  it('uno desbloqueado se pinta', () => {
    assert.equal(sprayValido(medir(treinta), 'habitual')?.id, 'habitual');
  });

  it('un básico se pinta siempre', () => {
    assert.equal(sprayValido(medir([]), 'gg')?.id, 'gg');
  });

  it('uno que no le corresponde no se pinta', () => {
    assert.equal(sprayValido(medir(treinta), 'eterno'), null);
  });

  it('un resultado viejo sin spray no pinta nada', () => {
    assert.equal(sprayValido(medir(treinta), undefined), null);
    assert.equal(sprayValido(medir(treinta), null), null);
  });

  it('un id inventado no pinta nada', () => {
    assert.equal(sprayValido(medir(treinta), 'spray-que-no-existe'), null);
  });

  it('la colección son los básicos más lo ganado', () => {
    const sprays = spraysDe(medir(treinta));
    assert.ok(sprays.includes('gg'));
    assert.ok(sprays.includes('novato'));
    assert.ok(sprays.includes('habitual'));
    assert.ok(!sprays.includes('eterno'));
  });
});

/* ----------------------------------------------------- pantalla de logros */

describe('lo que se enseña en la pantalla', () => {
  const treinta = seguidos('2026-02-01', 30, () => [{ uid: 'ana', intentos: 2 }]);

  it('el resumen cuenta los conseguidos sobre el total', () => {
    const resumen = resumenDeLogros(medir(treinta));
    assert.ok(resumen.hechos > 0);
    assert.equal(resumen.total, LOGROS.length - 3);
    assert.ok(resumen.hechos < resumen.total);
  });

  it('el resumen dice cuál fue el último', () => {
    const resumen = resumenDeLogros(medir(treinta));
    assert.ok(resumen.ultimo);
    // Ninguno posterior puede tener fecha más reciente.
    for (const logro of logrosVisiblesDe(medir(treinta))) {
      const fecha = medir(treinta).get(logro.id)?.fecha;
      if (fecha) assert.ok(fecha <= (resumen.ultimo as { fecha: string }).fecha);
    }
  });

  it('los pendientes salen del más cerca al más lejos', () => {
    const medido = medir(treinta);
    const pendientes = pendientesPorCercania(medido);
    const visibles = pendientes.filter((l) => !l.secreto);
    for (let n = 1; n < visibles.length; n += 1) {
      const antes = medido.get(visibles[n - 1].id) as Medida;
      const despues = medido.get(visibles[n].id) as Medida;
      assert.ok(
        antes.hechos / antes.meta >= despues.hechos / despues.meta,
        `${visibles[n - 1].id} debería ir antes que ${visibles[n].id}`
      );
    }
  });

  it('los secretos pendientes van los últimos', () => {
    const pendientes = pendientesPorCercania(medir(treinta));
    const primerSecreto = pendientes.findIndex((l) => l.secreto);
    if (primerSecreto >= 0) {
      assert.ok(pendientes.slice(primerSecreto).every((l) => l.secreto));
    }
  });

  it('ningún pendiente está desbloqueado', () => {
    const medido = medir(treinta);
    for (const logro of pendientesPorCercania(medido)) {
      assert.equal(medido.get(logro.id)?.desbloqueado, false, logro.id);
    }
  });

  it('de otro jugador sólo se ven los conseguidos', () => {
    const medido = medir(treinta);
    const visibles = logrosVisiblesDe(medido);
    for (const logro of visibles) {
      assert.equal(medido.get(logro.id)?.desbloqueado, true, logro.id);
    }
    // Ni pendientes ni básicos.
    assert.ok(!visibles.some((l) => l.categoria === 'basico'));
    const pendientes = new Set(pendientesPorCercania(medido).map((l) => l.id));
    assert.ok(!visibles.some((l) => pendientes.has(l.id)));
  });

  it('de otro jugador no se ve ningún secreto que no tenga', () => {
    const medido = medir(treinta);
    const secretosVisibles = logrosVisiblesDe(medido).filter((l) => l.secreto);
    for (const logro of secretosVisibles) {
      assert.equal(medido.get(logro.id)?.desbloqueado, true);
    }
  });

  it('el progreso parcial se enseña con su meta', () => {
    const suya = medida(treinta, 'veterano');
    assert.equal(suya.desbloqueado, false);
    assert.equal(suya.hechos, 30);
    assert.equal(suya.meta, 100);
  });

  it('el progreso nunca se pasa de la meta', () => {
    const muchas = seguidos('2026-01-01', 200, () => [{ uid: 'ana', intentos: 2 }]);
    const medido = medir(muchas);
    for (const logro of LOGROS) {
      const suya = medido.get(logro.id) as Medida;
      assert.ok(suya.hechos <= suya.meta, `${logro.id}: ${suya.hechos}/${suya.meta}`);
    }
  });
});

/* ------------------------------------------------------- coleccionista */

describe('coleccionista', () => {
  /**
   * Los ids que cuentan para la colección, en el orden del catálogo.
   *
   * Reunir veinte logros de verdad pide un historial de años, así que el
   * desbloqueo se prueba contra lo ya medido, que es justo lo que mira: es la
   * única función del catálogo que depende de las otras.
   */
  const contables = LOGROS.filter(
    (l) => l.categoria !== 'basico' && l.id !== 'coleccionista' && l.id !== 'inmortal'
  ).map((l) => l.id);

  function medidoFalso(cuantos: number): Map<string, Medida> {
    return new Map(
      contables.slice(0, cuantos).map((id, n) => [
        id,
        {
          hechos: 1,
          meta: 1,
          desbloqueado: true,
          fecha: sumarDias('2026-01-01', n),
        },
      ])
    );
  }

  const coleccionista = LOGROS.find((l) => l.id === 'coleccionista');

  it('con veinte se desbloquea, y con diecinueve no', () => {
    assert.ok(coleccionista?.cuando);
    const indice = indiceDeLiga(liga(), [], HOY);
    const veinte = coleccionista.cuando(indice, 'ana', medidoFalso(20));
    const diecinueve = coleccionista.cuando(indice, 'ana', medidoFalso(19));
    assert.equal(veinte.length, 20);
    assert.equal(diecinueve.length, 19);
  });

  it('la fecha es la del vigésimo, no la del último que consiguiera', () => {
    assert.ok(coleccionista?.cuando);
    const indice = indiceDeLiga(liga(), [], HOY);
    const fechas = coleccionista.cuando(indice, 'ana', medidoFalso(25));
    // Las fechas falsas van una por día desde el 1 de enero.
    assert.equal(fechas[19], '2026-01-20');
  });

  it('cuenta los sprays ganados, sin los básicos ni él mismo', () => {
    const medido = medir(cienSeguidas());
    const ganados = LOGROS.filter(
      (l) =>
        l.categoria !== 'basico' &&
        l.id !== 'coleccionista' &&
        l.id !== 'inmortal' &&
        medido.get(l.id)?.desbloqueado
    ).length;
    assert.equal(medido.get('coleccionista')?.desbloqueado, ganados >= 20);
  });

  it('con pocos logros va a medias y dice cuántos lleva', () => {
    const medido = medir(seguidos('2026-02-01', 30, () => [{ uid: 'ana', intentos: 2 }]));
    const suya = medido.get('coleccionista') as Medida;
    const ganados = LOGROS.filter(
      (l) =>
        l.categoria !== 'basico' &&
        l.id !== 'coleccionista' &&
        l.id !== 'inmortal' &&
        medido.get(l.id)?.desbloqueado
    ).length;
    assert.equal(suya.desbloqueado, false);
    assert.equal(suya.hechos, ganados);
    assert.equal(suya.meta, 20);
  });
});

/* -------------------------------------------------------------- avisos */

describe('avisos', () => {
  const treinta = seguidos('2026-02-01', 30, () => [{ uid: 'ana', intentos: 2 }]);

  it('al estrenar, se cuenta de una vez todo lo que ya tenía', () => {
    const medido = medir(treinta);
    const nuevos = logrosSinAvisar(medido, []);
    assert.ok(nuevos.length > 0);
    assert.ok(nuevos.some((l) => l.id === 'habitual'));
    // Los básicos no se "desbloquean", así que no se avisan.
    assert.ok(!nuevos.some((l) => l.categoria === 'basico'));
  });

  it('después de verlo no se repite', () => {
    const medido = medir(treinta);
    const avisados = avisadosTrasVer([], medido);
    assert.deepEqual(logrosSinAvisar(medido, avisados), []);
  });

  it('un logro nuevo avisa, y sólo él', () => {
    const medido = medir(treinta);
    const avisados = avisadosTrasVer([], medido);

    const masLargo = seguidos('2026-02-01', 100, () => [{ uid: 'ana', intentos: 2 }]);
    const nuevos = logrosSinAvisar(medir(masLargo), avisados);
    assert.ok(nuevos.some((l) => l.id === 'veterano'));
    assert.ok(!nuevos.some((l) => l.id === 'habitual'));
  });

  it('si no desbloquea nada, no sale aviso', () => {
    const medido = medir(treinta);
    const avisados = avisadosTrasVer([], medido);
    // Un día más que no desbloquea nada nuevo.
    const unoMas = [...treinta, dia('2026-03-03', [{ uid: 'ana', intentos: 2 }])];
    assert.deepEqual(logrosSinAvisar(medir(unoMas), avisados), []);
  });

  it('lo avisado nunca se encoge, aunque el logro se pierda', () => {
    const medido = medir(treinta);
    const avisados = avisadosTrasVer([], medido);
    // Una jornada corregida que deja la liga en nada: lo avisado sigue ahí, y
    // por eso recuperarlo no vuelve a avisar.
    const encogido = avisadosTrasVer(avisados, medir([]));
    assert.deepEqual(encogido, avisados);
  });

  it('los míticos avisan al resto de la liga, pero no a quien los logra', () => {
    const dias = cienSeguidas('bea');
    const indice = indiceDeLiga(liga(), dias, HOY);
    const porJugador = medirLiga(indice);

    const paraAna = miticosSinAvisar(porJugador, [], 'ana');
    assert.ok(paraAna.length > 0);
    assert.ok(paraAna.every((aviso) => aviso.uid === 'bea'));

    const paraBea = miticosSinAvisar(porJugador, [], 'bea');
    assert.deepEqual(paraBea, []);
  });

  it('un mítico ajeno ya avisado no se repite', () => {
    const dias = cienSeguidas('bea');
    const indice = indiceDeLiga(liga(), dias, HOY);
    const porJugador = medirLiga(indice);

    const avisados = miticosSinAvisar(porJugador, [], 'ana').map((aviso) =>
      claveDeMitico(aviso.uid, aviso.logro)
    );
    assert.deepEqual(miticosSinAvisar(porJugador, avisados, 'ana'), []);
  });
});

/* -------------------------------------------------------- el catálogo */

describe('el catálogo', () => {
  it('son 78 sprays: 3 básicos y 75 por ganar', () => {
    assert.equal(LOGROS.length, 78);
    assert.equal(LOGROS.filter((l) => l.categoria === 'basico').length, 3);
  });

  it('no hay dos con el mismo id', () => {
    assert.equal(new Set(LOGROS.map((l) => l.id)).size, LOGROS.length);
  });

  it('todos tienen emoji, texto y descripción', () => {
    for (const logro of LOGROS) {
      assert.ok(logro.emoji, logro.id);
      assert.ok(logro.texto, logro.id);
      assert.ok(logro.descripcion, logro.id);
    }
  });

  it('sólo los básicos no tienen nada que cumplir', () => {
    for (const logro of LOGROS) {
      assert.equal(!logro.cuando, logro.categoria === 'basico', logro.id);
    }
  });

  it('los compuestos van detrás de lo que miran', () => {
    // Recorren el catálogo en orden, así que subirlos de sitio los dejaría
    // contando de menos sin que ningún otro test se enterase.
    const sitio = (id: string) => LOGROS.findIndex((l) => l.id === id);
    const dependientes = LOGROS.filter(
      (l) => l.categoria !== 'basico' && l.id !== 'coleccionista' && l.id !== 'inmortal'
    );
    for (const logro of dependientes) {
      assert.ok(sitio('coleccionista') > sitio(logro.id), logro.id);
    }
    for (const id of MITICOS) {
      assert.ok(sitio('inmortal') > sitio(id), id);
    }
  });

  it('los tres míticos son los que dicen serlo', () => {
    const miticos = LOGROS.filter((l) => l.rareza === 'mitico').map((l) => l.id);
    assert.deepEqual(miticos.sort(), ['centenario', 'dinastia', 'inmortal', 'mesPerfecto']);
  });

  it('sólo lo que no se puede calcular hacia atrás va marcado', () => {
    // La hora y la marca de tiempo no existían antes del parche: lo que
    // dependa de ellas cuenta desde ahí y lo dice en pantalla.
    const desdeElParche = LOGROS.filter((l) => l.desdeElParche).map((l) => l.id);
    assert.deepEqual(desdeElParche.sort(), [
      'buho',
      'buho50',
      'madrugador',
      'madrugador50',
      'tempranero',
    ]);
  });

  it('cada logro paga comida según su rareza', () => {
    for (const logro of LOGROS) {
      assert.equal(comidaDeLogro(logro), COMIDA_POR_RAREZA[logro.rareza], logro.id);
    }
  });
});

/* ------------------------------------------------------------ pegatina */

describe('el giro de la pegatina', () => {
  it('se queda entre -8 y 8 grados', () => {
    for (let n = 0; n < 200; n += 1) {
      const giro = giroDelSpray(`jugador${n}`, sumarDias('2026-01-01', n));
      assert.ok(giro >= -8 && giro <= 8, `${giro}`);
    }
  });

  it('es siempre el mismo para la misma persona y día', () => {
    assert.equal(giroDelSpray('ana', '2026-02-01'), giroDelSpray('ana', '2026-02-01'));
  });

  it('cambia de un día a otro y de una persona a otra', () => {
    assert.notEqual(giroDelSpray('ana', '2026-02-01'), giroDelSpray('ana', '2026-02-02'));
    assert.notEqual(giroDelSpray('ana', '2026-02-01'), giroDelSpray('bea', '2026-02-01'));
  });
});

describe('la comida de los logros', () => {
  /** El día de antes, para probar el filo del corte. */
  function restarUnDia(fecha: string): string {
    return sumarDias(fecha, -1);
  }

  function medida(fecha: string | null): Medida {
    return { hechos: fecha ? 1 : 0, meta: 1, desbloqueado: !!fecha, fecha };
  }

  it('cada rareza paga lo suyo', () => {
    assert.deepEqual(COMIDA_POR_RAREZA, {
      comun: 2,
      raro: 5,
      epico: 10,
      legendario: 40,
      legendarioVivo: 45,
      mitico: 50,
    });
    for (const logro of LOGROS) {
      assert.ok(comidaDeLogro(logro) > 0, `${logro.id} tiene que pagar algo`);
    }
  });

  it('paga el día en que cayó', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    const epico = LOGROS.find((l) => l.rareza === 'epico')!;
    const medido = new Map<string, Medida>([
      [comun.id, medida('2027-03-01')],
      [epico.id, medida('2027-05-09')],
    ]);
    assert.deepEqual(comidaDeLogros(medido), { '2027-03-01': 2, '2027-05-09': 10 });
  });

  /**
   * El estreno pagó de golpe los logros de meses atrás y llenó las despensas
   * de toda la liga. Esto es lo que lo cierra: antes del corte, ni una.
   */
  it('lo conseguido antes del corte no paga nada', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    const mitico = LOGROS.find((l) => l.rareza === 'mitico')!;
    const medido = new Map<string, Medida>([
      [comun.id, medida('2026-03-01')],
      [mitico.id, medida(restarUnDia(PRIMER_DIA_DE_PAGA))],
    ]);
    assert.deepEqual(comidaDeLogros(medido), {});
    // Ni aunque la mascota naciera después: no se arrastra al día de su alta.
    assert.deepEqual(comidaDeLogros(medido, '2027-06-01'), {});
  });

  it('el primer día de la paga sí paga', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    const medido = new Map<string, Medida>([[comun.id, medida(PRIMER_DIA_DE_PAGA)]]);
    assert.deepEqual(comidaDeLogros(medido), { [PRIMER_DIA_DE_PAGA]: 2 });
  });

  it('pagaElLogro dice quién cobra', () => {
    assert.equal(pagaElLogro(undefined), false);
    assert.equal(pagaElLogro(medida(null)), false);
    assert.equal(pagaElLogro(medida('2026-12-31')), false);
    assert.equal(pagaElLogro(medida(PRIMER_DIA_DE_PAGA)), true);
    assert.equal(pagaElLogro(medida('2027-07-07')), true);
  });

  /**
   * El corte de año no vuelve a pagar lo ya cobrado.
   *
   * El 1 de enero los logros se reconquistan: la medida de la temporada los da
   * por conseguidos hoy. Si la comida saliera de ésa, cada enero pagaría otra
   * vez lo de siempre. Sale de la de siempre, que guarda el día en que cayó
   * por primera vez.
   */
  it('reconquistar un logro en enero no lo paga dos veces', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    const deSiempre = new Map([[comun.id, medida('2026-06-15')]]);
    const deLaTemporada = new Map([[comun.id, medida('2027-01-01')]]);
    // Lo que usa la despensa: la de siempre, conseguido en 2026, no paga.
    assert.deepEqual(comidaDeLogros(deSiempre), {});
    assert.equal(pagaElLogro(deSiempre.get(comun.id)), false);
    // Y la de la temporada, que es la que se enseña, sí lo daría por nuevo:
    // por eso la pantalla tiene que preguntar por la de siempre.
    assert.equal(pagaElLogro(deLaTemporada.get(comun.id)), true);
  });

  it('lo que no está conseguido no paga', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    assert.deepEqual(comidaDeLogros(new Map([[comun.id, medida(null)]])), {});
  });

  it('dos logros del mismo día suman', () => {
    const comunes = LOGROS.filter((l) => l.rareza === 'comun').slice(0, 2);
    const medido = new Map(comunes.map((l) => [l.id, medida('2027-03-01')]));
    assert.deepEqual(comidaDeLogros(medido), { '2027-03-01': 4 });
  });

  it('lo de antes de que naciera la mascota se cobra el día que nació', () => {
    const comun = LOGROS.find((l) => l.rareza === 'comun')!;
    const raro = LOGROS.find((l) => l.rareza === 'raro')!;
    const medido = new Map<string, Medida>([
      [comun.id, medida('2027-01-05')],
      [raro.id, medida('2027-09-09')],
    ]);
    assert.deepEqual(comidaDeLogros(medido, '2027-06-01'), {
      '2027-06-01': 2,
      '2027-09-09': 5,
    });
  });

  it('entra en la despensa como una jornada más, con su tope', () => {
    // Todo junto el primer día: la despensa no se salta su techo por esto.
    const medido = new Map<string, Medida>(
      LOGROS.map((l) => [l.id, medida(PRIMER_DIA_DE_PAGA)])
    );
    const porDia = comidaDeLogros(medido, '2027-06-01');
    const total = Object.values(porDia).reduce((a, b) => a + b, 0);
    assert.ok(total > TOPE_DESPENSA, 'junto pagan más de lo que cabe');
    const mascota = adoptar('panda', 'Tomate', Date.UTC(2027, 5, 1, 9), '2027-06-01');
    // El tope recorta lo que cruza la medianoche, así que el día del cobro se
    // tiene todo y al día siguiente queda la despensa llena y ni una más.
    assert.equal(despensaDe(porDia, mascota, '2027-06-01'), total);
    assert.equal(despensaDe(porDia, mascota, '2027-06-02'), TOPE_DESPENSA);
  });
});

/* --------------------------------------------------- los logros nuevos */

describe('la tanda nueva de logros', () => {
  describe('constancia', () => {
    it('el finde cuenta sábados y domingos', () => {
      // El 2026-08-01 es sábado y el 02 domingo.
      const findes = ['2026-08-01', '2026-08-02', '2026-08-08', '2026-08-09', '2026-08-15'];
      const dias = findes.map((fecha) => dia(fecha, [{ uid: 'ana' }]));
      assert.equal(medida(dias, 'finde').hechos, 5);
      // Un martes cualquiera no suma.
      assert.equal(medida([dia('2026-08-04', [{ uid: 'ana' }])], 'finde').hechos, 0);
    });

    it('lo temprano y lo tardío se miran por la hora', () => {
      const pronto = seguidos('2026-07-01', 10, () => [{ uid: 'ana', hora: 7 }]);
      assert.equal(tiene(pronto, 'tempranero'), true);
      const tarde = seguidos('2026-07-01', 10, () => [{ uid: 'ana', hora: 23 }]);
      assert.equal(tiene(tarde, 'tempranero'), false);
      assert.equal(medida(tarde, 'buho').hechos, 10);
      assert.equal(medida(tarde, 'buho50').hechos, 10, 'el de 50 va por el mismo camino');
    });

    it('una racha de 90 días no se consigue con 89', () => {
      const casi = seguidos('2026-05-01', 89, () => [{ uid: 'ana' }]);
      assert.equal(tiene(casi, 'racha90', 'ana', liga(), '2026-08-15'), false);
      const justo = seguidos('2026-05-01', 90, () => [{ uid: 'ana' }]);
      assert.equal(tiene(justo, 'racha90', 'ana', liga(), '2026-08-15'), true);
    });

    it('un mes completo es del 1 al último día, y sólo si está cerrado', () => {
      const julio = seguidos('2026-07-01', 31, () => [{ uid: 'ana' }]);
      assert.equal(tiene(julio, 'mesEntero'), true);
      const casiJulio = seguidos('2026-07-01', 30, () => [{ uid: 'ana' }]);
      assert.equal(tiene(casiJulio, 'mesEntero'), false, 'le falta el 31');
      // Agosto está en curso: aunque lleve quince días seguidos, no cuenta.
      const agosto = seguidos('2026-08-01', 15, () => [{ uid: 'ana' }]);
      assert.equal(tiene(agosto, 'mesEntero'), false);
    });

    it('volver tras un mes entero es otra cosa que volver tras una semana', () => {
      const unaSemana = [dia('2026-07-01', [{ uid: 'ana' }]), dia('2026-07-10', [{ uid: 'ana' }])];
      assert.equal(tiene(unaSemana, 'vuelta'), true);
      assert.equal(tiene(unaSemana, 'vuelta30'), false);
      const unMes = [dia('2026-06-01', [{ uid: 'ana' }]), dia('2026-07-10', [{ uid: 'ana' }])];
      assert.equal(tiene(unMes, 'vuelta30'), true);
    });

    it('el aniversario llega al año justo de la primera', () => {
      const casi = [dia('2026-01-01', [{ uid: 'ana' }]), dia('2026-12-30', [{ uid: 'ana' }])];
      assert.equal(tiene(casi, 'aniversario', 'ana', liga(), '2027-01-15'), false);
      const cumple = [dia('2026-01-01', [{ uid: 'ana' }]), dia('2027-01-01', [{ uid: 'ana' }])];
      assert.equal(tiene(cumple, 'aniversario', 'ana', liga(), '2027-01-15'), true);
    });

    it('la semana perfecta pide acertar los siete días', () => {
      const siete = seguidos('2026-07-01', 7, () => [{ uid: 'ana', intentos: 4 }]);
      assert.equal(tiene(siete, 'semanaPerfecta'), true);
      const conFallo = seguidos('2026-07-01', 7, (n) => [
        { uid: 'ana', acertada: n !== 3, intentos: 6 },
      ]);
      assert.equal(tiene(conFallo, 'semanaPerfecta'), false);
    });
  });

  describe('hazañas', () => {
    it('la puntería son tres a la primera', () => {
      const dos = seguidos('2026-07-01', 2, () => [{ uid: 'ana', intentos: 1 }]);
      assert.equal(tiene(dos, 'primera'), true);
      assert.equal(tiene(dos, 'primera3'), false);
      const tres = seguidos('2026-07-01', 3, () => [{ uid: 'ana', intentos: 1 }]);
      assert.equal(tiene(tres, 'primera3'), true);
    });

    it('veinte aciertos seguidos, sin un fallo por medio', () => {
      const veinte = seguidos('2026-07-01', 20, () => [{ uid: 'ana' }]);
      assert.equal(tiene(veinte, 'perfecto20'), true);
      const conFallo = seguidos('2026-07-01', 20, (n) => [
        { uid: 'ana', acertada: n !== 10, intentos: 6 },
      ]);
      assert.equal(tiene(conFallo, 'perfecto20'), false);
    });

    it('los aciertos y los fallos se cuentan aparte', () => {
      const dias = seguidos('2026-05-01', 60, (n) => [
        { uid: 'ana', acertada: n % 2 === 0, intentos: n % 2 === 0 ? 2 : 6 },
      ]);
      assert.equal(medida(dias, 'aciertos50').hechos, 30);
      assert.equal(medida(dias, 'fallos50').hechos, 30);
      assert.equal(medida(dias, 'cerebrazo').hechos, 30, 'los acertó en dos intentos');
    });

    it('a ciegas es acertar en dos con la primera fila en gris', () => {
      const gris = '⬛⬛⬛⬛⬛';
      const aCiegas = [
        dia('2026-07-01', [{ uid: 'ana', intentos: 2, patron: `${gris}\n🟩🟩🟩🟩🟩` }]),
      ];
      assert.equal(tiene(aCiegas, 'aCiegas'), true);
      const conPistas = [
        dia('2026-07-01', [{ uid: 'ana', intentos: 2, patron: `🟨⬛⬛⬛⬛\n🟩🟩🟩🟩🟩` }]),
      ];
      assert.equal(tiene(conPistas, 'aCiegas'), false);
    });

    it('la noche oscura es fallar cuando no acierta nadie', () => {
      const nadie = [
        dia('2026-07-01', [
          { uid: 'ana', acertada: false, intentos: 6 },
          { uid: 'bea', acertada: false, intentos: 6 },
          { uid: 'caj', acertada: false, intentos: 6 },
        ]),
      ];
      assert.equal(tiene(nadie, 'nocheOscura'), true);
      const alguien = [
        dia('2026-07-01', [
          { uid: 'ana', acertada: false, intentos: 6 },
          { uid: 'bea' },
          { uid: 'caj', acertada: false, intentos: 6 },
        ]),
      ];
      assert.equal(tiene(alguien, 'nocheOscura'), false);
    });

    it('en una liga de dos no cuenta: hacen falta tres para comparar', () => {
      const dos = [
        dia('2026-07-01', [
          { uid: 'ana', acertada: false, intentos: 6 },
          { uid: 'bea', acertada: false, intentos: 6 },
        ]),
      ];
      assert.equal(tiene(dos, 'nocheOscura'), false);
    });
  });

  describe('rivalidad', () => {
    const conConcha = (fecha: string, autor: string, extra: Partial<DiaTorneo> = {}) =>
      dia(
        fecha,
        [{ uid: 'ana' }, { uid: 'bea' }, { uid: 'caj' }],
        { blueshells: { [autor]: { palabra: 'cielo', lanzada: fecha } }, ...extra }
      );

    it('la ulti fácil es la que acierta todo el mundo', () => {
      const facil = dia(
        '2026-07-01',
        [{ uid: 'ana' }, { uid: 'bea' }, { uid: 'caj' }],
        { ultis: { ana: { palabra: 'cielo', lanzada: '2026-07-01' } } }
      );
      assert.equal(tiene([facil], 'ultiFacil'), true);
      assert.equal(tiene([facil], 'ultiCruel'), false);
    });

    it('cinco ultis son cinco días con ulti', () => {
      const dias = seguidos('2026-07-01', 5, () => [{ uid: 'ana' }]).map((d) => ({
        ...d,
        ultis: { ana: { palabra: 'cielo', lanzada: d.fecha } },
      }));
      assert.equal(tiene(dias, 'ulti'), true);
      assert.equal(tiene(dias, 'ultis5'), true);
    });

    it('la protección cuenta el día que había concha', () => {
      const conEscudo = conConcha('2026-07-02', 'bea', { protecciones: { ana: true } });
      assert.equal(tiene([conEscudo], 'escudo', 'ana'), false, 'la concha no iba por ella');
    });

    it('el pacifista gana el mes sin lanzar una sola concha', () => {
      const limpio = [mesGanado('2026-07')];
      assert.equal(tiene(limpio, 'pacifista'), true);
      const manchado = [
        mesGanado('2026-07'),
        conConcha('2026-07-10', 'ana'),
      ];
      assert.equal(tiene(manchado, 'pacifista'), false, 'lanzó una en ese mes');
    });
  });

  describe('copas y medallas', () => {
    /**
     * Una liga de cuatro, que es lo que pide el bronce.
     *
     * El podio reparte plata desde tres jugadores con puntos y bronce desde
     * cuatro: en una liga de tres no hay tercer premio, y por eso aquí hace
     * falta un cuarto.
     */
    const cuatro = liga({
      miembros: ['ana', 'bea', 'caj', 'dan'],
      perfiles: {
        ana: { nombre: 'Ana', avatar: AVATAR_POR_DEFECTO },
        bea: { nombre: 'Bea', avatar: AVATAR_POR_DEFECTO },
        caj: { nombre: 'Carlos', avatar: AVATAR_POR_DEFECTO },
        dan: { nombre: 'Dani', avatar: AVATAR_POR_DEFECTO },
      },
    });
    /** Tres meses: julio para Ana, junio para Bea, mayo para Carlos. */
    const tresMeses = [
      dia('2026-05-05', [{ uid: 'caj', intentos: 1 }, { uid: 'bea', intentos: 2 }, { uid: 'ana', intentos: 3 }, { uid: 'dan', intentos: 5 }]),
      dia('2026-06-05', [{ uid: 'bea', intentos: 1 }, { uid: 'ana', intentos: 2 }, { uid: 'caj', intentos: 3 }, { uid: 'dan', intentos: 5 }]),
      dia('2026-07-05', [{ uid: 'ana', intentos: 1 }, { uid: 'caj', intentos: 2 }, { uid: 'bea', intentos: 3 }, { uid: 'dan', intentos: 5 }]),
    ];

    it('la plata y el bronce salen del podio del mes', () => {
      assert.equal(tiene(tresMeses, 'copa1', 'ana', cuatro), true, 'ganó julio');
      assert.equal(tiene(tresMeses, 'plata', 'ana', cuatro), true, 'fue segunda en junio');
      assert.equal(tiene(tresMeses, 'bronce', 'ana', cuatro), true, 'fue tercera en mayo');
      assert.equal(tiene(tresMeses, 'medallero', 'ana', cuatro), true, 'los tres metales');
    });

    it('sin los tres metales no hay medallero', () => {
      // Dani acabó cuarto los tres meses: ni oro, ni plata, ni bronce.
      assert.equal(tiene(tresMeses, 'medallero', 'dan', cuatro), false);
      assert.equal(tiene(tresMeses, 'plata', 'dan', cuatro), false);
    });

    it('el eterno segundo necesita tres platas', () => {
      assert.equal(tiene(tresMeses, 'plata3', 'ana', cuatro), false);
      const cinco = [
        ...tresMeses,
        dia('2026-03-05', [{ uid: 'bea', intentos: 1 }, { uid: 'ana', intentos: 2 }, { uid: 'caj', intentos: 3 }, { uid: 'dan', intentos: 5 }]),
        dia('2026-04-05', [{ uid: 'bea', intentos: 1 }, { uid: 'ana', intentos: 2 }, { uid: 'caj', intentos: 3 }, { uid: 'dan', intentos: 5 }]),
      ];
      assert.equal(tiene(cinco, 'plata3', 'ana', cuatro), true);
    });

    it('el año redondo son seis copas del mismo año', () => {
      const seis = ['01', '02', '03', '04', '05', '06'].map((mes) => mesGanado(`2026-${mes}`));
      assert.equal(tiene(seis, 'anoRedondo'), true);
      const cinco = seis.slice(0, 5);
      assert.equal(tiene(cinco, 'anoRedondo'), false);
    });

    it('seis copas repartidas entre dos años no valen', () => {
      const repartidas = [
        ...['09', '10', '11'].map((mes) => mesGanado(`2025-${mes}`)),
        ...['01', '02', '03'].map((mes) => mesGanado(`2026-${mes}`)),
      ];
      assert.equal(tiene(repartidas, 'anoRedondo'), false);
    });
  });

  describe('secretos', () => {
    it('los días señalados', () => {
      assert.equal(tiene([dia('2026-12-31', [{ uid: 'ana' }])], 'nochevieja', 'ana', liga(), '2027-01-05'), true);
      assert.equal(tiene([dia('2026-01-06', [{ uid: 'ana' }])], 'reyes'), true);
      assert.equal(
        tiene([dia('2026-07-13', [{ uid: 'ana', acertada: false, intentos: 6 }])], 'trece'),
        true
      );
      assert.equal(tiene([dia('2026-07-13', [{ uid: 'ana' }])], 'trece'), false, 'acertó');
    });

    it('los gemelos son cinco telepatías', () => {
      const mismo = '🟨⬛⬛⬛⬛\n🟩🟩🟩🟩🟩';
      const dias = seguidos('2026-07-01', 5, () => [
        { uid: 'ana', patron: mismo },
        { uid: 'bea', patron: mismo },
      ]);
      assert.equal(tiene(dias, 'telepatia'), true);
      assert.equal(tiene(dias, 'gemelos'), true);
    });

    it('el día de la marmota son dos déjà vu seguidos', () => {
      const mismo = '🟨⬛⬛⬛⬛\n🟩🟩🟩🟩🟩';
      const tres = seguidos('2026-07-01', 3, () => [{ uid: 'ana', patron: mismo }]);
      assert.equal(tiene(tres, 'dejavu'), true);
      assert.equal(tiene(tres, 'espejoDoble'), true, 'el 2 y el 3 repiten');
      const dos = seguidos('2026-07-01', 2, () => [{ uid: 'ana', patron: mismo }]);
      assert.equal(tiene(dos, 'espejoDoble'), false, 'sólo repite uno');
    });
  });
});
