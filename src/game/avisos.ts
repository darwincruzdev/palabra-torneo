import type { Mascota, Estado } from './mascotas';
import { horasDeVeneno, pelotazosDe, PELOTAZOS_PARA_FLACA } from './mascotas';
import { cuandoCumple, edadDe, NOMBRE_EDAD } from './edad';
import type { VisitaGuardada } from './visitas';

/**
 * Los avisos de la campana.
 *
 * Esto no vive en ningún sitio: **se deriva**, igual que la tabla o la muerte
 * de una mascota. No hay documento de avisos, ni contador que mantener, ni
 * nada que tenga que escribir un servidor a su hora. Con lo que la app ya
 * tiene cargado —las mascotas de la liga, el libro de visitas de la mía y si
 * he jugado hoy— sale la lista entera, y sale igual en el móvil y en la web,
 * se abra cuando se abra.
 *
 * Lo único que se guarda, y en el aparato, es hasta cuándo se ha leído.
 */

export type TipoAviso = 'ataque' | 'enfermas' | 'peligro' | 'edad' | 'diaria';

/** A dónde lleva tocar un aviso. */
export type Destino =
  | { a: 'mia' }
  | { a: 'visitar'; duenyo: string }
  | { a: 'jugar' };

export type Aviso = {
  /**
   * El mismo aviso tiene siempre el mismo id.
   *
   * Es lo que permite marcarlos como leídos sin guardar la lista: los que se
   * derivan de un estado y no de un suceso llevan el día dentro, así que uno
   * leído hoy no vuelve a saltar hasta mañana.
   */
  id: string;
  tipo: TipoAviso;
  /** Cuándo pasó, en ms. Los de estado se anclan al principio del día. */
  cuando: number;
  titulo: string;
  detalle?: string;
  /** Para pintarlo: el icono va con el tipo, pero el tono no siempre. */
  urgente?: boolean;
  destino: Destino;
};

export type Preferencias = Record<TipoAviso, boolean>;

export const PREFERENCIAS_POR_DEFECTO: Preferencias = {
  ataque: true,
  enfermas: true,
  peligro: true,
  edad: true,
  diaria: true,
};

/** Por debajo de esto, el hambre o la salud son para avisar. */
export const ZONA_CRITICA = 25;

/** Lo que se enseña en el panel: más de esto es ruido. */
export const AVISOS_A_LA_VISTA = 30;

export type EntradaAvisos = {
  /** La liga de la que son los avisos. */
  torneoId: string;
  /** Quién soy. Sin esto no hay «mi mascota» ni «me han atacado». */
  uid: string;
  /** Las mascotas de la liga, como ya las tiene cargadas la app. */
  mascotas: Record<string, Mascota>;
  /** Cómo se llama cada uno dentro de esta liga. */
  nombres: Record<string, string>;
  /** El libro de visitas de la mía: quién ha pasado y qué me hizo. */
  visitas: VisitaGuardada[];
  /** El estado de una mascota ahora mismo, con su suerte y su puesto. */
  estadoDe: (uid: string) => Estado | null;
  /** ¿Ya he jugado la palabra de hoy en esta liga? */
  jugadaHoy: boolean;
  /** El día de juego, YYYY-MM-DD. */
  hoy: string;
  ahora: number;
};

/** El ancla de los avisos que salen de un estado y no de un suceso. */
function principioDelDia(hoy: string): number {
  const t = Date.parse(`${hoy}T00:00:00Z`);
  return Number.isFinite(t) ? t : 0;
}

/** «Pelusa, de Lucía». Con el nombre de la liga ya puesto por quien llama. */
function deQuien(nombres: Record<string, string>, uid: string): string {
  return nombres[uid] ?? 'alguien';
}

/**
 * Lo que me han hecho los demás: el veneno y los pelotazos del libro de
 * visitas, más el aviso de que la mía se ha quedado flaca.
 *
 * Los pelotazos se juntan en uno solo por persona y día: media liga tirándole
 * la pelota son veinte visitas, y veinte líneas en la campana no las lee
 * nadie.
 */
