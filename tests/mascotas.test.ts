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
  empeora,
  estadoAhora,
  ganadoPorDia,
  NECESIDAD_DIARIA,
  hacer,
  impedimento,
  type Mascota,
  AYUNOS_MORTALES,
  COSTE_READOPTAR,
  COSTE_RESUCITAR,
  HORAS_AGONIA,
  LARGO_NOMBRE,
  PESO_NORMAL,
  SALUD_CAIDA_MAXIMA,
  ayunosTotalesAhora,
  compradoEl,
  estaMuerta,
  impedimentoParaRevivir,
  readoptar,
  resucitar,
  PESO_ENCLENQUE,
  PESO_FLACA,
  PESO_GORDITA,
  rachaAhora,
  reluce,
  suciedad,
  tallaDe,
  crecimientoDe,
  TOPE_CRECIMIENTO,
  TOPE_DESPENSA,
  COSTE_VENENO,
  HORAS_AGONIA_VENENO,
  PELOTAZOS_PARA_FLACA,
  PELOTAZOS_POR_BOCADO,
  RITMO_FLACA,
  SALUD_POR_MANZANA,
  SALUD_POR_MANZANA_CON_VENENO,
  SUELO_FLACURA,
  TOPE_PELOTAZOS,
  VENENO_DANO,
  VENENO_GOLPES,
  VENENO_TOTAL,
  VENENO_HORAS,
  bocadosParaQuitarla,
  estaEnvenenada,
  estaFlaca,
  horasDeVeneno,
  laCura,
  pelotazosDe,
  sinMascotaViva,
  soloParaAjenas,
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
    // El hambre se vacía en 24 h: de 80, a las quince horas ya está en rojo.
    assert.equal(Math.round(e.hambre), 18);
    assert.equal(Math.round(e.limpieza), 58);
    assert.equal(Math.round(e.felicidad), 40);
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
    // A las diez horas todavía no hay ninguna barra en rojo.
    const e = estadoAhora(nueva(), T0 + 10 * HORA);
    assert.equal(e.salud, 100);
    assert.equal(e.enferma, false);
    assert.equal(e.agonia, false);
    assert.equal(e.muerta, false);
  });

  it('un día de olvido se aguanta; a las treinta horas ya está enferma', () => {
    const unDia = estadoAhora(nueva(), T0 + 24 * HORA);
    assert.equal(unDia.enferma, false);
    assert.ok(unDia.salud < 75, `a las 24 h ya ha perdido salud: ${unDia.salud}`);

    const e = estadoAhora(nueva(), T0 + 30 * HORA);
    assert.ok(e.salud < 45, `salud ${e.salud}`);
    assert.equal(e.enferma, true);
    assert.equal(animo(e), 'sick');
  });

  it('las barras en rojo se suman: tres duelen el triple que una', () => {
    // Sólo el hambre en rojo, las otras dos de sobra.
    const una = con({ hambre: 25, limpieza: 100, felicidad: 100, salud: 100 });
    // Las tres en rojo desde el primer minuto.
    const tres = con({ hambre: 25, limpieza: 25, felicidad: 25, salud: 100 });
    const horas = 5;
    assert.equal(estadoAhora(una, T0 + horas * HORA).salud, 100 - horas * 2);
    assert.equal(estadoAhora(tres, T0 + horas * HORA).salud, 100 - horas * 6);
  });

  it('el peso extremo le hunde la salud aunque esté bien cuidada', () => {
    const sana = con({ hambre: 100, limpieza: 100, felicidad: 100, salud: 50, peso: PESO_NORMAL });
    const cebada = con({ hambre: 100, limpieza: 100, felicidad: 100, salud: 50, peso: 130 });
    const enLosHuesos = con({ hambre: 100, limpieza: 100, felicidad: 100, salud: 50, peso: 60 });
    const horas = 4;
    // La sana se recupera; las otras dos pierden punto y medio por hora.
    assert.equal(estadoAhora(sana, T0 + horas * HORA).salud, 50 + horas * 1.5);
    assert.equal(estadoAhora(cebada, T0 + horas * HORA).salud, 50 - horas * 1.5);
    assert.ok(estadoAhora(enLosHuesos, T0 + horas * HORA).salud < 50);
  });

  it('lo más que puede caer en una hora son siete y medio', () => {
    const fatal = con({ hambre: 20, limpieza: 20, felicidad: 20, salud: 100, peso: 130 });
    assert.equal(estadoAhora(fatal, T0 + HORA).salud, 100 - SALUD_CAIDA_MAXIMA);
    assert.equal(SALUD_CAIDA_MAXIMA, 7.5);
  });

  it('la salud baja por el descuido, no por el reloj', () => {
    // Las mismas horas, pero empezando con las barras llenas: la cuenta de
    // horas malas arranca más tarde y la salud aguanta.
    const cuidada = con({ hambre: 100, limpieza: 100, felicidad: 100 });
    const e = estadoAhora(cuidada, T0 + 20 * HORA);
    const descuidada = estadoAhora(con({ hambre: 20, limpieza: 20, felicidad: 20 }), T0 + 20 * HORA);
    assert.ok(e.salud > descuidada.salud);
    assert.equal(descuidada.enferma, true);
  });

  it('se cura cuidándola, pero hay que atenderla entera', () => {
    // Hambrienta y sucia, la felicidad bien: dos barras en rojo, -4 por hora.
    const mal = con({ hambre: 10, limpieza: 10, felicidad: 100, salud: 40 });
    assert.equal(estadoAhora(mal, T0).enferma, true);
    assert.equal(estadoAhora(mal, T0 + 2 * HORA).salud, 40 - 2 * 4);

    // Sólo darle de comer no basta: sigue sucia y sigue cayendo, aunque más
    // despacio. Es justo lo que cambia el rebalance.
    const aMedias = hacer(mal, 'alimentar', T0, HOY);
    assert.ok(estadoAhora(aMedias, T0 + 2 * HORA).salud < aMedias.salud);

    // Atendida entera, remonta.
    const entera = hacer(aMedias, 'banar', T0, HOY);
    const luego = estadoAhora(entera, T0 + 4 * HORA);
    assert.ok(luego.salud > entera.salud, `${luego.salud} > ${entera.salud}`);
  });

  it('abandonada del todo, se muere', () => {
    const e = estadoAhora(nueva(), T0 + 365 * 24 * HORA);
    assert.equal(e.salud, 0);
    assert.equal(e.muerta, true);
    // Y ya no se la puede cuidar: lo que toca es resucitarla.
    const abandonada = nueva();
    assert.equal(hacer(abandonada, 'alimentar', T0 + 365 * 24 * HORA, HOY), abandonada);
  });
});

