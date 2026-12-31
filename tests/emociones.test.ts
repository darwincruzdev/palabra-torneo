import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { MEDIDAS } from '../src/components/anclajesMascota';
import type { EstadoSprite, Variante } from '../src/components/hojasMascota';
import { medidasDe } from '../src/components/medidasEdad';
import { ritmoDe } from '../src/components/ritmos';
import type { Edad } from '../src/game/edad';
import { entornoDe } from '../src/game/entornoParque';
import { escenaDe, guionDe, reaccionDe, type Contexto, type Paso } from '../src/game/guionesParque';
import { abandono, ganasDeFeliz } from '../src/game/llanto';
import { ESPECIES, type Estado } from '../src/game/mascotas';
import { mimoApagado, poseDeMimo, zonaDe } from '../src/game/mimos';
import { espejoDe, latir, mundoNuevo, poseDe, serNuevo, type Efectos, type Ser } from '../src/game/mundoParque';
import { dadoDe, pesosDe, queHacenJuntas, type Candidata, type Humor } from '../src/game/parque';
import { gestoDe } from '../src/game/rutina';

const SUELO = { x0: 46, x1: 330, y0: 150, y1: 500 };
const EDADES: Edad[] = ['cachorra', 'joven', 'adulta', 'vieja'];
const VARIANTES: Variante[] = ['normal', 'flaco', 'enclenque', 'obeso'];
const NUEVAS: EstadoSprite[] = [
  'feliz', 'juntas', 'mimo_cabeza', 'mimo_barriga', 'mimo_pies', 'triste_cabeza', 'triste_barriga', 'triste_pies',
  'espera', 'suspiro', 'rincon', 'baile',
];
const PENAS: EstadoSprite[] = ['espera', 'suspiro', 'rincon'];

function estado(cambios: Partial<Estado> = {}): Estado {
  return {
    hambre: 80, limpieza: 90, felicidad: 90, salud: 95, peso: 100, enferma: false, muerta: false, agonia: false,
    horasParaMorir: null, flaca: false, envenenada: false, ...cambios,
  };
}

function contexto(cambios: Partial<Contexto> = {}): Contexto {
  return {
    uid: 'yo', punto: { x: 180, y: 320 }, especie: 'rana', hechura: 'normal', edad: 'adulta', humor: 'normal',
    felicidad: 90, fase: 'activa', dado: dadoDe('emociones'), suelo: SUELO, entorno: entornoDe(SUELO), vecinas: [],
    muertos: [], ...cambios,
  };
}

const poses = (pasos: Paso[]) => pasos.flatMap((p) => ((p.haz === 'pose' || p.haz === 'brinco') && p.pose ? [p.pose] : []));

const pesos = (felicidad: number, mas: { humor?: Humor } = {}) =>
  pesosDe({
    humor: 'normal', especie: 'perro', hechura: 'normal', estado: estado({ felicidad }), puedeDormir: true,
    destacada: false, ...mas,
  });
const parte = (p: Record<string, number>, cual: string) => p[cual] / Object.values(p).reduce((a, b) => a + b, 0);

describe('las hojas nuevas', () => {
  it('están los PNG de las doce especies y los cuatro pesos', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const pose of NUEVAS) {
          const png = readFileSync(join('assets/mascotas', e, v === 'normal' ? '' : v, `${pose}.png`));
          assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [768, 128], `${e} ${v} ${pose}`);
        }
      }
    }
  });

  it('con la cabeza dentro de la hoja en todas las edades', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const edad of EDADES) {
          for (const pose of NUEVAS) {
            for (const f of medidasDe(e, v, edad).poses[pose]!.f) {
              if (!f) continue;
              for (const n of f) if (n !== null) assert.ok(n > -4 && n < 132, `${e} ${v} ${edad} ${pose}: ${n}`);
            }
          }
        }
      }
    }
  });

  it('sólo se quita el gorro lo que da la vuelta o se esconde', () => {
    for (const e of ESPECIES) {
      for (const pose of NUEVAS) {
        const sin = MEDIDAS[e].normal.poses[pose]!.f.filter((f) => f === null).length;
        const puede = pose === 'feliz' && ['panda', 'tortuga', 'zorro'].includes(e);
        assert.ok(puede ? sin < 6 : sin === 0, `${e} ${pose}: ${sin}`);
      }
    }
  });
});

