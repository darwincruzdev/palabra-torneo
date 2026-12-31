import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { comoLaApp } from './cargada';
import { doc, setDoc } from 'firebase/firestore';
import {
  COSTE_READOPTAR,
  COSTE_RESUCITAR,
  adoptar,
  alDia,
  cambioPromocional,
  canjearCodigo,
  jubilar,
  readoptar,
  resucitar,
  type Mascota,
} from '../../src/game/mascotas';

/**
 * Los niveles, la jubilación y el código, contra las reglas de verdad.
 *
 * Lo que aquí se comprueba es lo que el servidor puede cerrar: el precio, el
 * nivel de la especie, el mes de edad, que el armario no crezca gratis y que
 * un código no se canjee dos veces. Que esté viva no se puede —eso es
 * integrar las barras hora a hora—, y eso se dice donde toca.
 */

const PROYECTO = 'palabra-torneo-tiers';
const TORNEO = 'torneo-de-prueba';
/*
  El reloj de verdad, no una fecha fija. La regla de jubilar compara
  `adoptada` con `request.time`, que es la hora del emulador: con fechas
  inventadas del pasado toda mascota parecería adulta y la prueba no
  probaría nada.
*/
const AHORA = Date.now();
const HOY = new Date(AHORA).toISOString().slice(0, 10);
const DIA = 86_400_000;
const ayer = () => new Date(AHORA - DIA).toISOString().slice(0, 10);

const TORNEO_BASE = {
  id: TORNEO,
  nombre: 'Los de prueba',
  codigo: 'ABC123',
  semilla: 'semilla-de-prueba',
  propietario: 'ana',
  miembros: ['ana', 'bea'],
  perfiles: { ana: { nombre: 'Ana', avatar: 0 }, bea: { nombre: 'Bea', avatar: 1 } },
  fechaInicio: '2026-01-01',
  creado: 1767225600000,
};

/** Una sana, con historia y con el armario lleno, adoptada hace tantos días. */
function viva(dias: number, cambios: Partial<Mascota> = {}): Mascota {
  return {
    ...adoptar('panda', 'Tomate', AHORA - dias * DIA, '2026-04-02'),
    medida: AHORA - 3_600_000,
    gastado: 40,
    racha: 20,
    etapa: 2,
    crecimiento: 1.1,
    cerrado: ayer(),
    ultimoDia: ayer(),
    desbloqueados: ['gafas_sol', 'gorro_navidad'],
    accesorios: { ojos: 'gafas_sol', cabeza: 'gorro_navidad' },
    ...cambios,
  };
}

let entorno: RulesTestEnvironment;

async function sembrar(mascota: Mascota) {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (libre) => {
    const db = libre.firestore();
    await setDoc(doc(db, 'torneos', TORNEO), TORNEO_BASE);
    await setDoc(doc(db, 'torneos', TORNEO, 'mascotas', 'ana'), comoLaApp(mascota as object));
  });
}

function suMascota(uid = 'ana') {
  return doc(entorno.authenticatedContext(uid).firestore(), 'torneos', TORNEO, 'mascotas', 'ana');
}

/** El documento nuevo tal y como lo escribiría la app. */
function tras(vieja: Mascota, hacer: (m: Mascota) => Mascota): Mascota {
  return hacer(alDia(vieja, HOY));
}

before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: PROYECTO,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await entorno?.cleanup();
});

describe('adoptar la primera', () => {
  it('una del primer nivel, sí', async () => {
    await entorno.clearFirestore();
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
    });
    await assertSucceeds(setDoc(suMascota(), comoLaApp(adoptar('rana', 'Pepa', AHORA, HOY))));
  });

  it('una de más arriba, no: todavía no la tiene', async () => {
    await entorno.clearFirestore();
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
    });
    await assertFails(setDoc(suMascota(), comoLaApp(adoptar('unicornio', 'Chispa', AHORA, HOY))));
    await assertFails(setDoc(suMascota(), comoLaApp(adoptar('perro', 'Churro', AHORA, HOY))));
  });

  it('ni empezando con jubilaciones regaladas', async () => {
    await entorno.clearFirestore();
    await entorno.withSecurityRulesDisabled(async (libre) => {
      await setDoc(doc(libre.firestore(), 'torneos', TORNEO), TORNEO_BASE);
    });
    const tramposa = { ...adoptar('rana', 'Pepa', AHORA, HOY), jubiladas: 3 };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });
});

