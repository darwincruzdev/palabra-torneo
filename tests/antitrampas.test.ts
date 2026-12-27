import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { balasContra } from '../src/game/balas';
import { clasificacion, palmares } from '../src/game/clasificacion';
import { fechaJuego, msDeGracia, sumarDias } from '../src/game/fecha';
import { jornadaSana } from '../src/game/jornadas';
import {
  REGLAS_POR_DEFECTO,
  jornadasConBala,
  jornadasConEscudo,
  mismasReglas,
  reglasDelDia,
} from '../src/game/reglas';
import { ahora, ponerEnHora, quitarHora, relojDescuadrado } from '../src/game/reloj';
import { jornadasConUlti } from '../src/game/ulti';
import { avatarInicial } from '../src/game/avatares';
import type { DiaTorneo, ResultadoDia, Torneo } from '../src/tipos';

const TORNEO: Torneo = {
  id: 't1',
  nombre: 'Liga',
  codigo: 'ABC123',
  semilla: 's',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: { ana: { nombre: 'Ana', avatar: avatarInicial('ana') }, bea: { nombre: 'Bea', avatar: avatarInicial('bea') } },
  reglas: { ...REGLAS_POR_DEFECTO },
  fechaInicio: '2026-01-01',
  creado: 0,
};

const hecho = (uid: string, puntos: number): ResultadoDia => ({
  uid,
  nombre: uid,
  avatar: avatarInicial('ana'),
  intentos: 8 - puntos,
  acertada: true,
  puntos,
  patron: '',
});

function dia(fecha: string, puntos: Record<string, number>, resto: Partial<DiaTorneo> = {}) {
  const resultados = Object.fromEntries(
    Object.entries(puntos).map(([uid, p]) => [uid, hecho(uid, p)])
  );
  return { fecha, resultados, ...resto } as DiaTorneo;
}

describe('la hora es la del servidor', () => {
  const deVerdad = Date.now;
  afterEach(() => {
    Date.now = deVerdad;
    quitarHora();
  });

  it('adelantar el reloj del aparato no adelanta la jornada', () => {
    ponerEnHora(Date.parse('2026-12-10T12:00:00Z'));
    Date.now = () => deVerdad() + 86_400_000;
    assert.equal(fechaJuego(), '2026-12-10');
    assert.equal(relojDescuadrado(), true);
  });

  it('y si ya venía mal puesto, se corrige', () => {
    Date.now = () => deVerdad() + 3 * 86_400_000;
    const buena = deVerdad();
    ponerEnHora(buena);
    assert.ok(Math.abs(ahora() - buena) < 1000);
    assert.equal(relojDescuadrado(), false);
  });

  it('sin servidor a quien preguntar, vale la del aparato', () => {
    assert.ok(Math.abs(ahora() - Date.now()) < 1000);
  });
});

describe('el cuarto de hora de medianoche', () => {
  const queda = (cuando: string) => msDeGracia(new Date(cuando)) / 60_000;

  it('empieza a medianoche de Madrid y dura quince minutos', () => {
    assert.equal(queda('2026-12-10T22:59:00Z'), 0);
    assert.equal(queda('2026-12-10T23:00:00Z'), 15);
    assert.equal(queda('2026-12-10T23:10:00Z'), 5);
    assert.equal(queda('2026-12-10T23:15:00Z'), 0);
    assert.equal(queda('2026-07-10T22:05:00Z'), 10);
  });
});

