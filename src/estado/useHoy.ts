import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fechaJuego, msHastaProximaJornada } from '../game/fecha';
import { alPonerEnHora } from '../game/reloj';

/** La jornada de hoy, que cambia sola a medianoche con la app abierta. */
export function useHoy(): string {
  const [hoy, setHoy] = useState(() => fechaJuego());

  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>;
    const mirar = () => {
      clearTimeout(reloj);
      setHoy(fechaJuego());
      reloj = setTimeout(mirar, Math.min(msHastaProximaJornada() + 1000, 2 ** 31 - 1));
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
  }, []);

  return hoy;
}
