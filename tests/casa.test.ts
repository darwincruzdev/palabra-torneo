import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { comprarAccesorio } from '../src/game/accesorios';
import {
  catalogoCasa,
  comprarMueble,
  conMueble,
  GAMAS,
  MUEBLES,
  mueblesDe,
  normalizarCasa,
  RANURAS_CASA,
  type IdMueble,
  type RanuraCasa,
} from '../src/game/casa';
import {
  adoptar,
  alDia,
  cambioPromocional,
  canjearCodigo,
  compradoEl,
  despensaDe,
  jubilar,
  readoptar,
  resucitar,
  type Mascota,
} from '../src/game/mascotas';

/** La casa: catálogo, compras, y que no se pierda nunca. */

const HOY = '2026-12-23';
const AHORA = Date.parse(`${HOY}T12:00:00Z`);
const IDS = Object.keys(MUEBLES) as IdMueble[];
const nueva = (): Mascota => adoptar('gatito', 'Bigotes', 0, HOY);

/** Los precios que pidió Darwin, por ranura y de menos a más. */
const PRECIOS: Record<RanuraCasa, number[]> = {
  fondo: [3, 4, 5, 5, 10, 13, 15, 16, 32, 55],
  alfombra: [2, 2, 3, 3, 7, 9, 11, 12, 24, 38],
  cama: [2, 3, 4, 4, 9, 11, 14, 15, 30, 48],
  cuenco: [2, 2, 3, 4, 8, 10, 13, 14, 28, 42],
  adorno: [3, 3, 4, 5, 11, 13, 15, 18, 32, 50],
};

/** Con estos muebles comprados y puestos (el último de cada ranura). */
function conCasa(ids: IdMueble[], m = nueva()): Mascota {
  return ids.reduce((actual, id) => {
    const compra = comprarMueble(actual, id, 10_000, HOY);
    assert.ok(compra.ok, id);
    return compra.mascota;
  }, m);
}

describe('el catálogo de la casa', () => {
  it('son cincuenta: en cada ranura cuatro humildes, cuatro medios y dos altos, a su precio', () => {
    assert.equal(IDS.length, 50);
    for (const ranura of RANURAS_CASA) {
      const suyos = catalogoCasa(ranura);
      assert.deepEqual(suyos.map((id) => MUEBLES[id].precio), PRECIOS[ranura], ranura);
      assert.deepEqual(
        suyos.map((id) => MUEBLES[id].gama),
        GAMAS.flatMap((g) => (g === 'alta' ? [g, g] : [g, g, g, g])),
        ranura
      );
    }
  });

  it('el id empieza por su ranura, que es lo que mira la regla', () => {
    for (const id of IDS) assert.ok(id.startsWith(`${MUEBLES[id].ranura}_`), id);
  });

  it('sin nombres repetidos', () => {
    assert.equal(new Set(IDS.map((id) => MUEBLES[id].nombre)).size, 50);
  });

  it('la regla de Firestore tiene los mismos ids a los mismos precios', () => {
    const reglas = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');
    const desde = reglas.indexOf('function preciosDeCasa(id)');
    const mapa = reglas.slice(desde, reglas.indexOf('function', desde + 9));
    const alli = Object.fromEntries(
      [...mapa.matchAll(/'(\w+)': (\d+)/g)].map(([, id, precio]) => [id, Number(precio)])
    );
    assert.deepEqual(alli, Object.fromEntries(IDS.map((id) => [id, MUEBLES[id].precio])));
  });
});

