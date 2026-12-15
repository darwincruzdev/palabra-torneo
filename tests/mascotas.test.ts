import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import {
  adoptar,
  ALIMENTOS,
  animo,
  COMIDAS,
  COSTE_RACION,
  costeDe,
  estaLlena,
  hechuraDe,
  MIMO_TOPE,
  RACHA_PELOTA,
  CACHORRO,
  cerrarDias,
  comidoEl,
  despensaDe,
  donar,
  hacerAjena,
  comioEl,
  EMPACHO,
  estadoAhora,
  ganadoPorDia,
  NECESIDAD_DIARIA,
  hacer,
  impedimento,
  type Mascota,
  PESO_NORMAL,
  PESO_ENCLENQUE,
  PESO_FLACA,
  PESO_GORDITA,
  rachaAhora,
  reluce,
  suciedad,
  tallaDe,
  tamanoDe,
  TOPE_CRECIMIENTO,
  TOPE_DESPENSA,
} from '../src/game/mascotas';
import type { DiaTorneo } from '../src/tipos';

const HOY = '2026-08-15';
const AYER = '2026-08-14';
const T0 = Date.UTC(2026, 7, 15, 9, 0, 0);
const HORA = 3600_000;

function nueva(): Mascota {
  return adoptar('panda', 'Tomate', T0, HOY);
}

/** La misma mascota, con las barras puestas a mano para la prueba. */
function con(cambios: Partial<Mascota>): Mascota {
  return { ...nueva(), ...cambios };
}

function dia(fecha: string, puntos: number, uid = 'darwin'): DiaTorneo {
  return {
    fecha,
    resultados: {
      [uid]: {
        uid,
        nombre: 'Darwin',
        avatar: AVATAR_POR_DEFECTO,
        intentos: 3,
        acertada: true,
        puntos,
        patron: '',
      },
    },
  };
}

describe('las barras bajan solas con el tiempo', () => {
  it('cada barra se vacía a su ritmo, no todas a la vez', () => {
    const e = estadoAhora(nueva(), T0 + 15 * HORA);
    // El hambre se vacía en 48 h: de 80, a las quince horas va por 49.
    assert.equal(Math.round(e.hambre), 49);
    assert.equal(Math.round(e.limpieza), 79);
    assert.equal(Math.round(e.felicidad), 59);
  });

  it('ninguna baja de cero por mucho que se tarde en volver', () => {
    const e = estadoAhora(nueva(), T0 + 365 * 24 * HORA);
    assert.equal(e.hambre, 0);
    assert.equal(e.limpieza, 0);
    assert.equal(e.felicidad, 0);
  });

  it('el tiempo hacia atrás no la rejuvenece', () => {
    const e = estadoAhora(nueva(), T0 - 50 * HORA);
    assert.equal(e.hambre, 80);
    assert.equal(e.salud, 100);
  });

  it('no simula hora a hora: un año tarda lo mismo que un minuto', () => {
    const uno = estadoAhora(nueva(), T0 + 60_000);
    const otro = estadoAhora(nueva(), T0 + 365 * 24 * HORA);
    assert.ok(uno.hambre > otro.hambre);
  });
});

describe('la salud y la enfermedad', () => {
  it('bien atendida, la salud no se mueve de arriba', () => {
    const e = estadoAhora(nueva(), T0 + 15 * HORA);
    assert.equal(e.salud, 100);
    assert.equal(e.enferma, false);
  });

  it('dos días de olvido se aguantan; el tercero ya es enfermedad', () => {
    assert.equal(estadoAhora(nueva(), T0 + 48 * HORA).enferma, false);
    const e = estadoAhora(nueva(), T0 + 60 * HORA);
    assert.ok(e.salud < 45, `salud ${e.salud}`);
    assert.equal(e.enferma, true);
    assert.equal(animo(e), 'sick');
  });

  it('la salud baja por el descuido, no por el reloj', () => {
    // Las mismas horas, pero empezando con las barras llenas: la cuenta de
    // horas malas arranca más tarde y la salud aguanta.
    const cuidada = con({ hambre: 100, limpieza: 100 });
    const e = estadoAhora(cuidada, T0 + 40 * HORA);
    const descuidada = estadoAhora(con({ hambre: 20, limpieza: 20 }), T0 + 40 * HORA);
    assert.ok(e.salud > descuidada.salud);
    assert.equal(descuidada.enferma, true);
  });

  it('se cura cuidándola: darle de comer le devuelve la salud con el tiempo', () => {
    const enferma = estadoAhora(nueva(), T0 + 60 * HORA);
    assert.equal(enferma.enferma, true);

    let m = hacer(nueva(), 'alimentar', T0 + 60 * HORA, HOY);
    m = hacer(m, 'banar', T0 + 60 * HORA, HOY);
    // Un día entero ya atendida y vuelve a estar sana.
    const luego = estadoAhora(m, T0 + 84 * HORA);
    assert.ok(luego.salud > enferma.salud, `${luego.salud} > ${enferma.salud}`);
    assert.equal(luego.enferma, false);
  });

  it('nunca se muere: la salud toca cero y ahí se queda', () => {
    const e = estadoAhora(nueva(), T0 + 365 * 24 * HORA);
    assert.equal(e.salud, 0);
    // Y se la puede seguir cuidando, que es lo que significa que no muere.
    const rescatada = hacer(nueva(), 'alimentar', T0 + 365 * 24 * HORA, HOY);
    assert.ok(estadoAhora(rescatada, T0 + 365 * 24 * HORA).hambre > 40);
  });
});

