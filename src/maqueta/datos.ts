import { puntosDe } from '../game/evaluar';
import { sumarDias } from '../game/fecha';
import { mesAnterior, mesDe, primerDiaDelMes } from '../game/temporada';
import type { Avatar, DiaTorneo, RecordArcade, ResumenMes, ResultadoDia, Torneo } from '../tipos';
import type { Mascota } from '../game/mascotas';

/** Encendida sólo al hacer capturas. Una build normal no la lleva. */
export const MAQUETA_ACTIVA = process.env.EXPO_PUBLIC_MAQUETA === '1';

export const UID_MAQUETA = 'darwin';

const AV: Record<string, Avatar> = {
  darwin: { color: 2, patron: 3 },
  lucia: { color: 4, patron: 1 },
  mama: { color: 3, patron: 2 },
  papa: { color: 6, patron: 0 },
  carmen: { color: 1, patron: 4 },
  paco: { color: 5, patron: 5 },
};

const NOMBRES: Record<string, string> = {
  darwin: 'Darwin',
  lucia: 'Lucía',
  mama: 'Mamá',
  papa: 'Papá',
  carmen: 'Abuela Carmen',
  paco: 'Tío Paco',
  vecino1: 'Marta',
  vecino2: 'Jorge',
  vecino3: 'Elena',
  vecino4: 'Rubén',
  vecino5: 'Sara',
  vecino6: 'Iván',
};

function resultado(uid: string, intentos: number, acertada: boolean): ResultadoDia {
  const filas: string[] = [];
  for (let i = 0; i < (acertada ? intentos : 6); i++) {
    filas.push(i === intentos - 1 && acertada ? '🟩🟩🟩🟩🟩' : '⬛🟨⬛🟩⬛');
  }
  return {
    uid,
    nombre: NOMBRES[uid],
    avatar: AV[uid],
    intentos: acertada ? intentos : 6,
    acertada,
    puntos: puntosDe(acertada ? intentos : 6, acertada),
    patron: filas.join('\n'),
  };
}

function perfiles(ids: string[]) {
  return Object.fromEntries(ids.map((id) => [id, { nombre: NOMBRES[id], avatar: AV[id] }]));
}

/**
 * Tres torneos y unas jornadas de mentira, con la forma de los documentos reales.
 *
 * Sirve para enseñar las pantallas sin una cuenta. Las palabras del día salen
 * de la lista de siempre, con una semilla fija: no se regenera ni se reordena.
 */
