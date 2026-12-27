/** Por qué no ha salido una escritura, en lo que le importa a quien juega. */
export type Fallo = 'sin-red' | 'rechazado' | 'otro';

export function tipoDeFallo(e: unknown): Fallo {
  const codigo = String((e as { code?: unknown })?.code ?? '');
  const texto = e instanceof Error ? e.message : String(e);
  if (codigo.includes('permission-denied')) return 'rechazado';
  if (/unavailable|deadline-exceeded/.test(codigo) || /offline|network/i.test(texto)) {
    return 'sin-red';
  }
  return 'otro';
}

/** Hay navegadores que lo saben y móviles que no: sólo se cree el "no hay". */
export function sinRed(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export class SinRed extends Error {
  code = 'unavailable';
}

/**
 * Lo mismo que se le pida, pero sin quedarse esperando a que vuelva la red.
 *
 * Firestore, sin conexión, no falla: se queda reintentando. Para publicar viene
 * bien; para saber si un intento cuenta, no. La tarea llama a `aTiempo` justo
 * antes de escribir: si ya se ha dado por perdida, no escribe a destiempo lo
 * que se le ha dicho a la persona que no había salido.
 */
export async function conRed<T>(
  tarea: (aTiempo: () => void) => Promise<T>,
  tope = 8000
): Promise<T> {
  if (sinRed()) throw new SinRed('Sin conexión');
  let reloj: ReturnType<typeof setTimeout> | undefined;
  let tarde = false;
  const aTiempo = () => {
    if (tarde) throw new SinRed('Sin respuesta');
  };
  try {
    return await Promise.race([
      tarea(aTiempo),
      new Promise<never>((_, falla) => {
        reloj = setTimeout(() => {
          tarde = true;
          falla(new SinRed('Sin respuesta'));
        }, tope);
      }),
    ]);
  } finally {
    clearTimeout(reloj);
  }
}
