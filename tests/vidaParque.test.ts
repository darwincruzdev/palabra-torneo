import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DURACION, vueltas } from '../src/components/ritmos';
import {
  cercaniaDelTramo,
  dentroDeZona,
  entornoDe,
  fueraDeMuertos,
  huecoEnZona,
  lejaniaDe,
  rodear,
} from '../src/game/entornoParque';
import {
  dormir,
  duelo,
  escenaDe,
  aQuienEnvidia,
  guionDe,
  MANIA,
  reaccionDe,
  VOLADOR,
  type Contexto,
  type Paso,
} from '../src/game/guionesParque';
import type { Edad } from '../src/game/edad';
import type { Especie, Estado } from '../src/game/mascotas';
import {
  DURA_ICONO,
  dejarDeCuidar,
  disponible,
  espejoDe,
  juntar,
  latir,
  mundoNuevo,
  muertosDe,
  ponerACuidar,
  poseDe,
  posicionDe,
  saludarla,
  serNuevo,
  TOPE_ICONOS,
  type Efectos,
  type Mundo,
  type Ser,
} from '../src/game/mundoParque';
import {
  ACCIONES,
  CARACTER,
  dadoDe,
  distancia,
  duraLaFase,
  ESTILO,
  pesosDe,
  queHacenJuntas,
  type Accion,
  type Humor,
  type Punto,
  type Suelo,
} from '../src/game/parque';

const ESPECIES = Object.keys(ESTILO) as Especie[];
const SUELO: Suelo = { x0: 46, x1: 330, y0: 150, y1: 500 };
const INICIO = 1_000_000;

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

const NADA: Efectos<Ser> = {
  alMover() {},
  alPlantar() {},
  alBrincar() {},
  alTemblar() {},
  alVolar() {},
};

function mundoCon(
  quienes: { uid?: string; especie: Especie; donde: Punto; humor?: Humor; edad?: Edad; mas?: Partial<Ser> }[],
  semilla = 'pruebas',
  suelo = SUELO
): Mundo<Ser> {
  const m = mundoNuevo<Ser>(semilla, suelo, NADA);
  for (const { uid, especie, donde, humor = 'normal', edad = 'adulta', mas } of quienes) {
    const suUid = uid ?? especie;
    m.seres.set(suUid, {
      ...serNuevo(
        {
          uid: suUid,
          especie,
          hechura: 'normal',
          edad,
          humor,
          estado: estado(humor === 'muerta' ? { muerta: true } : {}),
          destacada: false,
          dado: dadoDe(`${semilla}:${suUid}`),
        },
        donde,
        INICIO
      ),
      ...mas,
    });
  }
  return m;
}

/** Las doce, repartidas. */
function parqueLleno(semilla: string, muertas = 1): Mundo<Ser> {
  const dado = dadoDe(`sitio:${semilla}`);
  const muertos: Punto[] = [];
  const quienes: Parameters<typeof mundoCon>[0] = [];
  const sitio = () =>
    fueraDeMuertos(
      { x: SUELO.x0 + dado() * (SUELO.x1 - SUELO.x0), y: SUELO.y0 + dado() * (SUELO.y1 - SUELO.y0) },
      muertos,
      SUELO
    );
  for (let i = 0; i < muertas; i += 1) {
    const donde = sitio();
    muertos.push(donde);
    quienes.push({ uid: `muerta${i}`, especie: 'panda', donde, humor: 'muerta' });
  }
  for (const especie of ESPECIES) quienes.push({ especie, donde: sitio() });
  return mundoCon(quienes, semilla);
}

/** Deja pasar el tiempo a 60 por segundo y avisa en cada fotograma. */
function pasar(
  m: Mundo<Ser>,
  desde: number,
  ms: number,
  mirar: (ahora: number) => void = () => {}
): number {
  let siguiente = desde;
  let ahora = desde;
  for (; ahora < desde + ms; ahora += 1000 / 60) {
    if (ahora >= siguiente) siguiente = ahora + latir(m, ahora);
    mirar(ahora);
  }
  return ahora;
}

function contexto(cambios: Partial<Contexto> = {}): Contexto {
  return {
    uid: 'yo',
    punto: { x: 180, y: 320 },
    especie: 'perro',
    hechura: 'normal',
    edad: 'adulta',
    humor: 'normal',
    felicidad: 85,
    fase: 'activa',
    dado: dadoDe('contexto'),
    suelo: SUELO,
    entorno: entornoDe(SUELO),
    vecinas: [],
    muertos: [],
    ...cambios,
  };
}

const poses = (pasos: Paso[]) => pasos.flatMap((p) => (p.haz === 'pose' && p.pose ? [p.pose] : []));

