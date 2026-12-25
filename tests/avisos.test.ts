import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  avisosDe,
  sinLeer,
  visibles,
  PREFERENCIAS_POR_DEFECTO,
  ZONA_CRITICA,
  type EntradaAvisos,
} from '../src/game/avisos';
import { agendaDe, proximoRecordatorio, HORA_RECORDATORIO } from '../src/game/agenda';
import {
  adoptar,
  estadoAhora,
  SIN_SUERTE,
  PELOTAZOS_PARA_FLACA,
  type Mascota,
} from '../src/game/mascotas';
import type { VisitaGuardada } from '../src/game/visitas';

const HOY = '2026-08-15';
const T0 = Date.UTC(2026, 7, 15, 9, 0, 0);
const HORA = 3600_000;
const DIA_CERO = Date.parse(`${HOY}T00:00:00Z`);

function mascota(cambios: Partial<Mascota> = {}): Mascota {
  return { ...adoptar('panda', 'Tomate', T0, HOY), ...cambios };
}

function visita(que: VisitaGuardada['que'], quien: string, cuando: number): VisitaGuardada {
  return { id: `${quien}-${cuando}`, quien, que, cuando, dia: HOY };
}

/** La liga de la prueba: yo soy `darwin`, y Lucía anda suelta. */
function entrada(cambios: Partial<EntradaAvisos> = {}): EntradaAvisos {
  const mascotas: Record<string, Mascota> = {
    darwin: mascota(),
    lucia: mascota({ nombre: 'Pelusa' }),
    ...(cambios.mascotas ?? {}),
  };
  const base: EntradaAvisos = {
    torneoId: 'familia',
    uid: 'darwin',
    mascotas,
    nombres: { darwin: 'Darwin', lucia: 'Lucía' },
    visitas: [],
    estadoDe: (quien) => {
      const suya = mascotas[quien];
      return suya ? estadoAhora(suya, cambios.ahora ?? T0, SIN_SUERTE) : null;
    },
    jugadaHoy: true,
    hoy: HOY,
    ahora: T0,
  };
  return { ...base, ...cambios, mascotas };
}

describe('la campana sale de lo que ya está cargado', () => {
  it('con todo en orden no dice nada', () => {
    assert.deepEqual(avisosDe(entrada(), 'La familia'), []);
  });

  it('cuenta quién le ha dado la manzana envenenada', () => {
    const avisos = avisosDe(
      entrada({ visitas: [visita('envenenar', 'lucia', T0 - HORA)] }),
      'La familia'
    );
    const suyo = avisos.find((a) => a.id.startsWith('ataque:veneno'));
    assert.ok(suyo);
    assert.match(suyo.titulo, /Lucía/);
    assert.match(suyo.titulo, /manzana envenenada/);
    assert.deepEqual(suyo.destino, { a: 'mia' });
  });

  it('junta los pelotazos de cada uno en una sola línea', () => {
    const avisos = avisosDe(
      entrada({
        visitas: [
          visita('jugar', 'lucia', T0 - 3 * HORA),
          visita('jugar', 'lucia', T0 - 2 * HORA),
          visita('jugar', 'lucia', T0 - HORA),
        ],
      }),
      'La familia'
    );
    const pelotas = avisos.filter((a) => a.id.startsWith('ataque:pelota'));
    assert.equal(pelotas.length, 1);
    assert.match(pelotas[0].titulo, /3 veces/);
    // La hora es la del último, que es lo que la pone arriba del todo.
    assert.equal(pelotas[0].cuando, T0 - HORA);
  });

  it('avisa de la flacura cuando los pelotazos pasan de la cuenta', () => {
    const avisos = avisosDe(
      entrada({ mascotas: { darwin: mascota({ pelotazos: PELOTAZOS_PARA_FLACA }) } }),
      'La familia'
    );
    const flaca = avisos.find((a) => a.id.startsWith('ataque:flaca'));
    assert.ok(flaca);
    assert.match(flaca.titulo, /flaca/);
    assert.equal(flaca.urgente, true);
  });

  it('lo mío no lo cuenta como ataque de otro', () => {
    const avisos = avisosDe(
      entrada({ visitas: [visita('jugar', 'darwin', T0 - HORA)] }),
      'La familia'
    );
    assert.equal(avisos.filter((a) => a.tipo === 'ataque').length, 0);
  });
});

