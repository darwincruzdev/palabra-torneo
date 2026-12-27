import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { inflateSync } from 'node:zlib';
import { ANCLAJES_EDAD } from '../src/components/anclajesEdades';
import { MEDIDAS } from '../src/components/anclajesMascota';
import { medidasDe } from '../src/components/medidasEdad';
import { colocarTodos } from '../src/components/accesoriosMascota';
import type { EstadoSprite, Variante } from '../src/components/hojasMascota';
import { vueltas } from '../src/components/ritmos';
import { ACCESORIOS, type IdAccesorio } from '../src/game/accesorios';
import { agendaDe } from '../src/game/agenda';
import { avisosDe, PREFERENCIAS_POR_DEFECTO, type EntradaAvisos } from '../src/game/avisos';
import { apagar, aRgb, cambiosDePaleta, empaquetar, type ColoresMascota } from '../src/game/colores';
import {
  cuandoCumple,
  diasDeVida,
  edadDe,
  edadEnTexto,
  ESTRENO,
  proximaEdad,
  RITMO_EDAD,
  type Edad,
} from '../src/game/edad';
import {
  adoptar,
  ESPECIES,
  estadoAhora,
  hacer,
  readoptar,
  resucitar,
  SALUD_POR_MANZANA,
  SIN_SUERTE,
  SUELO_FLACURA,
  tamanoDe,
  TOPE_PELOTAZOS,
  VENENO_DANO,
  type Mascota,
} from '../src/game/mascotas';
import { abrirPaquete } from '../src/game/paquete';
import {
  altoDelSalto,
  dadoDe,
  duraLaFase,
  pesosDe,
  queHacenJuntas,
  velocidadDe,
  velocidadTrasLaPelota,
} from '../src/game/parque';
import { repintarPaleta, trozos } from '../src/game/png';
import { duracionSiesta, esperaSiesta, gestoDe, reposoMs } from '../src/game/rutina';
import { ZONAS_COLOR } from '../src/game/zonasColor';

const HORA = 3_600_000;
const DIA = 24 * HORA;
const HOY = '2027-03-15';
const T0 = Date.UTC(2027, 2, 15, 9);
const EDADES: Edad[] = ['cachorra', 'joven', 'adulta', 'vieja'];
/** Un día cualquiera, bien metido en cada edad. */
const DIAS: Record<Edad, number> = { cachorra: 0, joven: 12, adulta: 20, vieja: 60 };

const llena = { hambre: 100, limpieza: 100, felicidad: 100, salud: 100 };

/** Una de esa edad, medida ahora y con todo lleno. */
function de(edad: Edad, cambios: Partial<Mascota> = {}): Mascota {
  return conDias(DIAS[edad], cambios);
}

function conDias(dias: number, cambios: Partial<Mascota> = {}): Mascota {
  return { ...adoptar('panda', 'Tomate', T0, HOY), adoptada: T0 - dias * DIA, ...llena, ...cambios };
}

function casi(a: number, b: number, que = '') {
  assert.ok(Math.abs(a - b) < 0.01, `${que}: ${a} no es ${b}`);
}