describe('los ratos de actividad y de calma', () => {
  const pesos = (fase: 'activa' | 'calma', humor: Humor = 'normal') =>
    pesosDe({
      humor,
      especie: 'perro',
      hechura: 'normal',
      estado: estado(),
      puedeDormir: true,
      destacada: false,
      fase,
    });

  it('en calma se sienta, se acicala y duerme; activa, corre y va a lo suyo', () => {
    const calma = pesos('calma');
    const activa = pesos('activa');
    for (const a of ['sentarse', 'acicalarse', 'siesta'] as const) assert.ok(calma[a] > activa[a] * 2, a);
    for (const a of ['correr', 'jugar', 'mania', 'deambular'] as const) assert.ok(activa[a] > calma[a] * 2, a);
  });

  it('a una muerta la fase no la resucita', () => {
    for (const fase of ['activa', 'calma'] as const) {
      const p = pesos(fase, 'muerta');
      for (const a of ACCIONES) if (a !== 'quieta') assert.equal(p[a], 0, a);
    }
  });

  it('a la enferma se le acaban antes las ganas, y la radiante aguanta más', () => {
    const medio = () => 0.5;
    const dura = (humor: Humor) => duraLaFase('activa', 'perro', humor, 'normal', medio);
    assert.ok(dura('enferma') < dura('normal'));
    assert.ok(dura('radiante') > dura('normal'));
    assert.ok(
      duraLaFase('calma', 'perro', 'enferma', 'normal', medio) >
        duraLaFase('calma', 'perro', 'normal', 'normal', medio)
    );
  });

  it('las tortugas y los pandas descansan más de lo que se mueven; el hámster, al revés', () => {
    const media = ([a, b]: [number, number]) => (a + b) / 2;
    for (const e of ['tortuga', 'panda', 'gatito'] as const) {
      assert.ok(media(CARACTER[e].calma) > media(CARACTER[e].activa), e);
    }
    for (const e of ['hamster', 'perro'] as const) {
      assert.ok(media(CARACTER[e].activa) > media(CARACTER[e].calma) * 1.5, e);
    }
  });

  it('en un rato tranquilo no persigue ni la persiguen', () => {
    const base = { punto: { x: 0, y: 0 }, humor: 'normal' as const, durmiendo: false, ocupada: false, especie: 'perro' as const };
    for (let i = 0; i < 20; i += 1) {
      const que = queHacenJuntas(
        { ...base, uid: 'a', fase: 'activa' },
        { ...base, uid: 'b', fase: 'calma' },
        () => i / 20
      );
      assert.ok(que === null || que === 'saludar' || que === 'sentarseJuntas', String(que));
    }
    // Y a la que duerme sólo se le acerca la que está tranquila.
    const dormida = { ...base, uid: 'b', durmiendo: true };
    assert.equal(queHacenJuntas({ ...base, uid: 'a', fase: 'activa' }, dormida, () => 0.1), null);
    assert.equal(queHacenJuntas({ ...base, uid: 'a', fase: 'calma' }, dormida, () => 0.1), 'dormirJunto');
  });
});

describe('cada especie, a su manera', () => {
  const vecina = {
    uid: 'otra',
    punto: { x: 300, y: 380 },
    especie: 'conejo' as const,
    humor: 'normal' as const,
    durmiendo: false,
    libre: true,
    realce: 0,
  };
  const mania = (especie: Especie, semilla = 'x') =>
    MANIA[especie](contexto({ especie, vecinas: [vecina], dado: dadoDe(semilla) }));
  const marchas = (pasos: Paso[]) => pasos.flatMap((p) => (p.haz === 'ir' ? [p.marcha ?? 'paseo'] : []));

  it('perros y zorros siguen un rastro: nariz, unos pasos, nariz otra vez', () => {
    for (const e of ['perro', 'zorro'] as const) {
      const pasos = mania(e);
      assert.ok(poses(pasos).filter((p) => p === 'sniff').length >= 3, e);
      assert.ok(marchas(pasos).length >= 2, e);
    }
  });

  it('el gato mira, se acerca despacio, se agacha y salta', () => {
    const pasos = mania('gatito');
    assert.deepEqual(
      pasos.slice(0, 5).map((p) => (p.haz === 'pose' ? p.pose : p.haz)),
      ['sit', 'ir', 'sniff', 'junto', 'brinco']
    );
    assert.deepEqual(marchas(pasos), ['sigilo']);
  });

  it('el hámster corre a tirones y frena en seco entre carrera y carrera', () => {
    const pasos = mania('hamster');
    const carreras = pasos.flatMap((p, i) => (p.haz === 'ir' && p.marcha === 'carrera' ? [i] : []));
    assert.ok(carreras.length >= 3);
    for (const i of carreras) {
      const freno = pasos[i + 1];
      assert.ok(freno.haz === 'pose' && freno.ms < 1000);
    }
  });

  it('conejos y ranas: alerta y a saltitos', () => {
    for (const e of ['conejo', 'rana'] as const) {
      const pasos = mania(e);
      assert.equal(poses(pasos)[0], 'sit');
      assert.ok(pasos.filter((p) => p.haz === 'brinco' && p.a).length >= 2, e);
    }
  });

  it('tortugas y pandas se sientan para rato', () => {
    for (const e of ['tortuga', 'panda'] as const) {
      const sentada = mania(e).reduce((s, p) => s + (p.haz === 'pose' && p.pose === 'sit' ? p.ms : 0), 0);
      assert.ok(sentada >= 6 * DURACION.lento, e);
    }
  });

  it('el dinosaurio ruge, la ninfa canta, el unicornio trota y el pingüino va de visita', () => {
    const suceso = (pasos: Paso[], cual: string) => pasos.some((p) => p.haz === 'pose' && p.suceso === cual);
    assert.ok(suceso(mania('dinosaurio'), 'rugido'));
    assert.ok(suceso(mania('ninfa'), 'canto'));
    assert.deepEqual(new Set(marchas(mania('unicornio'))), new Set(['trote']));
    const primero = mania('pinguino')[0];
    assert.ok(primero.haz === 'junto' && primero.a === 'otra');
  });
});