describe('la mascota enferma de la liga se avisa a todos', () => {
  it('la de otro sale con su dueña y lleva a visitarla', () => {
    const avisos = avisosDe(
      entrada({ mascotas: { lucia: mascota({ nombre: 'Pelusa', veneno: T0 - HORA }) } }),
      'La familia'
    );
    const suyo = avisos.find((a) => a.id.startsWith('enfermas:veneno:lucia'));
    assert.ok(suyo);
    assert.match(suyo.titulo, /Pelusa, de Lucía/);
    assert.deepEqual(suyo.destino, { a: 'visitar', duenyo: 'lucia' });
  });

  it('la mía sale sin «de quién» y lleva a la mía', () => {
    const avisos = avisosDe(
      entrada({ mascotas: { darwin: mascota({ veneno: T0 - HORA }) } }),
      'La familia'
    );
    const suyo = avisos.find((a) => a.id.startsWith('enfermas:veneno:darwin'));
    assert.ok(suyo);
    assert.equal(suyo.titulo, 'Tomate está envenenada');
    assert.deepEqual(suyo.destino, { a: 'mia' });
  });

  it('de una muerta no se avisa: ya no hay nada que hacer', () => {
    const avisos = avisosDe(
      entrada({
        mascotas: { lucia: mascota({ nombre: 'Pelusa', salud: 0, medida: T0 - 60 * HORA }) },
        ahora: T0,
      }),
      'La familia'
    );
    assert.equal(avisos.filter((a) => a.id.includes('lucia')).length, 0);
  });

  it('la que está a cero de salud sale como que se muere', () => {
    const enferma = mascota({
      nombre: 'Pelusa',
      salud: 0,
      hambre: 0,
      limpieza: 0,
      felicidad: 0,
    });
    const avisos = avisosDe(
      entrada({ mascotas: { lucia: enferma } }),
      'La familia'
    );
    const suyo = avisos.find((a) => a.id.startsWith('enfermas:agonia:lucia'));
    assert.ok(suyo);
    assert.equal(suyo.urgente, true);
  });
});

describe('el peligro de la mía', () => {
  it('avisa del hambre en zona crítica', () => {
    const avisos = avisosDe(
      entrada({ mascotas: { darwin: mascota({ hambre: ZONA_CRITICA - 5 }) } }),
      'La familia'
    );
    const suyo = avisos.find((a) => a.tipo === 'peligro' && a.id.includes('hambre'));
    assert.ok(suyo);
    assert.match(suyo.titulo, /Tomate/);
  });

  it('con la barra llena no avisa', () => {
    const avisos = avisosDe(entrada(), 'La familia');
    assert.equal(avisos.filter((a) => a.tipo === 'peligro').length, 0);
  });

  it('envenenada no repite el aviso de salud: ya lo dice el del veneno', () => {
    const avisos = avisosDe(
      entrada({ mascotas: { darwin: mascota({ veneno: T0 - HORA, salud: 10 }) } }),
      'La familia'
    );
    assert.equal(avisos.filter((a) => a.id.includes('peligro:salud')).length, 0);
    assert.ok(avisos.some((a) => a.id.startsWith('enfermas:veneno:darwin')));
  });
});

describe('el recordatorio de la palabra', () => {
  it('sale si no se ha jugado, y lleva a jugar', () => {
    const avisos = avisosDe(entrada({ jugadaHoy: false }), 'La familia');
    const suyo = avisos.find((a) => a.tipo === 'diaria');
    assert.ok(suyo);
    assert.equal(suyo.detalle, 'La familia');
    assert.deepEqual(suyo.destino, { a: 'jugar' });
  });

  it('jugada la de hoy, desaparece', () => {
    const avisos = avisosDe(entrada({ jugadaHoy: true }), 'La familia');
    assert.equal(avisos.filter((a) => a.tipo === 'diaria').length, 0);
  });
});