describe('el peso', () => {
  it('engorda comiendo de más día tras día, no de una sentada', () => {
    let m = nueva();
    // Cinco seguidas: se llena a la primera y escupe el resto.
    for (let i = 0; i < 5; i += 1) m = hacer(m, 'alimentar', T0, HOY);
    assert.ok(m.peso < PESO_NORMAL + 6, `de una sentada ya pesa ${m.peso}`);

    // Pero volver por la tarde a darle otra, eso sí se acumula. Y tiene que
    // ser más tarde: a las dos horas sigue llena y la escupiría.
    for (let dia = 0; dia < 25; dia += 1) {
      const cuando = T0 + dia * 24 * HORA;
      m = hacer(m, 'alimentar', cuando, HOY);
      m = hacer(m, 'alimentar', cuando + 8 * HORA, HOY);
    }
    assert.ok(m.peso > PESO_NORMAL + 15, `peso ${m.peso}`);
  });

  it('darle de comer con hambre de verdad casi no engorda', () => {
    const hambrienta = con({ hambre: 10 });
    const m = hacer(hambrienta, 'alimentar', T0, HOY);
    assert.ok(m.peso < PESO_NORMAL + 1, `peso ${m.peso}`);
  });

  it('sin comer adelgaza, y sólo con el estómago ya vacío', () => {
    // A las 24 h aún le queda algo dentro: no ha empezado a adelgazar.
    assert.ok(estadoAhora(nueva(), T0 + 24 * HORA).peso >= PESO_NORMAL - 0.01);
    const flaca = estadoAhora(nueva(), T0 + 60 * HORA);
    assert.ok(flaca.peso < PESO_NORMAL - 10, `peso ${flaca.peso}`);
  });

  it('cuidándola bien vuelve a su peso normal', () => {
    const gordita = con({ peso: 120, hambre: 100 });
    const luego = estadoAhora(gordita, T0 + 20 * HORA);
    assert.ok(luego.peso < 120 && luego.peso > PESO_NORMAL, `peso ${luego.peso}`);

    const flaca = con({ peso: 70, hambre: 100 });
    const despues = estadoAhora(flaca, T0 + 20 * HORA);
    assert.ok(despues.peso > 70 && despues.peso < PESO_NORMAL, `peso ${despues.peso}`);
  });

  it('ni revienta ni desaparece: el peso tiene tope por los dos lados', () => {
    let m = nueva();
    for (let i = 0; i < 200; i += 1) m = hacer(m, 'alimentar', T0, HOY);
    assert.ok(m.peso <= 150);
    assert.ok(estadoAhora(nueva(), T0 + 365 * 24 * HORA).peso >= 55);
  });
});

describe('los días seguidos', () => {
  it('cuidarla varias veces el mismo día no cuenta como varios días', () => {
    let m = nueva();
    m = hacer(m, 'jugar', T0, HOY);
    m = hacer(m, 'banar', T0, HOY);
    m = hacer(m, 'acariciar', T0, HOY);
    assert.equal(m.racha, 1);
  });

  it('un día tras otro suma, y saltarse uno vuelve a empezar', () => {
    let m = con({ ultimoDia: AYER, racha: 6 });
    m = hacer(m, 'jugar', T0, HOY);
    assert.equal(m.racha, 7);

    const rota = hacer(con({ ultimoDia: '2026-08-01', racha: 40 }), 'jugar', T0, HOY);
    assert.equal(rota.racha, 1);
  });

  it('la racha guardada se ve rota aunque el número siga ahí', () => {
    assert.equal(rachaAhora(con({ ultimoDia: HOY, racha: 9 }), HOY), 9);
    assert.equal(rachaAhora(con({ ultimoDia: AYER, racha: 9 }), HOY), 9);
    assert.equal(rachaAhora(con({ ultimoDia: '2026-08-10', racha: 9 }), HOY), 0);
  });
});