describe('las poses empiezan y acaban', () => {
  it('todo dura vueltas enteras de su hoja, haga lo que haga y pese lo que pese', () => {
    for (const especie of ESPECIES) {
      for (const hechura of ['enclenque', 'flaca', 'normal', 'gordita'] as const) {
        for (const accion of ACCIONES) {
          const pasos = guionDe(accion as Accion, contexto({ especie, hechura, dado: dadoDe(`${especie}${accion}`) }));
          assert.ok(pasos.length > 0, `${especie} ${accion}`);
          for (const p of pasos) {
            if (p.haz !== 'pose' || !p.pose) continue;
            const n = p.ms / vueltas(p.pose, hechura);
            assert.ok(Math.abs(n - Math.round(n)) < 1e-9 && n >= 1, `${especie} ${accion} ${p.pose}: ${n}`);
          }
        }
      }
    }
  });

  it('al despertar se despereza antes de echar a andar; la enferma, ni eso', () => {
    assert.deepEqual(poses(dormir(contexto(), 20_000)), ['sleep', 'sleeping', 'wake', 'stretch']);
    assert.deepEqual(poses(dormir(contexto({ humor: 'enferma' }), 20_000)), ['sleep', 'sleeping', 'wake']);
  });

  it('en el parque, a dormir sólo se llega tumbándose y del sueño sólo se sale despertándose', () => {
    const m = parqueLleno('siestas');
    const antes = new Map<string, string>();
    let siestas = 0;
    pasar(m, INICIO, 6 * 60_000, (ahora) => {
      for (const v of m.seres.values()) {
        if (v.humor === 'muerta') continue;
        const pose = poseDe(v, ahora);
        const previa = antes.get(v.uid);
        if (previa !== pose) {
          if (pose === 'sleeping') {
            assert.equal(previa, 'sleep');
            siestas += 1;
          }
          if (previa === 'sleeping') assert.equal(pose, 'wake');
          if (pose === 'stretch') assert.equal(previa, 'wake');
        }
        antes.set(v.uid, pose);
      }
    });
    assert.ok(siestas >= 3, `sólo ${siestas} siestas`);
  });
});

describe('ninguna pose se queda a medias', () => {
  it('las que tienen principio y fin salen enteras, y ninguna es un parpadeo', () => {
    const ENTERAS = ['sleep', 'wake', 'stretch', 'jump', 'call', 'surprised', 'groom', 'happy', 'play', 'sad', 'envidia',
      'feliz', 'juntas', 'espera', 'suspiro', 'rincon', 'baile'];
    for (const semilla of ['e1', 'e2']) {
      const m = parqueLleno(semilla, 1);
      const desde = new Map<string, { pose: string; t: number }>();
      pasar(m, INICIO, 5 * 60_000, (ahora) => {
        for (const v of m.seres.values()) {
          if (v.humor === 'muerta') continue;
          const pose = poseDe(v, ahora);
          const antes = desde.get(v.uid);
          if (antes?.pose === pose) continue;
          if (antes) {
            const duro = ahora - antes.t;
            if (ENTERAS.includes(antes.pose)) {
              const vuelta = vueltas(antes.pose as 'jump', 'normal');
              const sobra = Math.abs(duro / vuelta - Math.max(1, Math.round(duro / vuelta))) * vuelta;
              assert.ok(sobra < 130, `${v.uid} deja ${antes.pose} a medias: ${duro} de ${vuelta}`);
            }
            if (['sit', 'sniff'].includes(antes.pose)) {
              assert.ok(duro > 600, `${v.uid}: ${antes.pose} de ${duro} ms (${v.que})`);
            }
          }
          desde.set(v.uid, { pose, t: ahora });
        }
      });
    }
  });
});

