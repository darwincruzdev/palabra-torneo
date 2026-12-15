import { useEffect, useRef, useState } from 'react';
import { hechuraDe, type Estado } from '../game/mascotas';
import { gestoDe, reposoDe, reposoMs, type AnimoDelPuesto, type PoseRutina } from '../game/rutina';
import { DURACION, type Ritmo } from './SpriteMascota';

/**
 * La rutina de `rutina.ts`, en marcha: de pie un rato, un gesto, de pie otra
 * vez. Devuelve la pose y el ritmo al que pintarla.
 *
 * El gesto dura dos vueltas justas de su animación: con vuelta y media se
 * cortaba un salto a medio aire.
 *
 * Con `activa` a falso se queda de pie y no hace gestos: mientras la estás
 * cuidando, un salto de repente se comería la comida que le acercas.
 */
export function useRutina(
  estado: Estado,
  activa = true,
  puesto: AnimoDelPuesto = null
): { pose: PoseRutina; ritmo: Ritmo } {
  const [gesto, setGesto] = useState<PoseRutina | null>(null);
  // La rutina no se reinicia cada vez que se repintan las barras: lee el
  // estado de aquí, que siempre es el último.
  const ultimo = useRef(estado);
  ultimo.current = estado;
  const suPuesto = useRef(puesto);
  suPuesto.current = puesto;

  const enSuPeso = hechuraDe(estado.peso) === 'normal';
  const ritmoGesto: Ritmo = enSuPeso ? 'normal' : 'pausado';

  useEffect(() => {
    if (!activa) {
      setGesto(null);
      return;
    }
    let reloj: ReturnType<typeof setTimeout>;
    const descansar = () => {
      setGesto(null);
      reloj = setTimeout(hacerAlgo, reposoMs(ultimo.current, Math.random, suPuesto.current));
    };
    const hacerAlgo = () => {
      const cual = gestoDe(ultimo.current, Math.random, suPuesto.current);
      if (!cual) return descansar();
      setGesto(cual);
      const ritmo: Ritmo = hechuraDe(ultimo.current.peso) === 'normal' ? 'normal' : 'pausado';
      reloj = setTimeout(descansar, DURACION[ritmo] * 2);
    };
    reloj = setTimeout(hacerAlgo, reposoMs(ultimo.current, Math.random, suPuesto.current));
    return () => clearTimeout(reloj);
  }, [activa]);

  if (gesto) return { pose: gesto, ritmo: ritmoGesto };
  return { pose: reposoDe(estado), ritmo: 'lento' };
}
