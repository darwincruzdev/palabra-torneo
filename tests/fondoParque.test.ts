import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { entornoDe } from '../src/game/entornoParque';
import { sumarDias } from '../src/game/fecha';
import { DIBUJO, encuadreDe, horaDelParque, SITIOS, sitioDeLaSemana } from '../src/game/fondoParque';

const HORAS = ['amanecer', 'dia', 'atardecer', 'noche'] as const;
const a = (mes: number, hora: number, minuto = 0) => horaDelParque(new Date(2027, mes - 1, 15, hora, minuto));

describe('el sitio de la semana', () => {
  it('dura de lunes a domingo y luego cambia', () => {
    for (let lunes = '2026-12-28', i = 0; i < 60; i += 1, lunes = sumarDias(lunes, 7)) {
      const suyo = sitioDeLaSemana(lunes);
      for (let d = 1; d < 7; d += 1) assert.equal(sitioDeLaSemana(sumarDias(lunes, d)), suyo, lunes);
      assert.notEqual(sitioDeLaSemana(sumarDias(lunes, 7)), suyo, lunes);
    }
  });

  it('pasan todos antes de repetir, también hacia atrás', () => {
    for (const lunes of ['2026-12-28', '2025-06-02', '2028-02-28']) {
      const van = SITIOS.map((_, i) => sitioDeLaSemana(sumarDias(lunes, i * 7)));
      assert.equal(new Set(van).size, SITIOS.length);
    }
  });
});

describe('la hora del parque', () => {
  it('cada día pasa por las cuatro, una vez y en orden', () => {
    for (let mes = 1; mes <= 12; mes += 1) {
      const van: string[] = [];
      for (let m = 0; m < 24 * 60; m += 5) {
        const h = a(mes, Math.floor(m / 60), m % 60);
        if (van.at(-1) !== h) van.push(h);
      }
      assert.deepEqual(van, ['noche', 'amanecer', 'dia', 'atardecer', 'noche'], `mes ${mes}`);
    }
  });

  it('en invierno anochece antes', () => {
    assert.equal(a(12, 19), 'noche');
    assert.equal(a(6, 19), 'dia');
    assert.equal(a(6, 21), 'atardecer');
    assert.equal(a(1, 9), 'amanecer');
    assert.equal(a(1, 13), 'dia');
  });
});

describe('el encaje', () => {
  // Móvil pequeño, móvil largo, escritorio, monitor alto y apaisado.
  const TAMANOS = [[328, 280], [358, 610], [492, 650], [492, 1190], [492, 280], [380, 480]];

  it('el dibujo llena el escenario y pisa donde pisan ellas', () => {
    for (const [ancho, alto] of TAMANOS) {
      const suelo = { x0: 46, x1: ancho - 46, y0: alto * 0.3, y1: alto - 8 };
      const { pixel, x, y } = encuadreDe(suelo);
      assert.ok(x <= 0.01 && x + DIBUJO.ancho * pixel >= ancho - 0.01, `${ancho}x${alto}`);
      assert.ok(y - DIBUJO.arriba * pixel <= 0.01 && y + DIBUJO.abajo * pixel >= alto - 0.01, `${ancho}x${alto}`);
      assert.ok(Math.abs(y + DIBUJO.pie * pixel - suelo.y0) < 0.01);
      const { sombra, sol, plantas } = entornoDe(suelo);
      for (const p of [sombra, sol, ...plantas]) {
        assert.ok(p.x >= suelo.x0 && p.x <= suelo.x1 && p.y >= suelo.y0 && p.y <= suelo.y1, `${ancho}x${alto}`);
      }
      assert.ok(plantas.length >= 2, `${ancho}x${alto}`);
    }
  });

  it('están todos los dibujos, y miden lo que dice la app', () => {
    const mide = (n: string) => {
      const b = readFileSync(new URL(`../assets/parque/${n}.png`, import.meta.url));
      return [b.readUInt32BE(16), b.readUInt32BE(20)];
    };
    for (const h of HORAS) {
      for (const s of SITIOS) {
        assert.deepEqual(mide(`${s}_${h}`), [DIBUJO.ancho * 2, (DIBUJO.arriba + DIBUJO.abajo) * 2]);
        assert.deepEqual(mide(`${s}_${h}_cielo`), [DIBUJO.ancho * 2, DIBUJO.cielo * 2]);
        assert.ok(existsSync(new URL(`../assets/parque/${s}_${h}_mueve.png`, import.meta.url)));
      }
    }
  });

  it('las flores y la sombra están donde las pinta el generador', () => {
    const py = readFileSync(new URL('../assets/parque/fondos.py', import.meta.url), 'utf8');
    const ts = readFileSync(new URL('../src/game/entornoParque.ts', import.meta.url), 'utf8');
    const pares = (t: string) => [...t.matchAll(/[[(](\d+), (\d+)[\])]/g)].map((m) => `${m[1]},${m[2]}`);
    const trozo = (t: string, desde: string, hasta: string) => t.slice(t.indexOf(desde), t.indexOf(hasta, t.indexOf(desde)));
    assert.deepEqual(pares(trozo(ts, 'const PLANTAS', '\n];')), pares(trozo(py, 'PLANTAS = [', 'FASES')));
    assert.match(py, /SOM = \(179, 142, 50, 18\)/);
    assert.match(ts, /SOMBRA = \{ x: 179, y: 142, rx: 50, ry: 18 \}/);
  });
});