describe('un rato entero de parque', () => {
  for (const semilla of ['uno', 'dos', 'tres']) {
    it(`sin saltos, sin patinazos y sin andar de espaldas (${semilla})`, () => {
      const m = parqueLleno(semilla, 2);
      const antes = new Map<string, Punto & { pose: string }>();
      const vistas = new Set<string>();
      pasar(m, INICIO, 4 * 60_000, (ahora) => {
        for (const v of m.seres.values()) {
          if (v.humor === 'muerta') continue;
          const p = posicionDe(v, ahora);
          const pose = poseDe(v, ahora);
          vistas.add(pose);
          assert.ok(p.x >= SUELO.x0 - 0.01 && p.x <= SUELO.x1 + 0.01, `${v.uid} fuera: ${p.x}`);
          assert.ok(p.y >= SUELO.y0 - 0.01 && p.y <= SUELO.y1 + 0.01, `${v.uid} fuera: ${p.y}`);
          const a = antes.get(v.uid);
          if (a) {
            const anda = Math.hypot(p.x - a.x, p.y - a.y);
            assert.ok(anda < 6, `${v.uid} da un salto de ${anda}`);
            if (anda > 0.01 && a.pose === pose) {
              // Los brincos de contenta van por el aire, como los de siempre.
              if (v.paso?.haz !== 'brinco') assert.match(pose, /^(walk|run|jump)/, `${v.uid} patina en ${pose}`);
            }
            // El tramo entero: en vertical casi puro no hay lado que valga.
            const dx = v.x1 - v.x0;
            const dy = v.y1 - v.y0;
            if (anda > 0.01 && Math.abs(dx) >= 6) {
              if (/_left$/.test(pose)) assert.ok(dx < 0, `${v.uid} de espaldas en ${pose}`);
              if (/_right$/.test(pose)) assert.ok(dx > 0, `${v.uid} de espaldas en ${pose}`);
            }
            if (anda > 0.01 && pose === 'run_up') assert.ok(dy < 0);
            if (anda > 0.01 && pose === 'run') assert.ok(dy > 0);
          }
          antes.set(v.uid, { ...p, pose });
        }
      });
      for (const pose of ['sit', 'sniff', 'groom', 'stretch', 'call', 'sleeping', 'jump', 'run_left']) {
        assert.ok(vistas.has(pose), `nadie ha puesto ${pose}`);
      }
    });
  }

  it('hay de todo, y también quietud', () => {
    const cuenta: Record<string, number> = {};
    let total = 0;
    const m = parqueLleno('reparto');
    pasar(m, INICIO, 8 * 60_000, (ahora) => {
      for (const v of m.seres.values()) {
        if (v.humor === 'muerta') continue;
        const pose = poseDe(v, ahora);
        cuenta[pose] = (cuenta[pose] ?? 0) + 1;
        total += 1;
      }
    });
    const parte = (...que: string[]) => que.reduce((s, q) => s + (cuenta[q] ?? 0), 0) / total;
    assert.ok(parte('idle') < 0.45, `de pie sin más un ${parte('idle')}`);
    assert.ok(parte('sit', 'sleeping', 'groom') > 0.15, 'apenas descansan');
    assert.ok(parte('walk_left', 'walk_right') > 0.1, 'apenas andan');
    assert.ok(parte('run', 'run_up', 'run_left', 'run_right') < 0.12, 'no paran de correr');
  });

  it('los iconos, muy de vez en cuando y nunca más de tres', () => {
    const m = parqueLleno('iconos');
    let suma = 0;
    let n = 0;
    pasar(m, INICIO, 5 * 60_000, (ahora) => {
      const vistos = [...m.seres.values()].filter((v) => v.icono && ahora < v.iconoHasta).length;
      assert.ok(vistos <= TOPE_ICONOS);
      suma += vistos;
      n += 1;
    });
    assert.ok(suma / n < 1.2, `${suma / n} de media a la vez`);
    assert.ok(suma > 0);
    assert.ok(DURA_ICONO < 3000);
  });
});

describe('lo que hacen juntas', () => {
  it('pilla-pilla: la invita, se persiguen cambiando de rumbo y acaban paradas', () => {
    const m = mundoCon([
      { especie: 'perro', donde: { x: 120, y: 320 } },
      { especie: 'conejo', donde: { x: 210, y: 330 } },
    ]);
    const [perro, conejo] = [m.seres.get('perro')!, m.seres.get('conejo')!];
    juntar(m, perro, conejo, 'pillar', INICIO);
    const quiebros = new Set<string>();
    const suyas: string[] = [];
    let juntas = 0;
    pasar(m, INICIO, 20_000, (ahora) => {
      if (perro.pareja !== 'conejo') return;
      juntas = ahora - INICIO;
      const pose = poseDe(perro, ahora);
      if (suyas[suyas.length - 1] !== pose) suyas.push(pose);
      if (conejo.paso?.haz === 'huir') quiebros.add(poseDe(conejo, ahora));
    });
    assert.ok(suyas.includes('jump'), 'no la invita');
    assert.ok(suyas.some((p) => p.startsWith('run')), 'no corre');
    assert.ok(quiebros.size >= 2, 'huye siempre en línea recta');
    assert.ok(juntas > 4000 && juntas < 18_000, `duró ${juntas}`);
    const acaba = suyas.filter((p) => !p.startsWith('run')).pop()!;
    assert.ok(['sit', 'happy', 'idle'].includes(acaba), acaba);
  });

  it('siesta en compañía: llega, huele y se tumba, y la dormida ni se mueve', () => {
    const m = mundoCon([
      { especie: 'panda', donde: { x: 120, y: 320 } },
      { especie: 'gatito', donde: { x: 210, y: 330 } },
    ]);
    const [panda, gato] = [m.seres.get('panda')!, m.seres.get('gatito')!];
    // El panda, dormido y para rato.
    panda.pasos = dormir(contexto({ especie: 'panda' }), 60_000);
    panda.finPausa = INICIO;
    const ahora = pasar(m, INICIO, 3000);
    assert.equal(poseDe(panda, ahora), 'sleeping');
    const sitio = posicionDe(panda, ahora);
    juntar(m, gato, panda, 'dormirJunto', ahora);
    const suyas: string[] = [];
    const fin = pasar(m, ahora, 15_000, (t) => {
      const pose = poseDe(gato, t);
      if (suyas[suyas.length - 1] !== pose) suyas.push(pose);
      assert.equal(poseDe(panda, t), 'sleeping');
    });
    assert.deepEqual(suyas.filter((p) => p !== 'idle'), ['walk_left', 'sniff', 'sleep', 'sleeping']);
    assert.deepEqual(posicionDe(panda, fin), sitio);
    const lejos = distancia(posicionDe(gato, fin), sitio);
    assert.ok(lejos > 25 && lejos < 70, `a ${lejos}`);
  });

  it('si a una la interrumpen, la otra no se queda colgada', () => {
    const m = mundoCon([
      { especie: 'perro', donde: { x: 120, y: 320 } },
      { especie: 'conejo', donde: { x: 210, y: 330 } },
    ]);
    const [perro, conejo] = [m.seres.get('perro')!, m.seres.get('conejo')!];
    juntar(m, perro, conejo, 'pillar', INICIO);
    const ahora = pasar(m, INICIO, 5000);
    ponerACuidar(m, perro, ahora);
    assert.equal(conejo.pareja, null);
    assert.equal(perro.pareja, null);
    const luego = pasar(m, ahora, 1500);
    assert.equal(perro.que, 'cuidada');
    assert.deepEqual(posicionDe(perro, luego), posicionDe(perro, ahora));
    dejarDeCuidar(m, perro, luego);
    pasar(m, luego, 6000);
    assert.notEqual(perro.que, 'cuidada');
  });

  it('en todas las escenas las dos acaban, y ninguna se eterniza', () => {
    for (const que of ['saludar', 'jugarJuntas', 'enfadarse', 'sentarseJuntas', 'pillar'] as const) {
      const m = mundoCon([
        { especie: 'tortuga', donde: { x: 100, y: 300 } },
        { especie: 'panda', donde: { x: 200, y: 340 } },
      ]);
      const [a, b] = [m.seres.get('tortuga')!, m.seres.get('panda')!];
      juntar(m, a, b, que, INICIO);
      // Que no empiecen otra al acabar ésta.
      a.proxEncuentro = b.proxEncuentro = Infinity;
      let ultimo = 0;
      pasar(m, INICIO, 45_000, (t) => {
        if (a.que === que || b.que === que || a.pareja || b.pareja) ultimo = t - INICIO;
      });
      assert.ok(ultimo < 32_000, `${que} duró ${ultimo}`);
    }
  });

  it('tocarla la saluda, y si dormía primero se despierta', () => {
    const m = mundoCon([{ especie: 'perro', donde: { x: 120, y: 320 } }]);
    const perro = m.seres.get('perro')!;
    perro.pasos = dormir(contexto(), 40_000);
    perro.finPausa = INICIO;
    const ahora = pasar(m, INICIO, 4000);
    saludarla(m, perro, ahora);
    const luego = pasar(m, ahora, 300);
    assert.equal(poseDe(perro, luego), 'wake');
    assert.equal(poseDe(perro, pasar(m, luego, 1800)), 'stretch');
  });
});