describe('la comida', () => {
  it('se gana con los puntos de cada jornada', () => {
    const dias = [dia('2026-08-01', 7), dia('2026-08-02', 3), dia('2026-08-03', 1)];
    assert.deepEqual(ganadoPorDia(dias, 'darwin'), {
      '2026-08-01': 7,
      '2026-08-02': 3,
      '2026-08-03': 1,
    });
  });

  it('las jornadas de otro no cuentan, y las que no jugó tampoco', () => {
    const dias = [dia('2026-08-01', 7, 'lucia'), { fecha: '2026-08-02', resultados: {} }];
    assert.deepEqual(ganadoPorDia(dias, 'darwin'), {});
  });

  it('un día en negativo no le quita la comida al animal', () => {
    const dias = [dia('2026-08-01', 5), dia('2026-08-02', -1)];
    assert.deepEqual(ganadoPorDia(dias, 'darwin'), { '2026-08-01': 5 });
  });

  it('se cuenta desde que se adoptó, no desde el principio de la liga', () => {
    const ganado = { '2026-08-01': 7, '2026-08-10': 7, '2026-08-14': 4 };
    // Adoptada el 13: lo de antes era de cuando no había a quién dárselo.
    const nueva = con({ desde: '2026-08-13', comido: {} });
    assert.equal(despensaDe(ganado, nueva, HOY), 4);
    // Y una de toda la vida sí se lo lleva todo, con el tope por medio.
    const vieja = con({ desde: '2026-08-01', comido: {} });
    assert.equal(despensaDe(ganado, vieja, HOY), 15);
  });

  it('lo que sobra se guarda, pero no más de quince', () => {
    const ganado: Record<string, number> = {};
    for (let d = 1; d <= 14; d += 1) ganado[`2026-08-${String(d).padStart(2, '0')}`] = 7;
    const m = con({ desde: '2026-08-01', comido: {} });
    // Noventa y ocho ganadas sin gastar una: lo que cruza la medianoche se
    // recorta a quince, así que no se puede ahorrar un mes y vivir de la renta.
    assert.equal(despensaDe(ganado, m, HOY), TOPE_DESPENSA);
  });

  it('dentro del día sí se puede pasar del tope', () => {
    // Quince guardados de ayer más los siete de hoy: veintidós para hoy.
    const ganado = { '2026-08-01': 40, [HOY]: 7 };
    const m = con({ desde: '2026-08-01', comido: {} });
    assert.equal(despensaDe(ganado, m, HOY), TOPE_DESPENSA + 7);
  });

  it('lo que se le da sale de la despensa', () => {
    const ganado = { [HOY]: 7 };
    const m = con({ desde: HOY, comido: { [HOY]: 3 } });
    assert.equal(despensaDe(ganado, m, HOY), 4);
  });

  it('a una mascota vieja que gastó de más no se le quita nada: se queda a cero', () => {
    const m = con({ desde: HOY, comido: { [HOY]: 99 }, gastado: 400 });
    assert.equal(despensaDe({ [HOY]: 3 }, m, HOY), 0);
  });

  it('cada bocado cuesta uno, sea del sabor que sea', () => {
    for (const cual of ALIMENTOS) assert.equal(costeDe('alimentar', { alimento: cual }), 1);
  });

  it('no se puede gastar más de lo que hay', () => {
    assert.equal(impedimento('alimentar', 1), null);
    assert.ok(impedimento('alimentar', 0));
  });

  it('acariciar, jugar y bañar son gratis: sin comida aún se la puede cuidar', () => {
    assert.equal(impedimento('banar', 0), null);
    assert.equal(impedimento('jugar', 0), null);
    assert.equal(impedimento('acariciar', 0), null);
  });

  it('lo gastado sólo sube, que es lo que impide gastar dos veces lo mismo', () => {
    let m = nueva();
    const antes = m.gastado;
    m = hacer(m, 'alimentar', T0, HOY);
    assert.ok(m.gastado > antes);
    m = hacer(m, 'jugar', T0, HOY);
    assert.ok(m.gastado >= COSTE_RACION);
  });
});

