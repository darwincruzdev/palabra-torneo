import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { inflateSync } from 'node:zlib';
import {
  aHex,
  aRgb,
  cambiosDePaleta,
  claveColores,
  coloresClasicos,
  derivar,
  empaquetar,
  MUESTRARIO,
  normalizarColores,
  normalizarHex,
  paletasDe,
  ZONAS,
  type ColoresMascota,
  type Rgb,
} from '../src/game/colores';
import { adoptar, type Especie } from '../src/game/mascotas';
import { aBase64, crc32, deBase64, repintarPaleta, trozos } from '../src/game/png';
import { ZONAS_COLOR } from '../src/game/zonasColor';

const ESPECIES: Especie[] = ['conejo', 'gatito', 'hamster', 'panda', 'rana'];
const RAIZ = join(__dirname, '..', 'assets', 'mascotas');

function hoja(especie: Especie, pose: string, variante = ''): Uint8Array {
  return new Uint8Array(readFileSync(join(RAIZ, especie, variante, `${pose}.png`)));
}

/** Una hoja indexada de 8 bits, descodificada a mano: índices, paleta y transparencia. */
function descodificar(png: Uint8Array) {
  const lista = trozos(png)!;
  const datos = (tipo: string) =>
    lista.filter((t) => t.tipo === tipo).map((t) => png.subarray(t.inicio, t.inicio + t.largo));
  const ihdr = new DataView(datos('IHDR')[0].buffer, datos('IHDR')[0].byteOffset);
  const [ancho, alto, bits, tipo] = [ihdr.getUint32(0), ihdr.getUint32(4), ihdr.getUint8(8), ihdr.getUint8(9)];
  assert.equal(bits, 8, 'indexada de 8 bits');
  assert.equal(tipo, 3, 'con paleta');
  const crudo = inflateSync(Buffer.concat(datos('IDAT')));
  const indices = new Uint8Array(ancho * alto);
  let previa = new Uint8Array(ancho);
  for (let y = 0; y < alto; y += 1) {
    const filtro = crudo[y * (ancho + 1)];
    const fila = crudo.subarray(y * (ancho + 1) + 1, (y + 1) * (ancho + 1));
    const hecha = new Uint8Array(ancho);
    for (let x = 0; x < ancho; x += 1) {
      const a = x > 0 ? hecha[x - 1] : 0;
      const b = previa[x];
      const c = x > 0 ? previa[x - 1] : 0;
      const p = a + b - c;
      const paeth =
        Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
          ? a
          : Math.abs(p - b) <= Math.abs(p - c)
            ? b
            : c;
      const sumar = [0, a, b, (a + b) >> 1, paeth][filtro];
      hecha[x] = (fila[x] + sumar) & 255;
    }
    indices.set(hecha, y * ancho);
    previa = hecha;
  }
  const plte = datos('PLTE')[0];
  const trns = datos('tRNS')[0] ?? new Uint8Array();
  const paleta: Rgb[] = [];
  for (let i = 0; i < plte.length; i += 3) paleta.push([plte[i], plte[i + 1], plte[i + 2]]);
  const alfa = (i: number) => (i < trns.length ? trns[i] : 255);
  return { ancho, alto, indices, paleta, alfa, trns };
}

/** Cuántos píxeles opacos hay de cada color. */
function cuenta(png: Uint8Array): Map<number, number> {
  const { indices, paleta, alfa } = descodificar(png);
  const mapa = new Map<number, number>();
  for (const i of indices) {
    if (alfa(i) === 0) continue;
    const c = empaquetar(paleta[i]);
    mapa.set(c, (mapa.get(c) ?? 0) + 1);
  }
  return mapa;
}

const NEGRO: ColoresMascota = { principal: '#3A3640', secundario: '#5A5560', ojos: '#E3B52E' };

describe('normalizar colores', () => {
  it('un hex como se guarda: con almohadilla y en mayúsculas', () => {
    assert.equal(normalizarHex('#a1b2c3'), '#A1B2C3');
    assert.equal(normalizarHex('a1b2c3'), '#A1B2C3');
    assert.equal(normalizarHex(' #abc '), '#AABBCC');
    for (const malo of ['#12345', '#1234567', 'rojo', '#GGGGGG', '', 7, null]) {
      assert.equal(normalizarHex(malo), null, String(malo));
    }
  });

  it('las tres zonas o nada', () => {
    assert.deepEqual(normalizarColores({ principal: '#ff0000', secundario: '00ff00', ojos: '#00F' }), {
      principal: '#FF0000',
      secundario: '#00FF00',
      ojos: '#0000FF',
    });
    assert.equal(normalizarColores({ principal: '#FF0000', secundario: '#00FF00' }), null);
    assert.equal(normalizarColores({ ...NEGRO, cola: '#FFFFFF' }), null);
    assert.equal(normalizarColores({ ...NEGRO, ojos: 'azul' }), null);
    assert.equal(normalizarColores(undefined), null);
    assert.equal(normalizarColores('#FFFFFF'), null);
  });

  it('al adoptar se guardan limpios, o no se guardan', () => {
    assert.deepEqual(adoptar('gatito', 'Hollín', 0, '2026-12-19', NEGRO).colores, NEGRO);
    assert.equal('colores' in adoptar('gatito', 'Hollín', 0, '2026-12-19'), false);
    assert.equal('colores' in adoptar('gatito', 'Hollín', 0, '2026-12-19', { principal: 'x' } as never), false);
  });

  it('hex y rgb van y vuelven', () => {
    assert.deepEqual(aRgb('#3C8DDB'), [60, 141, 219]);
    assert.equal(aHex([60, 141, 219]), '#3C8DDB');
    assert.equal(claveColores(NEGRO), '3A3640-5A5560-E3B52E');
  });
});

