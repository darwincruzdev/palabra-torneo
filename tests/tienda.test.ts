import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ACCESORIOS,
  catalogo,
  comprarAccesorio,
  conAccesorio,
  normalizarAccesorios,
  ORDEN_DE_CAPAS,
  RANURAS,
  type IdAccesorio,
  type Ranura,
} from '../src/game/accesorios';
import {
  colocar,
  colocarTodos,
  DIBUJOS,
  escalas,
  SIN_CUELLO,
} from '../src/components/accesoriosMascota';
import { MEDIDAS } from '../src/components/anclajesMascota';
import type { EstadoSprite, Variante } from '../src/components/hojasMascota';
import { adoptar, ESPECIES, type Mascota } from '../src/game/mascotas';

/**
 * La tienda ampliada: dieciocho cosméticos en cuatro ranuras, con la espalda
 * pintada detrás del bicho.
 */

const VARIANTES: Variante[] = ['normal', 'flaco', 'enclenque', 'obeso'];
const IDS = Object.keys(ACCESORIOS) as IdAccesorio[];
const RAIZ = join(__dirname, '..');
const HOY = '2026-12-19';

const PRECIOS: Record<IdAccesorio, [Ranura, number]> = {
  gafas_sol: ['ojos', 1],
  gorro_navidad: ['cabeza', 3],
  gafas_meme: ['ojos', 5],
  gorra_atras: ['cabeza', 5],
  boina: ['cabeza', 8],
  sombrero_vaquero: ['cabeza', 15],
  casco_vikingo: ['cabeza', 30],
  corona: ['cabeza', 75],
  gafas_3d: ['ojos', 3],
  parche_pirata: ['ojos', 10],
  monoculo: ['ojos', 25],
  panuelo_rojo: ['cuello', 4],
  pajarita: ['cuello', 6],
  bufanda_rayas: ['cuello', 12],
  cadena_oro: ['cuello', 40],
  capa_roja: ['espalda', 35],
  alas_angel: ['espalda', 60],
  aura_dorada: ['espalda', 100],
};

describe('el catálogo', () => {
  it('son dieciocho, cada uno en su ranura y a su precio', () => {
    assert.equal(IDS.length, 18);
    assert.deepEqual(Object.keys(PRECIOS).sort(), [...IDS].sort());
    for (const id of IDS) {
      assert.deepEqual([ACCESORIOS[id].ranura, ACCESORIOS[id].precio], PRECIOS[id], id);
    }
  });

  it('cuatro ranuras: seis para la cabeza, cinco para los ojos, cuatro para el cuello y tres para la espalda', () => {
    assert.deepEqual([...RANURAS], ['cabeza', 'ojos', 'cuello', 'espalda']);
    const cuantos = Object.fromEntries(RANURAS.map((r) => [r, catalogo(r).length]));
    assert.deepEqual(cuantos, { cabeza: 6, ojos: 5, cuello: 4, espalda: 3 });
  });

  it('se recorre del más barato al más caro, todo o por ranura', () => {
    for (const lista of [catalogo(), ...RANURAS.map((r) => catalogo(r))]) {
      const precios = lista.map((id) => ACCESORIOS[id].precio);
      assert.deepEqual(precios, [...precios].sort((a, b) => a - b));
    }
    assert.equal(catalogo()[0], 'gafas_sol');
    assert.equal(catalogo().at(-1), 'aura_dorada');
    assert.equal(catalogo().length, 18);
  });

  it('sin nombres repetidos', () => {
    const nombres = IDS.map((id) => ACCESORIOS[id].nombre);
    assert.equal(new Set(nombres).size, nombres.length);
  });

  it('cada uno tiene su dibujo, y es ligero', () => {
    const imagenes = readFileSync(join(RAIZ, 'src', 'components', 'imagenesAccesorios.ts'), 'utf8');
    for (const id of IDS) {
      assert.ok(DIBUJOS[id], id);
      assert.ok(imagenes.includes(`accesorios/${id}.png'`), id);
      const peso = statSync(join(RAIZ, 'assets', 'mascotas', 'accesorios', `${id}.png`)).size;
      assert.ok(peso < 2048, `${id}: ${peso} bytes`);
    }
  });
});