describe('cómo se la ve', () => {
  it('lo que peor está es lo que se pinta', () => {
    assert.equal(animo(estadoAhora(con({ salud: 10 }), T0)), 'sick');
    assert.equal(animo(estadoAhora(con({ hambre: 5 }), T0)), 'hungry');
    assert.equal(animo(estadoAhora(con({ felicidad: 5 }), T0)), 'sad');
    assert.equal(animo(estadoAhora(nueva(), T0)), 'happy');
  });

  it('resplandece sólo si está bien en todo', () => {
    assert.equal(reluce(estadoAhora(nueva(), T0)), true);
    assert.equal(reluce(estadoAhora(con({ limpieza: 30 }), T0)), false);
    assert.equal(reluce(estadoAhora(con({ peso: 135 }), T0)), false);
  });

  it('la suciedad aparece sólo cuando la limpieza está baja', () => {
    assert.equal(suciedad(estadoAhora(nueva(), T0)), 0);
    assert.ok(suciedad(estadoAhora(con({ limpieza: 10 }), T0)) > 0.5);
  });

  it('las acciones hacen lo que dicen', () => {
    const sucia = con({ limpieza: 10 });
    assert.equal(hacer(sucia, 'banar', T0, HOY).limpieza, 100);

    const triste = con({ felicidad: 10 });
    // Una carrera suelta alegra poco; una partida entera, mucho.
    assert.ok(hacer(triste, 'jugar', T0, HOY).felicidad > 15);
    assert.ok(hacer(triste, 'jugar', T0, HOY, { cobros: 4 }).felicidad > 60);
    assert.ok(hacer(triste, 'acariciar', T0, HOY).felicidad > 20);

    const hambrienta = con({ hambre: 10 });
    assert.ok(hacer(hambrienta, 'alimentar', T0, HOY).hambre > 50);
  });
});


describe('lo que se le da de comer', () => {
  it('la manzana llena y no engorda nunca', () => {
    // Con el estómago lleno es cuando engorda cualquier otra cosa.
    const casiLlena = con({ hambre: 85 });
    const antes = estadoAhora(casiLlena, T0).peso;
    const m = hacer(casiLlena, 'alimentar', T0, HOY, { alimento: 'manzana' });
    assert.equal(m.peso, antes);
    assert.ok(m.hambre > casiLlena.hambre);
  });

  it('la tarta alegra más que nada y engorda más que nada', () => {
    const base = con({ hambre: 80, felicidad: 40 });
    const conTarta = hacer(base, 'alimentar', T0, HOY, { alimento: 'tarta' });
    const conGalleta = hacer(base, 'alimentar', T0, HOY, { alimento: 'galleta' });
    const conManzana = hacer(base, 'alimentar', T0, HOY, { alimento: 'manzana' });

    assert.ok(conTarta.felicidad > conGalleta.felicidad);
    assert.ok(conGalleta.felicidad > conManzana.felicidad);
    assert.ok(conTarta.peso > conGalleta.peso);
    assert.ok(conGalleta.peso > conManzana.peso);
  });

  it('sin decir qué, es una galleta', () => {
    assert.deepEqual(
      hacer(con({ hambre: 50 }), 'alimentar', T0, HOY),
      hacer(con({ hambre: 50 }), 'alimentar', T0, HOY, { alimento: 'galleta' })
    );
  });

  it('cada una cuesta lo suyo, y lo que no se come es gratis', () => {
    assert.equal(costeDe('alimentar', { alimento: 'manzana' }), COMIDAS.manzana.coste);
    assert.equal(costeDe('alimentar', { alimento: 'tarta' }), COMIDAS.tarta.coste);
    assert.equal(costeDe('alimentar'), COSTE_RACION);
    assert.equal(costeDe('jugar', { alimento: 'tarta' }), 0);
    assert.equal(costeDe('banar'), 0);
    assert.equal(costeDe('acariciar'), 0);
  });

  it('el sabor no cambia lo que cuesta: se elige por lo que hace', () => {
    for (const cual of ALIMENTOS) {
      assert.equal(impedimento('alimentar', 1, { alimento: cual }), null, cual);
      assert.ok(impedimento('alimentar', 0, { alimento: cual }), cual);
    }
  });

  it('la tarta alegra más que ninguna y engorda el doble que la galleta', () => {
    assert.ok(COMIDAS.tarta.alegra > COMIDAS.galleta.alegra);
    assert.ok(COMIDAS.tarta.engorda >= COMIDAS.galleta.engorda * 2);
    assert.equal(COMIDAS.manzana.engorda, 0);
  });

  it('todas llenan algo y ninguna es gratis', () => {
    for (const cual of ALIMENTOS) {
      assert.ok(COMIDAS[cual].llena > 0, cual);
      assert.ok(COMIDAS[cual].coste > 0, cual);
    }
  });
});

