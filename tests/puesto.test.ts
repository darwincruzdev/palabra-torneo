import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SALUD_POR_MANZANA,
  SALUD_MALA,
  adoptar,
  estadoAhora,
  hacer,
  hacerAjena,
  laCura,
  type Mascota,
} from '../src/game/mascotas';
import {
  ENFERMA,
  NEUTRAL,
  animoDelPuesto,
  dadoDelDia,
  fraseDelPuesto,
  malaHoy,
  nivelDeBrillo,
  puestoEn,
  suerteDe,
} from '../src/game/puesto';
import { humorDe } from '../src/game/parque';
import { gestoDe, reposoMs } from '../src/game/rutina';
import { asientoDe, fraseDeVisita } from '../src/game/visitas';
import { sumarDias } from '../src/game/fecha';
import type { FilaClasificacion } from '../src/tipos';

const HOY = '2026-08-14';
const T0 = Date.UTC(2026, 7, 14, 12);
const HORA = 3_600_000;

function tabla(cuantos: number, jugadas = 3): FilaClasificacion[] {
  return Array.from({ length: cuantos }, (_, i) => ({
    uid: `j${i + 1}`,
    nombre: `J${i + 1}`,
    avatar: {} as FilaClasificacion['avatar'],
    puntos: 100 - i * 10,
    jugadas,
    faltas: 0,
    aciertos: jugadas,
    intentosTotales: jugadas * 4,
    mediaIntentos: 4,
  }));
}

function bicho(extra: Partial<Mascota> = {}): Mascota {
  return { ...adoptar('panda', 'Nube', T0, HOY), medida: T0, ...extra };
}

describe('el puesto, en percentil', () => {
  it('va de 1 el primero a 0 el último, tenga la liga los que tenga', () => {
    for (const n of [3, 5, 12]) {
      const filas = tabla(n);
      assert.equal(puestoEn(filas, 'j1').percentil, 1);
      assert.equal(puestoEn(filas, `j${n}`).percentil, 0);
    }
    assert.equal(puestoEn(tabla(5), 'j3').percentil, 0.5);
  });

  it('reparte las zonas igual con 3 que con 12', () => {
    const tres = tabla(3);
    assert.deepEqual(
      ['j1', 'j2', 'j3'].map((u) => puestoEn(tres, u).zona),
      ['primero', 'media', 'ultimo']
    );
    const doce = tabla(12);
    assert.deepEqual(
      doce.map((f) => puestoEn(doce, f.uid).zona),
      ['primero', 'alta', 'alta', 'media', 'media', 'media', 'media', 'media', 'baja', 'baja', 'baja', 'ultimo']
    );
  });

  it('sin partidas este mes, zona media y sin percentil', () => {
    const filas = tabla(6);
    filas[5] = { ...filas[5], jugadas: 0 };
    assert.deepEqual(puestoEn(filas, 'j6'), { percentil: null, posicion: 6, total: 6, zona: 'media' });
  });

  it('quien no está en la tabla, neutral', () => {
    assert.equal(puestoEn(tabla(4), 'nadie').zona, NEUTRAL.zona);
  });

  it('en una liga de dos se celebra ir primero, pero nadie va "último"', () => {
    const dos = tabla(2);
    assert.equal(puestoEn(dos, 'j1').zona, 'primero');
    assert.equal(puestoEn(dos, 'j2').zona, 'media');
  });
});

describe('el brillo y el ánimo', () => {
  it('el primero brilla a tope, el podio algo, abajo nada', () => {
    assert.equal(nivelDeBrillo('primero', false), 3);
    assert.equal(nivelDeBrillo('alta', false), 1);
    assert.equal(nivelDeBrillo('alta', true), 2);
    assert.equal(nivelDeBrillo('media', true), 1);
    assert.equal(nivelDeBrillo('media', false), 0);
    assert.equal(nivelDeBrillo('baja', true), 0);
    assert.equal(nivelDeBrillo('ultimo', true), 0);
  });

  it('en el parque, abajo anda triste y arriba radiante, con los pesos de siempre', () => {
    const bien = estadoAhora(bicho({ hambre: 80, limpieza: 80, felicidad: 60, salud: 80 }), T0);
    assert.equal(humorDe(bien, false, animoDelPuesto('ultimo')), 'triste');
    assert.equal(humorDe(bien, false, animoDelPuesto('primero')), 'radiante');
    assert.equal(humorDe(bien, false, animoDelPuesto('media')), 'normal');
    // Lo que aprieta manda sobre el puesto.
    const hambrienta = { ...bien, hambre: 10 };
    assert.equal(humorDe(hambrienta, false, 'arriba'), 'hambrienta');
  });

  it('explica el puesto en una línea, y en zona media calla', () => {
    const doce = tabla(12);
    assert.equal(fraseDelPuesto(puestoEn(doce, 'j1'), null), 'Brilla porque vas 1º.');
    assert.equal(
      fraseDelPuesto(puestoEn(doce, 'j12'), null),
      'Vas último: se ensucia el doble y enferma más a menudo.'
    );
    assert.match(fraseDelPuesto(puestoEn(doce, 'j10'), null)!, /^Vas 10º de 12: se ensucia antes/);
    assert.equal(fraseDelPuesto(puestoEn(doce, 'j6'), null), null);
    assert.match(fraseDelPuesto(puestoEn(doce, 'j1'), 'Lucía')!, /Lucía va en cabeza/);
  });
});