describe('las reacciones', () => {
  it('un rugido espanta a las asustadizas, que miran desde más lejos', () => {
    const foco = { x: 150, y: 320 };
    const pasos = reaccionDe('rugido', contexto({ especie: 'conejo' }), foco)!;
    assert.equal(poses(pasos)[0], 'surprised');
    const ir = pasos.find((p) => p.haz === 'ir');
    assert.ok(ir && ir.haz === 'ir');
    assert.ok(distancia(ir.a, foco) > distancia(contexto().punto, foco));
    // El perro se sorprende, pero no sale por patas.
    for (let i = 0; i < 10; i += 1) {
      const suyos = reaccionDe('rugido', contexto({ dado: dadoDe(`p${i}`) }), foco)!;
      assert.ok(suyos.every((p) => p.haz === 'pose'));
    }
  });

  it('ninguna reacción provoca otra', () => {
    for (const suceso of ['canto', 'rugido', 'juego', 'estiron', 'fiesta', 'lucirse', 'susto'] as const) {
      for (const especie of ESPECIES) {
        for (let i = 0; i < 12; i += 1) {
          const pasos = reaccionDe(suceso, contexto({ especie, dado: dadoDe(`${i}`) }), { x: 100, y: 300 });
          for (const p of pasos ?? []) assert.ok(!('suceso' in p) || !p.suceso, `${especie} ante ${suceso}`);
        }
      }
    }
  });

  it('en el parque, a un rugido le siguen giros y sustos de las de al lado', () => {
    const m = mundoCon([
      { especie: 'dinosaurio', donde: { x: 180, y: 320 } },
      { especie: 'conejo', donde: { x: 240, y: 330 }, mas: { finPausa: INICIO + 60_000 } },
      { especie: 'perro', donde: { x: 110, y: 330 }, mas: { finPausa: INICIO + 60_000 } },
    ]);
    const dino = m.seres.get('dinosaurio')!;
    for (const v of m.seres.values()) {
      v.proxEncuentro = Infinity;
      v.proxVolador = Infinity;
      v.proxReaccion = 0;
    }
    dino.pasos = [{ haz: 'pose', pose: 'call', ms: vueltas('call', 'normal'), suceso: 'rugido' }];
    dino.finPausa = INICIO;
    const reaccionan = new Set<string>();
    pasar(m, INICIO, 2500, () => {
      for (const v of m.seres.values()) if (v.que === 'reaccion') reaccionan.add(v.uid);
    });
    assert.deepEqual([...reaccionan].sort(), ['conejo', 'perro']);
  });

  it('a la dormida y a la que está con otra no se las molesta', () => {
    const m = mundoCon([{ especie: 'perro', donde: { x: 120, y: 320 } }]);
    const perro = m.seres.get('perro')!;
    assert.equal(disponible(perro), true);
    assert.equal(disponible({ ...perro, durmiendo: true }), false);
    assert.equal(disponible({ ...perro, pareja: 'x' }), false);
    assert.equal(disponible({ ...perro, paso: { haz: 'pose', pose: 'stretch', ms: 1800 } }), false);
    assert.equal(disponible({ ...perro, humor: 'muerta' }), false);
  });
});

