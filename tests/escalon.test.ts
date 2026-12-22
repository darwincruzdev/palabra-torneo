import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escalon, FOTOGRAMAS } from '../src/components/escalon';

/** La cuenta de `Animated.interpolate`, tramo a tramo. */
function valorEn({ inputRange, outputRange }: ReturnType<typeof escalon>, t: number): number {
  let i = 1;
  while (i < inputRange.length - 1 && inputRange[i] < t) i += 1;
  const [a, b] = [inputRange[i - 1], inputRange[i]];
  const k = b === a ? 1 : (t - a) / (b - a);
  return outputRange[i - 1] + (outputRange[i] - outputRange[i - 1]) * k;
}

describe('el paso de un fotograma al siguiente', () => {
  const tira = escalon([0, -10, -20, -30, -40, -50]);

  it('la entrada no retrocede, que es lo que pide interpolate', () => {
    assert.equal(tira.inputRange.length, tira.outputRange.length);
    tira.inputRange.slice(1).forEach((v, i) => assert.ok(v >= tira.inputRange[i]));
    assert.equal(tira.inputRange[0], 0);
    assert.equal(tira.inputRange.at(-1), 1);
  });

  it('empieza en el primero y se queda en el último', () => {
    assert.equal(valorEn(tira, 0), 0);
    assert.equal(valorEn(tira, 1), -50);
    for (let i = 0; i < FOTOGRAMAS; i += 1) {
      assert.equal(valorEn(tira, (i + 0.5) / FOTOGRAMAS), 0 - 10 * i);
    }
  });

  it('en una hora a 60 por segundo no pilla la tira a medio camino', () => {
    // Durmiendo (1800 ms) y saltando (1000 ms), que era donde se notaba.
    for (const dura of [1800, 1000]) {
      let partidos = 0;
      for (let n = 0; n < 60 * 3600; n += 1) {
        const v = valorEn(tira, ((n * (1000 / 60) + 0.37) % dura) / dura);
        if (Math.abs(v / 10 - Math.round(v / 10)) > 1e-9) partidos += 1;
      }
      assert.equal(partidos, 0, `${dura} ms`);
    }
  });
});