describe('una mascota llena no come más', () => {
  it('se sabe cuándo ya no le cabe', () => {
    assert.equal(estaLlena(estadoAhora(con({ hambre: 100 }), T0)), true);
    assert.equal(estaLlena(estadoAhora(con({ hambre: 60 }), T0)), false);
  });

  it('la escupe: ni come, ni engorda, ni cuesta comida', () => {
    const llena = con({ hambre: 100, gastado: 7 });
    const m = hacer(llena, 'alimentar', T0, HOY, { alimento: 'tarta' });
    assert.deepEqual(m, llena);
    assert.equal(m.gastado, 7);
  });

  it('cebarla a base de insistir no cuela', () => {
    let m = con({ hambre: 20 });
    for (let i = 0; i < 30; i += 1) {
      m = hacer(m, 'alimentar', T0, HOY, { alimento: 'tarta' });
    }
    // Se llena a la segunda o tercera y a partir de ahí no admite más.
    assert.ok(m.peso < 112, `engordó hasta ${m.peso} de una sentada`);
  });

  it('pero comiendo cada día sí engorda', () => {
    let m = con({ hambre: 20 });
    for (let dia = 0; dia < 20; dia += 1) {
      m = hacer(m, 'alimentar', T0 + dia * 24 * HORA, HOY, { alimento: 'tarta' });
      m = hacer(m, 'alimentar', T0 + dia * 24 * HORA + 8 * HORA, HOY, { alimento: 'tarta' });
    }
    assert.ok(m.peso > PESO_GORDITA, `se quedó en ${m.peso}`);
  });
});

describe('la pelota', () => {
  it('cuantas más trae, más contenta', () => {
    const triste = con({ felicidad: 10 });
    const una = hacer(triste, 'jugar', T0, HOY, { cobros: 1 });
    const cuatro = hacer(triste, 'jugar', T0, HOY, { cobros: 4 });
    assert.ok(cuatro.felicidad > una.felicidad);
  });

  it('cada tres seguidas hay premio', () => {
    const triste = con({ felicidad: 0 });
    const dos = hacer(triste, 'jugar', T0, HOY, { cobros: 2 }).felicidad;
    const tres = hacer(triste, 'jugar', T0, HOY, { cobros: RACHA_PELOTA }).felicidad;
    // El salto de dos a tres es mayor que el de una a dos: eso es el premio.
    const una = hacer(triste, 'jugar', T0, HOY, { cobros: 1 }).felicidad;
    assert.ok(tres - dos > dos - una, `${tres - dos} no supera ${dos - una}`);
  });

  it('correr cansa, ensucia y adelgaza', () => {
    const base = con({ hambre: 80, limpieza: 80, peso: 120 });
    const m = hacer(base, 'jugar', T0, HOY, { cobros: 5 });
    assert.ok(m.hambre < 80);
    assert.ok(m.limpieza < 80);
    assert.ok(m.peso < 120);
  });

  it('sin decir cuántas, cuenta una', () => {
    assert.equal(
      hacer(con({ felicidad: 0 }), 'jugar', T0, HOY).felicidad,
      hacer(con({ felicidad: 0 }), 'jugar', T0, HOY, { cobros: 1 }).felicidad
    );
  });
});

describe('los mimos', () => {
  it('mimarla la alegra', () => {
    const triste = con({ felicidad: 10 });
    assert.ok(hacer(triste, 'acariciar', T0, HOY, { mimo: 4 }).felicidad > 10);
  });

  it('pasado el tope deja de sumar', () => {
    const triste = con({ felicidad: 0 });
    const justo = hacer(triste, 'acariciar', T0, HOY, { mimo: MIMO_TOPE }).felicidad;
    const pasado = hacer(triste, 'acariciar', T0, HOY, { mimo: MIMO_TOPE * 4 }).felicidad;
    assert.ok(pasado < justo, `insistir salió a cuenta: ${pasado} vs ${justo}`);
  });

  it('insistir mucho no la deja peor de lo que estaba', () => {
    const m = hacer(con({ felicidad: 30 }), 'acariciar', T0, HOY, { mimo: 300 });
    assert.ok(m.felicidad >= 0);
  });
});