describe('alrededor de un muerto', () => {
  it('el camino lo rodea, venga de donde venga', () => {
    const muerto = { x: 180, y: 320 };
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      for (const abre of [Math.PI, 2.4, 1.5]) {
        const desde = { x: 180 + Math.cos(a) * 110, y: 320 + Math.sin(a) * 110 };
        const hasta = { x: 180 + Math.cos(a + abre) * 110, y: 320 + Math.sin(a + abre) * 110 };
        let aqui = desde;
        const camino = rodear(desde, hasta, [muerto], SUELO);
        for (const p of camino) {
          assert.ok(cercaniaDelTramo(aqui, p, muerto) > 0.95, `lo pisa de ${i} abriendo ${abre}`);
          aqui = p;
        }
        assert.deepEqual(camino[camino.length - 1], hasta);
      }
    }
  });

  it('sin muertos va recta, y un destino encima de uno se aparta', () => {
    assert.deepEqual(rodear({ x: 60, y: 200 }, { x: 300, y: 400 }, [], SUELO), [{ x: 300, y: 400 }]);
    const muerto = { x: 180, y: 320 };
    assert.ok(lejaniaDe(fueraDeMuertos({ x: 182, y: 321 }, [muerto], SUELO), muerto) >= 1);
  });

  it('en cuatro minutos nadie los pisa, ni persiguiéndose', () => {
    for (const semilla of ['luto', 'luto2']) {
      const m = parqueLleno(semilla, 2);
      const muertos = muertosDe(m, INICIO);
      pasar(m, INICIO, 4 * 60_000, (ahora) => {
        for (const v of m.seres.values()) {
          if (v.humor === 'muerta') continue;
          const p = posicionDe(v, ahora);
          for (const q of muertos) assert.ok(lejaniaDe(p, q) > 0.9, `${v.uid} (${v.que}) a ${lejaniaDe(p, q)}`);
        }
      });
      assert.deepEqual(muertosDe(m, INICIO + 240_000), muertos);
    }
  });

  it('de vez en cuando se acercan un momento, tristes, y siguen', () => {
    const muerto = { x: 180, y: 320 };
    const pasos = duelo(contexto({ punto: { x: 90, y: 300 }, muertos: [muerto], felicidad: 20 }), muerto);
    const [va] = pasos;
    assert.ok(va.haz === 'ir' && lejaniaDe(va.a, muerto) >= 1 && lejaniaDe(va.a, muerto) < 1.6);
    assert.ok(poses(pasos).includes('sad'));
    const contenta = duelo(contexto({ punto: { x: 90, y: 300 }, muertos: [muerto], felicidad: 100 }), muerto);
    assert.equal(poses(contenta).includes('sad'), false);
    const sigue = pasos[pasos.length - 1];
    assert.ok(sigue.haz === 'ir' && lejaniaDe(sigue.a, muerto) > 1.6);

    const m = parqueLleno('visitas');
    let duelos = 0;
    const antes = new Map<string, string>();
    pasar(m, INICIO, 5 * 60_000, () => {
      for (const v of m.seres.values()) {
        if (v.que === 'duelo' && antes.get(v.uid) !== 'duelo') duelos += 1;
        antes.set(v.uid, v.que);
      }
    });
    assert.ok(duelos >= 2 && duelos <= 40, `${duelos} visitas en cinco minutos`);
  });

  it('si se muere una a mitad de algo, se queda donde está y suelta a la otra', () => {
    const m = mundoCon([
      { especie: 'perro', donde: { x: 120, y: 320 } },
      { especie: 'conejo', donde: { x: 210, y: 330 } },
    ]);
    const [perro, conejo] = [m.seres.get('perro')!, m.seres.get('conejo')!];
    juntar(m, perro, conejo, 'pillar', INICIO);
    const ahora = pasar(m, INICIO, 5000);
    perro.humor = 'muerta';
    latir(m, ahora);
    assert.equal(conejo.pareja, null);
    const sitio = posicionDe(perro, ahora);
    assert.deepEqual(posicionDe(perro, pasar(m, ahora, 5000)), sitio);
  });
});

describe('el sitio', () => {
  it('el sol, la sombra y las plantas caben en un móvil y en un monitor', () => {
    for (const suelo of [SUELO, { x0: 46, x1: 1160, y0: 130, y1: 460 }]) {
      const { sol, sombra, plantas } = entornoDe(suelo);
      for (const p of [sol, sombra, ...plantas]) {
        assert.ok(p.x >= suelo.x0 && p.x <= suelo.x1 && p.y >= suelo.y0 && p.y <= suelo.y1);
      }
      assert.ok(Math.abs(sol.x - sombra.x) > sol.rx + sombra.rx - 60);
    }
  });

  it('para descansar busca su rincón y un hueco libre', () => {
    const { sombra } = entornoDe(SUELO);
    const sitio = huecoEnZona(sombra, SUELO, [], dadoDe('hueco'))!;
    assert.ok(dentroDeZona(sitio, sombra));
    const lleno = [0, 1, 2, 3, 4, 5].map((i) => ({ x: sombra.x + (i - 2.5) * 25, y: sombra.y }));
    assert.equal(huecoEnZona(sombra, SUELO, lleno, dadoDe('hueco')), null);

    // El panda, a la sombra; el gato, al sol.
    const e = entornoDe(SUELO);
    for (const [especie, zona] of [['panda', e.sombra], ['gatito', e.sol]] as const) {
      let van = 0;
      for (let i = 0; i < 40; i += 1) {
        const [primero] = guionDe('siesta', contexto({ especie, punto: { x: 190, y: 480 }, dado: dadoDe(`s${i}`) }));
        if (primero.haz !== 'ir') continue;
        assert.ok(dentroDeZona(primero.a, zona), especie);
        van += 1;
      }
      assert.ok(van > 20, `${especie}: sólo ${van}`);
    }
  });

  it('algo cruza volando, alguna lo persigue y al final se va', () => {
    const m = parqueLleno('mariposa', 0);
    let vuelos = 0;
    let habia = false;
    let persecuciones = 0;
    const antes = new Map<string, boolean>();
    pasar(m, INICIO, 6 * 60_000, () => {
      if (m.volador && !habia) vuelos += 1;
      habia = Boolean(m.volador);
      let aLaVez = 0;
      for (const v of m.seres.values()) {
        const va = v.paso?.haz === 'tras' && v.paso.a === VOLADOR;
        if (va) aLaVez += 1;
        if (va && !antes.get(v.uid)) persecuciones += 1;
        antes.set(v.uid, va);
      }
      assert.ok(aLaVez <= 1, 'una sola detrás; las demás miran');
    });
    assert.ok(vuelos >= 3, `${vuelos} vuelos`);
    assert.ok(persecuciones >= 1);
  });
});

