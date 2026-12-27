import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACCESORIOS, type AccesoriosMascota } from '../src/game/accesorios';
import {
  BENEFICIOS_DESDE,
  beneficioDe,
  beneficiosDe,
  beneficiosEnTexto,
  POR_GAMA,
  TOPE_FELICIDAD,
} from '../src/game/beneficios';
import { comprarMueble, MUEBLES, type IdMueble } from '../src/game/casa';
import { RITMO_EDAD } from '../src/game/edad';
import {
  ambienteDe,
  apuntarEstilo,
  BANDA,
  ENVIDIA_MAXIMA,
  estiloDe,
  realceDe,
  realceEn,
  ritmoDelRealce,
  situacionDe,
  TOPE_TRAMOS,
  type HistorialEstilo,
} from '../src/game/estilo';
import { fechaJuego, inicioDelDia, sumarDias } from '../src/game/fecha';
import {
  adoptar,
  cuandoMuere,
  estadoAhora,
  estaMuerta,
  hacer,
  mudar,
  resucitar,
  SALUD_POR_MANZANA,
  SIN_SUERTE,
  TOPE_PELOTAZOS,
  type Mascota,
  type Suerte,
} from '../src/game/mascotas';

const HORA = 3_600_000;
const DIA = 24 * HORA;
const HOY = '2027-03-17';
const T0 = Date.UTC(2027, 2, 17, 9);

function bicho(cambios: Partial<Mascota> = {}): Mascota {
  return {
    ...adoptar('panda', 'Tomate', T0, HOY),
    adoptada: T0 - 20 * DIA,
    hambre: 100,
    limpieza: 100,
    felicidad: 100,
    salud: 100,
    ...cambios,
  };
}

function conCasa(...ids: IdMueble[]): Partial<Mascota> {
  return { casa: Object.fromEntries(ids.map((id) => [MUEBLES[id].ranura, id])), casaDesbloqueada: ids };
}

function conRopa(ropa: AccesoriosMascota, cambios: Partial<Mascota> = {}): Mascota {
  return bicho({ accesorios: ropa, ...cambios });
}

function casi(a: number, b: number, que = '') {
  assert.ok(Math.abs(a - b) < 0.01, `${que}: ${a} no es ${b}`);
}

const cae = (m: Mascota, barra: 'hambre' | 'limpieza' | 'felicidad', suerte: Suerte = SIN_SUERTE, horas = 5) =>
  m[barra] - estadoAhora(m, T0 + horas * HORA, suerte)[barra];

const deGama = (ranura: string, gama: string) =>
  (Object.keys(MUEBLES) as IdMueble[]).find((id) => MUEBLES[id].ranura === ranura && MUEBLES[id].gama === gama)!;