describe('contenta', () => {
  it('su gracia sale desde 59, y más cuanto más contenta', () => {
    assert.equal(ganasDeFeliz(58), 0);
    assert.ok(ganasDeFeliz(59) > 0);
    assert.equal(parte(pesos(58), 'feliz'), 0);
    assert.ok(parte(pesos(59), 'feliz') < parte(pesos(80), 'feliz'));
    assert.ok(parte(pesos(80), 'feliz') < parte(pesos(100), 'feliz'));
    // De vez en cuando: ni al 100 pasa de una de cada nueve.
    assert.ok(parte(pesos(100), 'feliz') < 0.115);
  });

  it('enferma, agonizando o con hambre, no', () => {
    for (const humor of ['enferma', 'agonia', 'hambrienta'] as const) assert.equal(pesos(100, { humor }).feliz, 0);
  });

  it('en casa también, y sólo con la barra alta', () => {
    const veces = (felicidad: number) => {
      let n = 0;
      for (let i = 0; i < 1000; i += 1) if (gestoDe(estado({ felicidad }), () => (i + 0.5) / 1000) === 'feliz') n += 1;
      return n;
    };
    assert.equal(veces(58), 0);
    assert.ok(veces(59) > 0 && veces(59) < veces(100));
  });

  it('cada especie tiene la suya, y ninguna se sale del parque', () => {
    for (const especie of ESPECIES) {
      for (let i = 0; i < 20; i += 1) {
        const pasos = guionDe('feliz', contexto({ especie, dado: dadoDe(`${especie}${i}`), punto: { x: 60, y: 160 } }));
        assert.ok(poses(pasos).includes('feliz'), especie);
        for (const p of pasos) {
          if (p.haz !== 'brinco' || !p.a) continue;
          assert.ok(p.a.x >= SUELO.x0 && p.a.x <= SUELO.x1 && p.a.y >= SUELO.y0 && p.a.y <= SUELO.y1, especie);
        }
      }
    }
  });

  it('dos juntas: una hace lo suyo y la otra la mira', () => {
    for (const especie of ESPECIES) {
      const una = contexto({ uid: 'una', especie, dado: dadoDe(especie) });
      const otra = contexto({ uid: 'otra', especie: 'gatito', punto: { x: 230, y: 320 }, dado: dadoDe('otra') });
      const escena = escenaDe('mimarse', una, otra);
      assert.ok(poses(escena.una).includes('juntas'), especie);
      assert.ok(poses(escena.otra!).includes('sit'), especie);
      // Si se lo devuelve, se esperan la una a la otra las mismas veces.
      const citas = (p: Paso[]) => p.filter((x) => x.haz === 'cita').length;
      assert.equal(citas(escena.una), citas(escena.otra!), especie);
    }
  });

  it('se buscan más cuanto más contentas, y nunca con una hundida', () => {
    const bicho = (uid: string, felicidad: number): Candidata => ({
      uid, felicidad, punto: { x: 100, y: 200 }, humor: 'normal', durmiendo: false, ocupada: false, especie: 'perro',
    });
    const veces = (a: number, b: number) => {
      const dado = dadoDe(`mimos${a}-${b}`);
      let n = 0;
      for (let i = 0; i < 1000; i += 1) if (queHacenJuntas(bicho('a', a), bicho('b', b), dado) === 'mimarse') n += 1;
      return n;
    };
    assert.equal(veces(50, 90), 0);
    assert.equal(veces(90, 30), 0);
    assert.ok(veces(60, 70) > 0 && veces(60, 70) < veces(100, 70));
  });

  it('bailan dos, y sólo si las dos están bien cuidadas', () => {
    const bicho = (uid: string, felicidad: number, humor: Humor = 'normal'): Candidata => ({
      uid, felicidad, humor, punto: { x: 100, y: 200 }, durmiendo: false, ocupada: false, especie: 'zorro',
    });
    const veces = (a: Candidata, b: Candidata) => {
      const dado = dadoDe(`baile${a.felicidad}-${b.felicidad}`);
      let n = 0;
      for (let i = 0; i < 1000; i += 1) if (queHacenJuntas(a, b, dado) === 'bailar') n += 1;
      return n;
    };
    assert.equal(veces(bicho('a', 100), bicho('b', 58)), 0);
    assert.equal(veces(bicho('a', 58), bicho('b', 100)), 0);
    assert.equal(veces(bicho('a', 100, 'enferma'), bicho('b', 100)), 0);
    assert.equal(veces(bicho('a', 100, 'hambrienta'), bicho('b', 100)), 0);
    assert.ok(veces(bicho('a', 100), bicho('b', 60)) < veces(bicho('a', 100), bicho('b', 100)));
    const mucho = veces(bicho('a', 100), bicho('b', 100));
    assert.ok(mucho > 180 && mucho < 320, `${mucho}`);
  });

  it('bailan a la vez, al mismo compás y mirándose', () => {
    for (const especie of ESPECIES) {
      for (const edad of EDADES) {
        const una = contexto({ uid: 'una', especie, edad, dado: dadoDe(`${especie}${edad}`) });
        const otra = contexto({ uid: 'otra', especie: 'gatito', hechura: 'gordita', punto: { x: 230, y: 320 }, dado: dadoDe('otra') });
        const escena = escenaDe('bailar', una, otra);
        const bailes = (p: Paso[]) => p.flatMap((x) => (x.haz === 'pose' && x.pose === 'baile' ? [x] : []));
        const [a, b] = [bailes(escena.una), bailes(escena.otra!)];
        assert.equal(a.length, 2);
        assert.deepEqual(a.map((x) => x.ms), b.map((x) => x.ms));
        assert.ok(a.every((x) => x.mira === 'otra') && b.every((x) => x.mira === 'una'));
      }
    }
  });
});