describe('jubilarla', () => {
  it('adulta y del nivel que estrena, pasa', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const nueva = tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY));
    await assertSucceeds(setDoc(suMascota(), comoLaApp(nueva)));
  });

  it('antes del mes, no', async () => {
    const joven = viva(20);
    await sembrar(joven);
    const nueva = tras(joven, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY));
    await assertFails(setDoc(suMascota(), comoLaApp(nueva)));
  });

  it('justo con un mes cumplido, sí', async () => {
    const justa = viva(30);
    await sembrar(justa);
    const nueva = tras(justa, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY));
    await assertSucceeds(setDoc(suMascota(), comoLaApp(nueva)));
  });

  it('saltándose un nivel, no', async () => {
    /* Sin jubilar nada llega al segundo; el tercero y el cuarto, no. */
    const vieja = viva(31);
    await sembrar(vieja);
    await assertFails(
      setDoc(suMascota(), comoLaApp(tras(vieja, (m) => jubilar(m, 'tortuga', 'Concha', AHORA, HOY))))
    );
    await assertFails(
      setDoc(suMascota(), comoLaApp(tras(vieja, (m) => jubilar(m, 'unicornio', 'Chispa', AHORA, HOY))))
    );
  });

  it('con una jubilación ya entra el tercer nivel, y el cuarto no', async () => {
    /* Jubilar sube uno: con una hecha, la que entra puede ser del tercero. */
    const vieja = viva(31, { jubiladas: 1 });
    await sembrar(vieja);
    await assertSucceeds(
      setDoc(suMascota(), comoLaApp(tras(vieja, (m) => jubilar(m, 'ninfa', 'Pía', AHORA, HOY))))
    );
    await sembrar(vieja);
    await assertFails(
      setDoc(suMascota(), comoLaApp(tras(vieja, (m) => jubilar(m, 'unicornio', 'Chispa', AHORA, HOY))))
    );
  });

  it('con dos, la tercera jubilación ya trae el unicornio', async () => {
    const vieja = viva(31, { jubiladas: 2 });
    await sembrar(vieja);
    await assertSucceeds(
      setDoc(suMascota(), comoLaApp(tras(vieja, (m) => jubilar(m, 'unicornio', 'Chispa', AHORA, HOY))))
    );
  });

  it('el armario se conserva, y añadirle algo gratis no cuela', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const regalada = {
      ...tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY)),
      desbloqueados: ['gafas_sol', 'gorro_navidad', 'gafas_meme'],
    };
    await assertFails(setDoc(suMascota(), comoLaApp(regalada)));
  });

  it('ni quitándoselo para que no cuadre', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const pelada = {
      ...tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY)),
      desbloqueados: [],
      accesorios: {},
    };
    await assertFails(setDoc(suMascota(), comoLaApp(pelada)));
  });

  it('sin subir la cuenta de jubiladas, no', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const sinContar = {
      ...tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY)),
      jubiladas: 0,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(sinContar)));
  });

  it('ni subiéndola de dos en dos', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const doble = {
      ...tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY)),
      jubiladas: 2,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(doble)));
  });

  it('con la salud guardada a cero, no: eso ya es una muerta', async () => {
    const seca = viva(31, { salud: 0 });
    await sembrar(seca);
    await assertFails(
      setDoc(suMascota(), comoLaApp(tras(seca, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY))))
    );
  });

  it('subir de nivel cuidando no da puntos: lo gastado no se mueve', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    const conRebaja = {
      ...tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY)),
      gastado: 10,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(conRebaja)));
  });

  it('y la de otro no se jubila sola', async () => {
    const vieja = viva(31);
    await sembrar(vieja);
    await assertFails(
      setDoc(suMascota('bea'), comoLaApp(tras(vieja, (m) => jubilar(m, 'perro', 'Churro', AHORA, HOY))))
    );
  });
});

