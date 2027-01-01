import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRIMERA_TEMPORADA,
  inicioDeTemporada,
  temporadaCerrada,
  temporadaDe,
  temporadasConJuego,
} from '../src/game/temporada';
import {
  copasPorTemporada,
  resumenesDeLaTemporada,
  resumirMeses,
  trofeosDeResumenes,
  trofeosPorJugador,
} from '../src/game/clasificacion';
import {
  PARA_SIEMPRE,
  avisadosTrasVer,
  claveDeAviso,
  esParaSiempre,
  indiceDeLiga,
  logrosSinAvisar,
  medirLiga,
  medirLigaTemporada,
  medirLogros,
  medirTemporada,
  type Medida,
} from '../src/game/logros';
import {
  avisadasDeLaTemporada,
  avisadasTrasVer,
  eleccionValida,
  titulosDesbloqueados,
} from '../src/game/rangos';
import { AVATARES_ESPECIALES, AVATAR_POR_DEFECTO } from '../src/game/avatares';
import { REGLAS_POR_DEFECTO } from '../src/game/reglas';
import type { DiaTorneo, ResultadoDia, Torneo } from '../src/tipos';

/**
 * El corte de año.
 *
 * El 1 de enero la competición empieza de cero: las copas de los meses y los
 * logros vuelven a contar desde ahí. No se borra nada —todo sale del
 * historial—, así que el palmarés de los años anteriores sigue entero; lo que
 * pasa es que ya no desbloquea nada.
 */

const TORNEO: Torneo = {
  id: 't1',
  nombre: 'Familia',
  codigo: 'ABC123',
  semilla: 'semilla',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: {
    ana: { nombre: 'Ana', avatar: AVATAR_POR_DEFECTO },
    bea: { nombre: 'Bea', avatar: AVATAR_POR_DEFECTO },
  },
  fechaInicio: '2026-01-01',
  creado: 0,
  reglas: { ...REGLAS_POR_DEFECTO, faltaPorNoJugar: false },
};

function resultado(uid: string, puntos: number): ResultadoDia {
  return {
    uid,
    nombre: uid,
    avatar: AVATAR_POR_DEFECTO,
    intentos: 3,
    acertada: puntos > 0,
    puntos,
    patron: '',
  };
}

function jornada(fecha: string, puntos: Record<string, number>): DiaTorneo {
  return {
    fecha,
    resultados: Object.fromEntries(
      Object.entries(puntos).map(([uid, p]) => [uid, resultado(uid, p)])
    ),
  };
}

describe('cuándo empieza y acaba una temporada', () => {
  it('la temporada es el año natural', () => {
    assert.equal(temporadaDe('2026-12-31'), '2026');
    assert.equal(temporadaDe('2027-01-01'), '2027');
    assert.equal(inicioDeTemporada('2027-06-15'), '2027-01-01');
  });

  it('una temporada se cierra al pasar de año', () => {
    assert.equal(temporadaCerrada('2026', '2026-12-31'), false);
    assert.equal(temporadaCerrada('2026', '2027-01-01'), true);
    assert.equal(temporadaCerrada('2027', '2027-01-01'), false);
  });

  it('las temporadas con juego salen de los meses', () => {
    assert.deepEqual(temporadasConJuego(['2026-11', '2026-12', '2027-01']), ['2026', '2027']);
    assert.equal(PRIMERA_TEMPORADA, '2026');
  });
});