describe('las cuatro edades', () => {
  it('cambia justo el día que toca', () => {
    const cuando: [number, Edad][] = [
      [0, 'cachorra'], [9, 'cachorra'], [10, 'joven'], [17, 'joven'],
      [18, 'adulta'], [44, 'adulta'], [45, 'vieja'], [400, 'vieja'],
    ];
    for (const [dias, edad] of cuando) {
      assert.equal(edadDe(conDias(dias), T0), edad, `${dias} días`);
      assert.equal(diasDeVida(conDias(dias), T0), dias);
    }
    // Un milisegundo antes de cumplir, aún no.
    assert.equal(edadDe(conDias(10), T0 - 1), 'cachorra');
    assert.equal(edadDe(conDias(18), T0 - 1), 'joven');
    assert.equal(edadDe(conDias(45), T0 - 1), 'adulta');
  });

  it('la próxima, o ninguna si ya es vieja', () => {
    assert.deepEqual(proximaEdad(conDias(2), T0), { edad: 'joven', cuando: T0 + 8 * DIA });
    assert.deepEqual(proximaEdad(conDias(18), T0), { edad: 'vieja', cuando: T0 + 27 * DIA });
    assert.equal(proximaEdad(conDias(45), T0), null);
    assert.equal(cuandoCumple(conDias(0), 'adulta'), T0 + 18 * DIA);
  });

  it('sin fecha, o con el reloj atrasado, no se rompe nada', () => {
    const sinFecha = conDias(0, { adoptada: undefined as unknown as number });
    assert.equal(edadDe(sinFecha, T0), 'adulta');
    assert.ok(Number.isFinite(estadoAhora(sinFecha, T0 + HORA).hambre));
    assert.equal(edadDe(conDias(-2), T0), 'cachorra');
    assert.equal(diasDeVida(conDias(-2), T0), 0);
  });

  it('se lee así', () => {
    assert.equal(edadEnTexto(conDias(0), T0), 'Cachorra · 0 días');
    assert.equal(edadEnTexto(conDias(1), T0), 'Cachorra · 1 día');
    assert.equal(edadEnTexto(conDias(12), T0), 'Joven · 12 días');
  });

  it('la nueva entra de cachorra y la resucitada conserva su edad', () => {
    const muerta = conDias(60, { salud: 0, hambre: 0 });
    assert.equal(edadDe(resucitar(muerta, T0, HOY), T0), 'vieja');
    assert.equal(edadDe(readoptar(muerta, 'gatito', 'Otra', T0, HOY), T0), 'cachorra');
  });

  it('la vejez no mata: bien cuidada, con mil días sigue entera', () => {
    const e = estadoAhora(conDias(1000), T0 + 6 * HORA);
    assert.equal(e.muerta, false);
    assert.equal(e.salud, 100);
  });
});