describe('para qué sirve cada mueble', () => {
  it('cada gama da lo suyo, y cada ranura en su barra', () => {
    const sola = bicho();
    for (const gama of ['humilde', 'media', 'alta'] as const) {
      const cuanto = { humilde: 0.05, media: 0.1, alta: 0.15 }[gama];
      assert.equal(POR_GAMA[gama], cuanto);
      for (const [ranura, barra] of [['cuenco', 'hambre'], ['alfombra', 'limpieza'], ['fondo', 'felicidad'], ['adorno', 'felicidad']] as const) {
        const m = bicho(conCasa(deGama(ranura, gama)));
        casi(cae(m, barra), cae(sola, barra) * (1 - cuanto), `${ranura} ${gama}`);
        for (const otra of ['hambre', 'limpieza', 'felicidad'] as const) {
          if (otra !== barra) casi(cae(m, otra), cae(sola, otra), `${ranura} no toca ${otra}`);
        }
      }
      const cama = bicho({ ...conCasa(deGama('cama', gama)), salud: 50 });
      const sube = (m: Mascota) => estadoAhora(m, T0 + 3 * HORA).salud - 50;
      casi(sube(cama), sube(bicho({ salud: 50 })) * (1 + cuanto), `cama ${gama}`);
    }
  });

  it('fondo y adorno, entre los dos, un 20 % como mucho', () => {
    const lujo = bicho(conCasa(deGama('fondo', 'alta'), deGama('adorno', 'alta')));
    assert.equal(beneficiosDe(lujo.casa).felicidad, TOPE_FELICIDAD);
    casi(cae(lujo, 'felicidad'), cae(bicho(), 'felicidad') * 0.8);
  });

  it('lo guardado no cuenta, y lo que no se entiende tampoco', () => {
    const nada = { hambre: 0, limpieza: 0, felicidad: 0, recupera: 0 };
    const guardado = bicho({ casaDesbloqueada: Object.keys(MUEBLES) as IdMueble[], casa: { cama: null } });
    assert.deepEqual(beneficiosDe(guardado.casa), nada);
    assert.deepEqual(beneficiosDe(undefined), nada);
    assert.deepEqual(beneficiosDe({ cama: 'cama_de_otro_planeta' }), nada);
  });

  it('se multiplica con la edad y con la flacura', () => {
    const m = bicho({ ...conCasa('cuenco_oro'), adoptada: T0 - 60 * DIA, pelotazos: TOPE_PELOTAZOS });
    casi(cae(m, 'hambre'), (500 / 24) * RITMO_EDAD.vieja.hambre * 2 * 0.85);
  });

  it('ni el veneno ni la manzana se enteran', () => {
    const lujo = conCasa('fondo_palacio', 'alfombra_real', 'cama_real', 'cuenco_oro', 'adorno_vitrina');
    const golpe = (m: Mascota) => 100 - estadoAhora(m, T0 + 60_000).salud;
    casi(golpe(bicho({ ...lujo, veneno: T0 - 2 * HORA, medida: T0 })), golpe(bicho({ veneno: T0 - 2 * HORA, medida: T0 })));
    const cura = (m: Mascota) => hacer(m, 'alimentar', T0, HOY, { alimento: 'manzana' }).salud;
    assert.equal(cura(bicho({ ...lujo, salud: 10, hambre: 40 })), 10 + SALUD_POR_MANZANA);
  });

  it('con todo lo mejor sigue habiendo que cuidarla', () => {
    const lujo = bicho(conCasa('fondo_palacio', 'alfombra_real', 'cama_real', 'cuenco_oro', 'adorno_vitrina'));
    const e = estadoAhora(lujo, T0 + 30 * HORA);
    assert.equal(e.hambre, 0);
    assert.ok(estaMuerta(lujo, T0 + 5 * DIA, sumarDias(HOY, 5)));
  });

  it('cambiar un mueble no recalcula lo que ya ha pasado', () => {
    const antes = bicho();
    const ahora = T0 + 10 * HORA;
    const compra = comprarMueble(antes, 'cuenco_oro', 1000, HOY);
    assert.ok(compra.ok);
    const despues = mudar(antes, compra.mascota, ahora, HOY);
    casi(estadoAhora(despues, ahora).hambre, estadoAhora(antes, ahora).hambre);
    casi(estadoAhora(despues, ahora).hambre - estadoAhora(despues, ahora + HORA).hambre, (100 / 24) * 0.85);
    assert.equal(despues.gastado, compra.mascota.gastado);
    // Cambiar por otro de la misma clase no toca nada.
    const igual = { ...despues, casa: { ...despues.casa, cuenco: 'cuenco_marmol' } };
    if (MUEBLES.cuenco_marmol.gama === MUEBLES.cuenco_oro.gama) {
      assert.equal(mudar(despues, igual, ahora + HORA, HOY), igual);
    }
    // Y una muerta no revive por estrenar cama.
    const muerta = bicho({ hambre: 0, salud: 0 });
    const cama = { ...muerta, ...conCasa('cama_real') };
    const luego = T0 + 30 * HORA;
    const dia = sumarDias(HOY, 1);
    assert.ok(estaMuerta(muerta, luego, dia));
    assert.ok(estaMuerta(mudar(muerta, cama, luego, dia), luego, dia));
  });

  it('lo de antes del despliegue se cobra sin muebles', () => {
    const hace = BENEFICIOS_DESDE - 6 * HORA;
    const base = { adoptada: hace - 20 * DIA, medida: hace };
    const con = bicho({ ...base, ...conCasa('cuenco_oro') });
    casi(estadoAhora(con, BENEFICIOS_DESDE).hambre, estadoAhora(bicho(base), BENEFICIOS_DESDE).hambre);
  });

  it('se lee así', () => {
    assert.equal(beneficioDe('cuenco_oro'), '−15 % hambre');
    assert.deepEqual(beneficiosEnTexto({ cama: 'cama_real', fondo: 'fondo_palacio', adorno: 'adorno_vitrina' }), [
      '−20 % tristeza',
      '+15 % recuperación',
    ]);
    assert.deepEqual(beneficiosEnTexto(null), []);
  });
});

