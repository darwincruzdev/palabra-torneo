import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ACCESORIOS,
  RANURAS,
  conAccesorio,
  comprarAccesorio,
  desbloqueadosDe,
  llevaAlgo,
  normalizarAccesorios,
  vaEn,
  type IdAccesorio,
} from '../src/game/accesorios';
import { DIBUJOS, colocar, colocarTodos, SUELO_HOJA } from '../src/components/accesoriosMascota';
import {
  adoptar,
  comidoEl,
  compradoEl,
  despensaDe,
  ESPECIES,
  type Mascota,
} from '../src/game/mascotas';
import { MEDIDAS } from '../src/components/anclajesMascota';
import type { EstadoSprite, Variante } from '../src/components/hojasMascota';

const VARIANTES: Variante[] = ['normal', 'flaco', 'enclenque', 'obeso'];
const IDS = Object.keys(ACCESORIOS) as IdAccesorio[];
/** Con todo comprado, para probar sólo las ranuras. */
const TODOS: IdAccesorio[] = IDS;

/** Ancho y alto de un PNG, de su cabecera. */
const DIR_DIBUJOS = join(__dirname, '..', 'assets', 'mascotas', 'accesorios');

function medidasPng(nombre: string): [number, number] {
  const datos = readFileSync(join(DIR_DIBUJOS, nombre));
  return [datos.readUInt32BE(16), datos.readUInt32BE(20)];
}

describe('normalizar y validar', () => {
  it('se queda con lo que existe y va en su ranura', () => {
    assert.deepEqual(normalizarAccesorios({ cabeza: 'gorro_navidad', ojos: 'gafas_sol' }), {
      cabeza: 'gorro_navidad',
      ojos: 'gafas_sol',
    });
    assert.deepEqual(normalizarAccesorios({ cabeza: null, ojos: 'gafas_meme' }), { ojos: 'gafas_meme' });
  });

  it('ignora ids inventados, ranuras cambiadas y basura', () => {
    assert.deepEqual(normalizarAccesorios({ cabeza: 'corona_diamantes', ojos: 'lupa' }), {});
    assert.deepEqual(normalizarAccesorios({ cuello: 'capa_roja', espalda: 'pajarita' }), {});
    assert.deepEqual(normalizarAccesorios({ cabeza: 'gafas_sol', ojos: 'gorro_navidad' }), {});
    assert.deepEqual(normalizarAccesorios({ cola: 'lazo', ojos: 'gafas_sol' }), { ojos: 'gafas_sol' });
    assert.deepEqual(normalizarAccesorios(undefined), {});
    assert.deepEqual(normalizarAccesorios('gafas_sol'), {});
    assert.deepEqual(normalizarAccesorios({ cabeza: 'toString' }), {});
  });

  it('cada accesorio va en una ranura que existe', () => {
    for (const id of IDS) {
      assert.ok(RANURAS.includes(ACCESORIOS[id].ranura), id);
      assert.ok(vaEn(ACCESORIOS[id].ranura, id));
    }
    assert.equal(vaEn('cabeza', 'gafas_sol'), false);
  });

  it('las ranuras son independientes: gafas solas, gorro solo, los dos o nada', () => {
    let a = conAccesorio(undefined, 'ojos', 'gafas_sol', TODOS);
    assert.deepEqual(a, { cabeza: null, ojos: 'gafas_sol', cuello: null, espalda: null });
    a = conAccesorio(a, 'cabeza', 'gorro_navidad', TODOS);
    assert.deepEqual(a, { cabeza: 'gorro_navidad', ojos: 'gafas_sol', cuello: null, espalda: null });
    a = conAccesorio(a, 'ojos', null, TODOS);
    assert.deepEqual(a, { cabeza: 'gorro_navidad', ojos: null, cuello: null, espalda: null });
    a = conAccesorio(a, 'cabeza', null, TODOS);
    assert.deepEqual(a, { cabeza: null, ojos: null, cuello: null, espalda: null });
    assert.equal(llevaAlgo(normalizarAccesorios(a)), false);
  });

  it('unas gafas quitan las otras: van en la misma ranura', () => {
    const a = conAccesorio({ cabeza: 'gorro_navidad', ojos: 'gafas_sol' }, 'ojos', 'gafas_meme', TODOS);
    assert.deepEqual(a, { cabeza: 'gorro_navidad', ojos: 'gafas_meme', cuello: null, espalda: null });
  });

  it('no deja ponerse lo que no está comprado', () => {
    assert.throws(() => conAccesorio({}, 'ojos', 'gafas_sol', []), /no está comprado/);
    assert.throws(() => conAccesorio({}, 'cabeza', 'gorro_navidad', ['gafas_sol']));
    // Quitarse algo siempre se puede.
    assert.deepEqual(conAccesorio({ ojos: 'gafas_sol' }, 'ojos', null, []), {
      cabeza: null,
      ojos: null,
      cuello: null,
      espalda: null,
    });
  });

  it('no deja poner algo en la ranura que no es', () => {
    assert.throws(() => conAccesorio({}, 'cabeza', 'gafas_sol' as IdAccesorio, TODOS));
  });
});

