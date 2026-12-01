import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hayQueSubirLaPartida, partidaQueManda } from '../src/game/partida';
import type { PartidaLocal } from '../src/tipos';

function local(intentos: string[], estado: PartidaLocal['estado'] = 'jugando'): PartidaLocal {
  return {
    torneoId: 't1',
    fecha: '2026-12-01',
    intentos,
    estado,
    penalizado: false,
    enviado: false,
  };
}

describe('el mismo torneo abierto en dos aparatos', () => {
  it('manda el que lleva más intentos, no el último en abrirse', () => {
    // El caso que había que cerrar: quemar intentos en el ordenador y abrir el
    // móvil con el tablero en blanco para acertar "a la primera".
    const enElMovil = local([]);
    const enElServidor = { intentos: ['coral', 'limon', 'bruma', 'pleno'], estado: 'jugando' as const };
    const manda = partidaQueManda(enElMovil, enElServidor);
    assert.deepEqual(manda?.intentos, ['coral', 'limon', 'bruma', 'pleno']);
  });

  it('el aparato que va por delante no pierde sus intentos', () => {
    const enElMovil = local(['coral', 'limon', 'bruma']);
    const enElServidor = { intentos: ['coral'], estado: 'jugando' as const };
    assert.deepEqual(partidaQueManda(enElMovil, enElServidor)?.intentos, [
      'coral',
      'limon',
      'bruma',
    ]);
  });

  it('una partida terminada no se deshace abriendo el otro aparato', () => {
    const enElMovil = local(['coral', 'limon'], 'jugando');
    const enElServidor = { intentos: ['coral', 'limon'], estado: 'ganada' as const };
    assert.equal(partidaQueManda(enElMovil, enElServidor)?.estado, 'ganada');
  });

  it('con los mismos intentos y los dos jugando, no cambia nada', () => {
    const enElMovil = local(['coral', 'limon']);
    const manda = partidaQueManda(enElMovil, { intentos: ['coral', 'limon'], estado: 'jugando' });
    assert.deepEqual(manda, enElMovil);
  });

  it('el estado viaja con los intentos cuando manda el servidor', () => {
    const manda = partidaQueManda(local(['coral']), {
      intentos: ['coral', 'limon', 'bruma', 'pleno', 'sauce', 'tarde'],
      estado: 'perdida',
    });
    assert.equal(manda?.estado, 'perdida');
    assert.equal(manda?.intentos.length, 6);
  });

  it('sin red se sigue con lo del móvil', () => {
    // `leerPartidaEnCurso` devuelve null si falla: jugar sin cobertura tiene
    // que seguir funcionando, que es media gracia de esta app.
    const enElMovil = local(['coral', 'limon']);
    assert.deepEqual(partidaQueManda(enElMovil, null), enElMovil);
  });

  it('lo demás de la partida se conserva tal cual', () => {
    const enElMovil: PartidaLocal = { ...local([]), pista: 'a', sinVocalesAlAbrir: true };
    const manda = partidaQueManda(enElMovil, { intentos: ['coral'], estado: 'jugando' });
    assert.equal(manda?.pista, 'a');
    assert.equal(manda?.sinVocalesAlAbrir, true);
  });

  it('sin partida local no hay nada que reconciliar', () => {
    assert.equal(partidaQueManda(null, { intentos: ['coral'], estado: 'jugando' }), null);
  });
});

describe('qué partidas suben al servidor', () => {
  const idLibre = 'libre';

  it('las de un torneo, con la cuenta puesta', () => {
    assert.equal(hayQueSubirLaPartida({ uid: 'ana', torneoId: 't1', idLibre }), true);
  });

  it('la diaria suelta no: no puntúa y no hay nada que defender', () => {
    assert.equal(hayQueSubirLaPartida({ uid: 'ana', torneoId: idLibre, idLibre }), false);
  });

  it('sin cuenta no hay dónde guardarla', () => {
    assert.equal(hayQueSubirLaPartida({ uid: null, torneoId: 't1', idLibre }), false);
  });
});