describe('las copas vuelven a cero el 1 de enero', () => {
  // Ana gana noviembre y diciembre de 2026; Bea, enero de 2027.
  const dias = [
    jornada('2026-11-10', { ana: 7, bea: 5 }),
    jornada('2026-12-10', { ana: 7, bea: 5 }),
    jornada('2027-01-10', { bea: 7, ana: 5 }),
  ];
  const resumenes = resumirMeses(TORNEO, dias, '2027-02-01');

  it('cada temporada cuenta las suyas', () => {
    const copas = copasPorTemporada(resumenes);
    assert.deepEqual(copas['2026'], { ana: 2 });
    assert.deepEqual(copas['2027'], { bea: 1 });
  });

  it('los meses de la temporada se pueden pedir aparte', () => {
    assert.deepEqual(
      resumenesDeLaTemporada(resumenes, '2026').map((r) => r.mes),
      ['2026-12', '2026-11']
    );
  });

  /**
   * Lo que enseña la tabla al lado de cada nombre.
   *
   * Es el mismo recuento del que salen los rangos, así que tiene que cortar
   * por el mismo sitio: el 1 de enero, cero copas para todos, por mucho que el
   * año pasado se ganaran doce. Lo de antes sigue en la vitrina y en las copas
   * del año, que es donde se luce.
   */
  it('la tabla enseña las de esta temporada, no las de siempre', () => {
    const enLaTabla = (hoy: string) =>
      trofeosPorJugador(
        trofeosDeResumenes(
          resumenesDeLaTemporada(resumirMeses(TORNEO, dias, hoy), temporadaDe(hoy))
        )
      );
    // El 31 de diciembre Ana luce la de noviembre: diciembre todavía se está
    // jugando, y un mes sin cerrar no ha dado copa a nadie.
    assert.deepEqual(enLaTabla('2026-12-31'), { ana: 1 });
    // Al día siguiente, nadie tiene ninguna: diciembre ya repartió y el año
    // nuevo está por estrenar.
    assert.deepEqual(enLaTabla('2027-01-01'), {});
    // Y cuando Bea gana enero, la suya es la única que se ve.
    assert.deepEqual(enLaTabla('2027-02-01'), { bea: 1 });
  });

  it('un mes pendiente de desempate no da copa a nadie', () => {
    const aMano: Torneo = {
      ...TORNEO,
      reglas: { ...TORNEO.reglas!, desempateManual: true },
    };
    const empatado = [jornada('2026-11-10', { ana: 5, bea: 5 })];
    const suyos = resumirMeses(aMano, empatado, '2026-12-01');
    assert.deepEqual(copasPorTemporada(suyos)['2026'] ?? {}, {});
  });
});

describe('lo que llevas puesto no se pierde', () => {
  const conAura = AVATARES_ESPECIALES.findIndex((a) => a.copas === 3);
  const puesto = {
    avatar: { ...AVATAR_POR_DEFECTO, especial: conAura },
    titulo: 'leyenda',
  };

  it('en temporada nueva, sin copas, se conserva lo de la temporada cerrada', () => {
    const mio = eleccionValida(0, puesto, [], 3);
    assert.equal(mio.avatar.especial, conAura, 'el avatar que llevaba puesto se queda');
    assert.equal(mio.titulo?.id, 'leyenda');
  });

  it('pero no desbloquea nada nuevo: la lista es la de esta temporada', () => {
    assert.deepEqual(titulosDesbloqueados(0), []);
    assert.deepEqual(
      titulosDesbloqueados(3).map((t) => t.id),
      ['leyenda']
    );
  });

  it('sin copas de antes, lo de otra temporada no cuela', () => {
    const mio = eleccionValida(0, puesto, [], 0);
    assert.equal(mio.avatar.especial, undefined);
    assert.equal(mio.titulo, null);
  });

  it('el título de campeón no depende de las copas de ninguna temporada', () => {
    const campeon = { avatar: AVATAR_POR_DEFECTO, titulo: 'campeon2026' };
    assert.equal(eleccionValida(0, campeon, ['2026'], 0).titulo?.id, 'campeon2026');
  });
});

describe('los avisos de copas también se reinician', () => {
  it('la marca del año pasado no vale en el año nuevo', () => {
    assert.equal(avisadasDeLaTemporada(7, '2026', '2027'), 0);
    assert.equal(avisadasDeLaTemporada(7, '2026', '2026'), 7);
  });

  it('sin temporada apuntada, lo apuntado es de la primera', () => {
    assert.equal(avisadasDeLaTemporada(5, null, '2026'), 5);
    assert.equal(avisadasDeLaTemporada(5, null, '2027'), 0);
  });

  it('dentro de la temporada la marca sigue sin bajar', () => {
    assert.equal(avisadasTrasVer(7, 3), 7);
    assert.equal(avisadasTrasVer(3, 7), 7);
  });
});