describe('las normas nuevas valen desde su día', () => {
  const SIN_FALTAS = { ...REGLAS_POR_DEFECTO, faltaPorNoJugar: false };

  it('cada jornada con las suyas', () => {
    const liga = {
      ...TORNEO,
      cambiosReglas: {
        '2026-12-20': REGLAS_POR_DEFECTO,
        '2026-12-10': SIN_FALTAS,
      },
    };
    assert.equal(reglasDelDia(liga, '2026-12-09').faltaPorNoJugar, true);
    assert.equal(reglasDelDia(liga, '2026-12-10').faltaPorNoJugar, false);
    assert.equal(reglasDelDia(liga, '2026-12-19').faltaPorNoJugar, false);
    assert.equal(reglasDelDia(liga, '2026-12-20').faltaPorNoJugar, true);
  });

  it('una liga sin cambios, o sin normas, sigue como siempre', () => {
    assert.deepEqual(reglasDelDia(TORNEO, '2026-12-10'), REGLAS_POR_DEFECTO);
    assert.deepEqual(reglasDelDia({}, '2026-12-10'), REGLAS_POR_DEFECTO);
    assert.equal(mismasReglas(REGLAS_POR_DEFECTO, { ...SIN_FALTAS }), false);
  });

  it('quitar las faltas no perdona las que ya había', () => {
    // Ana juega el 1 y falta del 2 al 5; la norma se quita desde el 4.
    const dias = [dia('2026-12-01', { ana: 7 })];
    const puntos = (torneo: Torneo) =>
      clasificacion(torneo, dias, { hoy: '2026-12-06' }).find((f) => f.uid === 'ana')!;
    assert.equal(puntos(TORNEO).faltas, 4);
    const quitada = { ...TORNEO, cambiosReglas: { '2026-12-04': SIN_FALTAS } };
    assert.equal(puntos(quitada).faltas, 2);
  });

  it('ni cambiar el desempate toca un mes ya cerrado', () => {
    const dias = [dia('2026-11-30', { ana: 7, bea: 7 })];
    const aMano = { ...REGLAS_POR_DEFECTO, desempateManual: true };
    const pendiente = (desde: string) =>
      palmares({ ...TORNEO, cambiosReglas: { [desde]: aMano } }, dias, '2026-12-05')[0].pendiente;
    assert.equal(pendiente('2026-12-02'), undefined);
    assert.equal(pendiente('2026-11-30'), true);
  });
});

describe('una jornada estropeada no tumba la app', () => {
  const bala = { palabra: 'zebra', lanzada: '2026-12-09' };

  it('la que no se llama como su fecha no cuenta', () => {
    assert.equal(jornadaSana('otro', dia('2026-12-10', { ana: 7 })), null);
    assert.equal(jornadaSana('2026-12-10', null), null);
    assert.equal(jornadaSana('2026-12-10', { fecha: '2000-01-01' }), null);
  });

  it('una bala o una ulti sin fecha se saltan, y las buenas se quedan', () => {
    const sana = jornadaSana('2026-12-10', {
      fecha: '2026-12-10',
      resultados: { ana: hecho('ana', 7), bea: { puntos: 'mil', intentos: 1 } },
      blueshells: { ana: bala, bea: { palabra: 'zebra' }, caj: 'zebra' },
      ultis: { bea: { palabra: 5, lanzada: '2026-12-09' } },
      protecciones: { ana: true },
    })!;
    assert.deepEqual(Object.keys(sana.resultados), ['ana']);
    assert.deepEqual(sana.blueshells, { ana: bala });
    assert.deepEqual(sana.ultis, {});
    assert.deepEqual(sana.protecciones, { ana: true });
    assert.doesNotThrow(() => balasContra(sana, TORNEO, [sana], 'ana'));
  });

  it('una jornada normal, o vieja, sale tal cual', () => {
    const buena = dia('2026-12-10', { ana: 7 }, { blueshells: { bea: { ...bala, objetivo: 'ana' } } });
    assert.deepEqual(jornadaSana('2026-12-10', buena), buena);
  });
});

describe('lo que ya se había gastado este mes', () => {
  const dias = [
    dia('2026-12-01', {}, { blueshells: { ana: { palabra: 'zebra', lanzada: '2026-11-30' } } }),
    dia('2026-12-05', {}, {
      blueshells: { ana: { palabra: 'zebra', lanzada: '2026-12-04' } },
      ultis: { ana: { palabra: 'zebra', lanzada: '2026-12-04' } },
      protecciones: { ana: true },
    }),
  ];

  it('sale por jornadas, con la del 31 en su mes', () => {
    const de = (f: typeof jornadasConBala, mes: string) => f(dias, '2026-01-01', mes, 'ana');
    assert.deepEqual(de(jornadasConBala, '2026-12'), ['2026-12-05']);
    assert.deepEqual(de(jornadasConBala, '2026-11'), ['2026-12-01']);
    assert.deepEqual(de(jornadasConUlti, '2026-12'), ['2026-12-05']);
    assert.deepEqual(de(jornadasConEscudo, '2026-12'), ['2026-12-05']);
  });
});

describe('la bala del día 31', () => {
  it('se resuelve el 1 con la tabla del mes que cerró', () => {
    const lanzada = sumarDias('2027-01-01', -1);
    const dias = [
      dia('2026-12-30', { ana: 7, bea: 3 }),
      dia('2026-12-31', { ana: 7, bea: 5 }),
      dia('2027-01-01', {}, { blueshells: { bea: { palabra: 'zebra', lanzada } } }),
    ];
    assert.equal(balasContra(dias[2], TORNEO, dias, 'ana').length, 1);
    // Sin las jornadas de diciembre —que es como llegaba— se perdía.
    assert.equal(balasContra(dias[2], TORNEO, [dias[2]], 'ana').length, 0);
  });
});