describe('los dibujos', () => {
  it('las medidas del catálogo cuadran con los PNG (x2)', () => {
    for (const id of IDS) {
      for (const cual of ['frente', 'perfil'] as const) {
        const dibujo = DIBUJOS[id][cual];
        const nombre = cual === 'frente' ? `${id}.png` : `${id}_lado.png`;
        const archivo = existsSync(join(DIR_DIBUJOS, nombre)) ? nombre : undefined;
        assert.equal(Boolean(dibujo), Boolean(archivo), `${id} ${cual}`);
        if (!dibujo || !archivo) continue;
        assert.deepEqual(medidasPng(archivo), [dibujo.tam[0] * 2, dibujo.tam[1] * 2], `${id} ${cual}`);
        assert.ok(dibujo.ancla[0] > 0 && dibujo.ancla[0] < dibujo.tam[0]);
        assert.ok(dibujo.ancla[1] > 0 && dibujo.ancla[1] < dibujo.tam[1]);
      }
    }
  });
});

describe('los anclajes medidos', () => {
  it('hay seis fotogramas de las treinta y nueve poses de todas', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        const poses = MEDIDAS[e][v].poses;
        assert.equal(Object.keys(poses).length, 39, `${e} ${v}`);
        for (const [pose, hoja] of Object.entries(poses)) assert.equal(hoja.f.length, 6, `${e} ${v} ${pose}`);
      }
    }
  });

  it('de pie y quieta se ve todo, y el gorro va por encima de los ojos', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const f of MEDIDAS[e][v].poses.idle.f) {
          assert.ok(f && f[2] !== null, `${e} ${v}`);
          assert.ok(f[1] < f[3]!, `${e} ${v}: el tope ${f[1]} y los ojos ${f[3]}`);
          // Centrados en el fotograma, con algún píxel de margen.
          assert.ok(Math.abs(f[2]! - 64) <= 4, `${e} ${v}: ojos en x=${f[2]}`);
        }
      }
    }
  });

  it('de perfil, mirando a cada lado es lo mismo espejado', () => {
    for (const e of ESPECIES) {
      for (const paso of ['walk', 'run'] as const) {
        const der = MEDIDAS[e].normal.poses[`${paso}_right`];
        const izq = MEDIDAS[e].normal.poses[`${paso}_left`];
        assert.equal(der.vista, 'der');
        assert.equal(izq.vista, 'izq');
        der.f.forEach((f, i) => {
          assert.equal(izq.f[i]![2], 128 - f![2]!, `${e} ${paso} ${i}`);
          assert.equal(izq.f[i]![3], f![3], `${e} ${paso} ${i}`);
        });
      }
    }
  });

  it('dormida del todo no lleva nada; al echarse se quita a medio camino', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        const p = MEDIDAS[e][v].poses;
        assert.ok(p.sleeping.f.every((f) => f === null), `${e} ${v} sleeping`);
        assert.ok(p.dead.f.every((f) => f === null), `${e} ${v} dead`);
        assert.deepEqual(p.sleep.f.map((f) => f !== null), [true, true, true, false, false, false], `${e} ${v} sleep`);
        assert.equal(p.wake.f[5] !== null, true, `${e} ${v} wake`);
      }
    }
  });
});