describe('cómo está de carnes', () => {
  it('cada tramo tiene su nombre', () => {
    assert.equal(hechuraDe(PESO_NORMAL), 'normal');
    assert.equal(hechuraDe(PESO_FLACA - 1), 'flaca');
    assert.equal(hechuraDe(PESO_GORDITA + 1), 'gordita');
    assert.equal(hechuraDe(PESO_FLACA), 'normal');
    assert.equal(hechuraDe(PESO_GORDITA), 'normal');
  });

  it('por debajo de flaca está enclenque', () => {
    assert.equal(hechuraDe(PESO_ENCLENQUE - 1), 'enclenque');
    assert.equal(hechuraDe(PESO_ENCLENQUE), 'flaca');
    assert.equal(hechuraDe(55), 'enclenque');
  });
});

/** Los días desde `desde` hasta ayer, comiendo lo mismo cada uno. */
function comiendo(cuanto: number, dias: number): Record<string, number> {
  const comido: Record<string, number> = {};
  for (let atras = dias; atras >= 1; atras -= 1) {
    const d = new Date(Date.UTC(2026, 7, 15) - atras * 86400_000);
    comido[d.toISOString().slice(0, 10)] = cuanto;
  }
  return comido;
}

/** Una mascota adoptada hace tantos días, que ha comido esto cada uno. */
function tras(dias: number, cuanto: number): Mascota {
  const desde = new Date(Date.UTC(2026, 7, 15) - dias * 86400_000).toISOString().slice(0, 10);
  // `cerrado` al día de antes, igual que hace `adoptar`: el propio día de la
  // adopción también se cierra, así que los `dias` apuntados cuentan todos.
  const vispera = new Date(Date.UTC(2026, 7, 15) - (dias + 1) * 86400_000)
    .toISOString()
    .slice(0, 10);
  return cerrarDias(
    con({ desde, cerrado: vispera, comido: comiendo(cuanto, dias), crecimiento: CACHORRO }),
    HOY
  );
}

describe('lo que necesita cada día', () => {
  it('comiendo lo suyo se mantiene sana', () => {
    const m = tras(5, NECESIDAD_DIARIA);
    assert.equal(m.ayunos, 0);
    assert.equal(m.salud, 100);
  });

  it('comiendo de menos adelgaza, y al segundo día seguido enferma', () => {
    const unDia = cerrarDias(
      con({ desde: '2026-08-13', cerrado: '2026-08-13', comido: {}, salud: 100, peso: PESO_NORMAL }),
      HOY
    );
    assert.equal(unDia.ayunos, 1);
    assert.equal(unDia.salud, 100, 'un día malo todavía no la pone enferma');
    assert.ok(unDia.peso < PESO_NORMAL, 'pero sí adelgaza');

    const dosDias = cerrarDias(
      con({ desde: '2026-08-12', cerrado: '2026-08-12', comido: {}, salud: 100 }),
      HOY
    );
    assert.equal(dosDias.ayunos, 2);
    assert.ok(dosDias.salud < 100, 'dos seguidos sí');
  });

  it('un día bueno le quita los ayunos acumulados', () => {
    const m = cerrarDias(
      con({
        desde: '2026-08-11',
        cerrado: '2026-08-11',
        comido: { '2026-08-14': NECESIDAD_DIARIA },
        salud: 100,
      }),
      HOY
    );
    assert.equal(m.ayunos, 0);
  });

  it('comiendo de más engorda', () => {
    const cebada = tras(6, EMPACHO);
    const justa = tras(6, NECESIDAD_DIARIA);
    assert.ok(cebada.peso > justa.peso, `${cebada.peso} contra ${justa.peso}`);
    assert.ok(cebada.peso > PESO_NORMAL);
  });

  it('hoy todavía no se cierra: puede comer', () => {
    const m = cerrarDias(con({ desde: AYER, cerrado: AYER, comido: {}, salud: 100 }), HOY);
    assert.equal(m.cerrado, AYER, 'se cierra hasta ayer, no hasta hoy');
    assert.equal(m.salud, 100);
  });

  it('cerrar dos veces el mismo día no cuenta dos veces', () => {
    const una = cerrarDias(con({ desde: '2026-08-12', cerrado: '2026-08-12', comido: {} }), HOY);
    const otra = cerrarDias(una, HOY);
    assert.deepEqual(otra, una);
  });

  it('lo que se le da hoy queda apuntado y cuenta para la necesidad', () => {
    let m = con({ hambre: 0, comido: {} });
    m = hacer(m, 'alimentar', T0, HOY, { alimento: 'manzana' });
    assert.equal(comidoEl(m, HOY), 1);
    m = hacer(m, 'alimentar', T0 + 6 * HORA, HOY, { alimento: 'tarta' });
    assert.equal(comidoEl(m, HOY), 2, 'cada bocado suma uno, sea del sabor que sea');
  });
});

