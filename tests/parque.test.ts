import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ESPECIES, type Estado } from '../src/game/mascotas';
import {
  ACCIONES,
  iconoDe,
  CORRIENDO,
  type Accion,
  type Candidata,
  CORRER_HACIA,
  cabeOtraDormida,
  cercania,
  dadoDe,
  dentroDelSuelo,
  destinoLibre,
  direccionHacia,
  distancia,
  elegirPorPeso,
  emparejar,
  escalaPorCercania,
  humorDe,
  pesosDe,
  queHacenJuntas,
  rumboHacia,
  type Rumbo,
  type Suelo,
  topeDormidas,
  altoDelSalto,
  descansoTrasAndar,
  jadeaTrasCorrer,
  leRugenLasTripas,
  meneoDe,
  POR_CARNES,
  velocidadDe,
  velocidadTrasLaPelota,
  VELOCIDAD,
} from '../src/game/parque';

const SUELO: Suelo = { x0: 0, y0: 0, x1: 400, y1: 200 };

function estado(cambios: Partial<Estado> = {}): Estado {
  return {
    hambre: 80,
    limpieza: 90,
    felicidad: 85,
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

/** Un dado falso que devuelve lo que se le diga, en orden. */
function dadoFijo(...valores: number[]): () => number {
  let i = 0;
  return () => valores[Math.min(i++, valores.length - 1)];
}

function circunstancias(cambios: Partial<Parameters<typeof pesosDe>[0]> = {}) {
  return {
    humor: 'normal' as const,
    especie: 'conejo' as const,
    hechura: 'normal' as const,
    estado: estado(),
    puedeDormir: true,
    destacada: false,
    ...cambios,
  };
}

describe('el dado de cada mascota', () => {
  it('la misma semilla da siempre la misma racha', () => {
    const una = dadoDe('darwin');
    const otra = dadoDe('darwin');
    assert.deepEqual([una(), una(), una()], [otra(), otra(), otra()]);
  });

  it('dos mascotas distintas no llevan la misma suerte', () => {
    const una = dadoDe('darwin');
    const otra = dadoDe('lucia');
    assert.notEqual(una(), otra());
  });

  it('siempre entre cero y uno', () => {
    const dado = dadoDe('paco');
    for (let i = 0; i < 500; i += 1) {
      const n = dado();
      assert.ok(n >= 0 && n < 1, `${n} se sale`);
    }
  });
});

describe('el humor, que tuerce todo lo demás', () => {
  it('lo que peor está es lo que manda', () => {
    assert.equal(humorDe(estado({ enferma: true, hambre: 5 }), false), 'enferma');
    assert.equal(humorDe(estado({ hambre: 5, limpieza: 5 }), false), 'hambrienta');
    assert.equal(humorDe(estado({ limpieza: 5 }), false), 'sucia');
    assert.equal(humorDe(estado({ felicidad: 5 }), false), 'triste');
  });

  it('reluciente sólo si no le pasa nada', () => {
    assert.equal(humorDe(estado(), true), 'radiante');
    assert.equal(humorDe(estado({ hambre: 5 }), true), 'hambrienta');
    assert.equal(humorDe(estado(), false), 'normal');
  });
});

describe('elegir qué hacer, con pesos', () => {
  it('con el sorteo al principio sale la primera que pese algo', () => {
    assert.equal(elegirPorPeso({ a: 1, b: 1 }, 0), 'a');
    assert.equal(elegirPorPeso({ a: 1, b: 1 }, 0.99), 'b');
  });

  it('lo que pesa cero no sale nunca', () => {
    for (let i = 0; i <= 20; i += 1) {
      assert.equal(elegirPorPeso({ a: 0, b: 3, c: 0 }, i / 20), 'b');
    }
  });

  it('reparte en proporción al peso', () => {
    let aes = 0;
    for (let i = 0; i < 1000; i += 1) {
      if (elegirPorPeso({ a: 3, b: 1 }, i / 1000) === 'a') aes += 1;
    }
    assert.ok(aes > 730 && aes < 770, `salieron ${aes} de 1000`);
  });

  it('sin nada que elegir avisa en vez de devolver basura', () => {
    assert.throws(() => elegirPorPeso({ a: 0 }, 0.5));
  });

  it('un sorteo fuera de rango no revienta', () => {
    assert.ok(elegirPorPeso({ a: 1, b: 1 }, -5));
    assert.ok(elegirPorPeso({ a: 1, b: 1 }, 7));
  });
});

describe('qué le apetece hacer según cómo esté', () => {
  it('enferma no corre ni salta, y se sienta mucho', () => {
    const pesos = pesosDe(circunstancias({ humor: 'enferma' }));
    assert.equal(pesos.correr, 0);
    assert.equal(pesos.saltar, 0);
    assert.ok(pesos.quieta > pesosDe(circunstancias()).quieta);
  });

  it('hambrienta husmea más y se mueve menos', () => {
    const normal = pesosDe(circunstancias());
    const conHambre = pesosDe(circunstancias({ humor: 'hambrienta' }));
    assert.ok(conHambre.olisquear > normal.olisquear);
    assert.ok(conHambre.deambular < normal.deambular);
  });

  it('sucia se rasca, y sólo si está sucia', () => {
    assert.equal(pesosDe(circunstancias()).rascarse, 0);
    assert.ok(pesosDe(circunstancias({ humor: 'sucia' })).rascarse > 0);
  });

  it('radiante está más activa y celebra', () => {
    const normal = pesosDe(circunstancias());
    const bien = pesosDe(circunstancias({ humor: 'radiante' }));
    assert.ok(bien.correr > normal.correr);
    assert.ok(bien.celebrar > 0);
    assert.equal(normal.celebrar, 0);
  });

  it('quien ha quedado arriba hoy celebra aunque no esté radiante', () => {
    assert.ok(pesosDe(circunstancias({ destacada: true })).celebrar > 0);
  });

  it('cada especie tira para lo suyo', () => {
    const rana = pesosDe(circunstancias({ especie: 'rana' }));
    const panda = pesosDe(circunstancias({ especie: 'panda' }));
    const hamster = pesosDe(circunstancias({ especie: 'hamster' }));
    assert.ok(rana.saltar > panda.saltar);
    assert.ok(hamster.correr > panda.correr);
    assert.ok(panda.quieta > hamster.quieta);
  });

  it('el humor tuerce pero no borra la especie', () => {
    // Bien cuidados los dos, el hámster sigue corriendo más que el panda.
    const hamster = pesosDe(circunstancias({ especie: 'hamster', humor: 'radiante' }));
    const panda = pesosDe(circunstancias({ especie: 'panda', humor: 'radiante' }));
    assert.ok(hamster.correr > panda.correr);

    // Y enfermos los dos, el panda sigue siendo el que más se sienta.
    const hamsterMalo = pesosDe(circunstancias({ especie: 'hamster', humor: 'enferma' }));
    const pandaMalo = pesosDe(circunstancias({ especie: 'panda', humor: 'enferma' }));
    assert.ok(pandaMalo.quieta > hamsterMalo.quieta);
  });

  it('cuanto peor está, más sueño tiene', () => {
    const bien = pesosDe(circunstancias());
    const mal = pesosDe(
      circunstancias({ estado: estado({ felicidad: 10, salud: 15 }) })
    );
    assert.ok(mal.siesta > bien.siesta * 2, `${mal.siesta} vs ${bien.siesta}`);
  });

  it('si ya duermen bastantes, no hay siesta que valga', () => {
    assert.equal(pesosDe(circunstancias({ puedeDormir: false })).siesta, 0);
  });

  it('nunca deja la tabla a cero: siempre hay algo que hacer', () => {
    for (const humor of ['enferma', 'hambrienta', 'sucia', 'triste', 'radiante', 'normal'] as const) {
      const pesos = pesosDe(circunstancias({ humor, puedeDormir: false }));
      const total = ACCIONES.reduce((s, a: Accion) => s + pesos[a], 0);
      assert.ok(total > 0, `${humor} se queda sin nada que hacer`);
    }
  });
});

describe('el tope de dormidas', () => {
  it('como mucho un tercio', () => {
    assert.equal(topeDormidas(12), 4);
    assert.equal(topeDormidas(15), 5);
    assert.equal(topeDormidas(9), 3);
  });

  it('en una liga pequeña al menos una puede echarse la siesta', () => {
    assert.equal(topeDormidas(1), 1);
    assert.equal(topeDormidas(2), 1);
    assert.equal(topeDormidas(3), 1);
  });

  it('sin mascotas no duerme nadie', () => {
    assert.equal(topeDormidas(0), 0);
    assert.equal(cabeOtraDormida(0, 0), false);
  });

  it('deja dormir hasta el tope y ni una más', () => {
    assert.equal(cabeOtraDormida(3, 12), true);
    assert.equal(cabeOtraDormida(4, 12), false);
    assert.equal(cabeOtraDormida(5, 12), false);
  });
});

describe('moverse por el suelo', () => {
  it('nunca se sale del suelo', () => {
    assert.deepEqual(dentroDelSuelo({ x: -50, y: -50 }, SUELO), { x: 0, y: 0 });
    assert.deepEqual(dentroDelSuelo({ x: 900, y: 900 }, SUELO), { x: 400, y: 200 });
  });

  it('por mucho que ande, el destino cae dentro', () => {
    const dado = dadoDe('conejo');
    let donde = { x: 10, y: 10 };
    for (let i = 0; i < 400; i += 1) {
      donde = destinoLibre(donde, 'normal', SUELO, [], dado);
      assert.ok(donde.x >= 0 && donde.x <= 400, `x ${donde.x}`);
      assert.ok(donde.y >= 0 && donde.y <= 200, `y ${donde.y}`);
    }
  });

  it('busca un hueco en vez de plantarse encima de otra', () => {
    const dado = dadoDe('hamster');
    const estorbo = { x: 200, y: 100 };
    let juntos = 0;
    for (let i = 0; i < 60; i += 1) {
      const destino = destinoLibre({ x: 190, y: 95 }, 'normal', SUELO, [estorbo], dado);
      if (distancia(destino, estorbo) < 42) juntos += 1;
    }
    assert.ok(juntos < 20, `${juntos} de 60 se plantan encima`);
  });

  it('metida en un corrillo se aparta del grupo', () => {
    const dado = dadoDe('apretujada');
    const corrillo = [
      { x: 180, y: 100 },
      { x: 220, y: 100 },
      { x: 200, y: 130 },
    ];
    const desde = { x: 150, y: 100 };
    const antes = Math.min(...corrillo.map((o) => distancia(desde, o)));
    for (let i = 0; i < 40; i += 1) {
      const destino = destinoLibre(desde, 'normal', SUELO, corrillo, dado);
      const despues = Math.min(...corrillo.map((o) => distancia(destino, o)));
      assert.ok(despues > antes, `se acercó: ${despues} <= ${antes}`);
    }
  });

  it('el corrillo tira para fuera, no para un lado fijo', () => {
    const dado = dadoDe('centro');
    // Rodeada por todas partes: no hay hacia dónde huir, pero se mueve igual.
    const corro = [
      { x: 160, y: 100 },
      { x: 240, y: 100 },
      { x: 200, y: 70 },
      { x: 200, y: 130 },
    ];
    const destino = destinoLibre({ x: 200, y: 100 }, 'normal', SUELO, corro, dado);
    assert.ok(distancia(destino, { x: 200, y: 100 }) > 0);
  });

  it('con una sola a la vista no huye: eso es cruzarse, no un corrillo', () => {
    const dado = dadoDe('una');
    const otra = { x: 200, y: 100 };
    const desde = { x: 100, y: 100 };
    let seAcerca = 0;
    for (let i = 0; i < 60; i += 1) {
      const destino = destinoLibre(desde, 'normal', SUELO, [otra], dado);
      // Nunca se le planta encima...
      assert.ok(distancia(destino, otra) >= 42 - 0.001);
      // ...pero tampoco la rehúye: a veces va hacia ella.
      if (distancia(destino, otra) < distancia(desde, otra)) seAcerca += 1;
    }
    assert.ok(seAcerca > 0, 'siempre se aleja: eso es huir, no pasear');
  });

  it('sin sitio libre devuelve algo igualmente, no se queda clavada', () => {
    const dado = dadoDe('panda');
    const cercado = { x0: 0, y0: 0, x1: 10, y1: 10 };
    const destino = destinoLibre({ x: 5, y: 5 }, 'normal', cercado, [{ x: 5, y: 5 }], dado);
    assert.ok(Number.isFinite(destino.x) && Number.isFinite(destino.y));
  });

  it('mira hacia donde va, y en vertical conserva el lado', () => {
    assert.equal(direccionHacia({ x: 0, y: 0 }, { x: 50, y: 0 }, 'izq'), 'der');
    assert.equal(direccionHacia({ x: 50, y: 0 }, { x: 0, y: 0 }, 'der'), 'izq');
    assert.equal(direccionHacia({ x: 0, y: 0 }, { x: 2, y: 90 }, 'izq'), 'izq');
    assert.equal(direccionHacia({ x: 0, y: 0 }, { x: -2, y: 90 }, 'der'), 'der');
  });

  it('nunca anda de espaldas: un paso corto de lado también gira', () => {
    assert.equal(direccionHacia({ x: 0, y: 0 }, { x: 4, y: 0 }, 'izq'), 'der');
    assert.equal(direccionHacia({ x: 0, y: 0 }, { x: -4, y: 2 }, 'der'), 'izq');
    for (let g = 0; g < 360; g += 5) {
      for (const largo of [3, 12, 80]) {
        const dx = Math.cos((g * Math.PI) / 180) * largo;
        const dy = Math.sin((g * Math.PI) / 180) * largo;
        if (Math.abs(dx) * 3 < Math.abs(dy) || Math.abs(dx) < 1e-6) continue;
        for (const ultima of ['izq', 'der'] as const) {
          const mira = direccionHacia({ x: 0, y: 0 }, { x: dx, y: dy }, ultima);
          assert.equal(mira, dx > 0 ? 'der' : 'izq', `${g}° a ${largo}`);
        }
      }
    }
  });

  it('corriendo hacia el fondo se la ve de espaldas, y al volver, de frente', () => {
    const o = { x: 100, y: 100 };
    assert.equal(rumboHacia(o, { x: 100, y: 20 }), 'arriba');
    assert.equal(rumboHacia(o, { x: 120, y: 180 }), 'abajo');
    assert.equal(rumboHacia(o, { x: 200, y: 120 }), 'der');
    assert.equal(rumboHacia(o, { x: 20, y: 90 }), 'izq');
    assert.deepEqual(CORRER_HACIA, { izq: 'run_left', der: 'run_right', arriba: 'run_up', abajo: 'run' });
  });

  it('en la diagonal no cambia de vista a cada paso', () => {
    const o = { x: 0, y: 0 };
    for (const inicial of ['der', 'arriba'] as Rumbo[]) {
      let rumbo = inicial;
      // Una persecución que se tuerce un poco a cada lado de los 45 grados.
      for (const g of [47, 43, 48, 42, 46, 44]) {
        const a = (-g * Math.PI) / 180;
        rumbo = rumboHacia(o, { x: Math.cos(a) * 90, y: Math.sin(a) * 90 }, rumbo);
        assert.equal(rumbo, inicial, `${g}°`);
      }
    }
    assert.equal(rumboHacia(o, o, 'arriba'), 'arriba');
  });

  it('las de abajo se ven más grandes que las del fondo', () => {
    const fondo = escalaPorCercania(cercania(SUELO.y0, SUELO));
    const frente = escalaPorCercania(cercania(SUELO.y1, SUELO));
    assert.ok(frente > fondo);
    assert.ok(escalaPorCercania(cercania(100, SUELO)) > fondo);
  });

  it('un suelo sin alto no rompe la cuenta', () => {
    assert.equal(cercania(5, { x0: 0, y0: 5, x1: 10, y1: 5 }), 1);
  });

  it('correr es más rápido que andar, en cualquier bicho', () => {
    for (const especie of ESPECIES) {
      assert.ok(VELOCIDAD[especie] * CORRIENDO > VELOCIDAD.hamster);
    }
  });
});

describe('lo que pasa cuando dos se cruzan', () => {
  function quien(cambios: Partial<Candidata> = {}): Candidata {
    return {
      uid: 'a',
      punto: { x: 0, y: 0 },
      humor: 'normal',
      durmiendo: false,
      ocupada: false,
      especie: 'conejo',
      ...cambios,
    };
  }

  it('a una dormida se la acompaña, no se la saluda', () => {
    const que = queHacenJuntas(
      quien({ uid: 'a' }),
      quien({ uid: 'b', durmiendo: true }),
      dadoFijo(0.1)
    );
    assert.equal(que, 'dormirJunto');
  });

  it('a la que ya duerme no se la molesta', () => {
    assert.equal(
      queHacenJuntas(
        quien({ uid: 'a', durmiendo: true }),
        quien({ uid: 'b' }),
        dadoFijo(0.1)
      ),
      null
    );
  });

  it('dos dormidas se dejan en paz', () => {
    assert.equal(
      queHacenJuntas(
        quien({ uid: 'a', durmiendo: true }),
        quien({ uid: 'b', durmiendo: true }),
        dadoFijo(0.1)
      ),
      null
    );
  });

  it('dos amargadas se enfadan', () => {
    assert.equal(
      queHacenJuntas(
        quien({ uid: 'a', humor: 'triste' }),
        quien({ uid: 'b', humor: 'triste' }),
        dadoFijo(0.1)
      ),
      'enfadarse'
    );
  });

  it('una sola amargada no monta el numerito', () => {
    const que = queHacenJuntas(
      quien({ uid: 'a', humor: 'triste' }),
      quien({ uid: 'b', humor: 'normal' }),
      dadoFijo(0.1)
    );
    assert.notEqual(que, 'enfadarse');
  });

  it('enferma o hambrienta como mucho saluda', () => {
    for (const humor of ['enferma', 'hambrienta'] as const) {
      const que = queHacenJuntas(
        quien({ uid: 'a', humor }),
        quien({ uid: 'b' }),
        dadoFijo(0.1)
      );
      assert.equal(que, 'saludar');
      assert.equal(
        queHacenJuntas(quien({ uid: 'a', humor }), quien({ uid: 'b' }), dadoFijo(0.9)),
        null
      );
    }
  });

  it('dos sanas hacen de todo', () => {
    const salen = new Set(
      [0.1, 0.4, 0.6, 0.9].map((s) =>
        queHacenJuntas(quien({ uid: 'a' }), quien({ uid: 'b' }), dadoFijo(s))
      )
    );
    assert.deepEqual([...salen].sort(), ['jugarJuntas', 'pillar', 'saludar', 'seguir']);
  });

  it('nadie se empareja consigo misma ni con una ocupada', () => {
    assert.equal(queHacenJuntas(quien(), quien(), dadoFijo(0.1)), null);
    assert.equal(
      queHacenJuntas(quien({ uid: 'a' }), quien({ uid: 'b', ocupada: true }), dadoFijo(0.1)),
      null
    );
  });
});

describe('emparejar a las que están cerca', () => {
  function enA(uid: string, x: number, y: number, mas: Partial<Candidata> = {}): Candidata {
    return {
      uid,
      punto: { x, y },
      humor: 'normal',
      durmiendo: false,
      ocupada: false,
      especie: 'conejo',
      ...mas,
    };
  }

  it('las que se cruzan se emparejan', () => {
    const parejas = emparejar([enA('a', 0, 0), enA('b', 30, 10)], dadoFijo(0.1));
    assert.equal(parejas.length, 1);
    assert.equal(parejas[0].que, 'saludar');
  });

  it('las que están lejos ni se miran', () => {
    assert.deepEqual(emparejar([enA('a', 0, 0), enA('b', 900, 0)], dadoFijo(0.1)), []);
  });

  it('cada una con una sola: nadie saluda a dos a la vez', () => {
    const parejas = emparejar(
      [enA('a', 0, 0), enA('b', 20, 0), enA('c', 40, 0), enA('d', 60, 0)],
      dadoFijo(0.1)
    );
    const metidas = parejas.flatMap((p) => [p.una, p.otra]);
    assert.equal(new Set(metidas).size, metidas.length);
    assert.equal(parejas.length, 2);
  });

  it('las ocupadas se quedan fuera', () => {
    assert.deepEqual(
      emparejar([enA('a', 0, 0, { ocupada: true }), enA('b', 20, 0)], dadoFijo(0.1)),
      []
    );
  });

  it('la distancia se mide en dos dimensiones, no sólo de lado', () => {
    // Mismo x, pero muy arriba: están lejos aunque la columna coincida.
    assert.deepEqual(emparejar([enA('a', 50, 0), enA('b', 50, 400)], dadoFijo(0.1)), []);
    assert.equal(emparejar([enA('a', 50, 0), enA('b', 50, 60)], dadoFijo(0.1)).length, 1);
  });

  it('un parque entero no deja a nadie emparejado dos veces', () => {
    const dado = dadoDe('parque');
    const todas = Array.from({ length: 15 }, (_, i) => enA(`p${i}`, i * 15, (i % 4) * 12));
    const parejas = emparejar(todas, dado);
    const metidas = parejas.flatMap((p) => [p.una, p.otra]);
    assert.equal(new Set(metidas).size, metidas.length);
  });
});


describe('las carnes se notan al moverse', () => {
  it('las dos puntas van más lentas que una en su peso', () => {
    assert.ok(velocidadDe('conejo', 'flaca') < velocidadDe('conejo', 'normal'));
    assert.ok(velocidadDe('conejo', 'gordita') < velocidadDe('conejo', 'normal'));
    assert.equal(velocidadDe('conejo', 'normal'), VELOCIDAD.conejo);
  });

  it('la gordita es la que menos corre', () => {
    assert.ok(POR_CARNES.gordita < POR_CARNES.flaca);
  });

  it('pero cada especie sigue siendo ella', () => {
    // Un hámster gordito sigue corriendo más que un panda en su peso.
    assert.ok(velocidadDe('hamster', 'gordita') > velocidadDe('panda', 'normal'));
  });

  it('cada una se contonea a su manera', () => {
    assert.equal(meneoDe('flaca'), 'tambaleo');
    assert.equal(meneoDe('gordita'), 'pato');
    assert.equal(meneoDe('normal'), 'ninguno');
  });

  it('la gordita salta poquísimo', () => {
    assert.ok(altoDelSalto('gordita') < altoDelSalto('flaca'));
    assert.ok(altoDelSalto('flaca') < altoDelSalto('normal'));
  });

  it('sólo la gordita se queda resoplando', () => {
    assert.ok(jadeaTrasCorrer('gordita') > 0);
    assert.equal(jadeaTrasCorrer('normal'), 0);
    assert.equal(jadeaTrasCorrer('flaca'), 0);
  });

  it('a por la pelota se va mucho más deprisa que paseando', () => {
    for (const especie of ESPECIES) {
      assert.ok(
        velocidadTrasLaPelota(especie, 'normal') > velocidadDe(especie, 'normal') * 2,
        especie
      );
    }
  });

  it('nadie se queda clavado ni se sale de la pantalla yendo a por ella', () => {
    const todas = ESPECIES.flatMap(
      (especie) =>
        (['enclenque', 'flaca', 'normal', 'gordita'] as const).map((h) =>
          velocidadTrasLaPelota(especie, h)
        )
    );
    assert.ok(Math.min(...todas) >= 70, `el más lento va a ${Math.min(...todas)}`);
    assert.ok(Math.max(...todas) <= 190, `el más rápido va a ${Math.max(...todas)}`);
  });

  it('y dentro de la horquilla el peso se sigue notando', () => {
    assert.ok(
      velocidadTrasLaPelota('hamster', 'gordita') < velocidadTrasLaPelota('hamster', 'normal')
    );
  });

  it('la flaca se mueve menos y husmea más', () => {
    const normal = pesosDe(circunstancias());
    const flaca = pesosDe(circunstancias({ hechura: 'flaca' }));
    assert.ok(flaca.correr < normal.correr);
    assert.ok(flaca.olisquear > normal.olisquear);
  });

  it('la gordita se sienta más que nadie', () => {
    const gordita = pesosDe(circunstancias({ hechura: 'gordita' }));
    assert.ok(gordita.quieta > pesosDe(circunstancias({ hechura: 'flaca' })).quieta);
    assert.ok(gordita.correr < pesosDe(circunstancias()).correr);
  });

  it('a la flaca le rugen las tripas, y sólo con hambre', () => {
    const siempre = () => 0;
    assert.equal(leRugenLasTripas('flaca', 20, siempre), true);
    assert.equal(leRugenLasTripas('flaca', 90, siempre), false);
    assert.equal(leRugenLasTripas('normal', 20, siempre), false);
    assert.equal(leRugenLasTripas('gordita', 20, siempre), false);
  });

  it('las tripas no suenan todo el rato', () => {
    const nunca = () => 0.99;
    assert.equal(leRugenLasTripas('flaca', 20, nunca), false);
  });

  it('la flaca piensa en comer mucho más que las demás', () => {
    const cuenta = (hechura: 'flaca' | 'normal') => {
      const dado = dadoDe(`hambre:${hechura}`);
      let manzanas = 0;
      for (let i = 0; i < 400; i += 1) {
        if (iconoDe('normal', 'deambular', dado, hechura) === 'manzana') manzanas += 1;
      }
      return manzanas;
    };
    assert.ok(cuenta('flaca') > cuenta('normal') * 3, 'no se le nota el hambre');
  });
});

describe('la enclenque y la gordita, según su salud', () => {
  it('la enclenque no corre y casi no salta', () => {
    const enclenque = pesosDe(circunstancias({ hechura: 'enclenque' }));
    const flaca = pesosDe(circunstancias({ hechura: 'flaca' }));
    assert.equal(enclenque.correr, 0);
    assert.ok(enclenque.saltar < flaca.saltar);
    assert.ok(enclenque.jugar < flaca.jugar);
  });

  it('la enclenque busca comida y descansa más que la flaca', () => {
    const enclenque = pesosDe(circunstancias({ hechura: 'enclenque' }));
    const flaca = pesosDe(circunstancias({ hechura: 'flaca' }));
    assert.ok(enclenque.olisquear > flaca.olisquear);
    assert.ok(enclenque.siesta > flaca.siesta);
  });

  it('la gordita duerme más que una en su peso', () => {
    const gordita = pesosDe(circunstancias({ hechura: 'gordita' }));
    assert.ok(gordita.siesta > pesosDe(circunstancias()).siesta);
  });

  it('la enclenque es la más lenta de todas', () => {
    for (const h of ['flaca', 'normal', 'gordita'] as const) {
      assert.ok(POR_CARNES.enclenque < POR_CARNES[h], h);
    }
  });

  it('la gordita y la enclenque se paran a coger aire tras un paseo largo', () => {
    assert.ok(descansoTrasAndar('gordita', 4000) > 0);
    assert.ok(descansoTrasAndar('enclenque', 4000) > 0);
    assert.equal(descansoTrasAndar('normal', 4000), 0);
    assert.equal(descansoTrasAndar('flaca', 4000), 0);
    // Unos pasos no cansan a nadie.
    assert.equal(descansoTrasAndar('gordita', 1000), 0);
  });

  it('a la enclenque le suenan las tripas aunque haya comido algo', () => {
    const siempre = () => 0;
    assert.equal(leRugenLasTripas('enclenque', 70, siempre), true);
    assert.equal(leRugenLasTripas('flaca', 70, siempre), false);
  });

  it('la enclenque se tambalea y salta poquísimo', () => {
    assert.equal(meneoDe('enclenque'), 'tambaleo');
    assert.ok(altoDelSalto('enclenque') < altoDelSalto('flaca'));
  });
});

describe('ratos de pie sin hacer nada', () => {
  it('quedarse quieta sale casi tanto como pasear', () => {
    const p = pesosDe(circunstancias());
    const total = ACCIONES.reduce((suma, a) => suma + p[a], 0);
    const quieta = p.quieta / total;
    assert.ok(quieta > 0.25, `sólo un ${Math.round(quieta * 100)} %`);
    assert.ok(quieta < 0.5, `un ${Math.round(quieta * 100)} %: se quedan pasmadas`);
  });

  it('radiante no se pasa el día botando', () => {
    const p = pesosDe(circunstancias({ humor: 'radiante' }));
    const total = ACCIONES.reduce((suma, a) => suma + p[a], 0);
    assert.ok(p.quieta / total > 0.15);
  });
});