describe('cuatro ranuras independientes', () => {
  it('se pone una en cada ranura sin tocar las otras', () => {
    let a = conAccesorio(undefined, 'espalda', 'capa_roja', IDS);
    a = conAccesorio(a, 'cuello', 'pajarita', IDS);
    a = conAccesorio(a, 'cabeza', 'corona', IDS);
    a = conAccesorio(a, 'ojos', 'monoculo', IDS);
    assert.deepEqual(a, { cabeza: 'corona', ojos: 'monoculo', cuello: 'pajarita', espalda: 'capa_roja' });
    a = conAccesorio(a, 'cuello', 'cadena_oro', IDS);
    assert.deepEqual(a, { cabeza: 'corona', ojos: 'monoculo', cuello: 'cadena_oro', espalda: 'capa_roja' });
    a = conAccesorio(a, 'espalda', null, IDS);
    assert.deepEqual(a, { cabeza: 'corona', ojos: 'monoculo', cuello: 'cadena_oro', espalda: null });
  });

  it('cada cosa sólo en la suya', () => {
    for (const id of IDS) {
      for (const r of RANURAS) {
        if (r === ACCESORIOS[id].ranura) continue;
        assert.throws(() => conAccesorio({}, r, id, IDS), `${id} en ${r}`);
      }
    }
  });

  it('las de antes, con sólo cabeza y ojos, se leen igual y se completan al tocarlas', () => {
    const vieja = { cabeza: 'gorro_navidad', ojos: 'gafas_sol' };
    assert.deepEqual(normalizarAccesorios(vieja), vieja);
    assert.deepEqual(conAccesorio(vieja, 'cuello', 'panuelo_rojo', IDS), {
      cabeza: 'gorro_navidad',
      ojos: 'gafas_sol',
      cuello: 'panuelo_rojo',
      espalda: null,
    });
  });
});

describe('comprar en la tienda ampliada', () => {
  const nueva = (): Mascota => adoptar('gatito', 'Bigotes', 0, HOY);

  it('cada uno cuesta lo suyo, ni un punto menos', () => {
    for (const id of IDS) {
      const precio = ACCESORIOS[id].precio;
      assert.deepEqual(comprarAccesorio(nueva(), id, precio - 1, HOY), { ok: false, motivo: 'sin-puntos' });
      const compra = comprarAccesorio(nueva(), id, precio, HOY);
      assert.ok(compra.ok, id);
      assert.equal(compra.mascota.gastado, precio);
      assert.equal(compra.mascota.accesorios?.[ACCESORIOS[id].ranura], id);
    }
  });

  it('comprar algo para la espalda no le quita lo que lleva en las otras', () => {
    let m = nueva();
    for (const id of ['gafas_sol', 'gorro_navidad', 'panuelo_rojo', 'alas_angel'] as IdAccesorio[]) {
      const compra = comprarAccesorio(m, id, 1000, HOY);
      assert.ok(compra.ok);
      m = compra.mascota;
    }
    assert.deepEqual(m.accesorios, {
      cabeza: 'gorro_navidad',
      ojos: 'gafas_sol',
      cuello: 'panuelo_rojo',
      espalda: 'alas_angel',
    });
    assert.equal(m.gastado, 1 + 3 + 4 + 60);
  });
});