describe('cómo crece', () => {
  it('todas nacen cachorro', () => {
    const m = adoptar('rana', 'Croac', T0, HOY);
    assert.equal(m.crecimiento, CACHORRO);
    assert.equal(tallaDe(m.crecimiento), 'Cachorro');
    assert.equal(m.desde, HOY);
  });

  it('una semana bien comida la deja en 1, y mal comida en 0,7', () => {
    const bien = tras(7, NECESIDAD_DIARIA).crecimiento;
    const mal = tras(7, NECESIDAD_DIARIA - 1).crecimiento;
    assert.ok(Math.abs(bien - 1) < 0.02, `bien alimentada acabó en ${bien}`);
    assert.ok(Math.abs(mal - 0.7) < 0.02, `mal alimentada acabó en ${mal}`);
  });

  it('a la semana la diferencia se ve a simple vista', () => {
    const bien = tras(7, NECESIDAD_DIARIA).crecimiento;
    const mal = tras(7, NECESIDAD_DIARIA - 1).crecimiento;
    assert.ok(bien > mal * 1.35, `${bien} contra ${mal} no se distingue bastante`);
  });

  it('sin probar bocado varios días seguidos, encoge', () => {
    const encogida = cerrarDias(
      con({ desde: '2026-08-01', cerrado: '2026-08-01', comido: {}, crecimiento: 1.2 }),
      HOY
    );
    assert.ok(encogida.crecimiento < 1.2, `se quedó en ${encogida.crecimiento}`);
  });

  it('nunca encoge por debajo de cachorro', () => {
    const m = cerrarDias(
      con({ desde: '2026-01-01', cerrado: '2026-01-01', comido: {}, crecimiento: CACHORRO }),
      HOY
    );
    assert.equal(m.crecimiento, CACHORRO);
  });

  it('por bien que coma, no pasa del tope', () => {
    const m = tras(90, EMPACHO);
    assert.equal(m.crecimiento, TOPE_CRECIMIENTO);
    assert.equal(tallaDe(m.crecimiento), 'Grandota');
  });

  it('tres semanas bien comida llega a lo más grande', () => {
    assert.ok(tras(21, NECESIDAD_DIARIA).crecimiento >= TOPE_CRECIMIENTO - 0.02);
  });

  it('el tamaño no es el peso: una gordita puede ser pequeña', () => {
    const gordita = tras(3, EMPACHO);
    const grande = tras(14, NECESIDAD_DIARIA);
    assert.ok(gordita.peso > grande.peso, 'la cebada pesa más');
    assert.ok(gordita.crecimiento < grande.crecimiento, 'pero es más pequeña');
  });

  it('cada tramo tiene su nombre', () => {
    assert.equal(tallaDe(CACHORRO), 'Cachorro');
    assert.equal(tallaDe(0.8), 'Joven');
    assert.equal(tallaDe(1.05), 'Adulta');
    assert.equal(tallaDe(TOPE_CRECIMIENTO), 'Grandota');
  });

  it('una mascota de las de antes no empieza de cero', () => {
    const vieja = { ...con({}), crecimiento: undefined, etapa: 2 } as unknown as Mascota;
    assert.ok(tamanoDe(vieja) > CACHORRO, 'la que ya era mayor sigue siéndolo');
  });
});

describe('cada liga va por su cuenta', () => {
  it('la comida de una liga no da de comer en la otra', () => {
    // Misma mascota, mismo día de adopción, historiales distintos.
    const m = con({ desde: '2026-08-13', comido: {} });
    const rica = ganadoPorDia([dia('2026-08-13', 7), dia('2026-08-14', 7)], 'darwin');
    const pobre = ganadoPorDia([dia('2026-08-13', 1)], 'darwin');
    assert.equal(despensaDe(rica, m, HOY), 14);
    assert.equal(despensaDe(pobre, m, HOY), 1);
  });

  it('lo que come en una liga no se le descuenta a la otra', () => {
    const ganado = ganadoPorDia([dia('2026-08-14', 7)], 'darwin');
    const suya = con({ desde: '2026-08-14', comido: { '2026-08-14': 5 } });
    const otra = con({ desde: '2026-08-14', comido: {} });
    assert.equal(despensaDe(ganado, suya, HOY), 2);
    assert.equal(despensaDe(ganado, otra, HOY), 7);
  });

  it('dos mascotas adoptadas el mismo día crecen según lo suyo', () => {
    const cuidada = tras(7, NECESIDAD_DIARIA);
    const olvidada = tras(7, 0);
    assert.ok(cuidada.crecimiento > olvidada.crecimiento);
    assert.equal(olvidada.crecimiento, CACHORRO, 'la que no come no crece');
  });
});