describe('la semilla de la enfermedad', () => {
  it('da lo mismo con lo mismo, y cambia con la liga, el dueño o el día', () => {
    const d = dadoDelDia('liga', 'lucia', HOY);
    assert.equal(dadoDelDia('liga', 'lucia', HOY), d);
    assert.ok(d >= 0 && d < 1);
    assert.notEqual(dadoDelDia('otra', 'lucia', HOY), d);
    assert.notEqual(dadoDelDia('liga', 'pepe', HOY), d);
    assert.notEqual(dadoDelDia('liga', 'lucia', sumarDias(HOY, 1)), d);
  });

  it('arriba y en medio nunca enferma', () => {
    for (let i = 0; i < 200; i++) {
      const dia = sumarDias(HOY, i);
      assert.equal(malaHoy('primero', 'liga', 'lucia', dia), false);
      assert.equal(malaHoy('media', 'liga', 'lucia', dia), false);
    }
  });

  it('abajo enferma más o menos lo que dice la tabla de probabilidades', () => {
    const dias = 2000;
    for (const zona of ['baja', 'ultimo'] as const) {
      let malos = 0;
      for (let i = 0; i < dias; i++) {
        if (malaHoy(zona, 'liga', 'lucia', sumarDias('2020-01-01', i))) malos++;
      }
      assert.ok(Math.abs(malos / dias - ENFERMA[zona]) < 0.04, `${zona}: ${malos / dias}`);
    }
  });

  it('el día que la curan ya no vuelve a ponerse mala', () => {
    const dia = Array.from({ length: 100 }, (_, i) => sumarDias(HOY, i)).find((f) =>
      malaHoy('ultimo', 'liga', 'lucia', f)
    )!;
    assert.equal(malaHoy('ultimo', 'liga', 'lucia', dia), true);
    assert.equal(malaHoy('ultimo', 'liga', 'lucia', dia, dia), false);
    assert.equal(suerteDe(puestoEn(tabla(5), 'j5'), 'liga', 'lucia', { curadaEl: dia }, dia).mala, false);
  });
});

describe('se ensucia antes abajo', () => {
  it('el último pierde limpieza al doble, el tercio bajo a 1,5', () => {
    const m = bicho({ limpieza: 100 });
    const normal = 100 - estadoAhora(m, T0 + 12 * HORA).limpieza;
    const baja = 100 - estadoAhora(m, T0 + 12 * HORA, { ensucia: 1.5, mala: false }).limpieza;
    const ultimo = 100 - estadoAhora(m, T0 + 12 * HORA, { ensucia: 2, mala: false }).limpieza;
    assert.ok(Math.abs(baja / normal - 1.5) < 1e-9);
    assert.ok(Math.abs(ultimo / normal - 2) < 1e-9);
    // Y al último un baño al día ya no le basta: a las dieciocho horas está
    // en rojo y empieza a perder salud. Ir el último se paga.
    assert.ok(estadoAhora(m, T0 + 18 * HORA, { ensucia: 2, mala: false }).limpieza <= 25);
    assert.ok(estadoAhora(m, T0 + 18 * HORA, { ensucia: 1, mala: false }).limpieza > 25);
  });

  it('mala, enseña la salud baja y está enferma, pero lo guardado no cambia', () => {
    const m = bicho({ salud: 90 });
    const e = estadoAhora(m, T0, { ensucia: 1, mala: true });
    assert.equal(e.enferma, true);
    assert.equal(e.salud, SALUD_MALA);
    // Bañarla no la cura, y no se le apunta la salud del día malo.
    const banada = hacer(m, 'banar', T0, HOY, {}, { ensucia: 1, mala: true });
    assert.equal(banada.salud, 90);
    assert.equal(banada.curadaEl, undefined);
  });
});

