import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { entornoDe } from '../src/game/entornoParque';
import { duelo, envidiarla, guionDe, type Contexto, type Paso } from '../src/game/guionesParque';
import {
  FELICIDAD_LLANTO_CONSTANTE,
  FELICIDAD_SIN_LLANTO,
  ganasDeEnvidia,
  ganasDeLlorar,
  gestoDeHumor,
  llantoConstante,
  tramoDe,
} from '../src/game/llanto';
import type { Estado } from '../src/game/mascotas';
import { dadoDe } from '../src/game/parque';
import {
  latir,
  mundoNuevo,
  poseDe,
  poseParada,
  serNuevo,
  type Efectos,
  type Ser,
} from '../src/game/mundoParque';
import { gestoDe, reposoDe } from '../src/game/rutina';

const SUELO = { x0: 46, x1: 330, y0: 150, y1: 500 };

function estado(cambios: Partial<Estado> = {}): Estado {
  return {
    hambre: 80,
    limpieza: 90,
    felicidad: 90,
    salud: 95,
    peso: 100,
    enferma: false,
    muerta: false,
    agonia: false,
    horasParaMorir: null,
    flaca: false,
    envenenada: false,
    ...cambios,
  };
}

function contexto(cambios: Partial<Contexto> = {}): Contexto {
  return {
    uid: 'yo',
    punto: { x: 180, y: 320 },
    especie: 'rana',
    hechura: 'normal',
    edad: 'adulta',
    humor: 'normal',
    felicidad: 85,
    fase: 'activa',
    dado: dadoDe('llanto'),
    suelo: SUELO,
    entorno: entornoDe(SUELO),
    vecinas: [],
    muertos: [],
    ...cambios,
  };
}

const poses = (pasos: Paso[]) => pasos.flatMap((p) => (p.haz === 'pose' && p.pose ? [p.pose] : []));

function cuentaCasa(felicidad: number, pose: string, n = 1000) {
  const e = estado({ felicidad });
  let c = 0;
  for (let i = 0; i < n; i += 1) if (gestoDe(e, () => (i + 0.5) / n) === pose) c += 1;
  return c;
}

function cuentaParque(felicidad: number, pose: 'sad' | 'envidia', n = 400) {
  let c = 0;
  for (let i = 0; i < n; i += 1) {
    if (gestoDeHumor(felicidad, dadoDe(`p${felicidad}:${i}`)) === pose) c += 1;
  }
  return c;
}

describe('los tres tramos de felicidad', () => {
  it('parte la barra en 59 y en 39', () => {
    assert.equal(tramoDe(100), 'bien');
    assert.equal(tramoDe(59), 'bien');
    assert.equal(tramoDe(58), 'mixto');
    assert.equal(tramoDe(40), 'mixto');
    assert.equal(tramoDe(39), 'llanto');
    assert.equal(tramoDe(0), 'llanto');
    assert.equal(FELICIDAD_SIN_LLANTO, 59);
    assert.equal(FELICIDAD_LLANTO_CONSTANTE, 39);
  });

  it('de 59 a 100 nunca hay ganas de llorar', () => {
    for (const f of [59, 60, 75, 90, 100]) {
      assert.equal(ganasDeLlorar(f), 0, String(f));
      assert.equal(llantoConstante(f), false);
    }
  });

  it('de 59 a 100 la envidia crece al bajar la barra', () => {
    assert.ok(ganasDeEnvidia(59) > ganasDeEnvidia(80));
    assert.ok(ganasDeEnvidia(80) > ganasDeEnvidia(100));
    assert.ok(ganasDeEnvidia(100) < 0.05);
    assert.ok(ganasDeEnvidia(100, true) > ganasDeEnvidia(100));
  });

  it('de 40 a 58 puede llorar y envidiar, más cuanto más cerca de 40', () => {
    assert.ok(ganasDeLlorar(40) > ganasDeLlorar(50));
    assert.ok(ganasDeLlorar(50) > ganasDeLlorar(58));
    assert.ok(ganasDeEnvidia(40) > ganasDeEnvidia(58));
    assert.ok(ganasDeLlorar(40) > 0.9);
  });

  it('de 39 para abajo sólo hay llanto', () => {
    assert.equal(ganasDeLlorar(39), 1);
    assert.equal(ganasDeEnvidia(39), 0);
    assert.equal(ganasDeEnvidia(10), 0);
    assert.equal(llantoConstante(39), true);
  });
});

describe('casa', () => {
  it('de 59 a 100 no llora y envidia más al bajar', () => {
    assert.equal(cuentaCasa(100, 'sad'), 0);
    assert.equal(cuentaCasa(59, 'sad'), 0);
    assert.equal(reposoDe(estado({ felicidad: 100 })), 'idle');
    const alta = cuentaCasa(100, 'envidia');
    const baja = cuentaCasa(59, 'envidia');
    assert.ok(baja > alta, `59:${baja} 100:${alta}`);
  });

  it('de 40 a 58 llora o envidia, más hacia 40', () => {
    const humor = (f: number) => cuentaCasa(f, 'sad') + cuentaCasa(f, 'envidia');
    assert.ok(cuentaCasa(50, 'sad') > 0);
    assert.ok(cuentaCasa(50, 'envidia') > 0);
    assert.ok(humor(40) > humor(50) && humor(50) > humor(58));
  });

  it('de 39 para abajo llora, espera o suspira, y no envidia', () => {
    assert.equal(reposoDe(estado({ felicidad: 39 })), 'sad');
    const pena = cuentaCasa(20, 'sad') + cuentaCasa(20, 'espera') + cuentaCasa(20, 'suspiro');
    assert.equal(pena, 1000);
    assert.ok(cuentaCasa(20, 'sad') > 200);
    assert.equal(cuentaCasa(20, 'envidia'), 0);
    assert.equal(cuentaCasa(20, 'jump'), 0);
  });
});

