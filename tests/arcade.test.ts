import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BAREMO_ACTUAL,
  PALABRAS_POR_RONDA,
  PUNTOS_POR_INTENTO_ARCADE,
  SEGUNDOS_SUELO,
  TOTAL_MAXIMO,
  acertadasDeRonda,
  comentarioDeRonda,
  esBaremoActual,
  esMejor,
  intentosDeRonda,
  marcaDeRonda,
  mejorDelMes,
  mesDeMarca,
  multiplicadorDeTiempo,
  puntosBaseDe,
  puntosDePalabra,
  puntosDeRonda,
  reloj,
  resultadoDePalabra,
  semillaDeRonda,
  textoMultiplicador,
  totalDe,
} from '../src/game/arcade';
import { esAceptada, palabrasDeRonda } from '../src/game/palabras';
import type { RecordArcade, ResultadoPalabra } from '../src/tipos';

function palabra(
  intentos: number,
  segundos: number,
  acertada = true
): ResultadoPalabra {
  return resultadoDePalabra(intentos, acertada, segundos * 1000);
}

function marcaNueva(total: number, segundos: number): RecordArcade {
  return {
    puntos: total,
    total,
    segundos,
    acertadas: 5,
    intentos: 10,
    fecha: '2026-09-18',
    baremo: BAREMO_ACTUAL,
  };
}

function marcaVieja(puntos: number, segundos: number): RecordArcade {
  return { puntos, segundos, acertadas: 5, intentos: 10, fecha: '2026-09-18' };
}

describe('las palabras de una ronda', () => {
  it('saca las cinco que se piden', () => {
    assert.equal(palabrasDeRonda('lo-que-sea', PALABRAS_POR_RONDA).length, PALABRAS_POR_RONDA);
  });

  it('no repite ninguna dentro de la misma ronda', () => {
    for (let i = 0; i < 300; i++) {
      const palabras = palabrasDeRonda(`ronda-${i}`, PALABRAS_POR_RONDA);
      assert.equal(new Set(palabras).size, PALABRAS_POR_RONDA, palabras.join(','));
    }
  });

  it('todas son palabras que el juego acepta', () => {
    for (let i = 0; i < 100; i++) {
      for (const p of palabrasDeRonda(`x${i}`, PALABRAS_POR_RONDA)) {
        assert.equal(esAceptada(p), true, p);
      }
    }
  });

  it('con la misma semilla salen las mismas', () => {
    assert.deepEqual(palabrasDeRonda('igual', 5), palabrasDeRonda('igual', 5));
  });

  it('cada semilla lleva a un sitio distinto de la lista', () => {
    const a = palabrasDeRonda(semillaDeRonda(), 5).join();
    const b = palabrasDeRonda(semillaDeRonda(), 5).join();
    assert.notEqual(a, b);
  });
});

describe('los puntos base', () => {
  it('valen 10, 8, 6, 4, 3, 2 y 0', () => {
    assert.deepEqual([...PUNTOS_POR_INTENTO_ARCADE], [10, 8, 6, 4, 3, 2]);
    assert.equal(puntosBaseDe(1, true), 10);
    assert.equal(puntosBaseDe(2, true), 8);
    assert.equal(puntosBaseDe(3, true), 6);
    assert.equal(puntosBaseDe(4, true), 4);
    assert.equal(puntosBaseDe(5, true), 3);
    assert.equal(puntosBaseDe(6, true), 2);
    assert.equal(puntosBaseDe(6, false), 0);
  });
});