describe('las poses del parque: sentarse, olfatear, acicalarse, desperezarse y cantar', () => {
  const NUEVAS = ['sit', 'sniff', 'groom', 'stretch', 'call'] as const;

  it('están ancladas en los seis fotogramas, dentro de la hoja y con la cabeza sobre los ojos', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const pose of NUEVAS) {
          MEDIDAS[e][v].poses[pose].f.forEach((f, i) => {
            const donde = `${e} ${v} ${pose} ${i}`;
            assert.ok(f, `${donde}: sin anclar`);
            for (const n of f) if (n !== null) assert.ok(n > 0 && n < 128, `${donde}: ${n}`);
            if (f[3] !== null) assert.ok(f[1] < f[3], `${donde}: la cabeza bajo los ojos`);
          });
        }
      }
    }
  });

  it('se sientan, huelen y se estiran de perfil; se acicalan y cantan de frente', () => {
    for (const e of ESPECIES) {
      const vista = (pose: EstadoSprite) => MEDIDAS[e].normal.poses[pose]!.vista;
      const aDosPatas = e === 'pinguino' || e === 'ninfa';
      assert.equal(vista('sit'), 'der', e);
      assert.equal(vista('sniff'), 'der', e);
      // Los pájaros se estiran de pie, abriendo las alas.
      assert.equal(vista('stretch'), aDosPatas ? 'frente' : 'der', e);
      assert.equal(vista('groom'), 'frente', e);
      assert.equal(vista('call'), 'frente', e);
    }
  });

  it('ni la capa ni lo del cuello se hunden en el suelo por agacharse', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const id of IDS) {
          // Alas y auras flotan: lo que cuelga es la tela.
          if (id !== 'capa_roja' && ACCESORIOS[id].ranura !== 'cuello') continue;
          // Al pingüino la capa ya le roza el suelo estando de pie: que no vaya a más.
          const quieta = colocar(e, v, 'idle', id)!;
          const tope = Math.max(SUELO_HOJA, ...quieta.y.map((y) => y + quieta.alto)) + 1.5;
          for (const pose of ['sniff', 'stretch'] as const) {
            const c = colocar(e, v, pose, id);
            if (!c) continue;
            // Girada un cuarto de vuelta, el alto es el ancho.
            const alto = c.giro === 0 ? c.alto : (c.alto + c.ancho) / 2;
            c.y.forEach((y, i) => {
              if (c.visible[i]) assert.ok(y + alto <= tope, `${e} ${v} ${pose} ${id} ${i}: ${y + alto}`);
            });
          }
        }
      }
    }
  });
});

