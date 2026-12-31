import type { DiaTorneo, FilaClasificacion, ResumenMes, Torneo } from '../tipos';
import { normalizarAvatar } from './avatares';
import { PUNTOS_POR_FALTA } from './constantes';
import { fechaJuego, sumarDias } from './fecha';
import { reglasDelDia } from './reglas';
import {
  anoDe,
  jornadasDelMes,
  mesCerrado,
  mesDe,
  mesSiguiente,
  mesesConJuego,
  primerDiaDelMes,
  ultimoDiaDelMes,
} from './temporada';

/**
 * Jornadas cerradas que alguien se saltó.
 *
 * Se cuentan desde la primera que jugó, no desde que se fundó el torneo. No
 * guardamos cuándo entró cada uno, y cobrarle a alguien las cincuenta jornadas
 * anteriores a que llegara sería absurdo; su primera partida es lo más cercano
 * que tenemos a su fecha de alta. Y se recorren fechas, no documentos: un día
 * que no jugó nadie no deja documento y es justo el que hay que cobrar.
 *
 * Cada día se cobra o no según la norma que regía ese día: quitarla a final de
 * mes no perdona las faltas de antes, ni ponerla las cobra.
 */
function faltasDe(
  dias: DiaTorneo[],
  uid: string,
  limite: string,
  seCobra: (fecha: string) => boolean
): number {
  const jugadas = new Set(
    dias.filter((d) => d.resultados?.[uid]).map((d) => d.fecha)
  );
  if (jugadas.size === 0) return 0;

  const primera = [...jugadas].sort()[0];
  let faltas = 0;
  for (let fecha = primera; fecha < limite; fecha = sumarDias(fecha, 1)) {
    if (!jugadas.has(fecha) && seCobra(fecha)) faltas += 1;
  }
  return faltas;
}

type Opciones = {
  /** Temporada que se cuenta, en formato "2026-08". Por defecto, la de hoy. */
  mes?: string;
  /**
   * Fecha (excluida) hasta la que contar. Sirve para saber quién iba primero
   * *antes* de la jornada de hoy, que es lo que decide la penalización.
   */
  hasta?: string;
  hoy?: string;
};

/**
 * La clasificación de un mes.
 *
 * Cada mes es una temporada: el día 1 la tabla vuelve a cero y quien va primero
 * al cerrarse el mes se lleva el trofeo. No hay ningún proceso que "cierre" el
 * mes ni nada guardado que pueda quedarse a medias: la tabla se calcula del
 * historial, así que el corte ocurre solo al cambiar el calendario.
 */
