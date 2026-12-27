import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NIVEL_DE,
  NOMBRE_ESPECIE,
  POR_NIVEL,
  desbloqueadasPara,
  estaDesbloqueada,
  nivelDesbloqueado,
  requisitoDe,
} from '../src/game/tiers';
import {
  CODIGOS,
  EDAD_JUBILACION,
  ESPECIES,
  adoptar,
  cambioPromocional,
  cambiosLibresDe,
  canjearCodigo,
  codigosDe,
  diasParaJubilar,
  puedeJubilarse,
  impedimentoParaJubilar,
  jubilar,
  jubiladasDe,
  normalizarCodigo,
  type Mascota,
} from '../src/game/mascotas';

const HOY = '2026-06-15';
const T0 = Date.parse(`${HOY}T12:00:00Z`);
const DIA = 86_400_000;

/** Una recién adoptada, con lo que haga falta cambiado. */
function con(cambios: Partial<Mascota> = {}): Mascota {
  return { ...adoptar('panda', 'Tomate', T0, HOY), ...cambios };
}

/** La misma, pero adoptada hace tantos días. */
function deEdad(dias: number, cambios: Partial<Mascota> = {}): Mascota {
  return con({ adoptada: T0 - dias * DIA, ...cambios });
}

describe('los niveles', () => {
  it('las doce están repartidas y ninguna se repite', () => {
    const todas = [...POR_NIVEL[1], ...POR_NIVEL[2], ...POR_NIVEL[3], ...POR_NIVEL[4]];
    assert.equal(todas.length, ESPECIES.length);
    assert.equal(new Set(todas).size, ESPECIES.length);
    for (const especie of ESPECIES) {
      assert.ok(todas.includes(especie), `${especie} no está en ningún nivel`);
      assert.ok(NOMBRE_ESPECIE[especie], `${especie} no tiene nombre`);
    }
  });

  it('cada especie dice el mismo nivel por los dos lados', () => {
    for (const nivel of [1, 2, 3, 4] as const) {
      for (const especie of POR_NIVEL[nivel]) assert.equal(NIVEL_DE[especie], nivel);
    }
  });

  it('se empieza en el primero y se sube uno por jubilación', () => {
    assert.equal(nivelDesbloqueado(0), 1);
    assert.equal(nivelDesbloqueado(1), 2);
    assert.equal(nivelDesbloqueado(2), 3);
    assert.equal(nivelDesbloqueado(3), 4);
  });

  it('el cuarto es el techo: jubilar más no desbloquea nada', () => {
    assert.equal(nivelDesbloqueado(4), 4);
    assert.equal(nivelDesbloqueado(40), 4);
  });

  it('sin jubilar nada sólo se tienen las cinco del principio', () => {
    assert.deepEqual(desbloqueadasPara(0), [...POR_NIVEL[1]]);
    assert.equal(estaDesbloqueada('panda', 0), true);
    assert.equal(estaDesbloqueada('perro', 0), false);
    assert.equal(estaDesbloqueada('unicornio', 0), false);
  });

  it('el unicornio pide tres jubilaciones', () => {
    assert.equal(estaDesbloqueada('unicornio', 2), false);
    assert.equal(estaDesbloqueada('unicornio', 3), true);
  });

  it('el requisito dice las jubilaciones y los meses, que no son lo mismo', () => {
    assert.equal(requisitoDe(1), 'Desde el principio');
    assert.equal(requisitoDe(2), '1 mascota jubilada · 1 mes');
    assert.equal(requisitoDe(4), '3 mascotas jubiladas · 3 meses');
  });

  it('una mascota de las de antes cuenta como cero jubilaciones', () => {
    const vieja = con();
    delete vieja.jubiladas;
    assert.equal(jubiladasDe(vieja), 0);
    assert.equal(nivelDesbloqueado(jubiladasDe(vieja)), 1);
  });
});