describe('colocar un accesorio', () => {
  it('las gafas van centradas en los ojos medidos', () => {
    const sitio = colocar('panda', 'normal', 'idle', 'gafas_sol')!;
    const f = MEDIDAS.panda.normal.poses.idle.f[0]!;
    assert.equal(sitio.dibujo, 'frente');
    assert.equal(sitio.espejo, false);
    // El ancla (14, 4.5) de un dibujo de 28x9 a x2.
    assert.equal(sitio.x[0] + 28, f[2]);
    assert.equal(sitio.y[0] + 9, f[3]);
    assert.deepEqual([sitio.ancho, sitio.alto], [56, 18]);
  });

  it('al saltar, el gorro sube y baja con la cabeza, fotograma a fotograma', () => {
    const sitio = colocar('panda', 'normal', 'jump', 'gorro_navidad')!;
    const cabeza = MEDIDAS.panda.normal.poses.jump.f.map((f) => f![1]);
    const dy = sitio.y.map((y) => y - sitio.y[0]);
    assert.deepEqual(dy, cabeza.map((y) => y - cabeza[0]));
    assert.ok(Math.min(...dy) < -10, 'en lo alto del salto sube');
  });

  it('se esconde al tumbarse, y en sleeping no se coloca', () => {
    const sitio = colocar('conejo', 'normal', 'sleep', 'gorro_navidad')!;
    assert.deepEqual(sitio.visible, [true, true, true, false, false, false]);
    // Escondido, se queda donde estaba: no cruza la pantalla.
    assert.equal(sitio.y[3], sitio.y[2]);
    assert.equal(colocar('conejo', 'normal', 'sleeping', 'gafas_sol'), null);
  });

  it('con la cara tapada se quitan las gafas, pero el gorro se queda', () => {
    const tapada = MEDIDAS.panda.normal.poses.play.f.findIndex((f) => f && f[2] === null);
    assert.ok(tapada >= 0);
    assert.equal(colocar('panda', 'normal', 'play', 'gafas_sol')!.visible[tapada], false);
    assert.equal(colocar('panda', 'normal', 'play', 'gorro_navidad')!.visible[tapada], true);
  });

  it('de perfil usa el dibujo de lado; a la izquierda, espejado', () => {
    const der = colocar('gatito', 'normal', 'walk_right', 'gafas_sol')!;
    const izq = colocar('gatito', 'normal', 'walk_left', 'gafas_sol')!;
    assert.equal(der.dibujo, 'perfil');
    assert.equal(der.espejo, false);
    assert.equal(izq.espejo, true);
    // Espejado, la caja sale simétrica respecto del centro del fotograma.
    assert.equal(izq.x[0], 128 - der.x[0] - der.ancho);
  });

  it('corriendo de lado la capa ondea hacia atrás, y a la izquierda es lo mismo espejado', () => {
    for (const e of ESPECIES) {
      const der = colocar(e, 'normal', 'run_right', 'capa_roja')!;
      const izq = colocar(e, 'normal', 'run_left', 'capa_roja')!;
      assert.equal(der.giro, 90);
      assert.equal(izq.giro, -90);
      const cuello = MEDIDAS[e].normal.poses.run_right.f;
      der.x.forEach((x, i) => {
        const centro = x + der.ancho / 2;
        // Por detrás del cuello, y por encima: no arrastra por el suelo.
        assert.ok(centro < cuello[i]![4] - 20, `${e} ${i}`);
        assert.ok(der.y[i] + der.alto / 2 < cuello[i]![5], `${e} ${i}`);
        assert.ok(Math.abs(izq.x[i] + izq.ancho / 2 - (128 - centro)) <= 0.5, `${e} ${i}`);
      });
      // Andando cuelga como siempre.
      assert.equal(colocar(e, 'normal', 'walk_right', 'capa_roja')!.giro, 0);
      assert.equal(colocar(e, 'normal', 'run_right', 'alas_angel')!.giro, 0);
    }
  });

  it('la punta del gorro cae hacia atrás al andar', () => {
    assert.equal(colocar('panda', 'normal', 'walk_right', 'gorro_navidad')!.espejo, true);
    assert.equal(colocar('panda', 'normal', 'walk_left', 'gorro_navidad')!.espejo, false);
    assert.equal(colocar('panda', 'normal', 'idle', 'gorro_navidad')!.espejo, false);
  });

  it('cada especie con su tamaño de cabeza y de ojos', () => {
    const panda = colocar('panda', 'normal', 'idle', 'gafas_sol')!;
    const rana = colocar('rana', 'normal', 'idle', 'gafas_sol')!;
    const conejo = colocar('conejo', 'normal', 'idle', 'gorro_navidad')!;
    assert.ok(rana.ancho > panda.ancho, 'la rana tiene los ojos más separados');
    assert.ok(conejo.ancho < colocar('panda', 'normal', 'idle', 'gorro_navidad')!.ancho);
    assert.equal(rana.ancho, 56 * MEDIDAS.rana.normal.ojos);
  });

  it('se pintan primero la cabeza y luego los ojos, y sólo lo que lleva', () => {
    const capas = colocarTodos('hamster', 'obeso', 'happy', { ojos: 'gafas_meme', cabeza: 'gorro_navidad' });
    assert.deepEqual(capas.map((c) => c.id), ['gorro_navidad', 'gafas_meme']);
    assert.deepEqual(colocarTodos('hamster', 'obeso', 'happy', {}), []);
    assert.deepEqual(colocarTodos('rana', 'flaco', 'sleeping', { cabeza: 'gorro_navidad' }), []);
  });

  it('todas las combinaciones se pueden colocar sin números raros', () => {
    for (const e of ESPECIES) {
      for (const v of VARIANTES) {
        for (const pose of Object.keys(MEDIDAS[e][v].poses) as EstadoSprite[]) {
          for (const id of IDS) {
            const sitio = colocar(e, v, pose, id);
            if (!sitio) continue;
            for (const n of [...sitio.x, ...sitio.y]) assert.ok(Number.isFinite(n), `${e} ${v} ${pose} ${id}`);
          }
        }
      }
    }
  });
});