describe('las paletas', () => {
  it('cada especie tiene la clásica y de seis a ocho más, todas válidas y distintas', () => {
    for (const e of ESPECIES) {
      const paletas = paletasDe(e);
      assert.equal(paletas[0].nombre, 'Clásico');
      assert.deepEqual(paletas[0].colores, coloresClasicos(e));
      assert.ok(paletas.length - 1 >= 6 && paletas.length - 1 <= 8, e);
      for (const p of paletas) assert.deepEqual(normalizarColores(p.colores), p.colores, `${e} ${p.nombre}`);
      assert.equal(new Set(paletas.map((p) => claveColores(p.colores))).size, paletas.length, e);
    }
  });

  it('el muestrario son hex válidos y sin repetir', () => {
    for (const c of MUESTRARIO) assert.equal(normalizarHex(c), c);
    assert.equal(new Set(MUESTRARIO).size, MUESTRARIO.length);
  });

  it('los clásicos son la base de cada zona de los generadores', () => {
    assert.deepEqual(coloresClasicos('panda'), { principal: '#FDF4E4', secundario: '#42384A', ojos: '#0E0A12' });
    assert.equal(coloresClasicos('gatito').principal, aHex(ZONAS_COLOR.gatito.principal[0].rgb));
  });
});

describe('derivar sombras, brillos y bordes', () => {
  const luz = ([r, g, b]: Rgb) => (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
  const gato = ZONAS_COLOR.gatito.principal;
  const de = (nombre: string) => gato.find((c) => c.nombre === nombre)!.rgb;
  const base = de('FUR');

  it('con la base clásica sale el dibujo clásico, exacto', () => {
    for (const e of ESPECIES) {
      for (const zona of ZONAS) {
        const [b, ...resto] = ZONAS_COLOR[e][zona];
        for (const rol of [b, ...resto]) assert.deepEqual(derivar(b.rgb, rol.rgb, b.rgb), rol.rgb);
      }
      assert.equal(cambiosDePaleta(e, coloresClasicos(e)).size, 0, e);
    }
  });

  it('la base pasa tal cual, y cada rol guarda su lado: la sombra más oscura, el brillo más claro', () => {
    for (const nueva of ['#3C8DDB', '#7A4E36', '#9EA3AE', '#E5533D'].map(aRgb)) {
      assert.deepEqual(derivar(base, base, nueva), nueva);
      assert.ok(luz(derivar(base, de('FUR_SH'), nueva)) < luz(nueva));
      assert.ok(luz(derivar(base, de('FUR_HI'), nueva)) > luz(nueva));
      assert.ok(luz(derivar(base, de('OUT'), nueva)) < luz(derivar(base, de('FUR_SH'), nueva)));
    }
  });

  it('el tono gira con la base: un gato azul tiene sombras azules', () => {
    const azul = aRgb('#3C8DDB');
    const [r, , b] = derivar(base, de('FUR_SH'), azul);
    assert.ok(b > r + 40);
  });

  it('en un negro y en un blanco la sombra y el brillo se siguen viendo', () => {
    for (const extremo of [aRgb('#111111'), aRgb('#FFFFFF')]) {
      const sombra = derivar(base, de('FUR_SH'), extremo);
      const brillo = derivar(base, de('FUR_HI'), extremo);
      assert.notDeepEqual(sombra, extremo);
      assert.notDeepEqual(brillo, extremo);
      assert.ok(Math.abs(luz(sombra) - luz(extremo)) >= 0.04 || Math.abs(luz(brillo) - luz(extremo)) >= 0.04);
    }
  });

  it('los cambios cubren todos los colores de las zonas que cambian', () => {
    const cambios = cambiosDePaleta('gatito', NEGRO);
    for (const zona of ZONAS) {
      for (const c of ZONAS_COLOR.gatito[zona]) assert.ok(cambios.has(empaquetar(c.rgb)), c.nombre);
    }
    // Sólo el principal: ni la barriga ni los ojos.
    const solo = cambiosDePaleta('gatito', { ...coloresClasicos('gatito'), principal: '#3A3640' });
    assert.equal(solo.size, ZONAS_COLOR.gatito.principal.length);
  });
});

describe('las hojas son PNG indexados y cada color de zona sólo está en el bicho', () => {
  it('todas: indexadas, de 8 bits, y con su transparente', () => {
    let n = 0;
    for (const e of ESPECIES) {
      for (const variante of ['', 'flaco', 'enclenque', 'obeso']) {
        for (const archivo of readdirSync(join(RAIZ, e, variante)).filter((f) => f.endsWith('.png'))) {
          const { trns, paleta } = descodificar(hoja(e, archivo.slice(0, -4), variante));
          assert.ok(trns.length >= 1 && trns[0] === 0, `${e}/${variante}/${archivo}`);
          assert.ok(paleta.length <= 256);
          n += 1;
        }
      }
    }
    assert.equal(n, 400);
  });

  it('cada color de zona está una sola vez en la paleta', () => {
    for (const e of ESPECIES) {
      const zona = ZONAS.flatMap((z) => ZONAS_COLOR[e][z].map((c) => empaquetar(c.rgb)));
      for (const pose of ['idle', 'eat', 'hungry', 'happy']) {
        const { paleta } = descodificar(hoja(e, pose));
        for (const c of zona) assert.ok(paleta.filter((p) => empaquetar(p) === c).length <= 1);
      }
    }
  });
});

describe('repintar la paleta', () => {
  it('sale un PNG válido: todos los trozos con su CRC bien', () => {
    const nueva = repintarPaleta(hoja('gatito', 'idle'), cambiosDePaleta('gatito', NEGRO))!;
    const vista = new DataView(nueva.buffer, nueva.byteOffset);
    for (const t of trozos(nueva)!) {
      assert.equal(vista.getUint32(t.inicio + t.largo), crc32(nueva, t.inicio - 4, t.inicio + t.largo), t.tipo);
    }
  });

  it('el CRC-32 es el de siempre', () => {
    assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
    assert.equal(crc32(new Uint8Array()), 0);
  });

  it('sólo cambia la paleta: mismos índices, misma transparencia, mismo tamaño', () => {
    const antes = hoja('panda', 'happy');
    const despues = repintarPaleta(antes, cambiosDePaleta('panda', paletasDe('panda')[1].colores))!;
    assert.equal(despues.length, antes.length);
    const a = descodificar(antes);
    const b = descodificar(despues);
    assert.deepEqual(b.indices, a.indices);
    assert.deepEqual(b.trns, a.trns);
    const plte = trozos(antes)!.find((t) => t.tipo === 'PLTE')!;
    for (let i = 0; i < antes.length; i += 1) {
      const enPaleta = i >= plte.inicio && i < plte.inicio + plte.largo + 4;
      if (!enPaleta) assert.equal(despues[i], antes[i], `byte ${i}`);
    }
  });

  it('el bicho sale con sus colores, píxel a píxel', () => {
    const cambios = cambiosDePaleta('gatito', NEGRO);
    const antes = cuenta(hoja('gatito', 'idle'));
    const despues = cuenta(repintarPaleta(hoja('gatito', 'idle'), cambios)!);
    const fur = empaquetar(ZONAS_COLOR.gatito.principal[0].rgb);
    assert.ok((antes.get(fur) ?? 0) > 100);
    assert.equal(despues.get(fur), undefined);
    assert.equal(despues.get(empaquetar(aRgb(NEGRO.principal))), antes.get(fur));
    assert.equal(despues.get(empaquetar(aRgb(NEGRO.ojos))), antes.get(empaquetar(ZONAS_COLOR.gatito.ojos[0].rgb)));
  });

  it('la comida y los efectos no cambian: pescado, burbuja, corazones', () => {
    const cambios = cambiosDePaleta('gatito', NEGRO);
    const nuevos = new Set([...cambios.values()].map(empaquetar));
    const zona = new Set(cambios.keys());
    for (const pose of ['eat', 'hungry', 'happy', 'pet', 'celebrate']) {
      const antes = cuenta(hoja('gatito', pose));
      const despues = cuenta(repintarPaleta(hoja('gatito', pose), cambios)!);
      for (const [color, n] of antes) {
        if (zona.has(color) || nuevos.has(color)) continue;
        assert.equal(despues.get(color), n, `${pose}: ${aHex([color >> 16, (color >> 8) & 255, color & 255])}`);
      }
    }
    // El borde del pescado (el gemelo del contorno) sigue ahí, sin pintar.
    const out = ZONAS_COLOR.gatito.principal.find((c) => c.nombre === 'OUT')!.rgb;
    const gemelos = [...cuenta(hoja('gatito', 'eat')).keys()].filter(
      (c) => c !== empaquetar(out) && Math.abs((c & 255) - out[2]) <= 1 && c >> 8 === empaquetar(out) >> 8
    );
    assert.ok(gemelos.length > 0);
    for (const g of gemelos) assert.equal(cambios.has(g), false);
  });

  it('a una hoja sin paleta no le hace nada', () => {
    assert.equal(repintarPaleta(new Uint8Array([1, 2, 3]), new Map()), null);
  });

  it('base64 de ida y vuelta, también con relleno', () => {
    for (const largo of [0, 1, 2, 3, 4, 5, 300]) {
      const bytes = new Uint8Array(largo).map((_, i) => (i * 37 + 11) & 255);
      assert.deepEqual(deBase64(aBase64(bytes)), bytes);
      assert.equal(aBase64(bytes), Buffer.from(bytes).toString('base64'));
    }
  });
});
