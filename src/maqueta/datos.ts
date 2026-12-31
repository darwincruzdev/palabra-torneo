import { MUEBLES, type IdMueble } from '../game/casa';
import type { HistorialEstilo } from '../game/estilo';
import { puntosDe } from '../game/evaluar';
import { sumarDias } from '../game/fecha';
import { mesAnterior, mesDe, primerDiaDelMes } from '../game/temporada';
import type { Avatar, DiaTorneo, RecordArcade, ResumenMes, ResultadoDia, Torneo } from '../tipos';
import { cerrarDias, CACHORRO, PELOTAZOS_PARA_FLACA, TOPE_PELOTAZOS, type Mascota } from '../game/mascotas';
import { aLaResidencia, type Jubilada } from '../game/residencia';
import type { VisitaGuardada } from '../game/visitas';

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
  /** Cómo ha ido vestida cada una. */
  estilos: Record<string, Record<string, HistorialEstilo>>;
  /** El libro de visitas de mi mascota en cada liga. */
  visitas: Record<string, VisitaGuardada[]>;
  activoId: string;
  record: RecordArcade;
  /** liga -> mes -> las marcas de arcade de ese mes, para ver el ladder. */
  marcasArcade: Record<string, Record<string, Record<string, RecordArcade>>>;
  /** liga -> dueño -> sus jubiladas, para ver la residencia. */
  residencias: Record<string, Record<string, Jubilada[]>>;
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
    plata: ['darwin'],
    bronce: ['mama'],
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

  /**
   * Lo que ha comido cada uno de los últimos días.
   *
   * Para ver el crecimiento hay que poder comparar: una que come lo suyo todos
   * los días y otra que apenas prueba bocado, con el mismo tiempo encima.
   */
  const comiendo = (cuanto: number, dias = 14): Record<string, number> => {
    const comido: Record<string, number> = {};
    for (let atras = dias; atras >= 1; atras -= 1) comido[sumarDias(hoy, -atras)] = cuanto;
    return comido;
  };
  /**
   * Una mascota de mentira, con los días que haya comido ya cerrados.
   *
   * El cierre lo hace `cerrarDias`, la misma de la app: así el tamaño y el
   * peso que se ven en la maqueta salen de haberla alimentado así, y no de un
   * número puesto a mano que podría no corresponderse con nada.
   */
  const bicho = (
    especie: Mascota['especie'],
    nombre: string,
    barras: Partial<Mascota> & { raciones?: number; dias?: number }
  ): Mascota => {
    const { raciones, dias = 14, ...resto } = barras;
    // Con días contados, tiene esos: así salen de todas las edades.
    const base = crudo(especie, nombre, {
      ...(raciones === undefined ? {} : { adoptada: haceDias(dias) }),
      ...resto,
    });
    if (raciones === undefined) return base;
    const desde = sumarDias(hoy, -dias);
    return cerrarDias(
      {
        ...base,
        desde,
        cerrado: sumarDias(desde, -1),
        crecimiento: CACHORRO,
        comido: comiendo(raciones, dias),
      },
      hoy
    );
  };

  const haceDias = (dias: number) => ahora - dias * 86400_000;
  const crudo = (
    especie: Mascota['especie'],
    nombre: string,
    barras: Partial<Mascota>
  ): Mascota => ({
    especie,
    nombre,
    adoptada: haceDias(40),
    hambre: 85,
    limpieza: 90,
    felicidad: 85,
    salud: 95,
    peso: 100,
    medida: ahora,
    gastado: 12,
    desde: sumarDias(hoy, -14),
    comido: {},
    crecimiento: 1,
    cerrado: sumarDias(hoy, -1),
    ayunos: 0,
    ultimoDia: hoy,
    racha: 9,
    etapa: 1,
    ...barras,
  });



  /*
    Cada una alimentada de una manera, que es de donde sale todo lo demás. Las
    `raciones` son lo que ha comido cada día durante `dias`: tres es lo que
    necesita, así que con tres crece y está sana, con una se queda pequeña y
    enferma, y con siete se pone como una bola. El tamaño y el peso que se ven
    los calcula `cerrarDias`, no están escritos aquí.
  */
  const mascotasFamilia: Record<string, Mascota> = {
    // Bien alimentada desde hace tres semanas: la más grande del parque.
    darwin: bicho('panda', 'Tomate', {
      raciones: 3,
      dias: 21,
      adoptada: haceDias(40),
      limpieza: 100,
      racha: 34,
    }),
    // Cebada: crecida del todo y además anchísima. Y ya vieja.
    lucia: bicho('gatito', 'Pelusa', { raciones: 7, dias: 21, adoptada: haceDias(60), racha: 3 }),
    // Mal alimentada los mismos días: pequeña y flaca al lado de Tomate.
    mama: bicho('conejo', 'Nube', { raciones: 1, dias: 21 }),
    papa: bicho('hamster', 'Churro', { raciones: 3, dias: 7, limpieza: 6, felicidad: 30 }),
    carmen: bicho('rana', 'Pepa', { raciones: 0, dias: 9, felicidad: 20, limpieza: 20 }),
    // Recién adoptada: cachorro. Y enferma y llena, que su dueño va último:
    // para probar que una manzana la cura aunque no le quepa nada más.
    paco: bicho('gatito', 'Bigotes', { raciones: 3, dias: 1, felicidad: 60, salud: 30, hambre: 100 }),
  };
  // Algunas con accesorios, comprados, para ver cómo quedan en el parque y
  // en la Tabla. La mía va sin nada: se compran desde su pantalla.
  const conPuesto = (m: Mascota, accesorios: NonNullable<Mascota['accesorios']>) => {
    m.accesorios = accesorios;
    m.desbloqueados = Object.values(accesorios).filter(
      (id): id is NonNullable<Mascota['desbloqueados']>[number] => Boolean(id)
    );
  };
  conPuesto(mascotasFamilia.lucia, { cabeza: null, ojos: 'gafas_meme', espalda: 'alas_angel' });
  conPuesto(mascotasFamilia.papa, {
    cabeza: 'sombrero_vaquero',
    ojos: null,
    cuello: 'panuelo_rojo',
    espalda: 'capa_roja',
  });
  // De las de antes: sólo cabeza y ojos.
  conPuesto(mascotasFamilia.mama, { cabeza: 'gorro_navidad', ojos: 'gafas_sol' });
  conPuesto(mascotasFamilia.carmen, { cabeza: 'gorro_navidad', ojos: 'gafas_meme' });
  conPuesto(mascotasFamilia.paco, {
    cabeza: 'auriculares_gamer',
    ojos: 'gafas_redondas',
    cuello: 'corbata',
    espalda: 'mochila_escolar',
  });
  // Con puntos para probar la tienda: los últimos días no le dio nada de la
  // despensa (ya cerrados, así que ni el tamaño ni el peso cambian), y le
  // quedan para algo de los que piden confirmación.
  for (let atras = 1; atras <= 12; atras += 1) {
    mascotasFamilia.darwin.comido[sumarDias(hoy, -atras)] = 0;
  }
  // Una casa de cada: de clase alta, media y humilde. La de Carmen, vacía.
  const conCasa = (m: Mascota, puestos: IdMueble[], guardados: IdMueble[] = []) => {
    m.casaDesbloqueada = [...puestos, ...guardados];
    m.casa = Object.fromEntries(puestos.map((id) => [MUEBLES[id].ranura, id]));
  };
  conCasa(mascotasFamilia.lucia, ['fondo_palacio', 'alfombra_real', 'cama_real', 'cuenco_oro', 'adorno_vitrina']);
  conCasa(mascotasFamilia.mama, ['fondo_nordico', 'alfombra_redonda', 'cama_sofa', 'cuenco_mantelito', 'adorno_radio']);
  conCasa(mascotasFamilia.papa, ['fondo_trastero', 'alfombra_periodico', 'cama_manta', 'cuenco_taper', 'adorno_reloj']);
  conCasa(mascotasFamilia.paco, ['fondo_posteres', 'alfombra_esterilla', 'cama_saco', 'cuenco_platito', 'adorno_vela']);
  conCasa(
    mascotasFamilia.darwin,
    ['fondo_cabana', 'cama_caja', 'cuenco_doble', 'adorno_chimenea'],
    ['fondo_gamer', 'alfombra_cuadros', 'cama_puff', 'cuenco_elevado', 'adorno_cactus', 'cama_dosel']
  );
  /*
    Y lo que les han hecho los demás, que es lo único que no se puede ver
    jugando solo: a Pelusa la envenenaron hace seis horas, a Nube la tienen
    molida a pelotazos, y a la mía las dos cosas. Así se ven en el parque los
    dos carteles, en las fichas los dos avisos —el de fuera y el de dentro— y
    el sprite flaco de una mascota que por peso no lo estaría.
  */
  mascotasFamilia.lucia.veneno = ahora - 6 * 3600_000;
  mascotasFamilia.mama.pelotazos = TOPE_PELOTAZOS;
  mascotasFamilia.darwin.pelotazos = PELOTAZOS_PARA_FLACA + 2;
  mascotasFamilia.darwin.veneno = ahora - 5 * 3600_000;

  // Unas con sus colores, para verlas en el parque. La mía no tiene: es de
  // las de antes y se puede pintar una vez desde su casa.
  mascotasFamilia.lucia.colores = { principal: '#3A3640', secundario: '#5A5560', ojos: '#E3B52E' };
  mascotasFamilia.mama.colores = { principal: '#C99A6B', secundario: '#F2DEC4', ojos: '#2A1A12' };
  mascotasFamilia.carmen.colores = { principal: '#5FB4E8', secundario: '#E8F6FF', ojos: '#141A22' };

  /**
   * Seis más, sólo para el parque.
   *
   * No están en `miembros`, así que no ensucian la tabla ni la jornada: sirven
   * para ver si el escenario aguanta con una docena de bichos sueltos, que es
   * con lo que hay que probarlo.
   */
  const ESPECIES_VECINAS: Mascota['especie'][] = ['perro', 'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga'];
  const NOMBRES_VECINOS = ['Coco', 'Trufa', 'Mota', 'Pipa', 'Lúa', 'Bruno'];
  const ROPA_VECINA: NonNullable<Mascota['accesorios']>[] = [
    { cabeza: 'sombrero_paja', cuello: 'collar_flores', espalda: 'flotador_patito' },
    { cabeza: 'sombrero_mago', cuello: 'bufanda_invierno', espalda: 'guitarra' },
    { cabeza: 'corona_cristal', ojos: 'gafas_estrella', cuello: 'collar_diamantes', espalda: 'alas_mariposa' },
    { ojos: 'visor_futurista', cuello: 'medalla_campeon', espalda: 'alas_dragon' },
    { ojos: 'antifaz_heroe', cuello: 'panuelo_pirata', espalda: 'espada_madera' },
    { cabeza: 'visera_playa', ojos: 'gafas_buceo', espalda: 'capa_lluvia' },
  ];
  VECINOS.forEach((id, i) => {
    mascotasFamilia[id] = bicho(ESPECIES_VECINAS[i], NOMBRES_VECINOS[i], {
      felicidad: 50 + i * 8,
      // De cachorro a grandota, para que el parque enseñe toda la escala.
      raciones: [3, 1, 3, 2, 7, 3][i],
      dias: [2, 14, 21, 14, 21, 9][i],
      // El pingüino y el zorro, viejos.
      ...([1, 4].includes(i) ? { adoptada: haceDias(45 + i * 10) } : {}),
    });
    conPuesto(mascotasFamilia[id], ROPA_VECINA[i]);
  });

  /**
   * Otra liga con otra mascota mía, que es como se ve si de verdad son
   * independientes: en Familia tengo un panda y aquí un gato, con otro nombre,
   * otro estado y la comida de los puntos de *esta* liga, que son otros. La
   * tercera liga se queda sin la mía a propósito, para que salga la pantalla
   * de adoptar; ahí sólo tiene una Lucía, para ver cómo se visita a otra sin
   * tener despensa.
   */
  const mascotasCurro: Record<string, Mascota> = {
    darwin: bicho('gatito', 'Michi', { raciones: 3, dias: 12, felicidad: 70 }),
    lucia: bicho('ninfa', 'Kiwi', { raciones: 2, dias: 10, felicidad: 85 }),
  };

  /*
    Quién ha pasado a ver a Tomate: hoy, ayer y hace días, con comidas de las
    tres clases, para que se vean la lista y el resumen de hoy.
  */
  const HORA = 3_600_000;
  const visita = (
    quien: string,
    que: VisitaGuardada['que'],
    horas: number,
    alimento?: VisitaGuardada['alimento']
  ): VisitaGuardada => {
    const cuando = ahora - horas * HORA;
    return {
      id: `${quien}-${cuando}`,
      quien,
      que,
      ...(alimento ? { alimento } : {}),
      cuando,
      dia: sumarDias(hoy, -Math.floor(horas / 24)),
    };
  };
  const visitasFamilia = [
    visita('lucia', 'alimentar', 0.4, 'tarta'),
    visita('lucia', 'alimentar', 1.2, 'tarta'),
    visita('mama', 'alimentar', 2, 'manzana'),
    visita('paco', 'jugar', 3),
    visita('paco', 'jugar', 3.5),
    // Para ver la campana con lo suyo: quién le dio el veneno que lleva.
    visita('lucia', 'envenenar', 5),
    visita('carmen', 'acariciar', 5),
    visita('papa', 'banar', 26),
    visita('lucia', 'alimentar', 28, 'galleta'),
    visita('mama', 'jugar', 75),
  ];

  /**
   * Marcas de arcade de mentira para ver el ladder.
   *
   * Una por jugador, con puntuaciones separadas para que los puestos se
   * distingan, y un empate abajo del todo para ver un puesto compartido.
   */
  function marcasDelLadder(fecha: string, resta = 0): Record<string, RecordArcade> {
    const puntos: Record<string, number> = {
      lucia: 212 - resta,
      darwin: 168 - resta,
      papa: 140 - resta,
      carmen: 96 - resta,
      mama: 96 - resta,
    };
    return Object.fromEntries(
      Object.entries(puntos).map(([uid, total], i) => [
        uid,
        {
          puntos: total,
          total,
          baremo: 2,
          segundos: 120 + i * 18,
          acertadas: total > 150 ? 5 : 4,
          intentos: 14 + i,
          fecha,
        } satisfies RecordArcade,
      ])
    );
  }

  return {
    estilos: { [familia]: {}, [curro]: {}, [padel]: {} },
    nombre: 'Darwin',
    avatar: AV.darwin,
    mascotas: {
      [familia]: mascotasFamilia,
      [curro]: mascotasCurro,
      [padel]: { lucia: bicho('panda', 'Bola', { raciones: 2, dias: 6, felicidad: 40 }) },
    },
    visitas: { [familia]: visitasFamilia },
    /**
     * Unas cuantas jubiladas, de edades distintas: una recién llegada que
     * todavía es adulta y dos que ya se hicieron viejas allí.
     */
    residencias: {
      [familia]: {
        darwin: [
          aLaResidencia(
            { ...bicho('panda', 'Churro', { dias: 40 }), adoptada: haceDias(40), pelotazos: 31 },
            haceDias(4)
          ),
          {
            ...aLaResidencia(
              { ...bicho('gatito', 'Pelusa', { dias: 120 }), adoptada: haceDias(120) },
              haceDias(80)
            ),
            // Las caricias sólo existen en la residencia: se cuentan allí.
            caricias: 58,
          },
        ],
        lucia: [
          {
            ...aLaResidencia(
              { ...bicho('conejo', 'Nube', { dias: 70 }), adoptada: haceDias(70), pelotazos: 12 },
              haceDias(25)
            ),
            caricias: 9,
          },
        ],
      },
      [curro]: {},
      [padel]: {},
    },
    activoId: familia,
    torneos: [
      base(familia, 'Familia Cruz', 'K7P20X', 'semilla-familia-cruz'),
      base(curro, 'Los del curro', 'CURR01', 'semilla-los-del-curro'),
      base(padel, 'Pádel domingos', 'PADEL1', 'semilla-padel'),
    ],
    jornadas: { [familia]: diasFamilia, [curro]: diasCurro, [padel]: diasPadel },
    resumenes: { [familia]: [resumen], [curro]: [], [padel]: [] },
    record: {
      puntos: 168,
      total: 168,
      baremo: 2,
      segundos: 134,
      acertadas: 5,
      intentos: 18,
      fecha: primerDiaDelMes(mesDe(hoy)),
    },
    marcasArcade: {
      [familia]: {
        [mesDe(hoy)]: marcasDelLadder(primerDiaDelMes(mesDe(hoy))),
        [mesPasado]: marcasDelLadder(`${mesPasado}-14`, 20),
      },
      [curro]: {},
      [padel]: {},
    },
  };
}