describe('abandonada', () => {
  it('se nota desde 58, y mucho por debajo de 40', () => {
    assert.equal(abandono(59), 0);
    assert.ok(abandono(41) > abandono(55));
    assert.ok(abandono(39) > abandono(41) * 2);
    assert.ok(parte(pesos(59), 'abandono') === 0);
    // Que llore, pasee y duerma también: sin saturar.
    assert.ok(parte(pesos(10), 'abandono') < 0.45);
  });

  it('en rojo se aparta y mira a las demás; a medias, sólo un suspiro o una mirada', () => {
    const vecina = {
      uid: 'otra', punto: { x: 80, y: 200 }, especie: 'perro' as const, humor: 'normal' as const, durmiendo: false,
      libre: true, realce: 0,
    };
    let rincones = 0;
    for (let i = 0; i < 60; i += 1) {
      const rojo = guionDe('abandono', contexto({ felicidad: 20, vecinas: [vecina], dado: dadoDe(`r${i}`) }));
      assert.ok(poses(rojo).every((p) => PENAS.includes(p)));
      const aparte = rojo.find((p) => p.haz === 'pose' && p.pose === 'rincon');
      if (aparte && aparte.haz === 'pose') {
        rincones += 1;
        assert.equal(aparte.mira, 'otra');
      }
      const medias = poses(guionDe('abandono', contexto({ felicidad: 48, vecinas: [vecina], dado: dadoDe(`m${i}`) })));
      assert.ok(medias.every((p) => p === 'suspiro' || p === 'espera'));
    }
    assert.ok(rincones > 10);
  });

  it('cuando las demás juegan, ella mira y no se apunta', () => {
    for (let i = 0; i < 40; i += 1) {
      const pasos = reaccionDe('juego', contexto({ felicidad: 20, dado: dadoDe(`j${i}`) }), { x: 300, y: 300 });
      if (pasos) assert.deepEqual(poses(pasos), ['rincon', 'suspiro']);
    }
  });
});