export function clasificacion(
  torneo: Torneo,
  dias: DiaTorneo[],
  opciones: Opciones = {}
): FilaClasificacion[] {
  const hoy = opciones.hoy ?? fechaJuego();
  const mes = opciones.mes ?? mesDe(hoy);
  const hasta = opciones.hasta;
  // Fuera de la temporada no cuenta nada, ni para puntos ni para faltas.
  const delMes = jornadasDelMes(dias, mes, torneo.fechaInicio);
  const filas = new Map<string, FilaClasificacion>();

  for (const uid of torneo.miembros) {
    const perfil = torneo.perfiles?.[uid];
    filas.set(uid, {
      uid,
      nombre: perfil?.nombre ?? 'Jugador',
      avatar: normalizarAvatar(perfil?.avatar),
      // Tal y como lo guardó: si le corresponde se comprueba al pintarlo.
      titulo: perfil?.titulo ?? null,
      puntos: 0,
      jugadas: 0,
      faltas: 0,
      aciertos: 0,
      intentosTotales: 0,
      mediaIntentos: null,
    });
  }

  for (const dia of delMes) {
    if (hasta && dia.fecha >= hasta) continue;
    for (const [uid, r] of Object.entries(dia.resultados ?? {})) {
      const fila = filas.get(uid);
      if (!fila) continue; // resultado de alguien que ya no está en el torneo
      fila.puntos += r.puntos;
      fila.jugadas += 1;
      if (r.acertada) {
        fila.aciertos += 1;
        fila.intentosTotales += r.intentos;
      }
      // El resultado lleva el nombre y el avatar del día en que se jugó; el
      // del torneo manda, porque es el que la persona tiene ahora.
      if (!torneo.perfiles?.[uid] && r.nombre) fila.nombre = r.nombre;
    }
  }

  /**
   * Las faltas sólo cuentan sobre jornadas cerradas.
   *
   * La de hoy sigue abierta hasta medianoche, así que no penaliza a nadie: si
   * contara, todo el mundo amanecería con un menos uno hasta ponerse a jugar.
   */
  const seCobra = (fecha: string) => reglasDelDia(torneo, fecha).faltaPorNoJugar;

  /**
   * Hasta dónde se cobran faltas, sin salirse de la temporada.
   *
   * Son tres topes a la vez: no más allá de hoy —la jornada de hoy sigue
   * abierta—, no más allá del corte que pidan, y sobre todo no más allá del
   * mes. Sin este último, consultar un mes cerrado le cobraba a la gente todos
   * los días transcurridos desde entonces, y septiembre dejaba a julio en
   * números rojos.
   */
  const desdeElMes = primerDiaDelMes(mes);
  const finDelMes = primerDiaDelMes(mesSiguiente(mes));
  const topes = [hasta && hasta < hoy ? hasta : hoy, finDelMes];
  const limiteFaltas = topes.reduce((a, b) => (a < b ? a : b), finDelMes);

  const orden = [...filas.values()].map((f) => {
    const faltas = faltasDe(
      delMes,
      f.uid,
      limiteFaltas < desdeElMes ? desdeElMes : limiteFaltas,
      seCobra
    );
    return {
      ...f,
      faltas,
      puntos: f.puntos + faltas * PUNTOS_POR_FALTA,
      mediaIntentos: f.aciertos > 0 ? f.intentosTotales / f.aciertos : null,
    };
  });

  orden.sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos;
    if (b.aciertos !== a.aciertos) return b.aciertos - a.aciertos;
    const ma = a.mediaIntentos ?? Infinity;
    const mb = b.mediaIntentos ?? Infinity;
    if (ma !== mb) return ma - mb;
    return a.nombre.localeCompare(b.nombre, 'es');
  });

  return orden;
}

/**
 * uid del último destacado, o null si no lo hay.
 *
 * Mismo criterio que el líder, del revés: sólo cuenta si va último en solitario.
 * Si empata a puntos con el penúltimo, nadie recibe la ayuda — sería regalarle
 * una letra a media tabla.
 */
export function colistaDestacado(filas: FilaClasificacion[]): string | null {
  if (filas.length < 2) return null;
  const ultimo = filas[filas.length - 1];
  const penultimo = filas[filas.length - 2];
  if (ultimo.puntos === penultimo.puntos) return null;
  return ultimo.uid;
}

/**
 * uid del líder destacado, o null si no lo hay.
 *
 * Sólo cuenta si va primero en solitario: si empata a puntos con el segundo,
 * nadie arrastra penalización.
 */
export function liderDestacado(filas: FilaClasificacion[]): string | null {
  if (filas.length < 2) return null;
  const [primero, segundo] = filas;
  if (primero.puntos <= 0) return null;
  if (primero.puntos === segundo.puntos) return null;
  return primero.uid;
}


/* --------------------------------------------------------------- palmarés */

/**
 * Un mes ganado.
 *
 * Va una lista y no un solo uid porque el mes se puede compartir: la tabla
 * desempata por puntos, luego por palabras acertadas y luego por media de
 * intentos, pero si dos personas empatan en las tres el trofeo es de las dos.
 * Lo que no se hace es repartirlo por orden alfabético, que es lo que usa la
 * tabla como último recurso para ordenar filas.
 */
export type Trofeo = {
  mes: string;
  /** Quién lo gana. Más de uno sólo si el torneo comparte los empates. */
  uids: string[];
  /**
   * El mes empató y el torneo lo resuelve a mano, pero nadie ha decidido aún.
   * No cuenta para el campeonato del año hasta que se decida.
   */
  pendiente?: boolean;
};

/**
 * El podio de un mes: oro, plata y bronce.
 *
 * El oro es el trofeo de siempre. La plata y el bronce no se reparten en
 * cualquier liga: hacen falta tres personas que hayan puntuado para que haya
 * plata y cuatro para que haya bronce. Ir tercero de tres es ir último, y una
 * medalla por quedar el último no es una medalla.
 *
 * Un puesto compartido se come el siguiente, como en el deporte: dos oros
 * dejan el mes sin plata y el siguiente se lleva el bronce.
 */