function ataques(entrada: EntradaAvisos, mia: Mascota | null): Aviso[] {
  const { visitas, nombres, hoy } = entrada;
  const fuera: Aviso[] = [];
  const pelotas = new Map<string, { cuantos: number; ultima: number }>();

  for (const visita of visitas) {
    if (visita.quien === entrada.uid) continue;
    if (visita.que === 'envenenar') {
      fuera.push({
        id: `ataque:veneno:${visita.id}`,
        tipo: 'ataque',
        cuando: visita.cuando,
        titulo: `${deQuien(nombres, visita.quien)} le ha dado una manzana envenenada`,
        detalle: 'Dale manzanas normales: contra el veneno levantan cuatro veces más.',
        urgente: true,
        destino: { a: 'mia' },
      });
    } else if (visita.que === 'jugar') {
      const antes = pelotas.get(visita.quien);
      pelotas.set(visita.quien, {
        cuantos: (antes?.cuantos ?? 0) + 1,
        ultima: Math.max(antes?.ultima ?? 0, visita.cuando),
      });
    }
  }

  for (const [quien, { cuantos, ultima }] of pelotas) {
    fuera.push({
      id: `ataque:pelota:${quien}:${hoy}`,
      tipo: 'ataque',
      cuando: ultima,
      titulo:
        cuantos === 1
          ? `${deQuien(nombres, quien)} le ha tirado la pelota`
          : `${deQuien(nombres, quien)} le ha tirado la pelota ${cuantos} veces`,
      destino: { a: 'mia' },
    });
  }

  if (mia && pelotazosDe(mia) > 0) {
    const cuantos = pelotazosDe(mia);
    const flaca = cuantos >= PELOTAZOS_PARA_FLACA;
    fuera.push({
      id: `ataque:flaca:${hoy}`,
      tipo: 'ataque',
      cuando: principioDelDia(hoy),
      titulo: flaca
        ? `${mia.nombre} está flaca de tantos pelotazos`
        : `${mia.nombre} lleva ${cuantos} pelotazos encima`,
      detalle: flaca
        ? 'El hambre y el desgaste le van al doble. Dale de comer para quitárselo.'
        : `Con ${PELOTAZOS_PARA_FLACA} se queda flaca.`,
      urgente: flaca,
      destino: { a: 'mia' },
    });
  }

  return fuera;
}

/**
 * Las mascotas de la liga que lo están pasando mal, la mía incluida.
 *
 * Va para todos a propósito: una envenenada a cero de salud tiene dos horas,
 * y quien puede salvarla es cualquiera que pase a darle de comer. Si el aviso
 * fuera sólo para su dueño, el dueño dormido la pierde.
 */
function enfermas(entrada: EntradaAvisos): Aviso[] {
  const { mascotas, nombres, hoy, ahora } = entrada;
  const fuera: Aviso[] = [];

  for (const [duenyo, mascota] of Object.entries(mascotas)) {
    const estado = entrada.estadoDe(duenyo);
    if (!estado || estado.muerta) continue;
    const mia = duenyo === entrada.uid;
    const quien = mia ? mascota.nombre : `${mascota.nombre}, de ${deQuien(nombres, duenyo)}`;

    if (estado.envenenada) {
      const horas = horasDeVeneno(mascota, ahora);
      fuera.push({
        id: `enfermas:veneno:${duenyo}:${mascota.veneno ?? hoy}`,
        tipo: 'enfermas',
        cuando: mascota.veneno ?? principioDelDia(hoy),
        titulo: `${quien} está envenenada`,
        detalle:
          estado.horasParaMorir !== null
            ? 'Con la salud a cero le quedan dos horas. Una manzana la levanta.'
            : `Le queda${horas === 1 ? '' : 'n'} ${horas} h de veneno. Una manzana la levanta.`,
        urgente: true,
        destino: mia ? { a: 'mia' } : { a: 'visitar', duenyo },
      });
    } else if (estado.horasParaMorir !== null) {
      fuera.push({
        id: `enfermas:agonia:${duenyo}:${hoy}`,
        tipo: 'enfermas',
        cuando: principioDelDia(hoy),
        titulo: `${quien} se muere`,
        detalle: 'Comida, baño y un rato de juego, ya.',
        urgente: true,
        destino: mia ? { a: 'mia' } : { a: 'visitar', duenyo },
      });
    } else if (estado.enferma || estado.agonia) {
      fuera.push({
        id: `enfermas:mala:${duenyo}:${hoy}`,
        tipo: 'enfermas',
        cuando: principioDelDia(hoy),
        titulo: `${quien} está enferma`,
        detalle: 'Una manzana la cura.',
        destino: mia ? { a: 'mia' } : { a: 'visitar', duenyo },
      });
    }
  }

  return fuera;
}

