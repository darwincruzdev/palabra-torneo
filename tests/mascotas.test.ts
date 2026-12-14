import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AVATAR_POR_DEFECTO } from '../src/game/avatares';
import {
  adoptar,
  animo,
  COSTE_RACION,
  comidaGanada,
  escalaDeEtapa,
  estadoAhora,
  etapaPorRacha,
  hacer,
  impedimento,
  type Mascota,
  PESO_NORMAL,
  rachaAhora,
  reluce,
  saldo,
  suciedad,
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
  it('insistir con la comida cuando ya está llena la engorda', () => {
    let m = nueva();
    for (let i = 0; i < 5; i += 1) m = hacer(m, 'alimentar', T0, HOY);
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

describe('la evolución por días seguidos', () => {
  it('las etapas caen en 7, 30 y 100', () => {
    assert.equal(etapaPorRacha(0), 0);
    assert.equal(etapaPorRacha(6), 0);
    assert.equal(etapaPorRacha(7), 1);
    assert.equal(etapaPorRacha(29), 1);
    assert.equal(etapaPorRacha(30), 2);
    assert.equal(etapaPorRacha(99), 2);
    assert.equal(etapaPorRacha(100), 3);
  });

  it('cada etapa la hace más grande', () => {
    assert.ok(escalaDeEtapa(1) > escalaDeEtapa(0));
    assert.ok(escalaDeEtapa(2) > escalaDeEtapa(1));
    assert.ok(escalaDeEtapa(3) > escalaDeEtapa(2));
  });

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
    assert.equal(m.etapa, 1);

    const rota = hacer(con({ ultimoDia: '2026-08-01', racha: 40 }), 'jugar', T0, HOY);
    assert.equal(rota.racha, 1);
  });

  it('perder la racha no la encoge: la etapa alcanzada no baja', () => {
    const vieja = con({ ultimoDia: '2026-01-01', racha: 120, etapa: 3 });
    const m = hacer(vieja, 'jugar', T0, HOY);
    assert.equal(m.racha, 1);
    assert.equal(m.etapa, 3);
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
    assert.equal(comidaGanada(dias, 'darwin'), 11);
  });

  it('las jornadas de otro no cuentan, y las que no jugó tampoco', () => {
    const dias = [dia('2026-08-01', 7, 'lucia'), { fecha: '2026-08-02', resultados: {} }];
    assert.equal(comidaGanada(dias, 'darwin'), 0);
  });

  it('un día en negativo no le quita la comida al animal', () => {
    const dias = [dia('2026-08-01', 5), dia('2026-08-02', -1)];
    assert.equal(comidaGanada(dias, 'darwin'), 5);
  });

  it('el saldo es lo ganado menos lo gastado, y nunca negativo', () => {
    assert.equal(saldo(20, con({ gastado: 6 })), 14);
    assert.equal(saldo(20, con({ gastado: 50 })), 0);
  });

  it('no se puede gastar más de lo ganado', () => {
    const ganada = COSTE_RACION * 2;
    let m = nueva();
    assert.equal(impedimento('alimentar', saldo(ganada, m)), null);

    m = hacer(m, 'alimentar', T0, HOY);
    m = hacer(m, 'alimentar', T0, HOY);
    assert.equal(saldo(ganada, m), 0);
    assert.ok(impedimento('alimentar', saldo(ganada, m)));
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
    assert.ok(hacer(triste, 'jugar', T0, HOY).felicidad > 30);
    assert.ok(hacer(triste, 'acariciar', T0, HOY).felicidad > 20);

    const hambrienta = con({ hambre: 10 });
    assert.ok(hacer(hambrienta, 'alimentar', T0, HOY).hambre > 50);
  });
});