describe('los logros cuentan desde el 1 de enero', () => {
  /** Ana juega cinco días de diciembre y dos de enero. */
  const dias = [
    ...['01', '02', '03', '04', '05'].map((d) =>
      jornada(`2026-12-${d}`, { ana: 7, bea: 5 })
    ),
    jornada('2027-01-01', { ana: 7, bea: 5 }),
    jornada('2027-01-02', { ana: 7, bea: 5 }),
  ];

  const deSiempre = medirLogros(indiceDeLiga(TORNEO, dias, '2027-01-02'), 'ana');
  const deLaTemporada = medirLogros(
    indiceDeLiga(TORNEO, dias, '2027-01-02', '2027-01-01'),
    'ana'
  );

  it('el índice se corta por el día que se le diga', () => {
    assert.equal(indiceDeLiga(TORNEO, dias, '2027-01-02').dias.length, 7);
    assert.equal(indiceDeLiga(TORNEO, dias, '2027-01-02', '2027-01-01').dias.length, 2);
  });

  it('una racha de la temporada pasada no se arrastra', () => {
    const racha = (medido: Map<string, Medida>) => medido.get('habitual')?.hechos ?? 0;
    assert.ok(racha(deSiempre) > racha(deLaTemporada), 'siete días contra dos');
  });

  it('los míticos y el INMORTAL se traen de siempre', () => {
    assert.deepEqual([...PARA_SIEMPRE].sort(), [
      'centenario',
      'dinastia',
      'inmortal',
      'mesPerfecto',
    ]);
    for (const id of PARA_SIEMPRE) assert.equal(esParaSiempre(id), true);
    assert.equal(esParaSiempre('habitual'), false);
  });

  it('lo medido de la temporada se queda con lo de siempre sólo en ésos', () => {
    const falso = (hechos: number): Medida => ({
      hechos,
      meta: 1,
      desbloqueado: hechos > 0,
      fecha: hechos > 0 ? '2026-12-01' : null,
    });
    const siempre = new Map<string, Medida>([
      ['mesPerfecto', falso(1)],
      ['habitual', falso(7)],
    ]);
    const temporada = new Map<string, Medida>([
      ['mesPerfecto', falso(0)],
      ['habitual', falso(2)],
    ]);
    const medido = medirTemporada(temporada, siempre);
    assert.equal(medido.get('mesPerfecto')?.desbloqueado, true, 'el mítico no se pierde');
    assert.equal(medido.get('habitual')?.hechos, 2, 'lo demás es de la temporada');
  });

  it('la liga entera se mide igual', () => {
    const siempre = medirLiga(indiceDeLiga(TORNEO, dias, '2027-01-02'));
    const temporada = medirLiga(indiceDeLiga(TORNEO, dias, '2027-01-02', '2027-01-01'));
    const mezcla = medirLigaTemporada(temporada, siempre);
    assert.deepEqual([...mezcla.keys()].sort(), ['ana', 'bea']);
    assert.equal(
      mezcla.get('ana')?.get('habitual')?.hechos,
      temporada.get('ana')?.get('habitual')?.hechos
    );
  });
});

describe('los avisos de logros se apuntan por temporada', () => {
  it('lo que se reinicia lleva el año delante', () => {
    assert.equal(claveDeAviso('habitual', '2027'), '2027:habitual');
    assert.equal(claveDeAviso('mesPerfecto', '2027'), 'mesPerfecto', 'los míticos, a secas');
    assert.equal(claveDeAviso('habitual'), 'habitual', 'sin temporada, como siempre');
  });

  it('un logro reconquistado en la temporada nueva vuelve a avisar', () => {
    const medido = new Map<string, Medida>([
      ['habitual', { hechos: 1, meta: 1, desbloqueado: true, fecha: '2027-01-07' }],
    ]);
    // Lo apuntado en 2026 no tapa lo de 2027.
    const avisados2026 = avisadosTrasVer([], medido, '2026');
    assert.deepEqual(avisados2026, ['2026:habitual']);
    assert.ok(
      logrosSinAvisar(medido, avisados2026, '2027').some((l) => l.id === 'habitual'),
      'en 2027 es un logro nuevo'
    );
    const avisados2027 = avisadosTrasVer(avisados2026, medido, '2027');
    assert.deepEqual(avisados2027, ['2026:habitual', '2027:habitual']);
    assert.deepEqual(logrosSinAvisar(medido, avisados2027, '2027'), []);
  });

  it('un mítico no vuelve a avisar nunca', () => {
    const medido = new Map<string, Medida>([
      ['mesPerfecto', { hechos: 1, meta: 1, desbloqueado: true, fecha: '2026-11-30' }],
    ]);
    const avisados = avisadosTrasVer([], medido, '2026');
    assert.deepEqual(avisados, ['mesPerfecto']);
    assert.deepEqual(logrosSinAvisar(medido, avisados, '2027'), []);
  });
});