describe('el estilo', () => {
  it('es lo que cuesta lo que lleva puesto', () => {
    assert.equal(
      estiloDe({ cabeza: null, espalda: 'alas_dragon', cuello: 'cadena_oro' }),
      ACCESORIOS.alas_dragon.precio + ACCESORIOS.cadena_oro.precio
    );
    assert.equal(estiloDe({}), 0);
    const armario = bicho({ desbloqueados: ['alas_dragon'], accesorios: { espalda: null } });
    assert.equal(estiloDe(armario.accesorios), 0);
  });

  it('cerca de la media no pasa nada; lejos, hasta un 30 %', () => {
    assert.equal(realceDe(40, 40), 0);
    assert.equal(realceDe(40 * (1 + BANDA), 40), 0);
    assert.equal(realceDe(0, 0), 0);
    assert.ok(realceDe(60, 40) > 0 && realceDe(60, 40) < realceDe(70, 40));
    assert.ok(realceDe(20, 40) < 0 && realceDe(10, 40) < realceDe(20, 40));
    assert.equal(realceDe(400, 40), 1);
    assert.equal(realceDe(0, 40), -1);
    assert.equal(ritmoDelRealce(1), 1 - ENVIDIA_MAXIMA);
    assert.equal(ritmoDelRealce(-1), 1 + ENVIDIA_MAXIMA);
    // Con todas casi desnudas, unas gafas baratas no provocan envidias de verdad.
    assert.ok(realceDe(0, 1) === 0);
    assert.deepEqual([0.4, 0, -0.4].map(situacionDe), ['admirada', 'media', 'envidia']);
  });
});

describe('la envidia', () => {
  const liga = (
    mascotas: Record<string, Mascota>,
    historiales: Record<string, HistorialEstilo> = {},
    ahora = T0
  ) => ambienteDe({ mascotas, historiales, ahora });
  const suerte = (a: ReturnType<typeof liga>, uid: string): Suerte => ({ ...SIN_SUERTE, animo: a.animo[uid] });

  it('si van todas iguales, nadie envidia a nadie', () => {
    for (const ropa of [{}, { espalda: 'alas_dragon', cabeza: 'corona' }] as AccesoriosMascota[]) {
      const m = conRopa(ropa);
      const a = liga({ ana: m, bea: m, carla: m });
      for (const uid of ['ana', 'bea', 'carla']) {
        assert.equal(realceEn(a, uid, T0), 0);
        casi(cae(m, 'felicidad', suerte(a, uid)), cae(m, 'felicidad'));
      }
    }
  });

  it('una sola no se compara con nadie', () => {
    assert.equal(realceEn(liga({ ana: conRopa({ espalda: 'alas_dragon' }) }), 'ana', T0), 0);
  });

  it('a la que destaca le baja más despacio y a la que no, más deprisa', () => {
    const [rica, normal, pobre] = [conRopa({ espalda: 'alas_dragon' }), conRopa({ espalda: 'capa_roja' }), bicho()];
    const a = liga({ ana: rica, bea: normal, carla: pobre });
    const base = cae(bicho(), 'felicidad');
    casi(cae(rica, 'felicidad', suerte(a, 'ana')), base * 0.7);
    casi(cae(pobre, 'felicidad', suerte(a, 'carla')), base * 1.3);
    assert.ok(realceEn(a, 'bea', T0) < 0 && realceEn(a, 'bea', T0) > -1);
    // Sólo toca la felicidad.
    casi(cae(pobre, 'hambre', suerte(a, 'carla')), cae(pobre, 'hambre'));
  });

  it('se recalcula al cambiarse otra, sin tocar lo de antes', () => {
    const cambio = T0 + 4 * HORA;
    const [ana, bea] = [bicho(), bicho()];
    const vestida = conRopa({ espalda: 'alas_dragon' });
    const historial = apuntarEstilo(undefined, ana, vestida, cambio)!;
    const a = liga({ ana: vestida, bea }, { ana: historial }, cambio);
    assert.equal(realceEn(a, 'bea', cambio - 1), 0);
    assert.equal(realceEn(a, 'bea', cambio), -1);
    casi(cae(bea, 'felicidad', suerte(a, 'bea'), 10), (100 / 30) * (4 + 6 * 1.3));
    casi(cae(vestida, 'felicidad', suerte(a, 'ana'), 10), (100 / 30) * (4 + 6 * 0.7));
  });

  it('y al adoptar', () => {
    const nueva = { ...bicho(), adoptada: T0 + 2 * HORA };
    const mascotas = { ana: conRopa({ espalda: 'alas_dragon' }), bea: conRopa({ espalda: 'alas_dragon' }), carla: nueva };
    const a = liga(mascotas, {}, T0 + 2 * HORA);
    assert.equal(realceEn(a, 'ana', T0 + HORA), 0);
    assert.ok(realceEn(a, 'ana', T0 + 3 * HORA) > 0);
  });

  it('y al morir: la muerta deja de contar desde que muere', () => {
    const moribunda = conRopa({ espalda: 'alas_dragon' }, { hambre: 0, limpieza: 0, felicidad: 0, salud: 5 });
    const mascotas = { ana: moribunda, bea: bicho(), carla: bicho() };
    const a = liga(mascotas);
    const cuando = a.muertes.ana;
    assert.ok(cuando > T0 && cuando < T0 + 2 * DIA, String(cuando));
    assert.ok(realceEn(a, 'bea', cuando - 1) < 0);
    assert.equal(realceEn(a, 'bea', cuando), 0);
    assert.equal(estadoAhora(moribunda, cuando + 1000, suerte(a, 'ana')).muerta, true);
    // Resucitarla no borra el rato que estuvo muerta.
    const vuelve = cuando + 5 * HORA;
    const otra = resucitar(moribunda, vuelve, HOY);
    const historial = apuntarEstilo(undefined, moribunda, otra, vuelve, cuando)!;
    const b = liga({ ...mascotas, ana: otra }, { ana: historial }, vuelve);
    assert.ok(realceEn(b, 'bea', cuando - 1) < 0);
    assert.equal(realceEn(b, 'bea', cuando + HORA), 0);
  });

  it('la de hambre muere al cerrarse su segundo día', () => {
    const m = bicho({ salud: 100, cerrado: sumarDias(HOY, -1), ayunosTotales: 0, comido: {} });
    const cuando = cuandoMuere(m, T0 + 10 * DIA)!;
    assert.ok(cuando <= inicioDelDia(sumarDias(HOY, 2)));
    assert.equal(estaMuerta(m, cuando + 1000, fechaJuego(new Date(cuando + 1000))), true);
    assert.equal(estaMuerta(m, cuando - 60_000, fechaJuego(new Date(cuando - 60_000))), false);
  });

  it('da igual mirar de una vez que a ratos', () => {
    const vestida = conRopa({ espalda: 'alas_dragon' });
    const historial = apuntarEstilo(undefined, bicho(), vestida, T0 + 4 * HORA)!;
    const bea = bicho();
    const a = liga({ ana: vestida, bea }, { ana: historial }, T0 + 4 * HORA);
    const mitad = estadoAhora(bea, T0 + 5 * HORA, suerte(a, 'bea'));
    const { hambre, limpieza, felicidad, salud, peso } = mitad;
    const cuidada = { ...bea, hambre, limpieza, felicidad, salud, peso, medida: T0 + 5 * HORA };
    const b = liga({ ana: vestida, bea: cuidada }, { ana: historial }, T0 + 5 * HORA);
    casi(
      estadoAhora(cuidada, T0 + 9 * HORA, suerte(b, 'bea')).felicidad,
      estadoAhora(bea, T0 + 9 * HORA, suerte(a, 'bea')).felicidad
    );
  });

  it('lo de antes del despliegue no cuenta', () => {
    const antes = BENEFICIOS_DESDE - 3 * HORA;
    const deAntes = { adoptada: antes - 20 * DIA, medida: antes };
    const mascotas = { ana: conRopa({ espalda: 'alas_dragon' }, deAntes), bea: bicho(deAntes) };
    const a = liga(mascotas, {}, BENEFICIOS_DESDE);
    assert.equal(realceEn(a, 'bea', antes), 0);
    assert.equal(realceEn(a, 'bea', BENEFICIOS_DESDE), -1);
    assert.ok(a.animo.bea.every((t) => t.desde >= BENEFICIOS_DESDE));
  });
});