describe('las tres zonas de la caricia', () => {
  it('de arriba abajo: cabeza, barriga y pies, en todas', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const edad of EDADES) {
          const barbilla = medidasDe(e, v, edad).poses.idle.f[0]![5] / 128;
          const vistas = Array.from({ length: 101 }, (_, i) => zonaDe(i / 100, barbilla));
          assert.deepEqual([...new Set(vistas)], ['cabeza', 'barriga', 'pies'], `${e} ${v} ${edad}`);
          assert.ok(vistas.filter((z) => z === 'barriga').length >= 8, `${e} ${v} ${edad}`);
        }
      }
    }
  });

  it('en la raya no duda', () => {
    assert.equal(zonaDe(0.7, 0.69, 'cabeza'), 'cabeza');
    assert.equal(zonaDe(0.7, 0.69, null), 'barriga');
    assert.equal(zonaDe(0.75, 0.69, 'cabeza'), 'barriga');
  });

  it('abandonada o enferma, apagada', () => {
    assert.equal(mimoApagado(estado({ felicidad: 40 })), false);
    assert.equal(mimoApagado(estado({ felicidad: 39 })), true);
    assert.equal(mimoApagado(estado({ enferma: true })), true);
    assert.equal(poseDeMimo('pies', false), 'mimo_pies');
    assert.equal(poseDeMimo('barriga', true), 'triste_barriga');
    assert.equal(ritmoDe('triste_barriga', 'normal'), 'lento');
  });
});

describe('diez minutos de parque', () => {
  const NADA: Efectos<Ser> = { alMover() {}, alPlantar() {}, alBrincar() {}, alTemblar() {}, alVolar() {} };
  const visto = (felicidad: number) => {
    const m = mundoNuevo<Ser>(`f${felicidad}`, SUELO, NADA);
    const inicio = 1_000_000;
    ESPECIES.slice(0, 8).forEach((especie, i) => {
      const uid = `${especie}${i}`;
      m.seres.set(uid, serNuevo(
        { uid, especie, hechura: 'normal', edad: 'adulta', humor: 'normal', estado: estado({ felicidad }), destacada: false, dado: dadoDe(uid) },
        { x: 70 + (i % 4) * 70, y: 200 + Math.floor(i / 4) * 160 },
        inicio
      ));
    });
    const ms: Partial<Record<EstadoSprite, number>> = {};
    let ahora = inicio;
    while (ahora < inicio + 600_000) {
      const falta = latir(m, ahora);
      for (const v of m.seres.values()) {
        const pose = poseDe(v, ahora);
        ms[pose] = (ms[pose] ?? 0) + falta;
        assert.equal(typeof espejoDe(v, pose), 'boolean');
      }
      ahora += falta;
    }
    return (...cuales: EstadoSprite[]) => cuales.reduce((n, p) => n + (ms[p] ?? 0), 0) / (8 * 600_000);
  };

  it('las contentas hacen sus gracias a ratos; las abandonadas, ninguna', () => {
    const [bien, mal] = [visto(100), visto(20)];
    assert.ok(bien('feliz') > 0.01 && bien('feliz') < 0.15, `feliz ${bien('feliz')}`);
    assert.ok(bien('juntas') > 0.003 && bien('juntas') < 0.12, `juntas ${bien('juntas')}`);
    assert.equal(bien(...PENAS), 0);
    assert.equal(mal('feliz', 'juntas'), 0);
    assert.ok(mal(...PENAS) > 0.1 && mal(...PENAS) < 0.6, `penas ${mal(...PENAS)}`);
  });
});