describe('colocar lo del cuello y la espalda', () => {
  it('el cuello cae por debajo de los ojos, en la barbilla, y por encima de los pies', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        const f = MEDIDAS[e][v].poses.idle.f[0]!;
        const [, cabezaY, , ojosY, , cuelloY] = f;
        assert.ok(cuelloY > ojosY! + 12 && cuelloY < 120, `${e} ${v}: ${cuelloY}`);
        assert.ok(cabezaY < ojosY!, `${e} ${v}`);
      }
    }
  });

  it('la espalda va detrás y se escala con el cuerpo; lo demás, delante', () => {
    for (const id of IDS) {
      const sitio = colocar('panda', 'normal', 'idle', id)!;
      assert.equal(sitio.detras, ACCESORIOS[id].ranura === 'espalda', id);
    }
    const flaca = escalas(MEDIDAS.panda.enclenque, 'espalda');
    const gorda = escalas(MEDIDAS.panda.obeso, 'espalda');
    assert.ok(gorda[0] > flaca[0], 'más ancha en la gorda');
    assert.deepEqual(escalas(MEDIDAS.panda.normal, 'espalda'), [1, 1]);
  });

  it('el orden de las capas: espalda, bicho, cuello, cabeza y ojos', () => {
    assert.deepEqual([...ORDEN_DE_CAPAS], ['espalda', 'cuello', 'cabeza', 'ojos']);
    const todo = colocarTodos('conejo', 'flaco', 'idle', {
      ojos: 'gafas_3d',
      cabeza: 'boina',
      espalda: 'aura_dorada',
      cuello: 'bufanda_rayas',
    });
    assert.deepEqual(
      todo.map((c) => [c.id, c.detras]),
      [
        ['aura_dorada', true],
        ['bufanda_rayas', false],
        ['boina', false],
        ['gafas_3d', false],
      ]
    );
    // Y el sprite pinta las de detrás antes que la hoja, y las demás después.
    const sprite = readFileSync(join(RAIZ, 'src', 'components', 'SpriteMascota.tsx'), 'utf8').replace(/\r\n/g, '\n');
    const cuerpo = sprite.slice(sprite.indexOf('return (\n    <View'));
    const detras = cuerpo.indexOf('{detras.map(');
    const hoja = cuerpo.indexOf('styles.ventana');
    const encima = cuerpo.indexOf('{encima.map(');
    assert.ok(detras > 0 && detras < hoja && hoja < encima);
  });

  it('dormida no lleva nada, y al tumbarse se quita a medio camino', () => {
    for (const e of ESPECIES) {
      for (const id of IDS) {
        assert.equal(colocar(e, 'normal', 'sleeping', id), null, `${e} ${id}`);
        const tumbandose = colocar(e, 'normal', 'sleep', id);
        if (tumbandose) assert.ok(tumbandose.visible.includes(false), `${e} ${id}`);
      }
    }
  });

  it('de espaldas la capa va por delante, el gorro sigue y las gafas no se ven', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        assert.equal(MEDIDAS[e][v].poses.run_up.vista, 'espalda');
        for (const f of MEDIDAS[e][v].poses.run_up.f) {
          assert.ok(f && f[2] === null, `${e} ${v}`);
          assert.ok(Math.abs(f[0] - 64) <= 8 && f[1] > -8 && f[1] < f[5], `${e} ${v}: ${f}`);
        }
        assert.equal(colocar(e, v, 'run_up', 'capa_roja')!.detras, false);
        assert.equal(colocar(e, v, 'run_up', 'alas_angel')!.detras, false);
        assert.equal(colocar(e, v, 'run_up', 'aura_dorada')!.detras, true);
        assert.ok(colocar(e, v, 'run_up', 'boina')!.visible.every(Boolean));
        const gafas = colocar(e, v, 'run_up', 'gafas_sol');
        assert.ok(!gafas || !gafas.visible.includes(true), `${e} ${v}`);
      }
    }
  });

  it('comiendo, el cuello se quita para no tapar la comida; la espalda se queda', () => {
    assert.ok(SIN_CUELLO.includes('eat'));
    assert.ok(SIN_CUELLO.includes('run_up'));
    for (const e of ESPECIES) {
      assert.equal(colocar(e, 'normal', 'eat', 'bufanda_rayas'), null);
      assert.ok(colocar(e, 'normal', 'eat', 'capa_roja'));
    }
  });

  it('con la cara tapada se van las gafas, pero el cuello y la espalda siguen con la cabeza', () => {
    let vistos = 0;
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const pose of Object.keys(MEDIDAS[e][v].poses) as EstadoSprite[]) {
          const gafas = colocar(e, v, pose, 'monoculo');
          const gorro = colocar(e, v, pose, 'corona');
          const capa = colocar(e, v, pose, 'capa_roja');
          if (!gorro || !capa) continue;
          assert.deepEqual(capa.visible, gorro.visible, `${e} ${v} ${pose}`);
          if (!gafas) continue;
          gafas.visible.forEach((ve, i) => {
            if (!ve && gorro.visible[i]) vistos += 1;
          });
        }
      }
    }
    assert.ok(vistos > 0, 'hay poses con la cara tapada');
  });

  it('de perfil, lo que tiene dibujo de lado lo usa, y a la izquierda espejado', () => {
    for (const id of ['capa_roja', 'alas_angel', 'bufanda_rayas', 'gorra_atras'] as IdAccesorio[]) {
      const der = colocar('panda', 'normal', 'walk_right', id)!;
      const izq = colocar('panda', 'normal', 'walk_left', id)!;
      assert.equal(der.dibujo, 'perfil', id);
      assert.equal(der.espejo, false);
      assert.equal(izq.espejo, true);
    }
  });

  it('todas las especies, pesos, poses y cosméticos se colocan sin números raros', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const pose of Object.keys(MEDIDAS[e][v].poses) as EstadoSprite[]) {
          for (const id of IDS) {
            const sitio = colocar(e, v, pose, id);
            if (!sitio) continue;
            for (const n of [...sitio.x, ...sitio.y, sitio.ancho, sitio.alto]) {
              assert.ok(Number.isFinite(n), `${e} ${v} ${pose} ${id}`);
            }
            // Nada se va lejos del fotograma: como mucho medio fotograma fuera.
            for (let i = 0; i < 6; i += 1) {
              assert.ok(sitio.x[i] > -64 && sitio.x[i] + sitio.ancho < 192, `${e} ${v} ${pose} ${id}`);
              assert.ok(sitio.y[i] > -64 && sitio.y[i] + sitio.alto < 192, `${e} ${v} ${pose} ${id}`);
            }
          }
        }
      }
    }
  });
});