export type Podio = {
  mes: string;
  oro: string[];
  plata: string[];
  bronce: string[];
  /** El oro empató y el torneo lo resuelve a mano, pero nadie ha decidido. */
  pendiente?: boolean;
};

/** Personas que tienen que haber puntuado para que haya plata. */
export const MINIMO_PARA_PLATA = 3;

/** Y para que haya bronce. */
export const MINIMO_PARA_BRONCE = 4;

/** Dos filas empatadas en todo lo que la tabla sabe comparar. */
function mismoPuesto(una: FilaClasificacion, otra: FilaClasificacion): boolean {
  return (
    una.puntos === otra.puntos &&
    una.aciertos === otra.aciertos &&
    una.mediaIntentos === otra.mediaIntentos
  );
}

/** Los que van empatados en cabeza de una lista ya ordenada. */
function primerGrupo(filas: FilaClasificacion[]): string[] {
  if (filas.length === 0) return [];
  return filas.filter((f) => mismoPuesto(f, filas[0])).map((f) => f.uid);
}

/**
 * Lo que queda del podio una vez repartido el oro.
 *
 * `plaza` es el puesto que queda libre: con un oro, el 2; con dos oros, el 3,
 * y entonces lo que se reparte es el bronce y no la plata.
 */
function restoDelPodio(
  candidatos: FilaClasificacion[],
  oro: string[]
): { plata: string[]; bronce: string[] } {
  const resto = candidatos.filter((f) => !oro.includes(f.uid));
  let plaza = oro.length + 1;
  let plata: string[] = [];
  let bronce: string[] = [];

  if (plaza === 2 && candidatos.length >= MINIMO_PARA_PLATA) {
    plata = primerGrupo(resto);
    plaza += plata.length;
  }
  if (plaza === 3 && candidatos.length >= MINIMO_PARA_BRONCE) {
    bronce = primerGrupo(resto.filter((f) => !plata.includes(f.uid)));
  }
  return { plata, bronce };
}

/**
 * Los podios de un torneo: cómo quedó cada mes ya cerrado.
 *
 * Se calcula del historial cada vez, en vez de guardarse el día 1. Así no hay
 * ningún proceso que pueda no ejecutarse —nadie tiene un servidor encendido a
 * medianoche—, ni un campo que alguien pueda tocar. Si se corrige una jornada
 * vieja, el palmarés se corrige solo. Y por eso mismo el podio sale también en
 * los meses que se jugaron cuando sólo había copa para el primero: no hay nada
 * que reconstruir, es la misma tabla mirada entera.
 *
 * El mes en curso no reparte nada: quien va primero hoy puede no ir primero el
 * día 31.
 */
export function podios(
  torneo: Torneo,
  dias: DiaTorneo[],
  hoy: string = fechaJuego()
): Podio[] {
  const lista: Podio[] = [];
  for (const mes of mesesConJuego(dias, torneo.fechaInicio)) {
    if (!mesCerrado(mes, hoy)) continue;
    // La norma del desempate es la que regía al cerrarse el mes.
    const reglas = reglasDelDia(torneo, ultimoDiaDelMes(mes));
    const filas = clasificacion(torneo, dias, { mes, hoy });
    /** Sólo reparte medallas quien sumó algo: un mes en rojo no es un podio. */
    const candidatos = filas.filter((f) => f.puntos > 0);
    const [campeon] = candidatos;
    // Un mes en el que nadie sumó no tiene ganador.
    if (!campeon) continue;

    /**
     * Qué cuenta como empate depende de la norma del torneo.
     *
     * A mano: basta con empatar **a puntos**. Es lo que la gente llama empate
     * y lo que tiene sentido resolver con un duelo; desempatarlo por decimales
     * de media de intentos deja al grupo sin nada que decidir, que es
     * justamente lo que se quería evitar.
     *
     * En automático: sólo si empatan además en aciertos y en media, porque ahí
     * la tabla ya no tiene con qué separarlos y el mes se comparte.
     */
    const empatados = candidatos
      .filter((f) =>
        reglas.desempateManual ? f.puntos === campeon.puntos : mismoPuesto(f, campeon)
      )
      .map((f) => f.uid);

    if (empatados.length > 1 && reglas.desempateManual) {
      /**
       * Empate y el torneo lo resuelve a mano.
       *
       * La decisión del fundador sólo vale si señala a alguien que empató de
       * verdad. Es la diferencia entre elegir entre iguales y repartir trofeos
       * a dedo: aunque alguien escribiera otro uid en la base de datos, aquí
       * no colaría.
       *
       * Mientras no se decida, el mes no reparte nada: quien perdería el duelo
       * sería el segundo, y plata y bronce no se pueden repartir sin saber
       * quién es quién.
       */
      const elegido = torneo.desempates?.[mes];
      if (!elegido || !empatados.includes(elegido)) {
        lista.push({ mes, oro: empatados, plata: [], bronce: [], pendiente: true });
        continue;
      }
      const oro = [elegido];
      lista.push({ mes, oro, ...restoDelPodio(candidatos, oro) });
      continue;
    }

    lista.push({ mes, oro: empatados, ...restoDelPodio(candidatos, empatados) });
  }
  return lista.sort((a, b) => b.mes.localeCompare(a.mes));
}