describe('el código promocional', () => {
  /** La misma mascota con el código ya canjeado. */
  function conVale(dias = 5): Mascota {
    const canje = canjearCodigo(viva(dias), 'POLLA');
    assert.ok(canje.ok);
    return canje.ok ? canje.mascota : viva(dias);
  }

  it('canjearlo pasa: se apunta y deja un vale', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const canje = canjearCodigo(alDia(vieja, HOY), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    await assertSucceeds(setDoc(suMascota(), comoLaApp(canje.mascota)));
  });

  it('un código inventado no cuela ni escribiéndolo a mano', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const falso = {
      ...alDia(vieja, HOY),
      codigosUsados: ['REGALO'],
      cambioLibre: 1,
    } as Mascota;
    await assertFails(setDoc(suMascota(), comoLaApp(falso)));
  });

  it('canjear no puede traer nada más de propina', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const canje = canjearCodigo(alDia(vieja, HOY), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    const colada = { ...canje.mascota, etapa: 3, crecimiento: 1.3 };
    await assertFails(setDoc(suMascota(), comoLaApp(colada)));
  });

  it('dos vales de un solo canje, no', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const canje = canjearCodigo(alDia(vieja, HOY), 'POLLA');
    assert.ok(canje.ok);
    if (!canje.ok) return;
    await assertFails(setDoc(suMascota(), comoLaApp({ ...canje.mascota, cambioLibre: 2 })));
  });

  it('con el vale se cambia a cualquiera, sin esperar el mes', async () => {
    const vieja = conVale(5);
    await sembrar(vieja);
    const nueva = tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY));
    await assertSucceeds(setDoc(suMascota(), comoLaApp(nueva)));
  });

  it('sin vale, ese cambio no existe', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    /* El cliente no lo deja; esto es escribirlo a mano con el vale a -1. */
    const sinVale = tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY));
    await assertFails(setDoc(suMascota(), comoLaApp(sinVale)));
  });

  it('gastarlo no sube de nivel', async () => {
    const vieja = conVale(5);
    await sembrar(vieja);
    const conNivel = {
      ...tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY)),
      jubiladas: 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(conNivel)));
  });

  it('ni borra el código para volver a canjearlo', async () => {
    const vieja = conVale(5);
    await sembrar(vieja);
    const borrado = {
      ...tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY)),
      codigosUsados: [],
    };
    await assertFails(setDoc(suMascota(), comoLaApp(borrado)));
  });

  it('ni se queda el vale puesto para cambiar otra vez', async () => {
    const vieja = conVale(5);
    await sembrar(vieja);
    const sinGastar = {
      ...tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY)),
      cambioLibre: 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(sinGastar)));
  });

  it('y el armario sigue intacto', async () => {
    const vieja = conVale(5);
    await sembrar(vieja);
    const regalada = {
      ...tras(vieja, (m) => cambioPromocional(m, 'unicornio', 'Chispa', AHORA, HOY)),
      desbloqueados: ['gafas_sol', 'gorro_navidad', 'gafas_meme'],
    };
    await assertFails(setDoc(suMascota(), comoLaApp(regalada)));
  });
});

describe('los precios de la muerte', () => {
  /** Un cadáver con dos jubilaciones a la espalda y el código ya gastado. */
  function muerta(): Mascota {
    return viva(40, {
      hambre: 0,
      limpieza: 0,
      felicidad: 0,
      salud: 0,
      medida: AHORA - 4 * DIA,
      gastado: 100,
      jubiladas: 2,
      codigosUsados: ['POLLA'],
    });
  }

  it('resucitar cuesta veinte', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    await assertSucceeds(setDoc(suMascota(), comoLaApp(tras(cuerpo, (m) => resucitar(m, AHORA, HOY)))));
  });

  it('pagando diecinueve, no', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    const barata = {
      ...tras(cuerpo, (m) => resucitar(m, AHORA, HOY)),
      gastado: cuerpo.gastado + COSTE_RESUCITAR - 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(barata)));
  });

  it('cambiarla por otra cuesta cincuenta', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    await assertSucceeds(
      setDoc(suMascota(), comoLaApp(tras(cuerpo, (m) => readoptar(m, 'ninfa', 'Pía', AHORA, HOY))))
    );
  });

  it('pagando cuarenta y nueve, no', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    const barata = {
      ...tras(cuerpo, (m) => readoptar(m, 'ninfa', 'Pía', AHORA, HOY)),
      gastado: cuerpo.gastado + COSTE_READOPTAR - 1,
    };
    await assertFails(setDoc(suMascota(), comoLaApp(barata)));
  });

  it('y sólo se elige entre lo que ya tenía: morirse no desbloquea nada', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    await assertFails(
      setDoc(suMascota(), comoLaApp(tras(cuerpo, (m) => readoptar(m, 'unicornio', 'Chispa', AHORA, HOY))))
    );
  });

  it('la muerte se lleva el armario, pero no los niveles ganados', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    const borrada = {
      ...tras(cuerpo, (m) => resucitar(m, AHORA, HOY)),
      jubiladas: 0,
      codigosUsados: [],
    };
    await assertFails(setDoc(suMascota(), comoLaApp(borrada)));
  });

  it('ni los sube de propina', async () => {
    const cuerpo = muerta();
    await sembrar(cuerpo);
    const inflada = { ...tras(cuerpo, (m) => resucitar(m, AHORA, HOY)), jubiladas: 3 };
    await assertFails(setDoc(suMascota(), comoLaApp(inflada)));
  });
});

describe('el día a día no toca los niveles', () => {
  it('cuidarla no sube la cuenta de jubiladas', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const tramposa = { ...alDia(vieja, HOY), jubiladas: 3, medida: AHORA };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });

  it('ni se regala un vale de código sin canjear nada', async () => {
    const vieja = viva(5);
    await sembrar(vieja);
    const tramposa = { ...alDia(vieja, HOY), cambioLibre: 1, medida: AHORA, racha: 21 };
    await assertFails(setDoc(suMascota(), comoLaApp(tramposa)));
  });
});
