import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { pedirHora } from '../firebase/datos';
import { relojDescuadrado } from '../game/reloj';

const CADA_MS = 15_000;
const CADUCA_MS = 30 * 60_000;

/**
 * Pone la app en hora con el servidor y la mantiene.
 *
 * Devuelve si ya se le ha preguntado. Hasta entonces no se piden los torneos:
 * con el reloj del móvil adelantado, lo primero que se vería serían las
 * jornadas de hoy dadas por cerradas.
 */
export function useHoraDelServidor(uid: string | null): boolean {
  const [deQuien, setDeQuien] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let vigente = true;
    let preguntando = false;
    let ultima = 0;

    const preguntar = async () => {
      if (preguntando) return;
      preguntando = true;
      try {
        await pedirHora(uid);
        ultima = Date.now();
      } catch (fallo) {
        // Se sigue con la del aparato: las reglas no dejan colar nada con ella.
        console.warn('No se ha podido leer la hora del servidor', fallo);
      } finally {
        preguntando = false;
        if (vigente) setDeQuien(uid);
      }
    };

    preguntar();
    const ronda = setInterval(() => {
      if (relojDescuadrado()) preguntar();
    }, CADA_MS);
    const vuelta = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      if (relojDescuadrado() || Date.now() - ultima > CADUCA_MS) preguntar();
    });
    return () => {
      vigente = false;
      clearInterval(ronda);
      vuelta.remove();
    };
  }, [uid]);

  return uid !== null && deQuien === uid;
}
