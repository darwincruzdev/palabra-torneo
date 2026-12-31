import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adoptar, estadoAhora, type Mascota } from '../src/game/mascotas';
import { edadDe } from '../src/game/edad';
import {
  BIEN_CUIDADA,
  aLaResidencia,
  cambioDeMimo,
  cariciasDe,
  comoEstaEnLaResidencia,
  diasEnLaResidencia,
  edadEnLaResidencia,
  idDeJubilada,
  mimar,
  pelotazosDe,
  porJubilacion,
  type Jubilada,
} from '../src/game/residencia';

/**
 * La residencia de las mascotas jubiladas.
 *
 * Allí están bien cuidadas: no pasan hambre, no se ensucian, no enferman y no
 * se mueren. Lo único que sigue corriendo es la edad, así que todas terminan
 * siendo viejas. Lo que se puede hacer es ir a verlas.
 */

const AHORA = Date.UTC(2026, 7, 15, 9, 0, 0);
const DIA = 86_400_000;

/** Una mascota con un mes de vida, lista para jubilarse. */
function conUnMes(): Mascota {
  const cachorra = adoptar('panda', 'Tomate', AHORA - 30 * DIA, '2026-07-16');
  return {
    ...cachorra,
    hambre: 40,
    limpieza: 20,
    felicidad: 30,
    salud: 55,
    medida: AHORA - 5 * DIA,
    accesorios: { cabeza: 'gorro' },
    pelotazos: 7,
  } as Mascota;
}

describe('mudarse a la residencia', () => {
  const jubilada = aLaResidencia(conUnMes(), AHORA);

  it('se lleva lo que la hace ella', () => {
    assert.equal(jubilada.especie, 'panda');
    assert.equal(jubilada.nombre, 'Tomate');
    assert.equal(jubilada.adoptada, AHORA - 30 * DIA, 'su edad no se reinicia');
    assert.deepEqual(jubilada.accesorios, { cabeza: 'gorro' });
    assert.equal(jubilada.pelotazos, 7, 'los pelotazos de su vida anterior');
    assert.equal(jubilada.jubilada, AHORA);
  });

  it('llega bien cuidada, con las barras llenas', () => {
    assert.equal(jubilada.hambre, BIEN_CUIDADA.hambre);
    assert.equal(jubilada.limpieza, BIEN_CUIDADA.limpieza);
    assert.equal(jubilada.felicidad, BIEN_CUIDADA.felicidad);
    assert.equal(jubilada.salud, BIEN_CUIDADA.salud);
  });

  it('no se lleva la despensa, que es de la liga', () => {
    assert.deepEqual(jubilada.comido, {});
    assert.equal(jubilada.gastado, 0);
    assert.equal(jubilada.ayunos, 0);
  });

  it('su nombre en la residencia es el momento en que la adoptaron', () => {
    assert.equal(idDeJubilada(jubilada), String(AHORA - 30 * DIA));
    // Reintentar la jubilación escribe encima en vez de dejar gemelas.
    assert.equal(idDeJubilada(aLaResidencia(conUnMes(), AHORA + 1000)), idDeJubilada(jubilada));
  });
});

describe('cómo se vive allí', () => {
  const jubilada = aLaResidencia(conUnMes(), AHORA);

  it('las barras no bajan por mucho tiempo que pase', () => {
    const dentroDeUnMes = comoEstaEnLaResidencia(jubilada, AHORA + 30 * DIA);
    const estado = estadoAhora(dentroDeUnMes as Mascota, AHORA + 30 * DIA);
    assert.equal(estado.hambre, 100);
    assert.equal(estado.limpieza, 100);
    assert.equal(estado.felicidad, 100);
    assert.equal(estado.salud, 100);
  });

  it('un veneno de antes no la sigue hasta aquí', () => {
    const envenenada: Jubilada = { ...jubilada, veneno: AHORA };
    assert.equal(comoEstaEnLaResidencia(envenenada, AHORA).veneno, undefined);
  });

  it('la edad sí corre: todas terminan siendo viejas', () => {
    // Con un mes de vida todavía es adulta.
    assert.equal(edadEnLaResidencia(jubilada, AHORA), 'adulta');
    // A los cuarenta y cinco días de vida, vieja, y ahí se queda.
    assert.equal(edadEnLaResidencia(jubilada, AHORA + 20 * DIA), 'vieja');
    assert.equal(edadEnLaResidencia(jubilada, AHORA + 900 * DIA), 'vieja');
  });

  it('la edad es la de siempre, contada desde que la adoptaron', () => {
    assert.equal(
      edadEnLaResidencia(jubilada, AHORA + 20 * DIA),
      edadDe(jubilada, AHORA + 20 * DIA)
    );
  });

  it('se sabe cuánto lleva allí', () => {
    assert.equal(diasEnLaResidencia(jubilada, AHORA), 0);
    assert.equal(diasEnLaResidencia(jubilada, AHORA + 3 * DIA), 3);
    assert.equal(diasEnLaResidencia(jubilada, AHORA - DIA), 0, 'nunca negativo');
  });
});

describe('las visitas', () => {
  const jubilada = aLaResidencia(conUnMes(), AHORA);

  it('la pelota sube los pelotazos y la caricia las caricias', () => {
    assert.equal(pelotazosDe(mimar(jubilada, 'jugar')), 8);
    assert.equal(cariciasDe(mimar(jubilada, 'jugar')), 0);
    assert.equal(cariciasDe(mimar(jubilada, 'acariciar')), 1);
  });

  it('lo que se escribe es un solo contador y nada más', () => {
    assert.deepEqual(cambioDeMimo(jubilada, 'jugar'), { pelotazos: 8 });
    assert.deepEqual(cambioDeMimo(jubilada, 'acariciar'), { caricias: 1 });
  });

  it('un contador roto cuenta como cero', () => {
    const rara = { ...jubilada, caricias: -3, pelotazos: Number.NaN } as Jubilada;
    assert.equal(cariciasDe(rara), 0);
    assert.equal(pelotazosDe(rara), 0);
  });

  it('mimar no toca ninguna barra ni la edad', () => {
    const mimada = mimar(jubilada, 'acariciar');
    assert.equal(mimada.adoptada, jubilada.adoptada);
    assert.equal(mimada.salud, jubilada.salud);
    assert.equal(mimada.nombre, jubilada.nombre);
  });
});

describe('el orden de la residencia', () => {
  it('la última en jubilarse va primero', () => {
    const vieja = aLaResidencia(conUnMes(), AHORA - 100 * DIA);
    const nueva = aLaResidencia({ ...conUnMes(), adoptada: AHORA - 60 * DIA }, AHORA);
    assert.deepEqual(
      porJubilacion([vieja, nueva]).map((j) => j.jubilada),
      [AHORA, AHORA - 100 * DIA]
    );
  });

  it('no toca la lista que le dan', () => {
    const lista = [aLaResidencia(conUnMes(), AHORA)];
    const copia = [...lista];
    porJubilacion(lista);
    assert.deepEqual(lista, copia);
  });
});