describe('el historial de estilo', () => {
  it('se apunta lo que cambia, y vestirse entera cuenta como un cambio', () => {
    const m = bicho();
    assert.deepEqual(apuntarEstilo(undefined, m, m, T0), { tramos: [{ desde: m.adoptada, ropa: {} }] });
    const uno = apuntarEstilo(undefined, m, conRopa({ cabeza: 'corona' }), T0)!;
    assert.equal(uno.tramos.length, 2);
    assert.equal(apuntarEstilo(uno, m, conRopa({ cabeza: 'corona' }), T0 + HORA), null);
    const dos = apuntarEstilo(uno, m, conRopa({ cabeza: 'corona', cuello: 'corbata' }), T0 + 60_000)!;
    assert.deepEqual(dos.tramos.map((t) => t.desde), [m.adoptada, T0]);
    const tres = apuntarEstilo(dos, m, conRopa({ cuello: 'corbata' }), T0 + HORA)!;
    assert.equal(tres.tramos.length, 3);
  });

  it('no crece sin fin', () => {
    let h: HistorialEstilo | undefined;
    for (let i = 0; i < 100; i += 1) {
      h = apuntarEstilo(h, bicho(), conRopa({ cabeza: i % 2 ? 'corona' : 'boina' as never }), T0 + i * HORA) ?? h;
    }
    assert.equal(h!.tramos.length, TOPE_TRAMOS);
    assert.equal(h!.tramos.at(-1)!.desde, T0 + 99 * HORA);
  });
});