describe('la curva del multiplicador', () => {
  it('pasa por los hitos y por los puntos intermedios', () => {
    assert.equal(multiplicadorDeTiempo(0), 5);
    assert.equal(multiplicadorDeTiempo(30), 3.5);
    assert.equal(multiplicadorDeTiempo(60), 2);
    assert.equal(multiplicadorDeTiempo(120), 1.75);
    assert.equal(multiplicadorDeTiempo(180), 1.5);
    assert.equal(multiplicadorDeTiempo(240), 1.25);
    assert.equal(multiplicadorDeTiempo(300), 1);
    assert.equal(multiplicadorDeTiempo(600), 1);
  });

  it('a partir de 300 s se queda en ×1', () => {
    assert.equal(multiplicadorDeTiempo(SEGUNDOS_SUELO), 1);
    assert.equal(multiplicadorDeTiempo(301), 1);
    assert.equal(multiplicadorDeTiempo(3600), 1);
  });

  it('baja sin escalones raros', () => {
    let previo = multiplicadorDeTiempo(0) + 1;
    for (let s = 0; s <= 700; s += 1) {
      const ahora = multiplicadorDeTiempo(s);
      assert.ok(ahora <= previo, `sube en el segundo ${s}`);
      assert.ok(ahora >= 1 && ahora <= 5);
      previo = ahora;
    }
  });
});

describe('el redondeo de cada palabra', () => {
  it('multiplica y redondea a entero', () => {
    // 10 × 3,5 = 35; 8 × 1,75 = 14; 6 × 1,25 = 7,5 → 8
    assert.equal(puntosDePalabra(1, true, 30), 35);
    assert.equal(puntosDePalabra(2, true, 120), 14);
    assert.equal(puntosDePalabra(3, true, 240), 8);
    assert.equal(puntosDePalabra(1, true, 0), 50);
    assert.equal(puntosDePalabra(6, true, 0), 10);
    assert.equal(puntosDePalabra(6, false, 10), 0);
  });
});

describe('la cuenta de una ronda', () => {
  const ronda = [
    palabra(1, 0),
    palabra(3, 60),
    palabra(6, 30, false),
    palabra(2, 180),
    palabra(4, 300),
  ];

  it('suma los puntos ya redondeados, palabra a palabra', () => {
    // 50 + 12 + 0 + 12 + 4
    assert.equal(puntosDeRonda(ronda), 78);
  });

  it('cuenta los intentos gastados, fallos incluidos', () => {
    assert.equal(intentosDeRonda(ronda), 16);
  });

  it('cuenta las acertadas', () => {
    assert.equal(acertadasDeRonda(ronda), 4);
  });

  it('el techo son las cinco al primer intento y al instante', () => {
    assert.equal(TOTAL_MAXIMO, 250);
    const perfecta = new Array(5).fill(null).map(() => palabra(1, 0));
    assert.equal(puntosDeRonda(perfecta), TOTAL_MAXIMO);
  });

  it('el tiempo se guarda en segundos enteros', () => {
    assert.equal(marcaDeRonda(ronda, 92_400, '2026-09-18').segundos, 92);
  });

  it('una ronda relámpago no se queda en cero segundos', () => {
    assert.equal(marcaDeRonda(ronda, 200, '2026-09-18').segundos, 1);
  });

  it('la marca nueva lleva el baremo actual', () => {
    const marca = marcaDeRonda(ronda, 90_000, '2026-09-18');
    assert.equal(marca.baremo, BAREMO_ACTUAL);
    assert.equal(marca.total, 78);
    assert.equal(esBaremoActual(marca), true);
  });
});

describe('los récords viejos', () => {
  it('no se comparan con el baremo nuevo', () => {
    const vieja = marcaVieja(35, 60);
    const nueva = marcaNueva(10, 400);
    assert.equal(esBaremoActual(vieja), false);
    assert.equal(esMejor(nueva, vieja), true);
    assert.equal(esMejor(vieja, nueva), false);
  });

  it('el total viejo se lee tal cual, sin recalcularlo con la fórmula nueva', () => {
    assert.equal(totalDe(marcaVieja(21, 180)), 21);
  });
});

