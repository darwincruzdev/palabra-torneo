/**
 * La hora de la que se fía el juego.
 *
 * El reloj del aparato lo cambia quien lo tiene en la mano, y con adelantarlo
 * un día se veía la palabra de hoy en las jornadas "cerradas". Así que la hora
 * se le pregunta al servidor y a partir de ahí se cuenta con un cronómetro que
 * no se entera de que le toquen la hora al móvil.
 *
 * Mientras no haya contestado —o en La diaria sin cuenta, que no hay a quién
 * preguntar— vale la del aparato.
 */
type Hora = { servidor: number; cronometro: number; aparato: number };

/** Lo que se le permite bailar al reloj del aparato antes de volver a preguntar. */
const HOLGURA = 5000;

let puesta: Hora | null = null;
const pendientes = new Set<() => void>();

const cronometro = () =>
  typeof performance === 'undefined' ? Date.now() : performance.now();

/** Ahora mismo, en milisegundos y según el servidor. */
export function ahora(): number {
  return puesta ? puesta.servidor + (cronometro() - puesta.cronometro) : Date.now();
}

export function ponerEnHora(servidor: number): void {
  puesta = { servidor, cronometro: cronometro(), aparato: Date.now() };
  for (const avisar of [...pendientes]) avisar();
}

/** Olvida la hora del servidor y vuelve a la del aparato. */
export function quitarHora(): void {
  puesta = null;
}

/**
 * ¿Hay que volver a preguntar la hora?
 *
 * El reloj y el cronómetro van a la par salvo que alguien cambie la hora o que
 * el aparato se haya dormido, que en algunos para el cronómetro. Cuál de las
 * dos ha sido no se sabe desde aquí, pero el servidor lo aclara.
 */
export function relojDescuadrado(): boolean {
  if (!puesta) return true;
  const segunReloj = Date.now() - puesta.aparato;
  const segunCronometro = cronometro() - puesta.cronometro;
  return Math.abs(segunReloj - segunCronometro) > HOLGURA;
}

/** Avisa cada vez que llega una hora nueva. Devuelve cómo dejar de escuchar. */
export function alPonerEnHora(avisar: () => void): () => void {
  pendientes.add(avisar);
  return () => {
    pendientes.delete(avisar);
  };
}