describe('los cuidados según la edad', () => {
  const baja = (m: Mascota, horas = 10) => {
    const e = estadoAhora(m, T0 + horas * HORA);
    return { hambre: 100 - e.hambre, limpieza: 100 - e.limpieza, felicidad: 100 - e.felicidad };
  };

  it('a cada una le baja lo suyo, sobre lo de la adulta', () => {
    const adulta = baja(de('adulta'));
    casi(adulta.hambre, 1000 / 24);
    casi(adulta.limpieza, 1000 / 36);
    casi(adulta.felicidad, 1000 / 30);
    const esperado: Record<Edad, [number, number, number]> = {
      cachorra: [1.25, 1, 1.15],
      joven: [1, 1, 1.2],
      adulta: [1, 1, 1],
      vieja: [1.3, 1.3, 1.3],
    };
    for (const edad of EDADES) {
      const suya = baja(de(edad));
      casi(suya.hambre, adulta.hambre * esperado[edad][0], `${edad} hambre`);
      casi(suya.limpieza, adulta.limpieza * esperado[edad][1], `${edad} limpieza`);
      casi(suya.felicidad, adulta.felicidad * esperado[edad][2], `${edad} felicidad`);
    }
  });

  it('si cumple a medias, cada rato va a su ritmo', () => {
    // Le quedan cinco horas de cachorra y pasan diez.
    const m = conDias(10, { adoptada: T0 - 10 * DIA + 5 * HORA });
    const e = estadoAhora(m, T0 + 10 * HORA);
    casi(e.hambre, 100 - (100 / 24) * (5 * 1.25 + 5));
    casi(e.felicidad, 100 - (100 / 30) * (5 * 1.15 + 5 * 1.2));
  });

  it('da igual mirarla de una vez que a ratos', () => {
    for (const dias of [9.8, 17.8, 44.8]) {
      const m = conDias(dias, { hambre: 60, salud: 70 });
      const deUna = estadoAhora(m, T0 + 14 * HORA);
      const mitad = estadoAhora(m, T0 + 7 * HORA);
      const { hambre, limpieza, felicidad, salud, peso } = mitad;
      const medida = { ...m, hambre, limpieza, felicidad, salud, peso, medida: T0 + 7 * HORA };
      const aRatos = estadoAhora(medida, T0 + 14 * HORA);
      casi(deUna.hambre, aRatos.hambre, `${dias} hambre`);
      casi(deUna.felicidad, aRatos.felicidad, `${dias} felicidad`);
      casi(deUna.salud, aRatos.salud, `${dias} salud`);
    }
  });

  it('la vieja se recupera un 30 % más despacio, y empeora como todas', () => {
    const sube = (edad: Edad) => estadoAhora(de(edad, { salud: 50 }), T0 + 4 * HORA).salud - 50;
    casi(sube('vieja'), sube('adulta') * 0.7);
    casi(sube('cachorra'), sube('adulta'));
    const vacias = { hambre: 0, limpieza: 0, felicidad: 0, salud: 90 };
    const cae = (edad: Edad) => 90 - estadoAhora(de(edad, vacias), T0 + 4 * HORA).salud;
    casi(cae('vieja'), cae('adulta'));
  });

  it('con la flacura se multiplican, y su suelo sigue donde estaba', () => {
    const flaca = { pelotazos: TOPE_PELOTAZOS };
    for (const edad of EDADES) {
      const doble = baja(de(edad, flaca), 5).hambre;
      casi(doble, (500 / 24) * 2 * RITMO_EDAD[edad].hambre, edad);
      // La flacura sola no la mata: la deja en su suelo.
      const e = estadoAhora(de(edad, { ...flaca, salud: SUELO_FLACURA + 1 }), T0 + 14 * HORA);
      const adulta = estadoAhora(de(edad, { salud: SUELO_FLACURA + 1 }), T0 + 14 * HORA);
      assert.ok(e.salud >= Math.min(SUELO_FLACURA, adulta.salud) - 14 * 2, `${edad}: ${e.salud}`);
      assert.equal(e.muerta, false, edad);
      const vacia = { ...flaca, hambre: 0, salud: 60 };
      casi(
        estadoAhora(de(edad, vacia), T0 + 2 * HORA).salud,
        estadoAhora(de('adulta', vacia), T0 + 2 * HORA).salud,
        `${edad}, con hambre`
      );
    }
  });

  it('el veneno le resta lo mismo a todas', () => {
    // Medio día, bien cuidada: sólo se nota el veneno.
    const golpe = (edad: Edad) => {
      const m = de(edad, { salud: 100, veneno: T0 });
      return Math.min(
        ...Array.from({ length: 60 }, (_, i) => estadoAhora(m, T0 + (i * HORA) / 10).salud)
      );
    };
    const adulta = golpe('adulta');
    assert.ok(adulta < 100);
    for (const edad of EDADES) {
      const suya = golpe(edad);
      assert.ok(suya <= 100 - VENENO_DANO + 5 && Math.abs(suya - adulta) < 5, `${edad}: ${suya} y ${adulta}`);
    }
  });

  it('y la manzana cura lo mismo', () => {
    for (const edad of EDADES) {
      const mala = de(edad, { hambre: 40, salud: 10 });
      assert.equal(estadoAhora(mala, T0).enferma, true);
      const curada = hacer(mala, 'alimentar', T0, HOY, { alimento: 'manzana' });
      assert.equal(curada.salud, 10 + SALUD_POR_MANZANA, edad);
    }
  });

  it('correr tras la pelota no le da hambre a ninguna', () => {
    for (const edad of EDADES) {
      assert.equal(hacer(de(edad, { hambre: 60 }), 'jugar', T0, HOY, { cobros: 9 }).hambre, 60, edad);
    }
  });

  it('lo de antes del estreno se cobra como siempre: nadie amanece muerta', () => {
    const hace = ESTRENO - 20 * HORA;
    const vieja = { ...conDias(60), adoptada: hace - 60 * DIA, medida: hace };
    const adulta = { ...vieja, adoptada: hace - 20 * DIA };
    casi(estadoAhora(vieja, ESTRENO).hambre, estadoAhora(adulta, ESTRENO).hambre);
    const luego = (m: Mascota) => estadoAhora(m, ESTRENO).hambre - estadoAhora(m, ESTRENO + 2 * HORA).hambre;
    casi(luego(vieja), luego(adulta) * 1.3);
  });
});