describe('hacia dónde mira', () => {
  it('sentada, oliendo y estirándose se da la vuelta; de frente, no', () => {
    const m = mundoCon([{ especie: 'perro', donde: { x: 120, y: 320 }, mas: { mira: 'izq' } }]);
    const perro = m.seres.get('perro')!;
    for (const pose of ['sit', 'sniff', 'stretch', 'envidia'] as const) assert.equal(espejoDe(perro, pose), true);
    for (const pose of ['idle', 'groom', 'call', 'walk_left'] as const) assert.equal(espejoDe(perro, pose), false);
    assert.equal(espejoDe({ ...perro, mira: 'der' }, 'sit'), false);
    assert.equal(espejoDe({ ...perro, mira: 'der' }, 'envidia'), false);
  });

  it('en una escena se miran: la que huele y la que espera, cada una a la otra', () => {
    const a = contexto({ uid: 'a', punto: { x: 100, y: 300 } });
    const b = contexto({ uid: 'b', punto: { x: 160, y: 300 } });
    const { una, otra } = escenaDe('saludar', a, b);
    assert.ok(una.some((p) => p.haz === 'pose' && p.mira === 'b'));
    assert.ok(otra!.some((p) => p.haz === 'pose' && p.mira === 'a'));
  });
});

describe('la envidia en el parque', () => {
  const POR_AHI: Punto[] = [
    { x: 80, y: 200 }, { x: 300, y: 220 }, { x: 90, y: 420 }, { x: 310, y: 460 },
    { x: 190, y: 480 }, { x: 60, y: 330 },
  ];
  const conRealces = (realces: number[], mas: Partial<Ser>[] = []) =>
    mundoCon(
      realces.map((realce, i) => ({
        uid: `u${i}`,
        especie: ESPECIES[i],
        donde: i === 0 ? { x: 190, y: 320 } : POR_AHI[i - 1],
        mas: { realce, proxEnvidia: INICIO + 1000 * i, ...mas[i] },
      }))
    );
  /** Diez minutos de parque, mirando a cada latido. */
  function correr(m: Mundo<Ser>, mira: (ahora: number) => void, minutos = 10) {
    let ahora = INICIO;
    while (ahora < INICIO + minutos * 60_000) {
      const falta = latir(m, ahora);
      mira(ahora);
      ahora += falta;
    }
  }
  /** El corro más grande que ha tenido la primera. */
  function corroDe(m: Mundo<Ser>): number {
    let mayor = 0;
    correr(m, () => {
      mayor = Math.max(mayor, [...m.seres.values()].filter((v) => v.admira?.uid === 'u0').length);
    });
    return mayor;
  }

  it('si van todas parecidas, nadie mira a nadie ni se pavonea', () => {
    const m = conRealces([0, 0, 0, 0, 0]);
    correr(m, () => {
      for (const v of m.seres.values()) {
        assert.equal(v.admira, null);
        assert.ok(v.que !== 'envidia' && v.que !== 'pavoneo');
        assert.notEqual(v.icono, 'envidia');
      }
    });
  });

  it('la que envidia se acerca, la mira, la sigue y se le nota; la otra se luce', () => {
    const m = conRealces([1, -0.8, -0.5, 0]);
    const visto = { cerca: false, mirando: false, siguiendo: false, bocadillo: false, lucida: false };
    correr(m, (ahora) => {
      const estrella = m.seres.get('u0')!;
      assert.equal(estrella.admira, null);
      assert.equal(m.seres.get('u3')!.admira, null, 'la de la media, a lo suyo');
      visto.lucida ||= estrella.que === 'pavoneo';
      for (const uid of ['u1', 'u2']) {
        const v = m.seres.get(uid)!;
        if (v.que !== 'envidia') continue;
        const [aqui, alli] = [posicionDe(v, ahora), posicionDe(estrella, ahora)];
        const lejos = distancia(aqui, alli);
        visto.cerca ||= lejos < 95;
        visto.siguiendo ||= v.paso?.haz === 'tras';
        visto.bocadillo ||= v.icono === 'envidia' && ahora < v.iconoHasta;
        if (v.paso?.haz === 'pose' && ahora === v.inicio && Math.abs(alli.x - aqui.x) > 2) {
          assert.equal(v.mira, alli.x > aqui.x ? 'der' : 'izq', 'mira hacia ella');
          visto.mirando = true;
        }
      }
    });
    assert.deepEqual(visto, { cerca: true, mirando: true, siguiendo: true, bocadillo: true, lucida: true });
  });

  it('cuanto más destaca, más la rodean', () => {
    const [poco, mucho] = [0.1, 1].map((r) => corroDe(conRealces([r, -1, -1, -1, -1, -1])));
    assert.equal(poco, 1);
    assert.ok(mucho >= 3, `${mucho}`);
  });

  it('en el corro cada una tiene su sitio', () => {
    const m = conRealces([1, -1, -1, -1, -1, -1]);
    correr(m, () => {
      const sitios = [...m.seres.values()].flatMap((v) => (v.admira ? [v.admira.sitio] : []));
      assert.equal(new Set(sitios).size, sitios.length);
    });
  });

  it('las enfermas no están para eso, y a una muerta no la admira nadie', () => {
    const enferma = conRealces([1, -1], [{}, { humor: 'enferma' }]);
    correr(enferma, () => assert.equal(enferma.seres.get('u1')!.admira, null));
    const m = conRealces([1, -1, -1]);
    let seMurio = false;
    correr(m, () => {
      const estrella = m.seres.get('u0')!;
      if (!seMurio && m.seres.get('u1')!.admira) {
        estrella.humor = 'muerta';
        seMurio = true;
        latir(m, m.seres.get('u1')!.inicio + 1);
      }
      if (seMurio) assert.equal(m.seres.get('u1')!.admira, null);
    });
    assert.ok(seMurio);
  });

  it('con la cara de envidia mira hacia donde está la otra', () => {
    const casos = [
      { ella: { x: 80, y: 320 }, otra: { x: 220, y: 320 }, mira: 'der' as const },
      { ella: { x: 240, y: 320 }, otra: { x: 90, y: 320 }, mira: 'izq' as const },
    ];
    for (const caso of casos) {
      const m = mundoCon([
        { uid: 'u0', especie: 'gatito', donde: caso.otra, mas: { realce: 1, proxEnvidia: INICIO + 60_000 } },
        {
          uid: 'u1',
          especie: 'perro',
          donde: caso.ella,
          mas: { realce: -1, proxEnvidia: INICIO, mira: caso.mira === 'der' ? 'izq' : 'der' },
        },
      ]);
      let visto = false;
      correr(m, (ahora) => {
        const v = m.seres.get('u1')!;
        if (poseDe(v, ahora) !== 'envidia' || ahora !== v.inicio) return;
        const [aqui, alli] = [posicionDe(v, ahora), posicionDe(m.seres.get('u0')!, ahora)];
        if (Math.abs(alli.x - aqui.x) <= 4) return;
        const lado = alli.x > aqui.x ? 'der' : 'izq';
        assert.equal(v.mira, lado, `mira hacia ella (${caso.mira})`);
        assert.equal(espejoDe(v, 'envidia'), lado === 'izq');
        visto = true;
      });
      assert.ok(visto, `no llegó a poner cara de envidia mirando a la ${caso.mira}`);
    }
  });

  it('si le sale la envidia y hay a quien mirar, se gira hacia ella', () => {
    const izquierda = contexto({
      punto: { x: 220, y: 320 },
      felicidad: 70,
      vecinas: [
        {
          uid: 'maja',
          punto: { x: 80, y: 320 },
          especie: 'gatito',
          humor: 'normal',
          durmiendo: false,
          libre: true,
          realce: 0.8,
        },
      ],
    });
    assert.equal(aQuienEnvidia(izquierda), 'maja');
    const derecha = contexto({
      punto: { x: 80, y: 320 },
      felicidad: 70,
      vecinas: [
        {
          uid: 'maja',
          punto: { x: 220, y: 320 },
          especie: 'gatito',
          humor: 'normal',
          durmiendo: false,
          libre: true,
          realce: 0.8,
        },
      ],
    });
    assert.equal(aQuienEnvidia(derecha), 'maja');
    let vistaIzq = false;
    let vistaDer = false;
    for (let i = 0; i < 80; i += 1) {
      for (const [c, marca] of [
        [{ ...izquierda, dado: dadoDe(`izq${i}`) }, 'izq'],
        [{ ...derecha, dado: dadoDe(`der${i}`) }, 'der'],
      ] as const) {
        for (const accion of ['quieta', 'sentarse'] as const) {
          const cara = guionDe(accion, c).find((p) => p.haz === 'pose' && p.pose === 'envidia');
          if (cara && cara.haz === 'pose') {
            assert.equal(cara.mira, 'maja');
            if (marca === 'izq') vistaIzq = true;
            else vistaDer = true;
          }
        }
      }
    }
    assert.ok(vistaIzq && vistaDer, 'alguna vez le sale la cara de envidia mirando a la otra');
  });

  it('la vieja no corre detrás de nadie', () => {
    const m = mundoCon([
      { uid: 'u0', especie: 'gatito', donde: { x: 190, y: 320 }, mas: { realce: 1 } },
      { uid: 'u1', especie: 'perro', donde: { x: 80, y: 200 }, edad: 'vieja', mas: { realce: -1, proxEnvidia: INICIO } },
    ]);
    correr(m, () => {
      const v = m.seres.get('u1')!;
      if (v.que === 'envidia' && v.paso?.haz === 'ir') assert.notEqual(v.paso.marcha, 'trote');
    });
  });
});