/**
 * Los trofeos de un torneo: quien acabó primero cada mes ya cerrado.
 *
 * Es el oro del podio, que es lo que cuentan los títulos, los avatares y los
 * logros de copas. Plata y bronce van por su cuenta (`medallasPorJugador`):
 * meterlas aquí le daría "Indiscutible Campeón del Mundo" a quien no ha ganado
 * un mes en su vida.
 */
export function palmares(
  torneo: Torneo,
  dias: DiaTorneo[],
  hoy: string = fechaJuego()
): Trofeo[] {
  return podios(torneo, dias, hoy).map(({ mes, oro, pendiente }) => ({
    mes,
    uids: oro,
    ...(pendiente ? { pendiente: true } : {}),
  }));
}

/* ------------------------------------------------------------ desempates */

/**
 * ¿Puede esta persona resolver los empates de este torneo?
 *
 * Sólo el fundador, y no por cortesía: la regla de Firestore deja tocar
 * `desempates` nada más a quien figura como propietario, así que si la app
 * enseñara el botón a otro, el botón fallaría. Aquí se pregunta antes.
 */
export function puedeDesempatar(torneo: Torneo, uid: string | null): boolean {
  return !!uid && torneo.propietario === uid;
}

/**
 * Quién gana un empate si lo decide la tabla en vez de la gente.
 *
 * Es el mismo orden que ya usa el modo automático y el que la tabla enseña:
 * aciertos y luego media de intentos. Lo que **no** se usa es el alfabeto: para
 * pintar un puesto vale, para repartir un trofeo sería un sorteo con otro
 * nombre.
 *
 * Devuelve null cuando los empatados lo están también en eso. Entonces no hay
 * nada que decidir y el mes se comparte, que es lo que hacía de siempre.
 */
export function ganadorPorCriterios(
  filas: FilaClasificacion[],
  uids: string[]
): string | null {
  const empatados = filas.filter((f) => uids.includes(f.uid));
  if (empatados.length === 0) return null;

  const mejorAciertos = Math.max(...empatados.map((f) => f.aciertos));
  const porAciertos = empatados.filter((f) => f.aciertos === mejorAciertos);
  if (porAciertos.length === 1) return porAciertos[0].uid;

  // Sin media no se puede comparar: quien no acertó nada no gana por aquí.
  const conMedia = porAciertos.filter((f) => f.mediaIntentos !== null);
  if (conMedia.length === 0) return null;

  const mejorMedia = Math.min(...conMedia.map((f) => f.mediaIntentos as number));
  const porMedia = conMedia.filter((f) => f.mediaIntentos === mejorMedia);
  return porMedia.length === 1 ? porMedia[0].uid : null;
}

/**
 * Deja el resumen de un mes como quedará tras decidir el empate.
 *
 * El palmarés se calcula del historial al traerlo, una vez por sesión, y el
 * historial ya no está en memoria: sin esto, el fundador decide, Firestore se
 * entera y la pantalla sigue diciendo "pendiente" hasta que alguien recargue.
 * Esto adelanta en el resumen lo mismo que `palmares` calculará la próxima vez.
 */