describe('cuándo hay récord', () => {
  it('la primera ronda siempre lo es', () => {
    assert.equal(esMejor(marcaNueva(10, 300), null), true);
  });

  it('mandan los puntos', () => {
    assert.equal(esMejor(marcaNueva(80, 600), marcaNueva(70, 30)), true);
    assert.equal(esMejor(marcaNueva(60, 10), marcaNueva(70, 600)), false);
  });

  it('con los mismos puntos, el tiempo decide', () => {
    assert.equal(esMejor(marcaNueva(80, 100), marcaNueva(80, 400)), true);
    assert.equal(esMejor(marcaNueva(80, 400), marcaNueva(80, 100)), false);
    assert.equal(esMejor(marcaNueva(80, 100), marcaNueva(80, 100)), false);
  });
});

describe('el reloj', () => {
  it('por debajo del minuto van segundos sueltos', () => {
    assert.equal(reloj(45), '45"');
    assert.equal(reloj(0), '0"');
  });

  it('a partir del minuto, minutos y segundos con dos cifras', () => {
    assert.equal(reloj(60), '1:00');
    assert.equal(reloj(65), '1:05');
    assert.equal(reloj(750), '12:30');
  });

  it('el multiplicador se escribe con coma', () => {
    assert.equal(textoMultiplicador(3.5), '×3,5');
    assert.equal(textoMultiplicador(5), '×5');
    assert.equal(textoMultiplicador(1.25), '×1,25');
  });
});

describe('lo que se dice al terminar', () => {
  it('la primera vez, o tras un récord viejo, se nombra como primera marca', () => {
    assert.match(comentarioDeRonda(marcaNueva(20, 100), null), /Primera marca/);
    assert.match(comentarioDeRonda(marcaNueva(20, 100), marcaVieja(35, 80)), /Primera marca/);
  });

  it('más puntos es récord', () => {
    assert.match(comentarioDeRonda(marcaNueva(90, 400), marcaNueva(70, 100)), /Récord/);
  });

  it('quedarse corto dice cuánto falta', () => {
    assert.match(comentarioDeRonda(marcaNueva(50, 80), marcaNueva(80, 100)), /30 puntos/);
  });
});

describe('la marca de cada mes', () => {
  /** La misma marca, pero jugada otro día. */
  const elDia = (marca: RecordArcade, fecha: string): RecordArcade => ({ ...marca, fecha });

  it('el mes de una marca es el día en que se jugó', () => {
    assert.equal(mesDeMarca(elDia(marcaNueva(100, 90), '2026-12-29')), '2026-12');
    assert.equal(mesDeMarca(elDia(marcaNueva(100, 90), '2027-01-01')), '2027-01');
  });

  it('sin nada apuntado, cualquier ronda se queda el mes', () => {
    const ronda = marcaNueva(40, 200);
    assert.deepEqual(mejorDelMes(ronda, null), ronda);
  });

  it('una ronda peor no pisa la del mes, aunque sea más reciente', () => {
    assert.equal(mejorDelMes(marcaNueva(40, 90), marcaNueva(90, 300)), null);
  });

  it('a igualdad de puntos manda el reloj', () => {
    const rapida = marcaNueva(90, 80);
    assert.deepEqual(mejorDelMes(rapida, marcaNueva(90, 300)), rapida);
    assert.equal(mejorDelMes(marcaNueva(90, 300), rapida), null);
  });

  it('una ronda que no bate el récord del año sí puede ser la mejor de su mes', () => {
    // Es el caso que justifica todo esto: el récord del año no se toca y el
    // mes se queda con lo mejor que haya dado el mes.
    const deEnero = elDia(marcaNueva(60, 150), '2027-01-04');
    assert.deepEqual(mejorDelMes(deEnero, null), deEnero);
    assert.equal(esMejor(deEnero, marcaNueva(200, 120)), false);
  });

  it('las del baremo viejo no entran en la carrera del mes', () => {
    assert.equal(mejorDelMes(marcaVieja(300, 80), null), null);
  });

  it('una del baremo nuevo sí desbanca a una vieja apuntada', () => {
    const nueva = marcaNueva(10, 400);
    assert.deepEqual(mejorDelMes(nueva, marcaVieja(300, 80)), nueva);
  });
});