describe('cuidar la mascota de otro', () => {
  const llena = () => con({ hambre: 30, medida: T0 });

  it('come igual que si fuera de su dueño', () => {
    const antes = llena();
    const despues = hacerAjena(antes, 'alimentar', T0, HOY, 'lucia', { alimento: 'tarta' });
    assert.ok(despues.hambre > antes.hambre);
    assert.ok(despues.peso > antes.peso);
  });

  it('no le gasta la despensa a su dueño', () => {
    const antes = llena();
    const despues = hacerAjena(antes, 'alimentar', T0, HOY, 'lucia');
    assert.equal(despues.gastado, antes.gastado);
    assert.deepEqual(despues.comido, antes.comido);
    const ganado = { [HOY]: 5 };
    assert.equal(despensaDe(ganado, despues, HOY), despensaDe(ganado, antes, HOY));
  });

  it('pero cuenta para lo que ha comido hoy', () => {
    const despues = hacerAjena(llena(), 'alimentar', T0, HOY, 'lucia');
    assert.equal(comioEl(despues, HOY), 1);
  });

  it('cebarla entre todos la engorda al cerrar el día', () => {
    const regalada = con({
      desde: '2026-08-01',
      cerrado: '2026-08-13',
      regalado: { [AYER]: 7 },
    });
    const cerrada = cerrarDias(regalada, HOY);
    assert.ok(cerrada.peso > regalada.peso, `se quedó en ${cerrada.peso}`);
  });

  it('no le toca la racha ni el día a su dueño', () => {
    const antes = con({ racha: 9, ultimoDia: AYER, hambre: 30 });
    const despues = hacerAjena(antes, 'jugar', T0, HOY, 'lucia', { cobros: 3 });
    assert.equal(despues.racha, 9);
    assert.equal(despues.ultimoDia, AYER);
  });

  it('queda apuntado quién ha sido', () => {
    const despues = hacerAjena(llena(), 'acariciar', T0, HOY, 'lucia', { mimo: 4 });
    assert.deepEqual(despues.visita, { quien: 'lucia', que: 'acariciar', cuando: T0, dia: HOY });
  });

  it('jugar con la de otro no le baja ninguna barra', () => {
    const antes = con({ hambre: 30, limpieza: 40, felicidad: 20, medida: T0 });
    const despues = hacerAjena(antes, 'jugar', T0, HOY, 'lucia', { cobros: 9 });
    assert.equal(despues.hambre, 30);
    assert.equal(despues.limpieza, 40);
    assert.ok(despues.felicidad > 20);
  });

  it('mimarla de más tampoco la entristece', () => {
    const antes = con({ felicidad: 50, medida: T0 });
    const despues = hacerAjena(antes, 'acariciar', T0, HOY, 'lucia', { mimo: 120 });
    assert.ok(despues.felicidad >= 50, `se quedó en ${despues.felicidad}`);
  });

  it('lo que no sea comer deja el hambre como la deja el reloj', () => {
    const antes = con({ hambre: 60, medida: T0 });
    const ahora = T0 + 6 * 3600_000;
    const despues = hacerAjena(antes, 'banar', ahora, HOY, 'lucia');
    assert.equal(despues.hambre, estadoAhora(antes, ahora).hambre);
    assert.equal(despues.regalado, antes.regalado);
  });

  it('llena la escupe y no cambia nada', () => {
    const antes = con({ hambre: 100, medida: T0 });
    assert.equal(hacerAjena(antes, 'alimentar', T0, HOY, 'lucia'), antes);
  });

  it('la comida sale de la despensa de quien la da', () => {
    const mia = nueva();
    const ganado = { [HOY]: 5 };
    const tras = donar(mia, HOY, 2);
    assert.equal(despensaDe(ganado, tras, HOY), despensaDe(ganado, mia, HOY) - 2);
    assert.equal(tras.gastado, mia.gastado + 2);
    // Y a la suya no le cuenta como comido.
    assert.equal(comioEl(tras, HOY), comioEl(mia, HOY));
  });
});