export function aplicarDesempate(
  resumenes: ResumenMes[],
  mes: string,
  ganador: string
): ResumenMes[] {
  return resumenes.map((resumen) =>
    resumen.mes === mes && resumen.pendiente && resumen.ganadores.includes(ganador)
      ? { ...resumen, ganadores: [ganador], pendiente: undefined }
      : resumen
  );
}

/** Los meses que esperan a que alguien decida quién se lleva el trofeo. */
export function empatesPendientes(resumenes: ResumenMes[]): ResumenMes[] {
  return resumenes.filter((r) => r.pendiente === true);
}

/** Cuántos trofeos lleva cada uno, para pintar la vitrina. */
export function trofeosPorJugador(trofeos: Trofeo[]): Record<string, number> {
  const cuenta: Record<string, number> = {};
  for (const trofeo of trofeos) {
    // Un mes sin resolver no es de nadie todavía.
    if (trofeo.pendiente) continue;
    // Un mes compartido cuenta entero para cada uno: si lo ganaron los dos, los
    // dos llegan a diciembre con ese mes en el bolsillo.
    for (const uid of trofeo.uids) cuenta[uid] = (cuenta[uid] ?? 0) + 1;
  }
  return cuenta;
}

/* --------------------------------------------------------------- medallas */

export type Medallas = { oro: number; plata: number; bronce: number };

export const SIN_MEDALLAS: Medallas = { oro: 0, plata: 0, bronce: 0 };

/**
 * Lo que vale cada medalla en la vitrina.
 *
 * No son copas: las copas siguen siendo los oros, y de ellas salen los títulos
 * y los avatares de siempre. Esto es un recuento aparte, para premiar al que
 * ronda el podio todos los meses sin llegar a ganarlo.
 */
export const PUNTOS_MEDALLA: Medallas = { oro: 3, plata: 2, bronce: 1 };

/** Cuántas medallas de cada metal lleva cada uno. */
export function medallasPorJugador(lista: Podio[]): Record<string, Medallas> {
  const cuenta: Record<string, Medallas> = {};
  const suma = (uid: string, cual: keyof Medallas) => {
    const suyas = (cuenta[uid] ??= { ...SIN_MEDALLAS });
    suyas[cual] += 1;
  };
  for (const podio of lista) {
    // Un mes sin resolver no es de nadie todavía.
    if (podio.pendiente) continue;
    // Un puesto compartido cuenta entero para cada uno, igual que el oro.
    for (const uid of podio.oro) suma(uid, 'oro');
    for (const uid of podio.plata) suma(uid, 'plata');
    for (const uid of podio.bronce) suma(uid, 'bronce');
  }
  return cuenta;
}

/** Lo que suman las medallas de alguien, para lo que vaya por vitrina. */
export function puntosDeVitrina(medallas: Medallas | undefined): number {
  if (!medallas) return 0;
  return (
    medallas.oro * PUNTOS_MEDALLA.oro +
    medallas.plata * PUNTOS_MEDALLA.plata +
    medallas.bronce * PUNTOS_MEDALLA.bronce
  );
}

/** Lo que ha hecho cada uno en todo un año, para desempatar el campeonato. */
export function resumenDelAno(
  torneo: Torneo,
  dias: DiaTorneo[],
  ano: string
): Record<string, { aciertos: number; mediaIntentos: number | null }> {
  const cuenta: Record<string, { aciertos: number; intentos: number }> = {};

  for (const dia of dias) {
    if (dia.fecha < torneo.fechaInicio) continue;
    if (anoDe(mesDe(dia.fecha)) !== ano) continue;
    for (const [uid, r] of Object.entries(dia.resultados ?? {})) {
      if (!r.acertada) continue;
      const suyo = (cuenta[uid] ??= { aciertos: 0, intentos: 0 });
      suyo.aciertos += 1;
      suyo.intentos += r.intentos;
    }
  }

  return Object.fromEntries(
    Object.entries(cuenta).map(([uid, { aciertos, intentos }]) => [
      uid,
      { aciertos, mediaIntentos: aciertos > 0 ? intentos / aciertos : null },
    ])
  );
}

/** Cómo se decidió el campeonato, para poder explicarlo en pantalla. */
export type CriterioCampeonato = 'trofeos' | 'aciertos' | 'media' | 'empate';

export type Campeonato = {
  /** Normalmente uno. Más de uno sólo si empatan hasta en el último criterio. */
  uids: string[];
  trofeos: number;
  criterio: CriterioCampeonato;
};

