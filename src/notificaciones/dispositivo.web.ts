/**
 * Los avisos del aparato, en el navegador.
 *
 * Con la `Notification` del navegador y nada más: sin service worker y sin
 * servidor de push, porque push de verdad necesita a alguien al otro lado que
 * mande el mensaje, y aquí no hay nadie. Lo que sí se puede es avisar
 * mientras la pestaña esté abierta, aunque esté en segundo plano, que es
 * justo lo que hace falta para «te han envenenado la mascota» o «se te va a
 * morir en dos horas».
 *
 * Los programados son `setTimeout`: si se cierra la pestaña se pierden, y es
 * lo esperable. La campana de dentro del juego no depende de esto para nada.
 */

export type Programado = {
  id: string;
  titulo: string;
  cuerpo: string;
  cuando: number;
};

type Aviso = {
  permission: 'default' | 'granted' | 'denied';
  requestPermission: () => Promise<string>;
};

function api(): (Aviso & (new (t: string, o?: object) => unknown)) | null {
  const global = globalThis as { Notification?: unknown };
  return (global.Notification as never) ?? null;
}

export const SOPORTADO = api() !== null;

/** Lo que hay puesto ahora mismo, para poder quitarlo al recalcular. */
const relojes = new Map<string, ReturnType<typeof setTimeout>>();

export async function hayPermiso(): Promise<boolean> {
  const Aviso = api();
  return Aviso ? Aviso.permission === 'granted' : false;
}

export async function pedirPermiso(): Promise<boolean> {
  const Aviso = api();
  if (!Aviso) return false;
  if (Aviso.permission === 'granted') return true;
  // Denegado es denegado: volver a preguntar no abre nada y en algunos
  // navegadores cuenta como insistir.
  if (Aviso.permission === 'denied') return false;
  try {
    return (await Aviso.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

function soltar(titulo: string, cuerpo: string, etiqueta?: string): void {
  const Aviso = api();
  if (!Aviso || Aviso.permission !== 'granted') return;
  try {
    // `tag` hace que el mismo aviso no se amontone si se recalcula.
    new Aviso(titulo, { body: cuerpo, tag: etiqueta ?? titulo });
  } catch {
    // Safari en iOS lo tiene a medias: que falle no puede tirar la página.
  }
}

export async function avisarAhora(titulo: string, cuerpo: string): Promise<void> {
  soltar(titulo, cuerpo);
}

export async function programar(avisos: Programado[]): Promise<void> {
  await limpiar();
  if (!(await hayPermiso())) return;
  const ahora = Date.now();
  for (const aviso of avisos) {
    const falta = aviso.cuando - ahora;
    // Más de un día por delante no se programa: la pestaña no va a seguir
    // abierta tanto, y al volver a abrirla se recalcula todo.
    if (falta <= 0 || falta > 86_400_000) continue;
    relojes.set(
      aviso.id,
      setTimeout(() => {
        relojes.delete(aviso.id);
        soltar(aviso.titulo, aviso.cuerpo, aviso.id);
      }, falta)
    );
  }
}

export async function limpiar(): Promise<void> {
  for (const reloj of relojes.values()) clearTimeout(reloj);
  relojes.clear();
}
