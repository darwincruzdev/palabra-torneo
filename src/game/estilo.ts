import type { AccesoriosGuardados } from '../tipos';
import { ACCESORIOS, normalizarAccesorios } from './accesorios';
import { BENEFICIOS_DESDE } from './beneficios';
import { cuandoMuere, type Mascota, type Suerte, type TramoAnimo } from './mascotas';

/**
 * El estilo de cada una y la envidia que da.
 *
 * El estilo es lo que cuesta la ropa que lleva **puesta**. La envidia no sale
 * de él, sino de compararlo con la media de las vivas de la liga: si van todas
 * parecidas, nadie envidia a nadie.
 *
 * Como lo que le pasa a una depende de lo que lleven las demás, no basta con
 * mirar cómo van ahora: su felicidad lleva bajando desde la última visita, y
 * en ese rato alguien puede haberse comprado una corona. Por eso cada cual
 * apunta sus cambios en `torneos/{id}/estilos/{uid}` y aquí se recorre el
 * tiempo a trozos. Nada se recalcula hacia atrás y todos los móviles llegan a
 * lo mismo.
 */

/**
 * Desde cuándo va así, con la ropa tal cual está guardada. `fuera` es que en
 * ese rato no había mascota viva.
 */
export type TramoEstilo =
  | { desde: number; ropa: AccesoriosGuardados; fuera?: undefined }
  | { desde: number; fuera: true };

/** Lo que se guarda en `estilos/{uid}`, del más viejo al más nuevo. */
export type HistorialEstilo = { tramos: TramoEstilo[] };

/** Los cambios que se recuerdan. La regla tiene el mismo tope. */
export const TOPE_TRAMOS = 40;
/** Vestirse de arriba abajo son cuatro toques: en este rato cuentan como uno. */
const MISMO_CAMBIO_MS = 5 * 60_000;

export function estiloDe(ropa: unknown): number {
  return Object.values(normalizarAccesorios(ropa)).reduce(
    (suma, id) => suma + (id ? ACCESORIOS[id].precio : 0),
    0
  );
}

function firma(ropa: unknown): string {
  return JSON.stringify(normalizarAccesorios(ropa));
}

/* --------------------------------------------------------------- la envidia */

/** Lo más que cambia el ritmo de la felicidad, para bien o para mal. */
export const ENVIDIA_MAXIMA = 0.3;
/** Hasta esta distancia de la media, van todas parecidas. */
export const BANDA = 0.15;
/** Con medias muy bajas manda esto: unas gafas de un punto no son para tanto. */
const MEDIA_MINIMA = 10;

/** De -1 (envidia a todas) a 1 (la envidian todas). Cero es ir en la media. */
export function realceDe(estilo: number, media: number): number {
  const lejos = (estilo - media) / Math.max(media, MEDIA_MINIMA);
  if (Math.abs(lejos) <= BANDA) return 0;
  return Math.sign(lejos) * Math.min(1, (Math.abs(lejos) - BANDA) / (1 - BANDA));
}

/** Por cuánto multiplica lo que le baja la felicidad. */
export function ritmoDelRealce(realce: number): number {
  return 1 - ENVIDIA_MAXIMA * realce;
}

export type Situacion = 'admirada' | 'media' | 'envidia';

export function situacionDe(realce: number): Situacion {
  return realce > 0 ? 'admirada' : realce < 0 ? 'envidia' : 'media';
}

export const NOMBRE_SITUACION: Record<Situacion, string> = {
  admirada: 'Admirada',
  media: 'En la media',
  envidia: 'Con envidia',
};

/* ------------------------------------------------------ la liga en el tiempo */

export type LigaConEstilo = {
  mascotas: Record<string, Mascota>;
  historiales: Record<string, HistorialEstilo | undefined>;
  /** Lo que le hace su puesto en la tabla. Cambia cuándo se muere. */
  suerteDe?: (uid: string) => Suerte;
  ahora: number;
};

type TramoAmbiente = { desde: number; hasta: number; realce: Record<string, number> };

export type Ambiente = {
  tramos: TramoAmbiente[];
  /** Cuándo se muere cada una, si se muere de aquí a unos días. */
  muertes: Record<string, number>;
  animo: Record<string, TramoAnimo[]>;
};

/** Hasta cuándo se adelanta la cuenta. Quien la usa la rehace cada día. */
const HORIZONTE_MS = 3 * 86_400_000;

/**
 * Cómo ha ido vestida, del principio a ahora.
 *
 * Sin historial —las de antes, o quien no ha actualizado la app— vale lo que
 * lleva hoy. Y si lo que lleva no es lo último que apuntó, cuenta desde ahora:
 * no se sabe cuándo se cambió, y adivinarlo sería recalcular hacia atrás.
 */
export function vidaDe(
  mascota: Mascota,
  historial: HistorialEstilo | undefined,
  ahora: number
): TramoEstilo[] {
  const ropa = mascota.accesorios ?? {};
  const tramos = Array.isArray(historial?.tramos) ? historial.tramos : [];
  if (tramos.length === 0) return [{ desde: mascota.adoptada, ropa }];
  const ultimo = tramos[tramos.length - 1];
  if (!ultimo.fuera && firma(ultimo.ropa) === firma(ropa)) return tramos;
  return [...tramos, { desde: Math.max(ahora, ultimo.desde), ropa }];
}

/**
 * Quién destaca y quién envidia, a lo largo del tiempo.
 *
 * La envidia puede matar antes a una descuidada, y una muerta deja de contar
 * para la media de las demás. Parece un círculo y no lo es: hasta la primera
 * muerte nadie se ha movido, así que ésa sale bien; con ella fija se saca la
 * segunda, y así hasta que no se muere ninguna más.
 */