describe('la tienda', () => {
  const HOY = '2026-12-17';
  const nueva = (): Mascota => adoptar('panda', 'Nube', 0, HOY);

  it('los precios: gafas de sol 1, gorro 2, gafas de meme 3', () => {
    assert.equal(ACCESORIOS.gafas_sol.precio, 1);
    assert.equal(ACCESORIOS.gorro_navidad.precio, 2);
    assert.equal(ACCESORIOS.gafas_meme.precio, 3);
  });

  it('con puntos de sobra se compra, se paga y se lo pone', () => {
    const compra = comprarAccesorio(nueva(), 'gorro_navidad', 4, HOY);
    assert.ok(compra.ok);
    const m = compra.mascota;
    assert.deepEqual(m.desbloqueados, ['gorro_navidad']);
    assert.equal(m.gastado, 2);
    assert.equal(compradoEl(m, HOY), 2);
    assert.deepEqual(m.accesorios, { cabeza: 'gorro_navidad', ojos: null, cuello: null, espalda: null });
  });

  it('con los puntos justos también', () => {
    assert.ok(comprarAccesorio(nueva(), 'gafas_meme', 3, HOY).ok);
  });

  it('sin puntos suficientes no se compra', () => {
    assert.deepEqual(comprarAccesorio(nueva(), 'gafas_meme', 2, HOY), { ok: false, motivo: 'sin-puntos' });
    assert.deepEqual(comprarAccesorio(nueva(), 'gafas_sol', 0, HOY), { ok: false, motivo: 'sin-puntos' });
  });

  it('lo ya comprado no se vuelve a pagar', () => {
    const primera = comprarAccesorio(nueva(), 'gafas_sol', 9, HOY);
    assert.ok(primera.ok);
    assert.deepEqual(comprarAccesorio(primera.mascota, 'gafas_sol', 9, HOY), {
      ok: false,
      motivo: 'ya-comprado',
    });
  });

  it('un id que no existe no se compra', () => {
    assert.deepEqual(comprarAccesorio(nueva(), 'corona_diamantes', 99, HOY), { ok: false, motivo: 'no-existe' });
  });

  it('comprar unas gafas con otras puestas las cambia, y suma lo del día', () => {
    let m = nueva();
    for (const id of ['gafas_sol', 'gorro_navidad', 'gafas_meme']) {
      const compra = comprarAccesorio(m, id, 99, HOY);
      assert.ok(compra.ok);
      m = compra.mascota;
    }
    assert.deepEqual(m.desbloqueados, ['gafas_sol', 'gorro_navidad', 'gafas_meme']);
    assert.deepEqual(m.accesorios, { cabeza: 'gorro_navidad', ojos: 'gafas_meme', cuello: null, espalda: null });
    assert.equal(compradoEl(m, HOY), 6);
    assert.equal(m.gastado, 6);
  });

  it('la despensa descuenta lo comprado, sin que cuente como comida', () => {
    const ganado = { [HOY]: 7 };
    const antes = nueva();
    const compra = comprarAccesorio(antes, 'gorro_navidad', despensaDe(ganado, antes, HOY), HOY);
    assert.ok(compra.ok);
    assert.equal(despensaDe(ganado, antes, HOY), 7);
    assert.equal(despensaDe(ganado, compra.mascota, HOY), 5);
    assert.equal(comidoEl(compra.mascota, HOY), 0);
    assert.deepEqual(compra.mascota.comido, {});
    // Ni hambre ni peso: comprar no es comer.
    assert.equal(compra.mascota.hambre, antes.hambre);
    assert.equal(compra.mascota.peso, antes.peso);
  });

  it('lo comprado se lee limpio: sin repetidos ni ids raros', () => {
    assert.deepEqual(desbloqueadosDe({ desbloqueados: ['gafas_sol', 'corona_diamantes', 'gafas_sol', 3] }), ['gafas_sol']);
    assert.deepEqual(desbloqueadosDe({}), []);
    assert.deepEqual(desbloqueadosDe({ desbloqueados: 'gafas_sol' }), []);
  });
});