describe('curarla con una manzana', () => {
  const mala = { ensucia: 1, mala: true };

  it('la manzana cura; la galleta y la tarta no', () => {
    const e = estadoAhora(bicho(), T0, mala);
    assert.equal(laCura(e, 'alimentar', { alimento: 'manzana' }), true);
    assert.equal(laCura(e, 'alimentar', { alimento: 'galleta' }), false);
    assert.equal(laCura(e, 'alimentar', { alimento: 'tarta' }), false);
    assert.equal(laCura(estadoAhora(bicho(), T0), 'alimentar', { alimento: 'manzana' }), false);
  });

  it('la deja sana y apunta el día', () => {
    const antes = bicho({ salud: 30, hambre: 40 });
    const curada = hacer(antes, 'alimentar', T0, HOY, { alimento: 'manzana' }, mala);
    assert.equal(curada.curadaEl, HOY);
    // Suma veinte, no la deja sana de golpe.
    assert.equal(curada.salud, antes.salud + SALUD_POR_MANZANA);
    const despues = estadoAhora(curada, T0 + HORA, suerteDe(
      puestoEn(tabla(5), 'j5'), 'liga', 'j5', curada, HOY
    ));
    assert.equal(despues.enferma, false);
  });

  it('cura también lo que viene del descuido, no sólo la mala suerte', () => {
    const m = bicho({ salud: 30, hambre: 40 });
    assert.equal(estadoAhora(m, T0).enferma, true);
    const curada = hacer(m, 'alimentar', T0, HOY, { alimento: 'manzana' });
    assert.equal(estadoAhora(curada, T0).enferma, false);
  });

  it('llena, la acepta para curarse pero no engorda', () => {
    const llena = bicho({ hambre: 100, peso: 100 });
    const curada = hacer(llena, 'alimentar', T0, HOY, { alimento: 'manzana' }, mala);
    assert.notEqual(curada, llena);
    assert.equal(curada.curadaEl, HOY);
    assert.equal(curada.peso, 100);
    // Sin estar mala, la manzana a una llena se escupe como siempre.
    assert.equal(hacer(llena, 'alimentar', T0, HOY, { alimento: 'manzana' }), llena);
  });

  it('una visita también la cura, y queda en su libro', () => {
    const suya = bicho({ salud: 70, hambre: 100 });
    const curada = hacerAjena(suya, 'alimentar', T0, HOY, 'lucia', { alimento: 'manzana' }, mala);
    assert.equal(curada.curadaEl, HOY);
    assert.equal(curada.salud, suya.salud + SALUD_POR_MANZANA);
    assert.equal(curada.regalado?.[HOY], 1);
    const asiento = asientoDe(curada, 'manzana', curada.curadaEl !== suya.curadaEl);
    assert.equal(asiento.cura, true);
    assert.equal(fraseDeVisita(asiento, 'Lucía'), 'Lucía la curó con 🍎');
  });

  it('una visita que no cura no apunta cura', () => {
    const suya = bicho({ hambre: 30 });
    const comida = hacerAjena(suya, 'alimentar', T0, HOY, 'lucia', { alimento: 'manzana' });
    assert.equal(comida.curadaEl, undefined);
    assert.equal(asientoDe(comida, 'manzana', false).cura, undefined);
  });
});

describe('la rutina, según el puesto', () => {
  const bien = estadoAhora(bicho({ hambre: 80, limpieza: 80, felicidad: 60, salud: 80 }), T0);
  const veces = (puesto: 'arriba' | 'abajo' | null, pose: string) => {
    let n = 0;
    for (let i = 0; i < 1000; i++) if (gestoDe(bien, () => (i + 0.5) / 1000, puesto) === pose) n++;
    return n;
  };

  it('arriba celebra y salta más; abajo se pone triste', () => {
    assert.ok(veces('arriba', 'celebrate') > veces(null, 'celebrate'));
    assert.ok(veces('arriba', 'jump') > veces(null, 'jump'));
    assert.equal(veces('abajo', 'sad'), 0);
    assert.ok(veces('abajo', 'envidia') > veces(null, 'envidia'));
    assert.equal(veces('abajo', 'celebrate'), 0);
  });

  it('abajo se queda más rato quieta', () => {
    assert.equal(reposoMs(bien, () => 0.5, 'abajo'), reposoMs(bien, () => 0.5) * 1.5);
  });
});