export function ambienteDe({ mascotas, historiales, suerteDe, ahora }: LigaConEstilo): Ambiente {
  const uids = Object.keys(mascotas).sort();
  const hasta = ahora + HORIZONTE_MS;
  const vidas = Object.fromEntries(
    uids.map((uid) => [
      uid,
      vidaDe(mascotas[uid], historiales[uid], ahora).map((t) => ({
        desde: t.desde,
        estilo: t.fuera ? null : estiloDe(t.ropa),
      })),
    ])
  );
  const muertes: Record<string, number> = {};
  for (;;) {
    const tramos = tramosDe(uids, vidas, muertes);
    const animo = Object.fromEntries(uids.map((uid) => [uid, animoDe(tramos, uid)]));
    let primera: { uid: string; cuando: number } | null = null;
    for (const uid of uids) {
      if (uid in muertes) continue;
      const cuando = cuandoMuere(mascotas[uid], hasta, { ...suerteDe?.(uid), animo: animo[uid] });
      if (cuando !== null && (!primera || cuando < primera.cuando)) primera = { uid, cuando };
    }
    if (!primera) return { tramos, muertes, animo };
    muertes[primera.uid] = primera.cuando;
  }
}

function tramosDe(
  uids: string[],
  vidas: Record<string, { desde: number; estilo: number | null }[]>,
  muertes: Record<string, number>
): TramoAmbiente[] {
  const cortes = new Set([BENEFICIOS_DESDE]);
  for (const uid of uids) {
    for (const t of vidas[uid]) if (t.desde > BENEFICIOS_DESDE) cortes.add(t.desde);
    if (muertes[uid] > BENEFICIOS_DESDE) cortes.add(muertes[uid]);
  }
  const hitos = [...cortes].sort((a, b) => a - b);
  // Por dónde va cada una: los cortes van en orden, así que nunca se vuelve atrás.
  const van = uids.map(() => -1);
  return hitos.map((desde, i) => {
    const vivas: { uid: string; estilo: number }[] = [];
    uids.forEach((uid, n) => {
      const vida = vidas[uid];
      while (van[n] + 1 < vida.length && vida[van[n] + 1].desde <= desde) van[n] += 1;
      const estilo = van[n] >= 0 ? vida[van[n]].estilo : null;
      if (estilo !== null && !(muertes[uid] <= desde)) vivas.push({ uid, estilo });
    });
    const media = vivas.reduce((suma, v) => suma + v.estilo, 0) / Math.max(1, vivas.length);
    return {
      desde,
      hasta: hitos[i + 1] ?? Infinity,
      realce: Object.fromEntries(
        vivas.map((v) => [v.uid, vivas.length > 1 ? realceDe(v.estilo, media) : 0])
      ),
    };
  });
}

/** Los ritmos de una, juntando los trozos seguidos que van igual. */
function animoDe(tramos: TramoAmbiente[], uid: string): TramoAnimo[] {
  const suyos: TramoAnimo[] = [];
  for (const { desde, hasta, realce } of tramos) {
    const ritmo = ritmoDelRealce(realce[uid] ?? 0);
    const ultimo = suyos[suyos.length - 1];
    if (ultimo && ultimo.ritmo === ritmo) ultimo.hasta = hasta;
    else suyos.push({ desde, hasta, ritmo });
  }
  return suyos;
}

/** Cuánto destaca en ese momento. Cero si va en la media o no está. */
export function realceEn(ambiente: Ambiente | undefined, uid: string, cuando: number): number {
  const tramo = ambiente?.tramos.find((t) => cuando >= t.desde && cuando < t.hasta);
  return tramo?.realce[uid] ?? 0;
}

/* ---------------------------------------------------------------- apuntarlo */

/**
 * El historial con este cambio, o null si no hay nada que apuntar.
 *
 * `antes` es la que había, para que quien nunca ha apuntado nada deje escrito
 * también de dónde venía. `murio` es cuándo se había muerto, al resucitarla o
 * empezar con otra: ese rato no contó para la media.
 */
export function apuntarEstilo(
  historial: HistorialEstilo | undefined,
  antes: Mascota | null,
  despues: Mascota,
  ahora: number,
  murio: number | null = null
): HistorialEstilo | null {
  const tramos: TramoEstilo[] = historial?.tramos?.length
    ? [...historial.tramos]
    : antes
      ? [{ desde: antes.adoptada, ropa: antes.accesorios ?? {} }]
      : [];
  const ropa = despues.accesorios ?? {};
  if (murio !== null && tramos.length > 0) {
    const previo = tramos[tramos.length - 1].desde;
    tramos.push({ desde: Math.max(previo, Math.min(murio, ahora)), fuera: true });
  }
  const ultimo = tramos[tramos.length - 1];
  if (ultimo && !ultimo.fuera && firma(ultimo.ropa) === firma(ropa)) {
    // Sin nada escrito todavía, se deja dicho cómo viene vestida.
    return historial?.tramos?.length ? null : { tramos };
  }

  const seguido =
    historial?.tramos?.length &&
    tramos.length > 1 &&
    !ultimo.fuera &&
    ahora - ultimo.desde < MISMO_CAMBIO_MS;
  if (seguido) tramos[tramos.length - 1] = { desde: ultimo.desde, ropa };
  else tramos.push({ desde: ahora, ropa });
  return { tramos: tramos.slice(-TOPE_TRAMOS) };
}