describe('parque', () => {
  it('de pie, en rojo llora; si no, idle salvo hambre o enfermedad', () => {
    assert.equal(poseParada('normal', 20), 'sad');
    assert.equal(poseParada('triste', 80), 'idle');
    assert.equal(poseParada('enferma', 10), 'sick');
    assert.equal(poseParada('hambrienta', 10), 'hungry');
  });

  it('de 59 a 100 el parque no saca sad', () => {
    for (const f of [59, 80, 100]) {
      assert.equal(cuentaParque(f, 'sad'), 0, String(f));
      for (let i = 0; i < 80; i += 1) {
        const dado = dadoDe(`q${f}:${i}`);
        assert.equal(poses(guionDe('quieta', contexto({ felicidad: f, dado }))).includes('sad'), false);
        assert.equal(poses(guionDe('sentarse', contexto({ felicidad: f, dado: dadoDe(`s${f}:${i}`) }))).includes('sad'), false);
        assert.equal(poses(envidiarla(contexto({ felicidad: f, dado: dadoDe(`e${f}:${i}`) }), 'otra', 0, 0.8)).includes('sad'), false);
        assert.equal(poses(duelo(contexto({ felicidad: f, dado: dadoDe(`d${f}:${i}`) }), { x: 200, y: 300 })).includes('sad'), false);
      }
    }
  });

  it('de 59 a 100 la envidia del parque sale más al bajar', () => {
    assert.ok(cuentaParque(59, 'envidia') > cuentaParque(100, 'envidia'));
  });

  it('de 40 a 58 el parque puede llorar o envidiar, más hacia 40', () => {
    const humor = (f: number) => cuentaParque(f, 'sad') + cuentaParque(f, 'envidia');
    assert.ok(cuentaParque(50, 'sad') > 0);
    assert.ok(cuentaParque(50, 'envidia') > 0);
    assert.ok(humor(40) > humor(58));
  });

  it('de 39 para abajo el parque sólo llora', () => {
    assert.equal(cuentaParque(30, 'sad'), 400);
    assert.equal(cuentaParque(30, 'envidia'), 0);
    assert.ok(poses(envidiarla(contexto({ felicidad: 20, dado: dadoDe('roja') }), 'otra', 0, 0.9)).includes('sad'));
    assert.equal(poses(envidiarla(contexto({ felicidad: 20, dado: dadoDe('roja2') }), 'otra', 0, 0.9)).includes('envidia'), false);
  });

  it('una rana al 100 % no pone sad aunque envidie o haya un muerto', () => {
    const NADA: Efectos<Ser> = {
      alMover() {},
      alPlantar() {},
      alBrincar() {},
      alTemblar() {},
      alVolar() {},
    };
    const inicio = 1_000_000;
    const m = mundoNuevo<Ser>('rana-contenta', SUELO, NADA);
    const feliz = estado({ felicidad: 100, hambre: 100, limpieza: 100, salud: 100 });
    const rana: Ser = {
      ...serNuevo(
        {
          uid: 'rana',
          especie: 'rana',
          hechura: 'normal',
          edad: 'adulta',
          humor: 'normal',
          estado: feliz,
          destacada: false,
          dado: dadoDe('rana-contenta'),
        },
        { x: 180, y: 320 },
        inicio
      ),
      realce: -1,
    };
    m.seres.set('rana', rana);
    m.seres.set('otra', {
      ...serNuevo(
        {
          uid: 'otra',
          especie: 'unicornio',
          hechura: 'normal',
          edad: 'adulta',
          humor: 'radiante',
          estado: feliz,
          destacada: true,
          dado: dadoDe('otra-contenta'),
        },
        { x: 230, y: 340 },
        inicio
      ),
      realce: 1,
    });
    m.seres.set(
      'muerta',
      serNuevo(
        {
          uid: 'muerta',
          especie: 'panda',
          hechura: 'normal',
          edad: 'adulta',
          humor: 'muerta',
          estado: { ...feliz, muerta: true },
          destacada: false,
          dado: dadoDe('muerta-contenta'),
        },
        { x: 150, y: 300 },
        inicio
      )
    );

    let siguiente = inicio;
    for (let ahora = inicio; ahora < inicio + 180_000; ahora += 1000 / 60) {
      if (ahora >= siguiente) siguiente = ahora + latir(m, ahora);
      assert.notEqual(poseDe(rana, ahora), 'sad', `la rana lloró en ${Math.round(ahora - inicio)} ms`);
    }
  });
});