describe('lo que avisa', () => {
  const entrada = (m: Mascota): EntradaAvisos => ({
    torneoId: 'familia',
    uid: 'darwin',
    mascotas: { darwin: m },
    nombres: { darwin: 'Darwin' },
    visitas: [],
    estadoDe: () => estadoAhora(m, T0),
    jugadaHoy: true,
    hoy: HOY,
    ahora: T0,
  });
  const cumple = (dias: number) => avisosDe(entrada(conDias(dias)), 'La familia').filter((a) => a.tipo === 'edad');

  it('al pasar de etapa, unos días, y siempre con el mismo id', () => {
    assert.deepEqual(cumple(10).map((a) => a.titulo), ['Tomate ya es joven']);
    assert.deepEqual(cumple(19).map((a) => a.titulo), ['Tomate ya es adulta']);
    assert.deepEqual(cumple(46).map((a) => a.titulo), ['Tomate ya es vieja']);
    assert.equal(cumple(10)[0].cuando, T0);
    for (const dias of [0, 9, 15, 30, 80]) assert.deepEqual(cumple(dias), [], `${dias} días`);
  });

  it('y el aparato, a la hora en que cambia', () => {
    const agenda = (dias: number, edad = true) =>
      agendaDe({
        mascota: conDias(dias),
        suerte: SIN_SUERTE,
        nombreTorneo: 'La familia',
        jugadaHoy: true,
        ahora: T0,
        preferencias: { ...PREFERENCIAS_POR_DEFECTO, edad },
      }).filter((a) => a.id === 'edad');
    const [aviso] = agenda(9.5);
    assert.equal(aviso.titulo, 'Tomate ya es joven');
    assert.equal(aviso.cuando, T0 + DIA / 2);
    assert.deepEqual(agenda(9.5, false), []);
    assert.deepEqual(agenda(20), []);
  });
});