/**
 * Quién gana el año.
 *
 * Manda el número de trofeos. Si hay empate se mira todo el año, no un mes
 * suelto: primero quién acertó más palabras y luego quién las sacó en menos
 * intentos. Es el mismo orden con el que la tabla mensual rompe empates, sólo
 * que sobre los doce meses.
 *
 * Lo que no se hace es desempatar por orden alfabético, que es lo que hace la
 * tabla del día como último recurso: para un puesto del día vale, para el
 * campeonato del año sería una tomadura de pelo. Si empatan hasta en la media,
 * son campeones los dos.
 */
export function campeonDelAno(
  torneo: Torneo,
  dias: DiaTorneo[],
  trofeos: Trofeo[],
  ano: string
): Campeonato {
  const delAno = trofeos.filter((t) => anoDe(t.mes) === ano);
  const cuenta = trofeosPorJugador(delAno);
  const mejor = Math.max(0, ...Object.values(cuenta));
  if (mejor === 0) return { uids: [], trofeos: 0, criterio: 'empate' };

  const empatados = Object.keys(cuenta).filter((uid) => cuenta[uid] === mejor);
  if (empatados.length === 1) {
    return { uids: empatados, trofeos: mejor, criterio: 'trofeos' };
  }

  const resumen = resumenDelAno(torneo, dias, ano);

  const masAciertos = Math.max(...empatados.map((uid) => resumen[uid]?.aciertos ?? 0));
  const porAciertos = empatados.filter(
    (uid) => (resumen[uid]?.aciertos ?? 0) === masAciertos
  );
  if (porAciertos.length === 1) {
    return { uids: porAciertos, trofeos: mejor, criterio: 'aciertos' };
  }

  const medias = porAciertos.map((uid) => resumen[uid]?.mediaIntentos ?? Infinity);
  const mejorMedia = Math.min(...medias);
  const porMedia = porAciertos.filter(
    (uid) => (resumen[uid]?.mediaIntentos ?? Infinity) === mejorMedia
  );
  if (porMedia.length === 1) {
    return { uids: porMedia, trofeos: mejor, criterio: 'media' };
  }

  return { uids: porMedia.sort(), trofeos: mejor, criterio: 'empate' };
}


/**
 * Los meses ya cerrados, reducidos a cómo quedaron.
 *
 * Se calcula una vez, al traerse el historial, y a partir de ahí se tiran los
 * días: con esto se puede enseñar la tabla final de cualquier mes sin volver a
 * pedir nada y sin tener treinta documentos por mes ocupando memoria.
 */
export function resumirMeses(
  torneo: Torneo,
  dias: DiaTorneo[],
  hoy: string = fechaJuego()
): ResumenMes[] {
  const porMes = new Map(podios(torneo, dias, hoy).map((p) => [p.mes, p]));

  return mesesConJuego(dias, torneo.fechaInicio)
    .filter((mes) => mesCerrado(mes, hoy))
    .map((mes) => {
      const podio = porMes.get(mes);
      return {
        mes,
        filas: clasificacion(torneo, dias, { mes, hoy }),
        ganadores: podio?.oro ?? [],
        plata: podio?.plata ?? [],
        bronce: podio?.bronce ?? [],
        pendiente: podio?.pendiente,
        jornadas: jornadasDelMes(dias, mes, torneo.fechaInicio).length,
      };
    });
}

/** Los podios, sacados de los resúmenes en vez de del historial entero. */
export function podiosDeResumenes(resumenes: ResumenMes[]): Podio[] {
  return resumenes
    .filter((r) => r.ganadores.length > 0)
    .map((r) => ({
      mes: r.mes,
      oro: r.ganadores,
      plata: r.plata ?? [],
      bronce: r.bronce ?? [],
      ...(r.pendiente ? { pendiente: true } : {}),
    }));
}

/** Los trofeos, sacados de los resúmenes en vez de del historial entero. */
export function trofeosDeResumenes(resumenes: ResumenMes[]): Trofeo[] {
  return resumenes
    .filter((r) => r.ganadores.length > 0)
    .map((r) => ({
      mes: r.mes,
      uids: r.ganadores,
      ...(r.pendiente ? { pendiente: true } : {}),
    }));
}
