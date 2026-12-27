import type { Estado, Mascota, Suerte } from './mascotas';
import { NOMBRE_EDAD, proximaEdad } from './edad';
import { estadoAhora, horasDeVeneno } from './mascotas';
import { ZONA_CRITICA, type Preferencias } from './avisos';

/**
 * Qué avisos tiene que dejar puestos el aparato, y para cuándo.
 *
 * Aquí está la gracia de que el juego derive todo de las marcas de tiempo en
 * vez de guardar contadores: si se puede calcular cómo estará la mascota
 * dentro de nueve horas, también se puede dejar programada la notificación
 * para justo antes. Sin servidor, sin tareas en segundo plano y sin nada que
 * tenga que despertarse a su hora: se calcula al cuidarla o al abrir la app,
 * y el sistema operativo se encarga de lo demás.
 *
 * Es lógica pura: no toca `expo-notifications` ni la `Notification` del
 * navegador. Eso lo hace `src/notificaciones/dispositivo`.
 */

export type Programado = {
  id: string;
  titulo: string;
  cuerpo: string;
  cuando: number;
};

const HORA = 3600_000;

/** Hasta dónde se mira el futuro. Más allá, la cuenta ya no vale de nada. */
const HORIZONTE_HORAS = 48;

/** La hora a la que se recuerda la palabra del día, en hora local. */
export const HORA_RECORDATORIO = 20;

export type EntradaAgenda = {
  /** La mía. Sin mascota sólo queda el recordatorio de la palabra. */
  mascota: Mascota | null;
  /** Su suerte del día, la misma que usa la pantalla. */
  suerte: Suerte;
  /** El nombre de la liga, para que el aviso diga de cuál es. */
  nombreTorneo: string;
  jugadaHoy: boolean;
  preferencias: Preferencias;
  ahora: number;
};

/**
 * Cuándo cruza una barra hacia abajo el valor dado, en ms, o `null` si no lo
 * cruza en lo que se mira.
 *
 * Primero a saltos de una hora y luego afinando: el estado se calcula entero
 * en cada consulta, así que barrerlo minuto a minuto durante dos días serían
 * casi tres mil cuentas para ganar una precisión que a nadie le hace falta.
 */
function cuandoBaje(
  mascota: Mascota,
  suerte: Suerte,
  ahora: number,
  mira: (estado: Estado) => number,
  limite: number
): number | null {
  if (mira(estadoAhora(mascota, ahora, suerte)) <= limite) return null;
  let antes = ahora;
  for (let h = 1; h <= HORIZONTE_HORAS; h += 1) {
    const momento = ahora + h * HORA;
    if (mira(estadoAhora(mascota, momento, suerte)) > limite) {
      antes = momento;
      continue;
    }
    // Entre `antes` y `momento`: diez cortes bastan para el minuto.
    let bajo = antes;
    let alto = momento;
    for (let n = 0; n < 10; n += 1) {
      const medio = (bajo + alto) / 2;
      if (mira(estadoAhora(mascota, medio, suerte)) > limite) bajo = medio;
      else alto = medio;
    }
    return Math.round(alto);
  }
  return null;
}

/** Las ocho de la tarde de hoy, o las de mañana si ya han pasado. */
export function proximoRecordatorio(ahora: number): number {
  const dia = new Date(ahora);
  dia.setHours(HORA_RECORDATORIO, 0, 0, 0);
  if (dia.getTime() <= ahora) dia.setDate(dia.getDate() + 1);
  return dia.getTime();
}

export function agendaDe(entrada: EntradaAgenda): Programado[] {
  const { mascota, suerte, ahora, preferencias } = entrada;
  const fuera: Programado[] = [];

  /*
    La palabra del día. Se reprograma sola: esta lista se recalcula al abrir
    la app y al cuidar a la mascota, y en cuanto `jugadaHoy` es cierto el
    aviso deja de salir, así que lo que había puesto se borra y la siguiente
    que se pone es la de mañana.
  */
  if (preferencias.diaria && !entrada.jugadaHoy) {
    fuera.push({
      id: 'diaria',
      titulo: 'Te falta la palabra de hoy',
      cuerpo: `${entrada.nombreTorneo} te espera.`,
      cuando: proximoRecordatorio(ahora),
    });
  }

  if (!mascota) return fuera;
  const estado = estadoAhora(mascota, ahora, suerte);
  if (estado.muerta) return fuera;
  const nombre = mascota.nombre;

  const cumple = proximaEdad(mascota, ahora);
  if (preferencias.edad && cumple && cumple.cuando - ahora <= HORIZONTE_HORAS * HORA) {
    fuera.push({
      id: 'edad',
      titulo: `${nombre} ya es ${NOMBRE_EDAD[cumple.edad].toLowerCase()}`,
      cuerpo: entrada.nombreTorneo,
      cuando: cumple.cuando,
    });
  }

  if (preferencias.peligro) {
    /*
      Lo que de verdad mata, primero. Con la salud a cero hay una cuenta atrás
      —dos horas si es veneno, un día si es abandono— y el aviso va cuando
      queda la mitad, que es tiempo de sobra para abrir la app y darle de
      comer, pero ya no tan pronto como para olvidarlo.
    */
    if (estado.horasParaMorir !== null) {
      const falta = (estado.horasParaMorir / 2) * HORA;
      fuera.push({
        id: 'agonia',
        titulo: `${nombre} se muere`,
        cuerpo: 'Le queda poco. Comida, baño y un rato de juego.',
        cuando: ahora + falta,
      });
    }

    const hambre = cuandoBaje(mascota, suerte, ahora, (e) => e.hambre, ZONA_CRITICA);
    if (hambre !== null) {
      fuera.push({
        id: 'hambre',
        titulo: `${nombre} tiene hambre`,
        cuerpo: 'Se le está vaciando la barra.',
        cuando: hambre,
      });
    }

    const salud = cuandoBaje(mascota, suerte, ahora, (e) => e.salud, ZONA_CRITICA);
    if (salud !== null) {
      fuera.push({
        id: 'salud',
        titulo: `${nombre} está por los suelos de salud`,
        cuerpo: 'Una manzana la levanta.',
        cuando: salud,
      });
    }
  }

  /*
    El veneno avisa dos veces: una al poco de ponerse, para que su dueña se
    entere aunque no abra la app, y otra cuando se le pasa, que es la buena
    noticia. Las bajadas en sí no se avisan una a una: son catorce en un día y
    nadie quiere catorce notificaciones.
  */
  if (preferencias.ataque && estado.envenenada) {
    const quedan = horasDeVeneno(mascota, ahora);
    fuera.push({
      id: 'veneno',
      titulo: `${nombre} está envenenada`,
      cuerpo: `Le queda${quedan === 1 ? '' : 'n'} ${quedan} h. Dale manzanas: contra el veneno levantan cuatro veces más.`,
      cuando: ahora + 60_000,
    });
    fuera.push({
      id: 'veneno-fin',
      titulo: `A ${nombre} se le ha pasado el veneno`,
      cuerpo: 'Ya puede volver a su vida.',
      cuando: ahora + quedan * HORA,
    });
  }

  return fuera.filter((a) => a.cuando > ahora);
}