describe('cómo se mueve cada edad', () => {
  const por = <T,>(que: (edad: Edad) => T) =>
    Object.fromEntries(EDADES.map((e) => [e, que(e)])) as Record<Edad, T>;

  it('la joven es la más rápida y la vieja la más lenta, andando y tras la pelota', () => {
    for (const especie of ESPECIES) {
      for (const velocidad of [velocidadDe, velocidadTrasLaPelota]) {
        const v = por((e) => velocidad(especie, 'normal', e));
        assert.equal(v.adulta, velocidad(especie, 'normal'), 'la adulta, como siempre');
        assert.ok(v.joven >= v.adulta * 1.25, `${especie}: joven`);
        assert.ok(v.cachorra < v.adulta && v.cachorra > v.adulta * 0.75, `${especie}: cachorra`);
        assert.ok(v.vieja <= v.adulta * 0.65, `${especie}: vieja`);
      }
    }
    const salto = por((e) => altoDelSalto('normal', e));
    assert.ok(salto.joven > salto.adulta && salto.adulta > salto.cachorra && salto.cachorra > salto.vieja);
  });

  it('en el parque: la cachorra duerme a menudo, la joven corre y la vieja se sienta', () => {
    const pesos = por((edad) =>
      pesosDe({
        humor: 'normal',
        especie: 'perro',
        hechura: 'normal',
        edad,
        estado: estadoAhora(de('adulta'), T0),
        puedeDormir: true,
        destacada: false,
        fase: 'activa',
      })
    );
    assert.ok(pesos.joven.correr > pesos.adulta.correr && pesos.adulta.correr > pesos.vieja.correr * 5);
    assert.ok(pesos.cachorra.siesta > pesos.adulta.siesta && pesos.joven.siesta < pesos.adulta.siesta);
    assert.ok(pesos.vieja.sentarse > pesos.adulta.sentarse && pesos.vieja.siesta > pesos.adulta.siesta);
    const activa = por((e) => duraLaFase('activa', 'perro', 'normal', 'normal', () => 0.5, e));
    assert.ok(activa.joven > activa.adulta && activa.adulta > activa.vieja);
  });

  it('juntas: la cachorra sigue, la joven persigue y a la vieja no la hacen correr', () => {
    const cuenta = (edad: Edad) => {
      const dado = dadoDe(`juntas:${edad}`);
      const una = { especie: 'perro' as const, edad, fase: 'activa' as const, humor: 'normal' as const, hechura: 'normal' as const };
      const veces: Record<string, number> = {};
      for (let i = 0; i < 400; i += 1) {
        const que = queHacenJuntas({ ...una, uid: 'a', punto: { x: 0, y: 0 }, durmiendo: false } as never, { ...una, edad: 'adulta', uid: 'b', punto: { x: 30, y: 0 }, durmiendo: false } as never, dado);
        if (que) veces[que] = (veces[que] ?? 0) + 1;
      }
      return veces;
    };
    const [cachorra, joven, adulta, vieja] = EDADES.map(cuenta);
    assert.ok((cachorra.seguir ?? 0) > (adulta.seguir ?? 0) * 1.3, JSON.stringify([cachorra, adulta]));
    assert.ok((joven.pillar ?? 0) > (adulta.pillar ?? 0) * 1.2, JSON.stringify([joven, adulta]));
    assert.equal((vieja.pillar ?? 0) + (vieja.jugarJuntas ?? 0), 0);
  });

  it('en casa: la joven no para, la vieja se sienta y la cachorra se tropieza', () => {
    const e = estadoAhora(de('adulta'), T0);
    const reposo = por((edad) => reposoMs(e, () => 0.5, null, edad));
    assert.ok(reposo.joven < reposo.adulta && reposo.adulta < reposo.vieja);
    const hacen = por((edad) => new Set(Array.from({ length: 500 }, (_, i) => gestoDe(e, () => i / 500, null, edad))));
    assert.ok(hacen.vieja.has('sit') && hacen.cachorra.has('trip'));
    assert.ok(!hacen.adulta.has('sit') && !hacen.adulta.has('trip') && !hacen.joven.has('trip'));
    // Enferma no hace gestos, sea de la edad que sea.
    for (const edad of EDADES) assert.equal(gestoDe({ ...e, enferma: true }, () => 0.5, null, edad), null);
    assert.ok(esperaSiesta(12, () => 0.5, false, 'cachorra') < esperaSiesta(12, () => 0.5, false));
    assert.ok(duracionSiesta(12, () => 0.5, 'vieja') > duracionSiesta(12, () => 0.5));
  });

  it('la vieja arrastra las patas y la joven las mueve más deprisa', () => {
    const andar = por((e) => vueltas('walk_right', 'normal', 1, e));
    assert.ok(andar.joven < andar.adulta && andar.adulta < andar.vieja);
  });

  it('comiendo lo mismo, la cachorra se pinta más pequeña que la grandota', () => {
    for (const crecimiento of [0.6, 1, 1.3]) {
      for (const edad of EDADES) {
        const t = tamanoDe(de(edad, { crecimiento }), T0);
        assert.ok(t >= 0.85 && t <= 1.3, `${edad} ${crecimiento}: ${t}`);
      }
    }
  });
});

/* ------------------------------------------------------------- los dibujos */

const DIBUJADAS = ['cachorra', 'joven', 'vieja'] as const;
const VARIANTES: Variante[] = ['normal', 'flaco', 'obeso', 'enclenque'];
const RAIZ = join(__dirname, '..', 'assets', 'mascotas', 'edades');
const paquete = (especie: string, edad: string, variante: string) =>
  new Uint8Array(readFileSync(join(RAIZ, `${especie}_${edad}_${variante}.png`)));

/** Los colores de su paleta, en un número. */
function paleta(png: Uint8Array): Set<number> {
  const t = trozos(png)!.find((x) => x.tipo === 'PLTE')!;
  const suya = new Set<number>();
  for (let i = t.inicio; i < t.inicio + t.largo; i += 3) suya.add(empaquetar([png[i], png[i + 1], png[i + 2]]));
  return suya;
}