export function construirMaqueta(hoy: string): {
  nombre: string;
  avatar: Avatar;
  torneos: Torneo[];
  jornadas: Record<string, DiaTorneo[]>;
  resumenes: Record<string, ResumenMes[]>;
  mascotas: Record<string, Record<string, Mascota>>;
  activoId: string;
  record: RecordArcade;
} {
  const familia = 'familia-cruz';
  const curro = 'los-del-curro';
  const padel = 'padel-domingos';
  const inicio = sumarDias(hoy, -37);
  const miembros = ['darwin', 'lucia', 'mama', 'papa', 'carmen', 'paco'];
  /**
   * Seis vecinos con mascota pero sin jugar: no entran en `miembros`, así que
   * no salen en la tabla ni en las jornadas. Están para que el parque se pueda
   * probar con una docena de bichos, que es como hay que probarlo.
   */
  const VECINOS = ['vecino1', 'vecino2', 'vecino3', 'vecino4', 'vecino5', 'vecino6'];

  const base = (id: string, nombre: string, codigo: string, semilla: string): Torneo => ({
    id,
    nombre,
    codigo,
    semilla,
    propietario: UID_MAQUETA,
    miembros: id === familia ? miembros : id === curro ? miembros.slice(0, 5) : miembros.slice(0, 4),
    perfiles: perfiles(
      id === familia
        ? [...miembros, ...VECINOS]
        : id === curro
          ? miembros.slice(0, 5)
          : miembros.slice(0, 4)
    ),
    fechaInicio: inicio,
    creado: 1,
  });

  const diasFamilia: DiaTorneo[] = [];
  for (let atras = 14; atras >= 1; atras--) {
    const fecha = sumarDias(hoy, -atras);
    const resultados: Record<string, ResultadoDia> = {
      darwin: resultado('darwin', atras % 3 === 0 ? 3 : 4, true),
      lucia: resultado('lucia', 4, true),
      mama: resultado('mama', 5, true),
      papa: resultado('papa', 4, atras % 5 !== 0),
      carmen: resultado('carmen', 5, true),
    };
    if (atras % 4 !== 0) resultados.paco = resultado('paco', 6, false);
    const dia: DiaTorneo = { fecha, resultados };
    // Unas cuantas pegatinas puestas, para ver cómo quedan junto a las rejillas.
    if (atras % 3 === 0) dia.sprays = { darwin: 'mejor', lucia: 'ez', mama: 'novato' };
    else if (atras % 3 === 1) dia.sprays = { darwin: 'gg', papa: 'f', carmen: 'dejavu' };
    if (atras === 8) dia.protecciones = { darwin: true };
    diasFamilia.push(dia);
  }

  // Hoy ya han jugado casi todos. Darwin y Tío Paco, no: toca abrir con penalización.
  diasFamilia.push({
    fecha: hoy,
    resultados: {
      lucia: resultado('lucia', 4, true),
      mama: resultado('mama', 4, true),
      papa: resultado('papa', 5, true),
      carmen: resultado('carmen', 2, true),
    },
    /*
      Pegatinas de las que esta gente tiene de verdad: `sprayDe` sólo pinta la
      que el jugador se ha ganado, así que una elección inventada no se ve en
      ninguna pantalla y la maqueta dejaba de enseñar lo que venía a enseñar.
      Van de tres rarezas distintas para que se vean los tres cantos.
    */
    sprays: { lucia: 'telepatia', mama: 'racha7', papa: 'gg', carmen: 'dejavu' },
  });

  diasFamilia.push({
    fecha: sumarDias(hoy, 1),
    resultados: {},
    blueshells: {
      lucia: { objetivo: UID_MAQUETA, palabra: 'mango', lanzada: hoy },
    },
  });

  const diasCurro: DiaTorneo[] = [
    {
      fecha: sumarDias(hoy, -1),
      resultados: {
        darwin: resultado('darwin', 4, true),
        lucia: resultado('lucia', 3, true),
      },
    },
  ];

  const diasPadel: DiaTorneo[] = [
    {
      fecha: hoy,
      resultados: { darwin: resultado('darwin', 3, true), lucia: resultado('lucia', 5, true) },
    },
  ];

  const mesPasado = mesAnterior(mesDe(hoy));
  const resumen: ResumenMes = {
    mes: mesPasado,
    jornadas: 28,
    ganadores: ['lucia'],
    filas: [
      {
        uid: 'lucia',
        nombre: 'Lucía',
        avatar: AV.lucia,
        puntos: 98,
        jugadas: 28,
        faltas: 0,
        aciertos: 26,
        intentosTotales: 100,
        mediaIntentos: 3.8,
      },
      {
        uid: 'darwin',
        nombre: 'Darwin',
        avatar: AV.darwin,
        puntos: 90,
        jugadas: 28,
        faltas: 0,
        aciertos: 25,
        intentosTotales: 100,
        mediaIntentos: 4,
      },
    ],
  };

  /**
   * Mascotas de mentira, una por estado, para ver la pantalla sin cuidarlas
   * durante tres días: una gordita, una flaca, una sucia, una enferma y una
   * reluciente. Las barras se guardan tal cual, con `medida` puesta a ahora,
   * así que se ven como están escritas aquí.
   */
  const ahora = Date.now();
  const bicho = (
    especie: Mascota['especie'],
    nombre: string,
    barras: Partial<Mascota>
  ): Mascota => ({
    especie,
    nombre,
    adoptada: ahora - 40 * 86400_000,
    hambre: 85,
    limpieza: 90,
    felicidad: 85,
    salud: 95,
    peso: 100,
    medida: ahora,
    gastado: 12,
    ultimoDia: hoy,
    racha: 9,
    etapa: 1,
    ...barras,
  });

  const mascotasFamilia: Record<string, Mascota> = {
    darwin: bicho('panda', 'Tomate', { salud: 100, felicidad: 95, limpieza: 100, racha: 34, etapa: 2 }),
    lucia: bicho('gatito', 'Pelusa', { peso: 138, hambre: 100, racha: 3, etapa: 0 }),
    mama: bicho('conejo', 'Nube', { peso: 66, hambre: 8 }),
    papa: bicho('hamster', 'Churro', { limpieza: 6, felicidad: 30 }),
    carmen: bicho('rana', 'Pepa', { salud: 18, hambre: 12, limpieza: 20 }),
    paco: bicho('gatito', 'Bigotes', { felicidad: 10, racha: 101, etapa: 3 }),
  };

  /**
   * Seis más, sólo para el parque.
   *
   * No están en `miembros`, así que no ensucian la tabla ni la jornada: sirven
   * para ver si el escenario aguanta con una docena de bichos sueltos, que es
   * con lo que hay que probarlo.
   */
  const ESPECIES_VECINAS: Mascota['especie'][] = ['rana', 'panda', 'hamster', 'conejo', 'gatito', 'rana'];
  const NOMBRES_VECINOS = ['Coco', 'Trufa', 'Mota', 'Pipa', 'Lúa', 'Bruno'];
  VECINOS.forEach((id, i) => {
    mascotasFamilia[id] = bicho(ESPECIES_VECINAS[i], NOMBRES_VECINOS[i], {
      felicidad: 50 + i * 8,
      peso: 88 + i * 6,
      etapa: i % 4,
    });
  });

  return {
    nombre: 'Darwin',
    avatar: AV.darwin,
    mascotas: { [familia]: mascotasFamilia },
    activoId: familia,
    torneos: [
      base(familia, 'Familia Cruz', 'K7P20X', 'semilla-familia-cruz'),
      base(curro, 'Los del curro', 'CURR01', 'semilla-los-del-curro'),
      base(padel, 'Pádel domingos', 'PADEL1', 'semilla-padel'),
    ],
    jornadas: { [familia]: diasFamilia, [curro]: diasCurro, [padel]: diasPadel },
    resumenes: { [familia]: [resumen], [curro]: [], [padel]: [] },
    record: {
      puntos: 210,
      segundos: 134,
      acertadas: 5,
      intentos: 18,
      fecha: primerDiaDelMes(mesDe(hoy)),
    },
  };
}