describe('el peso', () => {
  it('de una sentada no engorda: se llena y escupe el resto', () => {
    let m = nueva();
    for (let i = 0; i < 5; i += 1) m = hacer(m, 'alimentar', T0, HOY);
    assert.ok(m.peso < PESO_NORMAL + 6, `de una sentada ya pesa ${m.peso}`);
  });

  it('cebarla día tras día sí engorda, y eso le hunde la salud', () => {
    // Por el cierre del día, que es por donde se engorda de verdad.
    const cebada = tras(12, EMPACHO);
    assert.ok(cebada.peso > PESO_GORDITA, `peso ${cebada.peso}`);

    // Y estando como un tonel, la salud cae aunque esté bien cuidada.
    const aDieta = { ...cebada, hambre: 100, limpieza: 100, felicidad: 100, salud: 80 };
    assert.ok(estadoAhora(aDieta, T0 + 4 * HORA).salud < 80);
  });

  it('darle de comer con hambre de verdad casi no engorda', () => {
    const hambrienta = con({ hambre: 10 });
    const m = hacer(hambrienta, 'alimentar', T0, HOY);
    assert.ok(m.peso < PESO_NORMAL + 1, `peso ${m.peso}`);
  });

  it('sin comer adelgaza, y sólo con el estómago ya vacío', () => {
    // A las 15 h aún le queda algo dentro: no ha empezado a adelgazar.
    assert.ok(estadoAhora(nueva(), T0 + 15 * HORA).peso >= PESO_NORMAL - 0.01);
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
    // Y una de toda la vida sí se lo lleva todo.
    const vieja = con({ desde: '2026-08-01', comido: {} });
    assert.equal(despensaDe(ganado, vieja, HOY), 18);
  });

  it('lo que sobra se guarda hasta el tope de la despensa', () => {
    const ganado: Record<string, number> = {};
    for (let d = 1; d <= 25; d += 1) ganado[`2026-07-${String(d).padStart(2, '0')}`] = 7;
    const m = con({ desde: '2026-07-01', comido: {} });
    // 175 ganadas sin gastar una: lo que cruza la medianoche se recorta al tope.
    assert.equal(despensaDe(ganado, m, HOY), TOPE_DESPENSA);
  });

  it('dentro del día sí se puede pasar del tope', () => {
    // El tope guardado de ayer más los siete de hoy.
    const ganado = { '2026-08-01': 200, [HOY]: 7 };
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

  it('correr ensucia y adelgaza', () => {
    const base = con({ hambre: 80, limpieza: 80, peso: 120 });
    const m = hacer(base, 'jugar', T0, HOY, { cobros: 5 });
    assert.ok(m.limpieza < 80);
    assert.ok(m.peso < 120);
  });

  it('pero no da hambre, ni tirándola mil veces', () => {
    const base = con({ hambre: 80, medida: T0 });
    const m = hacer(base, 'jugar', T0, HOY, { cobros: 999 });
    assert.equal(m.hambre, 80);
  });

  it('matarla de hambre a pelotazos ya no se puede', () => {
    // El agujero: la pelota no cuesta nada y no tiene tope, así que tirarla
    // sin parar le vaciaba la barra y la dejaba sin comer.
    let suya = con({ hambre: 60, medida: T0 });
    for (let n = 0; n < 50; n += 1) {
      suya = hacer(suya, 'jugar', T0, HOY, { cobros: 9 });
    }
    assert.equal(suya.hambre, 60);
    // Y lo mismo desde fuera, que ya lo impedía el tope de las ajenas.
    let ajena = con({ hambre: 60, medida: T0 });
    for (let n = 0; n < 50; n += 1) {
      ajena = hacerAjena(ajena, 'jugar', T0, HOY, 'bea', { cobros: 9 });
    }
    assert.equal(ajena.hambre, 60);
    // Los pelotazos siguen contando: eso es lo que la deja flaca.
    assert.equal(pelotazosDe(ajena), TOPE_PELOTAZOS);
    assert.ok(estaFlaca(ajena));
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
    // Con un bocado: come poco, que no es lo mismo que no comer (eso mata).
    const unDia = cerrarDias(
      con({
        desde: '2026-08-13',
        cerrado: '2026-08-13',
        comido: { '2026-08-14': 1 },
        salud: 100,
        peso: PESO_NORMAL,
      }),
      HOY
    );
    assert.equal(unDia.ayunos, 1);
    assert.equal(unDia.salud, 100, 'un día malo todavía no la pone enferma');
    assert.ok(unDia.peso < PESO_NORMAL, 'pero sí adelgaza');

    const dosDias = cerrarDias(
      con({
        desde: '2026-08-12',
        cerrado: '2026-08-12',
        comido: { '2026-08-13': 1, '2026-08-14': 1 },
        salud: 100,
      }),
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
        comido: { '2026-08-12': 1, '2026-08-13': 1, '2026-08-14': NECESIDAD_DIARIA },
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
  it('todas nacen pequeñas', () => {
    const m = adoptar('rana', 'Croac', T0, HOY);
    assert.equal(m.crecimiento, CACHORRO);
    assert.equal(tallaDe(m.crecimiento), 'Pequeña');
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
    // Viene de tres días comiendo poco y hoy no prueba bocado. Un solo día
    // en blanco: dos seguidos la matarían antes de llegar a encoger.
    const encogida = cerrarDias(
      con({
        desde: '2026-08-11',
        cerrado: '2026-08-13',
        comido: {},
        ayunos: 3,
        crecimiento: 1.2,
      }),
      HOY
    );
    assert.ok(encogida.crecimiento < 1.2, `se quedó en ${encogida.crecimiento}`);
  });

  it('nunca encoge por debajo de cachorro', () => {
    const m = cerrarDias(
      con({
        desde: '2026-08-11',
        cerrado: '2026-08-13',
        comido: {},
        ayunos: 3,
        crecimiento: CACHORRO,
      }),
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
    assert.equal(tallaDe(CACHORRO), 'Pequeña');
    assert.equal(tallaDe(0.8), 'Mediana');
    assert.equal(tallaDe(1.05), 'Grande');
    assert.equal(tallaDe(TOPE_CRECIMIENTO), 'Grandota');
  });

  it('una mascota de las de antes no empieza de cero', () => {
    const vieja = { ...con({}), crecimiento: undefined, etapa: 2 } as unknown as Mascota;
    assert.ok(crecimientoDe(vieja) > CACHORRO, 'la que ya era mayor sigue siéndolo');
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

describe('la agonía', () => {
  /** A cero de salud y sin nada que la levante. */
  const seca = () => con({ salud: 0, hambre: 0, limpieza: 0, felicidad: 0 });

  it('débil y cayendo no es lo mismo que débil y remontando', () => {
    /* Es lo que separa los dos avisos de la pantalla: a una que ya está
       atendida no se le puede decir que la bañe. */
    assert.equal(empeora(estadoAhora(con({ salud: 20, hambre: 10 }), T0)), true);
    assert.equal(
      empeora(estadoAhora(con({ salud: 20, hambre: 90, limpieza: 90, felicidad: 90 }), T0)),
      false
    );
  });

  it('y estar en los huesos la hunde aunque las tres barras estén llenas', () => {
    const esqueleto = estadoAhora(
      con({ salud: 20, hambre: 90, limpieza: 90, felicidad: 90, peso: 60 }),
      T0
    );
    assert.equal(empeora(esqueleto), true);
  });

  it('por debajo de treinta de salud se le nota desde fuera', () => {
    assert.equal(estadoAhora(con({ salud: 31 }), T0).agonia, false);
    const muriendo = estadoAhora(con({ salud: 29, hambre: 10 }), T0);
    assert.equal(muriendo.agonia, true);
    assert.equal(muriendo.muerta, false);
  });

  it('a cero de salud empieza la cuenta atrás de veinticuatro horas', () => {
    assert.equal(estadoAhora(seca(), T0).horasParaMorir, HORAS_AGONIA);
    assert.equal(estadoAhora(seca(), T0 + 10 * HORA).horasParaMorir, HORAS_AGONIA - 10);
    assert.equal(estadoAhora(seca(), T0 + 23 * HORA).horasParaMorir, 1);
  });

  it('veintitrés horas a cero y sigue viva; veinticuatro y se muere', () => {
    const casi = estadoAhora(seca(), T0 + 23 * HORA);
    assert.equal(casi.muerta, false);
    assert.equal(casi.agonia, true);

    const muerta = estadoAhora(seca(), T0 + 24 * HORA);
    assert.equal(muerta.muerta, true);
    assert.equal(muerta.agonia, false, 'muerta ya no agoniza');
    assert.equal(muerta.horasParaMorir, null);
  });

  it('la cuenta arranca cuando llega a cero, no cuando la dejaste', () => {
    // Con las tres en rojo pierde seis por hora: de 12 a cero, dos horas.
    const m = con({ salud: 12, hambre: 10, limpieza: 10, felicidad: 10 });
    assert.equal(estadoAhora(m, T0 + 2 * HORA).salud, 0);
    assert.equal(estadoAhora(m, T0 + 25 * HORA).muerta, false, 'aún le queda una hora');
    assert.equal(estadoAhora(m, T0 + 26 * HORA).muerta, true);
  });

  it('el cadáver se queda como estaba al morirse, no sigue envejeciendo', () => {
    const alMorir = estadoAhora(seca(), T0 + 24 * HORA);
    const mucho = estadoAhora(seca(), T0 + 300 * HORA);
    assert.equal(mucho.muerta, true);
    assert.equal(mucho.peso, alMorir.peso, 'un cadáver no adelgaza');
  });

  it('una vez muerta no se la puede cuidar', () => {
    const muerta = seca();
    const tarde = T0 + 48 * HORA;
    for (const accion of ['alimentar', 'banar', 'jugar', 'acariciar'] as const) {
      assert.equal(hacer(muerta, accion, tarde, HOY), muerta, accion);
      assert.equal(hacerAjena(muerta, accion, tarde, HOY, 'lucia'), muerta, `visita ${accion}`);
    }
  });

  it('rescatarla justo antes la salva', () => {
    const muriendo = seca();
    const aTiempo = hacer(muriendo, 'alimentar', T0 + 23 * HORA, HOY);
    assert.notEqual(aTiempo, muriendo);
    assert.equal(estadoAhora(aTiempo, T0 + 23 * HORA).muerta, false);
  });

  it('y una visita de otro también, que para eso se ve en el parque', () => {
    const muriendo = seca();
    const salvada = hacerAjena(muriendo, 'alimentar', T0 + 20 * HORA, HOY, 'lucia');
    assert.notEqual(salvada, muriendo);
    assert.equal(estadoAhora(salvada, T0 + 20 * HORA).muerta, false);
  });
});

describe('morirse de hambre', () => {
  /** Mascota con los días apuntados que se le digan, desde `cerrado`. */
  function conDias(comido: Record<string, number>, cerrado: string): Mascota {
    return con({ desde: '2026-08-01', cerrado, comido, salud: 100 });
  }

  it('dos días cerrados sin probar bocado la matan', () => {
    const m = cerrarDias(conDias({}, '2026-08-12'), HOY);
    assert.equal(m.ayunosTotales, AYUNOS_MORTALES);
    assert.equal(estaMuerta(m, T0, HOY), true);
  });

  it('un solo día en blanco, no', () => {
    const m = cerrarDias(conDias({ '2026-08-13': 2 }, '2026-08-12'), HOY);
    assert.equal(m.ayunosTotales, 1);
    assert.equal(estaMuerta(m, T0, HOY), false);
  });

  it('un bocado, aunque sea poco, rompe el ayuno', () => {
    // Tres días: uno en blanco, uno con una galleta, otro en blanco.
    const m = cerrarDias(
      conDias({ '2026-08-13': 1 }, '2026-08-11'),
      HOY
    );
    assert.equal(m.ayunosTotales, 1, 'el del medio puso la cuenta a cero');
    assert.equal(estaMuerta(m, T0, HOY), false);
    // Pero sí tiene ayunos: comer poco enferma aunque no mate.
    assert.ok(m.ayunos >= 2);
  });

  it('se la ve muerta aunque su dueño no haya abierto la app', () => {
    // Sin cerrar nada: los días pendientes se cuentan igual.
    const sinAbrir = conDias({}, '2026-08-12');
    assert.equal(sinAbrir.cerrado, '2026-08-12', 'lleva días sin cerrar');
    assert.equal(sinAbrir.ayunosTotales, 0, 'y sin nada apuntado todavía');
    assert.equal(ayunosTotalesAhora(sinAbrir, HOY), AYUNOS_MORTALES);
    assert.equal(estaMuerta(sinAbrir, T0, HOY), true);
  });

  it('el cierre se para el día que se muere', () => {
    const m = cerrarDias(conDias({}, '2026-08-01'), HOY);
    assert.equal(m.cerrado, '2026-08-03', 'no sigue cerrando días de un cadáver');
  });

  it('y muerta de hambre tampoco se la puede cuidar', () => {
    const m = cerrarDias(conDias({}, '2026-08-12'), HOY);
    assert.equal(hacer(m, 'alimentar', T0, HOY), m);
  });

  it('lo que comió de más ayer no la salva de no comer hoy', () => {
    const m = cerrarDias(conDias({ '2026-08-11': 10 }, '2026-08-10'), HOY);
    assert.equal(estaMuerta(m, T0, HOY), true);
  });
});

describe('resucitar y volver a empezar', () => {
  const AYER = '2026-08-14';
  /** Una muerta de hambre, con todo lo que había llegado a tener. */
  const COLORES_VIEJOS = { principal: '#112233', secundario: '#445566', ojos: '#778899' };
  const COLORES_NUEVOS = { principal: '#AABBCC', secundario: '#DDEEFF', ojos: '#123456' };

  function difunta(): Mascota {
    return con({
      desde: '2026-06-01',
      cerrado: '2026-08-12',
      comido: {},
      comprado: { '2026-08-10': 4 },
      gastado: 30,
      crecimiento: TOPE_CRECIMIENTO,
      etapa: 3,
      racha: 40,
      peso: 130,
      colores: COLORES_VIEJOS,
      coloresV: 2,
      desbloqueados: ['gafas_sol', 'corona', 'panuelo_rojo', 'alas_angel'] as Mascota['desbloqueados'],
      accesorios: {
        ojos: 'gafas_sol',
        cabeza: 'corona',
        cuello: 'panuelo_rojo',
        espalda: 'alas_angel',
      } as Mascota['accesorios'],
    });
  }

  it('la muerta de la que partimos está muerta de verdad', () => {
    assert.equal(estaMuerta(cerrarDias(difunta(), HOY), T0, HOY), true);
  });

  it('resucitar conserva quién era y borra lo que había logrado', () => {
    const antes = difunta();
    const viva = resucitar(antes, T0, HOY);
    assert.equal(viva.especie, antes.especie);
    assert.equal(viva.nombre, antes.nombre);
    assert.equal(viva.adoptada, antes.adoptada, 'sigue siendo la misma');
    assert.deepEqual(viva.colores, COLORES_VIEJOS, 'conserva sus colores');
    assert.equal(viva.coloresV, 2);

    assert.equal(viva.crecimiento, CACHORRO);
    assert.equal(viva.etapa, 0);
    assert.equal(viva.racha, 1);
    assert.equal(viva.ayunos, 0);
    assert.equal(viva.ayunosTotales, 0);
    assert.equal(viva.peso, PESO_NORMAL);
    assert.equal(viva.salud, 100);
    assert.equal(viva.medida, T0);
    assert.equal(viva.cerrado, AYER);
    assert.deepEqual(viva.desbloqueados, [], 'pierde el armario entero');
    assert.deepEqual(viva.accesorios, {});
    assert.equal(estaMuerta(viva, T0, HOY), false);
  });

  it('y cuesta quince puntos, apuntados como gasto de tienda', () => {
    const antes = difunta();
    const viva = resucitar(antes, T0, HOY);
    assert.equal(viva.gastado, antes.gastado + COSTE_RESUCITAR);
    assert.equal(compradoEl(viva, HOY), COSTE_RESUCITAR);
    assert.equal(comioEl(viva, HOY), 0, 'no es comida: no cuenta para el cierre');
  });

  it('re-adoptar cambia de bicho, colores y cuesta diez', () => {
    const antes = difunta();
    const otra = readoptar(antes, 'rana', 'Croac', T0, HOY, COLORES_NUEVOS);
    assert.equal(otra.especie, 'rana');
    assert.equal(otra.nombre, 'Croac');
    assert.equal(otra.adoptada, T0, 'es otra, y empieza hoy');
    assert.deepEqual(otra.colores, COLORES_NUEVOS);
    assert.equal(otra.coloresV, 2);
    assert.equal(otra.crecimiento, CACHORRO);
    assert.equal(otra.etapa, 0);
    assert.deepEqual(otra.desbloqueados, []);
    assert.deepEqual(otra.accesorios, {});
    assert.equal(otra.gastado, antes.gastado + COSTE_READOPTAR);
    assert.equal(compradoEl(otra, HOY), COSTE_READOPTAR);
  });

  it('las dos dejan `desde` quieto, que de ahí cuelga la despensa', () => {
    const antes = difunta();
    assert.equal(resucitar(antes, T0, HOY).desde, antes.desde);
    assert.equal(readoptar(antes, 'rana', 'Croac', T0, HOY).desde, antes.desde);
  });

  it('el nombre nuevo se recorta como en cualquier adopción', () => {
    const otra = readoptar(difunta(), 'gatito', '  Un nombre larguísimo  ', T0, HOY);
    assert.equal(otra.nombre.length <= LARGO_NOMBRE, true);
    assert.equal(otra.nombre, 'Un nombre la');
  });

  it('sin puntos no se puede, y se dice cuántos faltan', () => {
    assert.equal(impedimentoParaRevivir(COSTE_RESUCITAR, 20), null);
    assert.equal(impedimentoParaRevivir(COSTE_RESUCITAR, 25), null);
    assert.equal(impedimentoParaRevivir(COSTE_RESUCITAR, 19), 'Te falta 1 punto.');
    assert.equal(impedimentoParaRevivir(COSTE_RESUCITAR, 3), 'Te faltan 17 puntos.');
    assert.equal(impedimentoParaRevivir(COSTE_READOPTAR, 50), null);
    assert.equal(impedimentoParaRevivir(COSTE_READOPTAR, 0), 'Te faltan 50 puntos.');
  });

  it('cambiarla por otra tras la muerte es lo más caro que hay', () => {
    /* La vía barata para estrenar bicho es jubilar a una adulta, que es
       gratis. Dejarla morir para cambiarla no puede salir mejor que eso, ni
       mejor que resucitar a la que tenías. */
    assert.ok(COSTE_READOPTAR > COSTE_RESUCITAR);
  });
});

describe('los pelotazos y la flacura', () => {
  /** La de otro, tras tantos pelotazos de visita. */
  const apaleada = (cobros: number) =>
    hacerAjena(nueva(), 'jugar', T0, HOY, 'bea', { cobros });

  it('jugar con la de otro se le apunta en la cuenta', () => {
    assert.equal(pelotazosDe(apaleada(4)), 4);
  });

  it('jugar con la tuya no: la pelota con tu dueña es jugar', () => {
    const mia = hacer(nueva(), 'jugar', T0, HOY, { cobros: 6 });
    assert.equal(pelotazosDe(mia), 0);
  });

  it('pasados los diez se queda flaca', () => {
    assert.equal(estaFlaca(apaleada(PELOTAZOS_PARA_FLACA - 1)), false);
    assert.equal(estaFlaca(apaleada(PELOTAZOS_PARA_FLACA)), true);
  });

  it('y no se acumulan sin fin: hay tope', () => {
    let bicho = nueva();
    for (let n = 0; n < 20; n += 1) {
      bicho = hacerAjena(bicho, 'jugar', T0, HOY, 'bea', { cobros: 5 });
    }
    assert.equal(pelotazosDe(bicho), TOPE_PELOTAZOS);
  });

  it('cada bocado de su dueña le quita unos cuantos', () => {
    const flaca = con({ pelotazos: PELOTAZOS_PARA_FLACA });
    const tras = hacer(flaca, 'alimentar', T0, HOY, { alimento: 'galleta' });
    assert.equal(pelotazosDe(tras), PELOTAZOS_PARA_FLACA - PELOTAZOS_POR_BOCADO);
  });

  it('y los bocados que faltan se pueden decir en números', () => {
    assert.equal(bocadosParaQuitarla(con({ pelotazos: PELOTAZOS_PARA_FLACA - 1 })), 0);
    assert.equal(bocadosParaQuitarla(con({ pelotazos: PELOTAZOS_PARA_FLACA })), 1);
    assert.equal(
      bocadosParaQuitarla(con({ pelotazos: PELOTAZOS_PARA_FLACA + PELOTAZOS_POR_BOCADO })),
      2
    );
  });

  it('bañarla o mimarla no la adelgaza: sólo la pelota', () => {
    assert.equal(pelotazosDe(hacerAjena(nueva(), 'banar', T0, HOY, 'bea')), 0);
    assert.equal(pelotazosDe(hacerAjena(nueva(), 'acariciar', T0, HOY, 'bea')), 0);
  });

  it('flaca, el hambre se le vacía en la mitad de tiempo', () => {
    const llena = { hambre: 100, limpieza: 100, felicidad: 100 };
    const sana = estadoAhora(con(llena), T0 + 12 * HORA);
    const flaca = estadoAhora(con({ ...llena, pelotazos: TOPE_PELOTAZOS }), T0 + 12 * HORA);
    // Doce horas: la sana ha gastado media barra y la flaca, la entera.
    assert.equal(Math.round(sana.hambre), 50);
    assert.equal(Math.round(flaca.hambre), 0);
    assert.equal(flaca.flaca, true);
    assert.equal(sana.flaca, false);
  });

  it('y la salud se le cae al doble mientras le quede margen', () => {
    const descuidada = { salud: 100, hambre: 0, limpieza: 0, felicidad: 0 };
    const sana = estadoAhora(con(descuidada), T0 + 4 * HORA);
    const flaca = estadoAhora(con({ ...descuidada, pelotazos: TOPE_PELOTAZOS }), T0 + 4 * HORA);
    assert.ok(flaca.salud < sana.salud);
    assert.equal(
      Math.round(100 - flaca.salud),
      Math.round((100 - sana.salud) * RITMO_FLACA)
    );
  });

  it('pero lo que sube no se dobla: estar flaca no es curarse antes', () => {
    const tocada = { salud: 40, hambre: 100, limpieza: 100, felicidad: 100 };
    const sana = estadoAhora(con(tocada), T0 + 5 * HORA);
    const flaca = estadoAhora(con({ ...tocada, pelotazos: TOPE_PELOTAZOS }), T0 + 5 * HORA);
    assert.equal(Math.round(flaca.salud), Math.round(sana.salud));
  });

  it('la flacura no mata: del suelo para abajo el reloj es el de siempre', () => {
    /*
      Lo que hay que comprobar no es que no se muera nunca —el abandono sigue
      matando—, es que el tramo final lo recorre al ritmo normal. Con las tres
      barras en rojo, la flaca llega al suelo al doble de prisa y de ahí a cero
      tarda exactamente lo mismo que la sana.
     */
    const descuidada = { salud: 100, hambre: 0, limpieza: 0, felicidad: 0 };
    const sinFlacura = con(descuidada);
    const conFlacura = con({ ...descuidada, pelotazos: TOPE_PELOTAZOS });

    /** Horas que tarda en quedarse seca, al cuarto de hora. */
    const hastaCero = (bicho: Mascota) => {
      for (let n = 1; n <= 4 * 48; n += 1) {
        if (estadoAhora(bicho, T0 + (n * HORA) / 4).salud <= 0) return n / 4;
      }
      return Infinity;
    };

    const sana = hastaCero(sinFlacura);
    const flaca = hastaCero(conFlacura);
    // El tramo de arriba, al doble; el de abajo —del suelo a cero— igual.
    const arribaSana = sana - SUELO_FLACURA / (100 / sana);
    assert.ok(flaca < sana, 'la flacura tiene que apretar');
    assert.ok(flaca > sana - arribaSana / 2 - 0.5, 'pero no hasta la puntilla');
  });
});

describe('la manzana envenenada', () => {
  /** La de otro, recién envenenada. */
  const conVeneno = () => hacerAjena(nueva(), 'envenenar', T0, HOY, 'bea');

  it('cuesta ocho puntos y sólo vale para la de otro', () => {
    assert.equal(costeDe('envenenar'), COSTE_VENENO);
    assert.equal(soloParaAjenas('envenenar'), true);
    assert.equal(soloParaAjenas('alimentar'), false);
  });

  it('a la tuya no se la puedes dar, aunque lo intentes', () => {
    const mia = nueva();
    assert.equal(hacer(mia, 'envenenar', T0, HOY), mia);
  });

  it('le deja el veneno en el cuerpo veinticuatro horas', () => {
    const bicho = conVeneno();
    assert.equal(estaEnvenenada(bicho, T0), true);
    assert.equal(horasDeVeneno(bicho, T0), VENENO_HORAS);
    assert.equal(estaEnvenenada(bicho, T0 + (VENENO_HORAS - 1) * HORA), true);
    assert.equal(estaEnvenenada(bicho, T0 + VENENO_HORAS * HORA), false);
    assert.equal(horasDeVeneno(bicho, T0 + VENENO_HORAS * HORA), 0);
  });

  it('y no la llena ni la alegra: no es comida', () => {
    const antes = estadoAhora(nueva(), T0);
    const despues = estadoAhora(conVeneno(), T0);
    assert.equal(Math.round(despues.hambre), Math.round(antes.hambre));
    assert.equal(Math.round(despues.felicidad), Math.round(antes.felicidad));
  });

  it('le pega una bajada cada hora de la franja de día', () => {
    /* Bien cuidada: sin el veneno no perdería un punto de salud. T0 son las
       once de la mañana en España, así que las bajadas caen a las doce, a la
       una, a las dos... Con cuatro depósitos repartidos, la cuarta la seca. */
    const bicho = {
      ...conVeneno(),
      hambre: 100,
      limpieza: 100,
      felicidad: 100,
      salud: 100,
    };
    /* Justo antes y justo después de cada hora en punto. Se mira el escalón
       y no el nivel porque entre bajada y bajada, con las barras llenas, la
       salud va subiendo sola. */
    const escalon = (h: number) =>
      estadoAhora(bicho, T0 + (h - 0.01) * HORA).salud -
      estadoAhora(bicho, T0 + (h + 0.01) * HORA).salud;
    assert.equal(Math.round(escalon(1)), Math.round(VENENO_DANO));
    assert.equal(Math.round(escalon(2)), Math.round(VENENO_DANO));
    assert.equal(Math.round(escalon(3)), Math.round(VENENO_DANO));
    // Y a la cuarta se queda seca. Que muera está en la prueba de los cuatro
    // depósitos: aquí lo que importa es que para la cuarta hora ya no le
    // queda salud que quitarle.
    assert.ok(estadoAhora(bicho, T0 + 4.01 * HORA).salud < 1);
  });

  it('y de noche la deja en paz', () => {
    // Envenenada a las once de la noche en España: hasta las ocho de la
    // mañana duerme con ello dentro y no pierde un punto.
    const anochecido = Date.UTC(2026, 7, 15, 21, 0, 0);
    const bicho = con({
      veneno: anochecido,
      medida: anochecido,
      hambre: 100,
      limpieza: 100,
      felicidad: 100,
      salud: 100,
    });
    const escalon = (h: number) =>
      estadoAhora(bicho, anochecido + (h - 0.01) * HORA).salud -
      estadoAhora(bicho, anochecido + (h + 0.01) * HORA).salud;
    // Las siete de la mañana: ocho horas con veneno dentro y la salud intacta.
    assert.equal(Math.round(estadoAhora(bicho, anochecido + 8 * HORA).salud), 100);
    // En mitad de la noche, a las cuatro, ni un escalón.
    assert.equal(Math.round(escalon(5)), 0);
    // Y a las ocho en punto, el primero del día.
    assert.equal(Math.round(escalon(9)), Math.round(VENENO_DANO));
  });

  it('cuatro depósitos de salud repartidos: esto mata', () => {
    assert.equal(VENENO_GOLPES * VENENO_DANO, VENENO_TOTAL);
    assert.equal(VENENO_TOTAL, 400);
    const bicho = {
      ...conVeneno(),
      hambre: 100,
      limpieza: 100,
      felicidad: 100,
      salud: 100,
    };
    // Ni bien cuidada ni nada: cuatro bajadas la secan y dos horas después
    // se acabó. Lo único que hay para pelearlo son las comidas del día.
    assert.equal(estadoAhora(bicho, T0 + VENENO_HORAS * HORA).muerta, true);
  });

  it('una manzana la levanta aunque todavía no esté enferma', () => {
    /*
      La primera bajada la deja por encima de setenta, que no es «enferma»,
      y si hubiera que esperar a bajar de cuarenta y cinco no habría forma de
      responder a tiempo.
     */
    const sana = estadoAhora(con({ veneno: T0, salud: 80 }), T0 + HORA);
    assert.equal(sana.enferma, false);
    assert.equal(sana.envenenada, true);
    assert.equal(laCura(sana, 'alimentar', { alimento: 'manzana' }), true);
    assert.equal(laCura(sana, 'alimentar', { alimento: 'tarta' }), false);
  });

  it('contra el veneno la manzana levanta cuatro veces lo normal', () => {
    // Envenenada: ochenta. Es lo que hace que cinco manzanas repartidas por
    // el día compensen los cuatrocientos que se lleva.
    const tocada = con({ veneno: T0, hambre: 100, limpieza: 100, felicidad: 100, salud: 10 });
    const tras = hacer(tocada, 'alimentar', T0 + 0.5 * HORA, HOY, { alimento: 'manzana' });
    // Con un punto de holgura: con las barras llenas la salud sube algo sola
    // en la media hora que pasa entre una medida y otra.
    assert.ok(Math.abs(tras.salud - (10 + SALUD_POR_MANZANA_CON_VENENO)) < 1.5);
    assert.equal(SALUD_POR_MANZANA_CON_VENENO, 80);
    // Y cinco de ésas pueden con lo que reparte el veneno.
    assert.ok(5 * SALUD_POR_MANZANA_CON_VENENO >= VENENO_TOTAL);

    // Sin veneno, la de siempre: veinte.
    const enferma = con({ hambre: 100, limpieza: 100, felicidad: 100, salud: 10 });
    const curada = hacer(enferma, 'alimentar', T0 + 0.5 * HORA, HOY, { alimento: 'manzana' });
    assert.ok(Math.abs(curada.salud - (10 + SALUD_POR_MANZANA)) < 1.5);
  });

  it('y si no, con la salud a cero le quedan dos horas y no un día', () => {
    const seca = con({ veneno: T0, salud: 0, hambre: 0, limpieza: 0, felicidad: 0 });
    assert.equal(estadoAhora(seca, T0).horasParaMorir, HORAS_AGONIA_VENENO);
    const casi = estadoAhora(seca, T0 + (HORAS_AGONIA_VENENO - 0.5) * HORA);
    assert.equal(casi.muerta, false);
    assert.equal(estadoAhora(seca, T0 + HORAS_AGONIA_VENENO * HORA).muerta, true);
    // Sin veneno, esas mismas dos horas no la matan ni de lejos.
    const sinVeneno = con({ salud: 0, hambre: 0, limpieza: 0, felicidad: 0 });
    assert.equal(estadoAhora(sinVeneno, T0 + HORAS_AGONIA_VENENO * HORA).muerta, false);
  });

  it('dos frascos no son dos venenos: el que ya tiene dentro manda', () => {
    const bicho = conVeneno();
    assert.equal(hacerAjena(bicho, 'envenenar', T0 + HORA, HOY, 'bea'), bicho);
  });

  it('pero cuando se le pasa se la puede volver a envenenar', () => {
    // Medida al día siguiente y con las barras repuestas: una que ha
    // sobrevivido al primer frasco y se ha quedado sin veneno dentro.
    const bicho = con({
      veneno: T0,
      medida: T0 + 24 * HORA,
      hambre: 100,
      limpieza: 100,
      felicidad: 100,
      salud: 100,
    });
    const otraVez = hacerAjena(bicho, 'envenenar', T0 + 25 * HORA, HOY, 'bea');
    assert.equal(otraVez.veneno, T0 + 25 * HORA);
  });

  it('y una vida nueva no nace envenenada ni apaleada', () => {
    const muerta = con({
      veneno: T0,
      pelotazos: TOPE_PELOTAZOS,
      salud: 0,
      hambre: 0,
      limpieza: 0,
      felicidad: 0,
    });
    const otra = resucitar(muerta, T0 + 48 * HORA, HOY);
    assert.equal(estaEnvenenada(otra, T0 + 48 * HORA), false);
    assert.equal(pelotazosDe(otra), 0);
  });
});

describe('con la tuya muerta no se toca la de nadie', () => {
  it('sin mascota en la liga, no hay nada que hacer en el parque', () => {
    assert.ok(sinMascotaViva(null, T0, HOY));
  });

  it('con la tuya muerta, tampoco', () => {
    const cadaver = con({ salud: 0, hambre: 0, limpieza: 0, felicidad: 0 });
    const cuando = T0 + (HORAS_AGONIA + 1) * HORA;
    assert.equal(estaMuerta(cadaver, cuando, HOY), true);
    assert.ok(sinMascotaViva(cadaver, cuando, HOY));
  });

  it('y con la tuya en pie, adelante', () => {
    assert.equal(sinMascotaViva(nueva(), T0, HOY), null);
  });
});
