import { FECHA_EPOCA, ZONA_HORARIA } from './constantes';
import { ahora } from './reloj';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/**
 * Devuelve la fecha de juego en formato YYYY-MM-DD.
 *
 * Se calcula siempre en la zona horaria del torneo, no en la del móvil, para
 * que la jornada empiece y acabe a la vez para todo el mundo y para que
 * cambiar la hora del teléfono no adelante la palabra de mañana. La hora de
 * ahora es la del servidor: ver `reloj.ts`.
 */
export function fechaJuego(momento: Date = new Date(ahora())): string {
  try {
    // 'en-CA' produce directamente YYYY-MM-DD.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_HORARIA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(momento);
  } catch {
    // Si el runtime no trae datos de zonas horarias, tiramos de hora local.
    const y = momento.getFullYear();
    const m = String(momento.getMonth() + 1).padStart(2, '0');
    const d = String(momento.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

/** Número de días transcurridos entre FECHA_EPOCA y la fecha dada. */
export function indiceDia(fecha: string): number {
  const inicio = Date.parse(`${FECHA_EPOCA}T00:00:00Z`);
  const actual = Date.parse(`${fecha}T00:00:00Z`);
  return Math.floor((actual - inicio) / MS_POR_DIA);
}

/**
 * El día de la semana: 0 domingo, 1 lunes… 6 sábado.
 *
 * Sale de la cuenta de días y no de `Date.getDay()` porque la fecha del juego
 * es la de Madrid, no la del aparato: con el reloj en otro huso, un sábado de
 * madrugada sería viernes. El 1 de enero de 2024, que es la época, fue lunes.
 */
export function diaDeLaSemana(fecha: string): number {
  return (indiceDia(fecha) + 1) % 7;
}

/** ¿Cae en sábado o en domingo? */
export function esFinDeSemana(fecha: string): boolean {
  const dia = diaDeLaSemana(fecha);
  return dia === 0 || dia === 6;
}

/** Suma (o resta, con días negativos) días a una fecha YYYY-MM-DD. */
export function sumarDias(fecha: string, dias: number): string {
  const t = Date.parse(`${fecha}T00:00:00Z`) + dias * MS_POR_DIA;
  return new Date(t).toISOString().slice(0, 10);
}

const inicios = new Map<string, number>();

/** El instante en que empieza ese día en la hora del torneo, en ms. */
export function inicioDelDia(fecha: string): number {
  const visto = inicios.get(fecha);
  if (visto !== undefined) return visto;
  const utc = Date.parse(`${fecha}T00:00:00Z`);
  let antes = utc - 15 * 3600_000;
  let dentro = utc + 15 * 3600_000;
  while (dentro - antes > 1) {
    const medio = Math.floor((antes + dentro) / 2);
    if (fechaJuego(new Date(medio)) >= fecha) dentro = medio;
    else antes = medio;
  }
  inicios.set(fecha, dentro);
  return dentro;
}

/** Milisegundos que faltan para que cambie la palabra. */
export function msHastaProximaJornada(momento: Date = new Date(ahora())): number {
  const hoy = fechaJuego(momento);
  // Buscamos hacia delante el primer instante cuya fecha de juego ya es otra.
  let bajo = momento.getTime();
  let alto = bajo + 2 * MS_POR_DIA;
  while (alto - bajo > 1000) {
    const medio = Math.floor((bajo + alto) / 2);
    if (fechaJuego(new Date(medio)) === hoy) bajo = medio;
    else alto = medio;
  }
  return alto - momento.getTime();
}

/** Lo que se deja, pasada la medianoche, para acabar una partida ya empezada. */
export const GRACIA_MS = 15 * 60_000;

/**
 * La jornada más antigua en la que todavía se puede publicar.
 *
 * La de hoy casi siempre, y la de ayer durante el cuarto de hora de gracia: es
 * la `abierta` de `firestore.rules`. Las anteriores ya no cambian.
 */
export function jornadaAbierta(momento: Date = new Date(ahora())): string {
  return fechaJuego(new Date(momento.getTime() - GRACIA_MS));
}

/** Lo que queda de ese cuarto de hora, o cero si ya ha pasado. */
export function msDeGracia(momento: Date = new Date(ahora())): number {
  const llevamos = momento.getTime() - inicioDelDia(fechaJuego(momento));
  return Math.max(0, GRACIA_MS - llevamos);
}

/** "2026-11-26" -> "jueves 26 nov", para la cabecera. */
export function fechaCorta(fecha: string): string {
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const [ano, mes, dia] = fecha.split('-').map(Number);
  const semana = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
  return `${dias[semana]} ${dia} ${meses[mes - 1]}`;
}

/** "2026-08-14" -> "14 de agosto de 2026" */
export function fechaLarga(fecha: string): string {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  const [y, m, d] = fecha.split('-');
  return `${Number(d)} de ${meses[Number(m) - 1]} de ${y}`;
}