/** Lo que le pasa a la mía y sólo me toca a mí arreglar. */
function peligro(entrada: EntradaAvisos, mia: Mascota | null): Aviso[] {
  const estado = entrada.estadoDe(entrada.uid);
  if (!mia || !estado || estado.muerta) return [];
  const { hoy } = entrada;
  const fuera: Aviso[] = [];

  if (estado.hambre <= ZONA_CRITICA) {
    fuera.push({
      id: `peligro:hambre:${hoy}`,
      tipo: 'peligro',
      cuando: principioDelDia(hoy),
      titulo: `${mia.nombre} tiene hambre`,
      detalle: `Le queda un ${Math.round(estado.hambre)}% de la barra.`,
      urgente: estado.hambre <= ZONA_CRITICA / 2,
      destino: { a: 'mia' },
    });
  }

  if (estado.salud <= ZONA_CRITICA && !estado.envenenada) {
    fuera.push({
      id: `peligro:salud:${hoy}`,
      tipo: 'peligro',
      cuando: principioDelDia(hoy),
      titulo: `${mia.nombre} está por los suelos de salud`,
      detalle: `Le queda un ${Math.round(estado.salud)}%. Una manzana la levanta.`,
      urgente: true,
      destino: { a: 'mia' },
    });
  }

  return fuera;
}

/** Lo que dura en la campana que ha cambiado de edad. */
const DIAS_DE_CUMPLE = 3;

/** Que ha pasado a joven, a adulta o a vieja. */
function cumple(entrada: EntradaAvisos, mia: Mascota | null): Aviso[] {
  if (!mia || !entrada.estadoDe(entrada.uid) || entrada.estadoDe(entrada.uid)!.muerta) return [];
  const edad = edadDe(mia, entrada.ahora);
  const cuando = cuandoCumple(mia, edad);
  if (edad === 'cachorra' || !(entrada.ahora - cuando < DIAS_DE_CUMPLE * 86_400_000)) return [];
  return [
    {
      id: `edad:${edad}:${mia.adoptada}`,
      tipo: 'edad',
      cuando,
      titulo: `${mia.nombre} ya es ${NOMBRE_EDAD[edad].toLowerCase()}`,
      destino: { a: 'mia' },
    },
  ];
}

/** Que te falta la palabra de hoy. El único que no mira a la mascota. */
function diaria(entrada: EntradaAvisos, nombreTorneo: string): Aviso[] {
  if (entrada.jugadaHoy) return [];
  return [
    {
      id: `diaria:${entrada.torneoId}:${entrada.hoy}`,
      tipo: 'diaria',
      cuando: principioDelDia(entrada.hoy),
      titulo: 'Te falta la palabra de hoy',
      detalle: nombreTorneo,
      destino: { a: 'jugar' },
    },
  ];
}

/**
 * Todos los avisos de una liga, del más reciente al más viejo.
 *
 * `nombreTorneo` va aparte porque el de la liga no está en las mascotas y es
 * lo único que distingue «te falta la palabra» de una liga a otra.
 */
export function avisosDe(entrada: EntradaAvisos, nombreTorneo: string): Aviso[] {
  const mia = entrada.mascotas[entrada.uid] ?? null;
  return [
    ...ataques(entrada, mia),
    ...enfermas(entrada),
    ...peligro(entrada, mia),
    ...cumple(entrada, mia),
    ...diaria(entrada, nombreTorneo),
  ]
    .sort((a, b) => b.cuando - a.cuando || a.id.localeCompare(b.id))
    .slice(0, AVISOS_A_LA_VISTA);
}

/** Los que no se han leído, según hasta cuándo se leyó y qué se quiere ver. */
export function sinLeer(
  avisos: Aviso[],
  leidoHasta: number,
  preferencias: Preferencias
): Aviso[] {
  return avisos.filter((a) => preferencias[a.tipo] && a.cuando > leidoHasta);
}

/** Los que se enseñan en el panel: los que quiere ver, leídos o no. */
export function visibles(avisos: Aviso[], preferencias: Preferencias): Aviso[] {
  return avisos.filter((a) => preferencias[a.tipo]);
}