describe('lo leído y lo que se quiere ver', () => {
  it('lo anclado al día se calla una vez leído, y vuelve mañana', () => {
    const avisos = avisosDe(entrada({ jugadaHoy: false }), 'La familia');
    assert.equal(sinLeer(avisos, 0, PREFERENCIAS_POR_DEFECTO).length, avisos.length);
    // Marcar como leído guarda la hora de ahora, posterior al ancla del día.
    assert.equal(sinLeer(avisos, T0, PREFERENCIAS_POR_DEFECTO).length, 0);
    // Y el de mañana lleva otro ancla, así que vuelve a saltar.
    const manana = avisosDe(
      entrada({ jugadaHoy: false, hoy: '2026-08-16', ahora: T0 + 24 * HORA }),
      'La familia'
    );
    assert.equal(sinLeer(manana, T0, PREFERENCIAS_POR_DEFECTO).length, manana.length);
  });

  it('un ataque nuevo salta aunque se acabe de marcar lo de antes', () => {
    const avisos = avisosDe(
      entrada({ visitas: [visita('envenenar', 'lucia', T0 + HORA)] }),
      'La familia'
    );
    assert.equal(sinLeer(avisos, T0, PREFERENCIAS_POR_DEFECTO).length, 1);
  });

  it('el interruptor apagado quita ese tipo de la lista y de la cuenta', () => {
    const avisos = avisosDe(
      entrada({ jugadaHoy: false, visitas: [visita('envenenar', 'lucia', T0)] }),
      'La familia'
    );
    const sinDiaria = { ...PREFERENCIAS_POR_DEFECTO, diaria: false };
    assert.equal(visibles(avisos, sinDiaria).filter((a) => a.tipo === 'diaria').length, 0);
    assert.ok(visibles(avisos, sinDiaria).some((a) => a.tipo === 'ataque'));
    assert.equal(sinLeer(avisos, 0, sinDiaria).length, avisos.length - 1);
  });

  it('el ancla del día es el día, no la hora de mirar', () => {
    const uno = avisosDe(entrada({ jugadaHoy: false }), 'La familia');
    const otro = avisosDe(entrada({ jugadaHoy: false, ahora: T0 + 5 * HORA }), 'La familia');
    assert.equal(uno[0].cuando, DIA_CERO);
    assert.equal(otro[0].cuando, DIA_CERO);
  });
});

describe('lo que se deja programado en el aparato', () => {
  const base = {
    mascota: mascota(),
    suerte: SIN_SUERTE,
    nombreTorneo: 'La familia',
    jugadaHoy: true,
    preferencias: PREFERENCIAS_POR_DEFECTO,
    ahora: T0,
  };

  it('el recordatorio va a las ocho, y mañana si ya pasaron', () => {
    const porLaManana = new Date(2026, 7, 15, 9, 0, 0).getTime();
    const deNoche = new Date(2026, 7, 15, 22, 0, 0).getTime();
    assert.equal(
      new Date(proximoRecordatorio(porLaManana)).getHours(),
      HORA_RECORDATORIO
    );
    assert.equal(new Date(proximoRecordatorio(porLaManana)).getDate(), 15);
    assert.equal(new Date(proximoRecordatorio(deNoche)).getDate(), 16);
  });

  it('jugada la palabra, no se programa el recordatorio', () => {
    assert.equal(agendaDe({ ...base, jugadaHoy: true }).filter((a) => a.id === 'diaria').length, 0);
    assert.equal(
      agendaDe({ ...base, jugadaHoy: false }).filter((a) => a.id === 'diaria').length,
      1
    );
  });

  it('el aviso del hambre se pone para cuando de verdad le entre', () => {
    const puesto = agendaDe(base).find((a) => a.id === 'hambre');
    assert.ok(puesto);
    assert.ok(puesto.cuando > T0, 'no puede ser para antes de ahora');
    // Y en ese momento la barra tiene que estar ya en zona crítica.
    const entonces = estadoAhora(base.mascota, puesto.cuando, SIN_SUERTE);
    assert.ok(entonces.hambre <= ZONA_CRITICA + 1, `hambre ${entonces.hambre}`);
    // Un minuto antes, todavía no.
    const justoAntes = estadoAhora(base.mascota, puesto.cuando - 60_000, SIN_SUERTE);
    assert.ok(justoAntes.hambre >= ZONA_CRITICA - 1);
  });

  it('con el interruptor del peligro apagado no se programa nada de la mascota', () => {
    const agenda = agendaDe({
      ...base,
      preferencias: { ...PREFERENCIAS_POR_DEFECTO, peligro: false },
    });
    assert.equal(agenda.filter((a) => a.id === 'hambre' || a.id === 'salud').length, 0);
  });

  it('el veneno avisa al ponerse y cuando se le pasa', () => {
    const agenda = agendaDe({ ...base, mascota: mascota({ veneno: T0 - HORA }) });
    const ids = agenda.map((a) => a.id);
    assert.ok(ids.includes('veneno'));
    const fin = agenda.find((a) => a.id === 'veneno-fin');
    assert.ok(fin);
    assert.ok(fin.cuando > T0);
  });

  it('nunca se programa nada para el pasado', () => {
    for (const aviso of agendaDe({ ...base, jugadaHoy: false })) {
      assert.ok(aviso.cuando > T0, `${aviso.id} va al pasado`);
    }
  });

  it('sin mascota queda sólo la palabra del día', () => {
    const agenda = agendaDe({ ...base, mascota: null, jugadaHoy: false });
    assert.deepEqual(
      agenda.map((a) => a.id),
      ['diaria']
    );
  });
});
