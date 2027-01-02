import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fechaJuego, jornadaAbierta, msDeGracia, msHastaProximaJornada } from '../game/fecha';
import { alPonerEnHora } from '../game/reloj';

/** La jornada de hoy, que cambia sola a medianoche con la app abierta. */
export function useHoy(): string {
  return useFecha(fechaJuego, msHastaProximaJornada);
}

/**
 * La jornada más antigua en la que aún se puede publicar, que cambia sola un
 * cuarto de hora después de la medianoche.
 */
export function useJornadaAbierta(): string {
  return useFecha(jornadaAbierta, () => msDeGracia() || msHastaProximaJornada());
}

/** Una fecha que se vuelve a mirar cuando toca. Las dos, funciones fijas. */
function useFecha(cual: () => string, faltan: () => number): string {
  const [fecha, setFecha] = useState(() => cual());
  // Siempre la misma cuenta: se guarda la primera para no rearmar el reloj.
  const [cuenta] = useState(() => ({ cual, faltan }));

  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>;
    const mirar = () => {
      clearTimeout(reloj);
      setFecha(cuenta.cual());
      reloj = setTimeout(mirar, Math.min(cuenta.faltan() + 1000, 2 ** 31 - 1));
    };
    mirar();
    const dejar = alPonerEnHora(mirar);
    // Un aparato dormido no cumple los temporizadores: se mira al volver.
    const vuelta = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') mirar();
    });
    return () => {
      clearTimeout(reloj);
      dejar();
      vuelta.remove();
    };
  }, [cuenta]);

  return fecha;
}
