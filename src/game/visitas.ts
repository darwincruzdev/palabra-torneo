import { COMIDAS, type Accion, type Alimento, type Mascota } from './mascotas';

/**
 * El libro de visitas de una mascota: quién la ha cuidado sin ser su dueño, y
 * qué le hizo.
 *
 * Cada visita es un documento en `torneos/{id}/mascotas/{dueño}/visitas`, que
 * se escribe en el mismo lote que la mascota. Su nombre es `quien-cuando`, con
 * el `cuando` de la `visita` de la mascota: así la regla sabe que una no va
 * sin la otra, y nadie puede cuidarla sin firmar ni firmar sin cuidarla.
 */
export type VisitaGuardada = {
  id: string;
  quien: string;
  que: Accion;
  /** Sólo si le dio de comer: qué le dio. */
  alimento?: Alimento;
  /** Si con eso la curó: una manzana estando enferma. */
  cura?: boolean;
  /** Milisegundos. En el servidor es la hora del servidor, no la del móvil. */
  cuando: number;
  /** El día de juego en que fue, el mismo que apunta en `regalado`. */
  dia: string;
};

/** Las que se ven en la pantalla. */
export const VISITAS_A_LA_VISTA = 20;

/**
 * Las que se guardan. Algo más de las que se ven, para que el resumen de hoy
 * no se quede corto en un día movido; lo que pase de aquí lo borra su dueño
 * al abrir la pantalla, que es el único que puede borrar.
 */
export const TOPE_VISITAS = 30;

/** El nombre del documento: quién y cuándo, como en la `visita` de la mascota. */
export function idDeVisita(quien: string, cuando: number): string {
  return `${quien}-${cuando}`;
}

/**
 * Lo que se escribe en el libro al cuidar la de otro, sacado de la mascota ya
 * cuidada. La hora es la de la firma; en el servidor la cambia por la suya.
 */
export function asientoDe(
  cuidada: Mascota,
  alimento?: Alimento,
  cura = false
): VisitaGuardada {
  const visita = cuidada.visita;
  if (!visita) throw new Error('Esa mascota no tiene visita que apuntar');
  return {
    id: idDeVisita(visita.quien, visita.cuando),
    quien: visita.quien,
    que: visita.que,
    ...(visita.que === 'alimentar' ? { alimento: alimento ?? 'galleta' } : {}),
    ...(cura && visita.que === 'alimentar' ? { cura: true } : {}),
    cuando: visita.cuando,
    dia: visita.dia,
  };
}

const LO_QUE_HIZO: Record<Exclude<Accion, 'alimentar'>, string> = {
  banar: 'la bañó',
  jugar: 'jugó con ella',
  acariciar: 'le hizo mimos',
  envenenar: 'le dio 🍏 una manzana envenenada',
};

/** «Lucía le dio 🍰 tarta», «Lucía la curó con 🍎». */
export function fraseDeVisita(visita: VisitaGuardada, quien: string): string {
  if (visita.que === 'alimentar') {
    const comida = COMIDAS[visita.alimento ?? 'galleta'];
    if (visita.cura) return `${quien} la curó con ${comida.emoji}`;
    return `${quien} le dio ${comida.emoji} ${comida.nombre.toLowerCase()}`;
  }
  return `${quien} ${LO_QUE_HIZO[visita.que]}`;
}

/** «hace 2 h», «ayer», «hace 3 días». */
export function cuandoFue(cuando: number, ahora: number): string {
  const min = Math.round((ahora - cuando) / 60_000);
  if (min < 2) return 'ahora mismo';
  if (min < 60) return `hace ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return horas === 1 ? 'hace una hora' : `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

/** Las más nuevas primero, y sólo las que caben en la pantalla. */
export function ultimasVisitas(visitas: VisitaGuardada[]): VisitaGuardada[] {
  return [...visitas].sort((a, b) => b.cuando - a.cuando).slice(0, VISITAS_A_LA_VISTA);
}

/**
 * Quién le ha dado de comer hoy y cuántas veces, de más a menos.
 *
 * Una visita de comida es una ración, que es lo que sube `regalado`.
 */
export function comidasDeHoy(
  visitas: VisitaGuardada[],
  hoy: string
): { quien: string; veces: number }[] {
  const cuenta = new Map<string, number>();
  for (const v of visitas) {
    if (v.que !== 'alimentar' || v.dia !== hoy) continue;
    cuenta.set(v.quien, (cuenta.get(v.quien) ?? 0) + 1);
  }
  return [...cuenta]
    .map(([quien, veces]) => ({ quien, veces }))
    .sort((a, b) => b.veces - a.veces || a.quien.localeCompare(b.quien));
}
