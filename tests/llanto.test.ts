import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { entornoDe } from '../src/game/entornoParque';
import { guionDe, type Contexto, type Paso } from '../src/game/guionesParque';
import {
  FELICIDAD_SIN_LLANTO,
  ganasDeLlorar,
  pesoLlanto,
  tocaLlorar,
} from '../src/game/llanto';
import type { Estado } from '../src/game/mascotas';
import { dadoDe } from '../src/game/parque';
import { poseParada } from '../src/game/mundoParque';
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
    especie: 'perro',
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

/** Cuántas veces sale `sad` en mil gestos de casa. */
function llantosEnCasa(felicidad: number, mas: Partial<Estado> = {}): number {
  const e = estado({ felicidad, ...mas });
  let n = 0;
  for (let i = 0; i < 1000; i += 1) {
    if (gestoDe(e, () => (i + 0.5) / 1000) === 'sad') n += 1;
  }
  return n;
}

/** Cuántas veces el rato quieta del parque acaba en llanto. */
function llantosEnParque(felicidad: number): number {
  let n = 0;
  for (let i = 0; i < 400; i += 1) {
    const pasos = guionDe('quieta', contexto({ felicidad, dado: dadoDe(`q${felicidad}:${i}`) }));
    if (poses(pasos).includes('sad')) n += 1;
  }
  return n;
}

describe('la curva del llanto según la felicidad', () => {
  it('con la barra alta o llena no hay ganas de llorar', () => {
    assert.equal(ganasDeLlorar(100), 0);
    assert.equal(ganasDeLlorar(FELICIDAD_SIN_LLANTO), 0);
    assert.equal(ganasDeLlorar(90), 0);
    assert.equal(pesoLlanto(100), 0);
    assert.equal(tocaLlorar(80, () => 0), false);
  });

  it('baja al subir la felicidad', () => {
    const baja = ganasDeLlorar(10);
    const media = ganasDeLlorar(40);
    const casi = ganasDeLlorar(70);
    assert.ok(baja > media && media > casi && casi > 0);
    assert.ok(pesoLlanto(10) > pesoLlanto(40) && pesoLlanto(40) > pesoLlanto(70));
  });
});

describe('el llanto en casa', () => {
  it('contenta está de pie, no llorando', () => {
    assert.equal(reposoDe(estado({ felicidad: 90 })), 'idle');
    assert.equal(reposoDe(estado({ felicidad: 10 })), 'idle');
  });

  it('con felicidad alta no llora', () => {
    assert.equal(llantosEnCasa(90), 0);
    assert.equal(llantosEnCasa(100), 0);
    assert.equal(llantosEnCasa(FELICIDAD_SIN_LLANTO), 0);
  });

  it('llora menos cuanto más llena está la barra', () => {
    const baja = llantosEnCasa(10);
    const media = llantosEnCasa(40);
    const casi = llantosEnCasa(70);
    assert.ok(baja > media, `baja ${baja} media ${media}`);
    assert.ok(media > casi, `media ${media} casi ${casi}`);
    assert.ok(casi > 0, `casi ${casi}`);
  });

  it('flaca o enclenque y contenta tampoco llora', () => {
    assert.equal(llantosEnCasa(90, { peso: 70 }), 0);
    assert.equal(llantosEnCasa(90, { peso: 55 }), 0);
  });

  it('abajo en la tabla, si está bien, no llora', () => {
    let n = 0;
    const e = estado({ felicidad: 90 });
    for (let i = 0; i < 1000; i += 1) {
      if (gestoDe(e, () => (i + 0.5) / 1000, 'abajo') === 'sad') n += 1;
    }
    assert.equal(n, 0);
  });
});

describe('el llanto en el parque', () => {
  it('triste ya no se queda llorando de pie', () => {
    assert.equal(poseParada('triste'), 'idle');
    assert.equal(poseParada('normal'), 'idle');
    assert.equal(poseParada('enferma'), 'sick');
    assert.equal(poseParada('hambrienta'), 'hungry');
  });

  it('con felicidad alta no llora al quedarse quieta', () => {
    assert.equal(llantosEnParque(90), 0);
    assert.equal(llantosEnParque(100), 0);
  });

  it('llora menos cuanto más llena está la barra', () => {
    const baja = llantosEnParque(10);
    const media = llantosEnParque(40);
    const casi = llantosEnParque(70);
    assert.ok(baja > media, `baja ${baja} media ${media}`);
    assert.ok(media > casi, `media ${media} casi ${casi}`);
    assert.ok(casi > 0, `casi ${casi}`);
  });

  it('sentada, con la barra alta, no llora', () => {
    for (let i = 0; i < 80; i += 1) {
      const pasos = guionDe('sentarse', contexto({ felicidad: 90, dado: dadoDe(`s${i}`) }));
      assert.equal(poses(pasos).includes('sad'), false);
    }
  });
});