describe('jubilarla', () => {
  it('antes del mes no se puede, y se dice cuánto falta', () => {
    assert.equal(
      impedimentoParaJubilar(deEdad(0), T0, HOY),
      'Le faltan 30 días para poder jubilarse.'
    );
    assert.equal(
      impedimentoParaJubilar(deEdad(29), T0, HOY),
      'Le falta 1 día para poder jubilarse.'
    );
  });

  it('a los treinta días ya es adulta', () => {
    assert.equal(puedeJubilarse(deEdad(29), T0), false);
    assert.equal(puedeJubilarse(deEdad(30), T0), true);
    assert.equal(impedimentoParaJubilar(deEdad(30), T0, HOY), null);
  });

  it('los días que faltan se redondean hacia arriba', () => {
    /* Con dos horas de margen quedan "un día": decir cero y que no la deje
       jubilar es peor que decir uno de más. */
    const casi = con({ adoptada: T0 + 2 * 3_600_000 - EDAD_JUBILACION });
    assert.equal(diasParaJubilar(casi, T0), 1);
    assert.equal(diasParaJubilar(deEdad(30), T0), 0);
  });

  it('una muerta no se jubila: para eso están resucitar o pagar', () => {
    /* Abandonada, a cero de todo y sin medir desde hace días. */
    const muerta = deEdad(40, {
      hambre: 0,
      limpieza: 0,
      felicidad: 0,
      salud: 0,
      medida: T0 - 4 * DIA,
    });
    assert.equal(impedimentoParaJubilar(muerta, T0, HOY), 'Ha muerto: no se puede jubilar.');
  });

  it('sube la cuenta y la nueva empieza de cachorro', () => {
    const vieja = deEdad(31, { crecimiento: 1.3, etapa: 3, racha: 28, salud: 42 });
    const nueva = jubilar(vieja, 'perro', 'Churro', T0, HOY);
    assert.equal(nueva.jubiladas, 1);
    assert.equal(nueva.especie, 'perro');
    assert.equal(nueva.nombre, 'Churro');
    assert.equal(nueva.crecimiento, 0.6);
    assert.equal(nueva.etapa, 0);
    assert.equal(nueva.racha, 1);
    assert.equal(nueva.salud, 100);
    assert.equal(nueva.adoptada, T0);
  });

  it('y se queda con el armario entero, que es lo que la separa de morirse', () => {
    const vieja = deEdad(31, {
      desbloqueados: ['gafas_sol', 'gorro_navidad'],
      accesorios: { ojos: 'gafas_sol', cabeza: 'gorro_navidad' },
      gastado: 40,
    });
    const nueva = jubilar(vieja, 'zorro', 'Pelusa', T0, HOY);
    assert.deepEqual(nueva.desbloqueados, ['gafas_sol', 'gorro_navidad']);
    assert.deepEqual(nueva.accesorios, { ojos: 'gafas_sol', cabeza: 'gorro_navidad' });
    /* Y no cuesta un punto: la despensa es de la liga, no de la mascota. */
    assert.equal(nueva.gastado, 40);
  });

  it('la despensa no se mueve: `desde` y lo comido siguen igual', () => {
    const vieja = deEdad(31, { desde: '2026-01-02', comido: { '2026-06-14': 3 } });
    const nueva = jubilar(vieja, 'perro', 'Churro', T0, HOY);
    assert.equal(nueva.desde, '2026-01-02');
    assert.deepEqual(nueva.comido, { '2026-06-14': 3 });
  });

  it('jubilar tres veces llega al unicornio', () => {
    let bicho = deEdad(31);
    for (const [i, especie] of (['perro', 'tortuga', 'ninfa'] as const).entries()) {
      bicho = jubilar(bicho, especie, `N${i}`, T0, HOY);
      bicho = { ...bicho, adoptada: T0 - 31 * DIA };
    }
    assert.equal(jubiladasDe(bicho), 3);
    assert.equal(estaDesbloqueada('unicornio', jubiladasDe(bicho)), true);
  });

  it('el reloj del mes vuelve a empezar con la nueva', () => {
    const nueva = jubilar(deEdad(31), 'perro', 'Churro', T0, HOY);
    assert.equal(puedeJubilarse(nueva, T0), false);
    assert.equal(diasParaJubilar(nueva, T0), 30);
  });
});

describe('los códigos promocionales', () => {
  it('se normaliza lo que se escribe, bordes y minúsculas incluidos', () => {
    assert.equal(normalizarCodigo('  polla '), 'POLLA');
    assert.equal(normalizarCodigo('PoLLa'), 'POLLA');
  });

  it('uno que no existe no cuela', () => {
    const canje = canjearCodigo(con(), 'LOQUESEA');
    assert.equal(canje.ok, false);
    assert.equal(canje.ok === false && canje.motivo, 'no-existe');
  });

  it('el bueno se apunta y deja un cambio a deber', () => {
    const canje = canjearCodigo(con(), ' polla ');
    assert.equal(canje.ok, true);
    if (!canje.ok) return;
    assert.deepEqual(codigosDe(canje.mascota), ['POLLA']);
    assert.equal(cambiosLibresDe(canje.mascota), 1);
  });

  it('canjear no cambia la mascota: eso se elige después', () => {
    const antes = con({ especie: 'panda', nombre: 'Tomate', crecimiento: 1.3, etapa: 3 });
    const canje = canjearCodigo(antes, 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    assert.equal(canje.mascota.especie, 'panda');
    assert.equal(canje.mascota.nombre, 'Tomate');
    assert.equal(canje.mascota.crecimiento, 1.3);
    assert.equal(canje.mascota.etapa, 3);
  });

  it('el mismo código no se canjea dos veces', () => {
    const primero = canjearCodigo(con(), 'POLLA');
    assert.ok(primero.ok);
    if (!primero.ok) return;
    const segundo = canjearCodigo(primero.mascota, 'polla');
    assert.equal(segundo.ok, false);
    assert.equal(segundo.ok === false && segundo.motivo, 'ya-usado');
  });

  it('todos los códigos del catálogo están ya normalizados', () => {
    for (const codigo of CODIGOS) assert.equal(normalizarCodigo(codigo), codigo);
  });

  it('el cambio vale para cualquiera de las doce, sin esperar el mes', () => {
    const canje = canjearCodigo(deEdad(0, { desbloqueados: ['gafas_meme'] }), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    const nueva = cambioPromocional(canje.mascota, 'unicornio', 'Chispa', T0, HOY);
    assert.equal(nueva.especie, 'unicornio');
    assert.equal(nueva.crecimiento, 0.6);
    /* Los cosméticos se quedan, como al jubilar. */
    assert.deepEqual(nueva.desbloqueados, ['gafas_meme']);
  });

  it('gasta el vale y no sube de nivel: el código no regala progreso', () => {
    const canje = canjearCodigo(con({ jubiladas: 1 }), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    const nueva = cambioPromocional(canje.mascota, 'unicornio', 'Chispa', T0, HOY);
    assert.equal(cambiosLibresDe(nueva), 0);
    assert.equal(jubiladasDe(nueva), 1);
    /* Y el código sigue apuntado, para que no se pueda volver a canjear. */
    assert.deepEqual(codigosDe(nueva), ['POLLA']);
  });

  it('un segundo cambio ya no se puede: el vale era uno', () => {
    const canje = canjearCodigo(con(), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    const nueva = cambioPromocional(canje.mascota, 'zorro', 'Pelusa', T0, HOY);
    assert.equal(cambiosLibresDe(nueva), 0);
    assert.equal(canjearCodigo(nueva, 'POLLA').ok, false);
  });
});
