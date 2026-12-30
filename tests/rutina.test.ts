import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Estado } from '../src/game/mascotas';
import { dadoDe } from '../src/game/parque';
import { gestoDe, reposoDe, reposoMs, REPOSO_MS } from '../src/game/rutina';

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

/** Lo que hace en cien gestos seguidos. */
function cien(e: Estado) {
  const dado = dadoDe('rutina');
  const cuenta: Record<string, number> = {};
  for (let i = 0; i < 100; i += 1) {
    const g = gestoDe(e, dado) ?? 'nada';
    cuenta[g] = (cuenta[g] ?? 0) + 1;
  }
  return cuenta;
}

describe('la rutina en su pantalla', () => {
  it('contenta está de pie normal, no botando', () => {
    assert.equal(reposoDe(estado()), 'idle');
  });

  it('enferma o con hambre se le sigue viendo en la cara', () => {
    assert.equal(reposoDe(estado({ enferma: true })), 'sick');
    assert.equal(reposoDe(estado({ hambre: 10 })), 'hungry');
  });

  it('con la barra en rojo se queda llorando; por encima, de pie', () => {
    assert.equal(reposoDe(estado({ felicidad: 10 })), 'sad');
    assert.equal(reposoDe(estado({ felicidad: 39 })), 'sad');
    assert.equal(reposoDe(estado({ felicidad: 40 })), 'idle');
    assert.equal(reposoDe(estado({ felicidad: 90 })), 'idle');
  });

  it('enferma no hace gestos', () => {
    assert.equal(gestoDe(estado({ enferma: true }), () => 0.5), null);
  });

  it('la enclenque no salta ni juega: pide comida', () => {
    const c = cien(estado({ peso: 60 }));
    assert.equal(c.jump ?? 0, 0);
    assert.equal(c.play ?? 0, 0);
    assert.ok((c.hungry ?? 0) > 30);
  });

  it('la gordita no salta', () => {
    const c = cien(estado({ peso: 130 }));
    assert.equal(c.jump ?? 0, 0);
    assert.equal(c.celebrate ?? 0, 0);
  });

  it('en su peso y contenta, salta y juega', () => {
    const c = cien(estado());
    assert.ok((c.jump ?? 0) > 0);
    assert.ok((c.play ?? 0) > 0);
  });

  it('está de pie unos segundos, más cuanto peor de peso', () => {
    assert.ok(REPOSO_MS.normal[0] >= 3000);
    assert.ok(REPOSO_MS.enclenque[0] > REPOSO_MS.normal[0]);
    const ms = reposoMs(estado(), () => 0.5);
    assert.ok(ms > 3000 && ms < 8000);
  });
});