describe('comprar muebles', () => {
  it('cada uno cuesta lo suyo, ni un punto menos, y queda puesto', () => {
    for (const id of IDS) {
      const { precio, ranura } = MUEBLES[id];
      assert.deepEqual(comprarMueble(nueva(), id, precio - 1, HOY), { ok: false, motivo: 'sin-puntos' });
      const compra = comprarMueble(nueva(), id, precio, HOY);
      assert.ok(compra.ok, id);
      assert.equal(compra.mascota.gastado, precio);
      assert.equal(compradoEl(compra.mascota, HOY), precio);
      assert.equal(compra.mascota.casa?.[ranura], id);
      assert.deepEqual(compra.mascota.casaDesbloqueada, [id]);
    }
  });

  it('sale de la despensa', () => {
    const m = conCasa(['cama_cesta']);
    assert.equal(despensaDe({ [HOY]: 40 }, m, HOY), 25);
  });

  it('ni dos veces el mismo, ni lo que no existe', () => {
    const m = conCasa(['cuenco_lata']);
    assert.deepEqual(comprarMueble(m, 'cuenco_lata', 999, HOY), { ok: false, motivo: 'ya-comprado' });
    assert.deepEqual(comprarMueble(m, 'cama_nave', 999, HOY), { ok: false, motivo: 'no-existe' });
    assert.deepEqual(comprarMueble(m, 'gafas_sol', 999, HOY), { ok: false, motivo: 'no-existe' });
  });

  it('no toca la ropa, ni la ropa la casa', () => {
    const vestida = comprarAccesorio(conCasa(['fondo_cabana']), 'corona', 999, HOY);
    assert.ok(vestida.ok);
    const m = conCasa(['cama_real'], vestida.mascota);
    assert.deepEqual(m.desbloqueados, ['corona']);
    assert.equal(m.accesorios?.cabeza, 'corona');
    assert.deepEqual(m.casaDesbloqueada, ['fondo_cabana', 'cama_real']);
    assert.equal(m.gastado, 10 + 38 + 48);
  });

  it('un mueble de una versión más nueva no se pierde al comprar otro', () => {
    const m = { ...nueva(), casaDesbloqueada: ['cama_espacial'] };
    assert.deepEqual(conCasa(['cama_caja'], m).casaDesbloqueada, ['cama_espacial', 'cama_caja']);
    assert.deepEqual(mueblesDe(m), []);
  });
});

describe('poner y quitar', () => {
  it('cada ranura a lo suyo, y gratis', () => {
    const m = conCasa(['cama_caja', 'cama_dosel', 'fondo_atico']);
    let casa = conMueble(m.casa, 'cama', 'cama_caja', mueblesDe(m));
    assert.deepEqual(casa, {
      fondo: 'fondo_atico', alfombra: null, cama: 'cama_caja', cuenco: null, adorno: null,
    });
    casa = conMueble(casa, 'fondo', null, mueblesDe(m));
    assert.deepEqual(normalizarCasa(casa), { cama: 'cama_caja' });
  });

  it('sólo lo comprado y sólo en su sitio', () => {
    assert.throws(() => conMueble({}, 'cama', 'cama_real', ['cama_caja']));
    assert.throws(() => conMueble({}, 'fondo', 'cama_caja', ['cama_caja']));
  });

  it('las de antes, sin casa, tienen la habitación vacía; lo raro se ignora', () => {
    assert.deepEqual(normalizarCasa(undefined), {});
    assert.deepEqual(mueblesDe(nueva()), []);
    assert.equal('casa' in nueva(), false);
    assert.deepEqual(normalizarCasa({ cama: 'cuenco_oro', fondo: 7, adorno: 'adorno_lava' }), {
      adorno: 'adorno_lava',
    });
    assert.deepEqual(mueblesDe({ casaDesbloqueada: 'no' }), []);
  });
});

describe('la casa no se pierde nunca', () => {
  const vestida = comprarAccesorio(
    conCasa(['fondo_palacio', 'alfombra_real', 'cama_real', 'cuenco_oro', 'adorno_vitrina', 'cama_caja']),
    'corona',
    999,
    HOY
  );
  assert.ok(vestida.ok);
  const m = vestida.mascota;
  const intacta = (despues: Mascota, que: string) => {
    assert.deepEqual(despues.casa, m.casa, que);
    assert.deepEqual(despues.casaDesbloqueada, m.casaDesbloqueada, que);
  };

  it('ni al morir y resucitar, ni al empezar con otra; la ropa sí', () => {
    for (const despues of [resucitar(m, AHORA, HOY), readoptar(m, 'panda', 'Otra', AHORA, HOY)]) {
      intacta(despues, despues.nombre);
      assert.deepEqual(despues.desbloqueados, []);
      assert.deepEqual(despues.accesorios, {});
    }
  });

  it('ni al jubilarla, ni al cambiarla con un código', () => {
    intacta(jubilar(m, 'perro', 'Otra', AHORA, HOY), 'jubilar');
    const canje = canjearCodigo(m, 'POLLA');
    assert.ok(canje.ok);
    intacta(canje.mascota, 'canjear');
    intacta(cambioPromocional(canje.mascota, 'unicornio', 'Otra', AHORA, HOY), 'código');
  });

  it('ni al ponerla al día', () => intacta(alDia(m, HOY), 'alDia'));

  it('y a las que no tienen casa no les aparece', () => {
    const vieja = nueva();
    for (const despues of [
      resucitar(vieja, AHORA, HOY),
      readoptar(vieja, 'panda', 'Otra', AHORA, HOY),
      jubilar(vieja, 'perro', 'Otra', AHORA, HOY),
    ]) {
      assert.equal('casa' in despues || 'casaDesbloqueada' in despues, false);
    }
  });
});