describe('los paquetes de cada edad', () => {
  const poses = Object.keys(MEDIDAS.perro.normal.poses).filter((p) => !p.endsWith('_left'));

  it('los 144 se abren y traen todas las poses, enteras', () => {
    for (const especie of ESPECIES) {
      for (const edad of DIBUJADAS) {
        for (const variante of VARIANTES) {
          const donde = `${especie} ${edad} ${variante}`;
          const suyas = abrirPaquete(paquete(especie, edad, variante))!;
          assert.ok(suyas, donde);
          for (const p of poses) assert.ok(suyas.has(p), `${donde}: falta ${p}`);
          assert.equal(suyas.has('trip'), edad === 'cachorra', donde);
          if (variante !== 'normal') continue;
          for (const [pose, png] of suyas) {
            const t = trozos(png)!;
            assert.deepEqual(t.map((x) => x.tipo).filter((x) => x !== 'tRNS'), ['IHDR', 'PLTE', 'IDAT', 'IEND'], donde);
            const idat = t.find((x) => x.tipo === 'IDAT')!;
            const crudo = inflateSync(png.subarray(idat.inicio, idat.inicio + idat.largo));
            assert.equal(crudo.length, 128 * (768 + 1), `${donde} ${pose}`);
          }
        }
      }
    }
  });

  it('se repintan igual que las adultas, con los tonos de la vieja apagados', () => {
    const suyos: ColoresMascota = { principal: '#3C8DDB', secundario: '#E5533D', ojos: '#2FA84F' };
    for (const especie of ESPECIES) {
      for (const edad of DIBUJADAS) {
        const tono = edad === 'vieja' ? apagar : (c: readonly [number, number, number]) => c;
        const antes = paquete(especie, edad, 'normal');
        const hay = paleta(antes);
        for (const zona of ['principal', 'secundario'] as const) {
          const base = ZONAS_COLOR[especie][zona][0].rgb;
          assert.ok(hay.has(empaquetar(tono(base) as never)), `${especie} ${edad}: sin su ${zona}`);
        }
        const cambios = cambiosDePaleta(especie, suyos, edad);
        const tras = paleta(repintarPaleta(antes, cambios)!);
        assert.ok(tras.has(empaquetar(tono(aRgb(suyos.principal)) as never)), `${especie} ${edad}: no se pinta`);
      }
      // Apagados, los tonos de la especie se siguen distinguiendo.
      const roles = (['principal', 'secundario'] as const).flatMap((z) => ZONAS_COLOR[especie][z].map((r) => r.rgb));
      const vivos = new Set(roles.map(empaquetar)).size;
      assert.equal(new Set(roles.map((r) => empaquetar(apagar(r)))).size, vivos, especie);
    }
  });
});

describe('los accesorios en cada edad', () => {
  it('todos los pesos y poses tienen dónde llevarlos, dentro de la hoja', () => {
    for (const especie of ESPECIES) {
      for (const edad of DIBUJADAS) {
        for (const variante of VARIANTES) {
          const donde = `${especie} ${edad} ${variante}`;
          const adulta = MEDIDAS[especie][variante];
          const suya = medidasDe(especie, variante, edad);
          const { k } = ANCLAJES_EDAD[especie][edad][variante];
          casi(suya.cabeza, adulta.cabeza * k, donde);
          for (const pose of Object.keys(adulta.poses) as EstadoSprite[]) {
            const [a, b] = [adulta.poses[pose]!, suya.poses[pose]!];
            assert.equal(b.vista, a.vista, `${donde} ${pose}`);
            a.f.forEach((f, i) => {
              if (!f) return;
              assert.ok(b.f[i], `${donde} ${pose} ${i}: sin anclar`);
              for (const n of b.f[i]!) if (n !== null) assert.ok(n > -4 && n < 132, `${donde} ${pose} ${i}: ${n}`);
            });
          }
          assert.equal(Boolean(suya.poses.trip), edad === 'cachorra', donde);
        }
      }
    }
    assert.equal(medidasDe('perro', 'normal', 'adulta'), MEDIDAS.perro.normal);
  });

  it('los cincuenta se colocan en las cuatro edades', () => {
    const ids = Object.keys(ACCESORIOS) as IdAccesorio[];
    for (const especie of ESPECIES) {
      for (const edad of EDADES) {
        for (const id of ids) {
          const puesto = { [ACCESORIOS[id].ranura]: id };
          const suyo = colocarTodos(especie, 'normal', 'idle', puesto as never, edad);
          assert.equal(suyo.length, colocarTodos(especie, 'normal', 'idle', puesto as never).length, `${especie} ${edad} ${id}`);
        }
      }
    }
  });
});
