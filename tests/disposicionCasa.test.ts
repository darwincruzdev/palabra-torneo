import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ALTO_SALA, disposicion, LINEA_SUELO } from '../src/components/disposicionCasa';
import { MEDIDAS_CASA, type PiezaCasa } from '../src/components/medidasCasa';
import { MUEBLES, type IdMueble } from '../src/game/casa';
import { duracionSiesta, esperaSiesta } from '../src/game/rutina';

/** Que los muebles quepan, no se pisen y pesen poco. */

const CARPETA = join(__dirname, '..', 'assets', 'mascotas', 'casa');
const TODA = { cama: 'cama_real', adorno: 'adorno_chimenea' } as const;
/** Unidades de ancho: un móvil pequeño, uno normal, la tienda y el escritorio. */
const ANCHOS = [131, 157, 223, 262];
const TAMANOS = [0.6, 0.85, 1, 1.15, 1.3];

describe('los dibujos', () => {
  it('hay uno por mueble, y la habitación vacía', () => {
    const imagenes = readFileSync(join(__dirname, '..', 'src', 'components', 'imagenesCasa.ts'), 'utf8');
    const piezas = Object.keys(MEDIDAS_CASA) as PiezaCasa[];
    assert.deepEqual([...piezas].sort(), ['fondo_base', ...Object.keys(MUEBLES)].sort());
    for (const id of piezas) {
      assert.ok(existsSync(join(CARPETA, `${id}.png`)), id);
      assert.ok(imagenes.includes(`casa/${id}.png'`), id);
    }
  });

  it('entre todos no llegan a 96 KB', () => {
    const peso = readdirSync(CARPETA)
      .filter((f) => f.endsWith('.png'))
      .reduce((suma, f) => suma + statSync(join(CARPETA, f)).size, 0);
    assert.ok(peso < 96 * 1024, `${peso} bytes`);
  });

  it('los adornos se mueven; lo demás, salvo la fuente, no', () => {
    for (const id of Object.keys(MUEBLES) as IdMueble[]) {
      const animada = MUEBLES[id].ranura === 'adorno' || id === 'cuenco_marmol';
      assert.equal(MEDIDAS_CASA[id].cuadros > 1, animada, id);
    }
  });
});

describe('dónde va cada cosa', () => {
  it('nada se sale por los lados, en ningún ancho ni tamaño', () => {
    for (const ancho of ANCHOS) {
      for (const tam of TAMANOS) {
        const d = disposicion(ancho, tam, TODA);
        // El dibujo de la cama trae tres de aire a cada lado.
        const camas = 39 * d.cama.escala;
        assert.ok(d.cama.x - camas >= -1 && d.cama.x + camas <= ancho, `cama ${ancho} ${tam}`);
        assert.ok(d.cuenco.x - 20 >= 0 && d.cuenco.x + 20 <= ancho, `cuenco ${ancho}`);
        assert.ok(d.adorno.x - 28 >= 0 && d.adorno.x + 28 <= ancho, `adorno ${ancho}`);
        // Y al comer y al dormir sigue dentro.
        for (const sitio of [d.comer, d.dormir, d.hogar]) {
          assert.ok(sitio.x > 0 && sitio.x < ancho && sitio.y < ALTO_SALA, `${ancho} ${tam}`);
        }
      }
    }
  });

  it('la cama no tapa ni el adorno ni el comedero', () => {
    for (const ancho of ANCHOS.filter((a) => a >= 157)) {
      const d = disposicion(ancho, 1, TODA);
      assert.ok(d.cama.x + 39 <= d.adorno.x - 28 + 22, `${ancho}`);
      assert.ok(d.cama.x + 39 < d.cuenco.x - 18, `${ancho}`);
    }
  });

  it('duerme en su cama y come a la izquierda de su cuenco', () => {
    for (const ancho of ANCHOS) {
      for (const tam of TAMANOS) {
        const d = disposicion(ancho, tam, TODA);
        assert.equal(d.dormir.x, d.cama.x);
        assert.ok(d.dormir.y < d.cama.y && d.dormir.y > LINEA_SUELO);
        assert.ok(d.comer.x < d.cuenco.x);
      }
    }
  });

  it('la cama va a la medida de la mascota, con tope', () => {
    const escala = (tam: number) => disposicion(157, tam, TODA).cama.escala;
    assert.ok(escala(0.6) < escala(1) && escala(1) < escala(1.3));
    assert.equal(escala(1.3), 1.15);
  });

  it('la bombilla cuelga del techo', () => {
    const d = disposicion(157, 1, { adorno: 'adorno_bombilla' });
    assert.equal(d.adorno.y, MEDIDAS_CASA.adorno_bombilla.alto);
    // El reloj, en la pared: ni toca el techo ni el suelo.
    const reloj = disposicion(157, 1, { adorno: 'adorno_reloj' }).adorno.y;
    assert.ok(reloj - MEDIDAS_CASA.adorno_reloj.alto > 8 && reloj < 90, `${reloj}`);
  });
});

describe('la siesta', () => {
  it('la primera llega pronto, y de noche duerme más', () => {
    for (const dado of [() => 0, () => 0.5, () => 0.999]) {
      assert.ok(esperaSiesta(12, dado, true) < esperaSiesta(12, dado, false));
      assert.ok(duracionSiesta(23, dado) > duracionSiesta(12, dado));
      assert.ok(esperaSiesta(3, dado, false) < esperaSiesta(12, dado, false));
    }
  });
});
