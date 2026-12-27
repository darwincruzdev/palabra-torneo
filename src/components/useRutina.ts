import { useEffect, useRef, useState } from 'react';
import type { Edad } from '../game/edad';
import { hechuraDe, type Estado } from '../game/mascotas';
import { gestoDe, reposoDe, reposoMs, type AnimoDelPuesto, type PoseRutina } from '../game/rutina';
import { DURACION, type Ritmo } from './SpriteMascota';

/** Las vueltas que da un gesto: tropezarse, una; una vieja sentada, un rato. */
function vueltasDe(pose: PoseRutina, edad: Edad): number {
  if (pose === 'trip') return 1;
  return pose === 'sit' && edad === 'vieja' ? 6 : 2;
}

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
  puesto: AnimoDelPuesto = null,
  edad: Edad = 'adulta'
): { pose: PoseRutina; ritmo: Ritmo } {
  const [gesto, setGesto] = useState<PoseRutina | null>(null);
  // La rutina no se reinicia cada vez que se repintan las barras: lee el
  // estado de aquí, que siempre es el último.
  const ultimo = useRef(estado);
  ultimo.current = estado;
  const suPuesto = useRef(puesto);
  suPuesto.current = puesto;
  const suEdad = useRef(edad);
  suEdad.current = edad;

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
      reloj = setTimeout(hacerAlgo, reposoMs(ultimo.current, Math.random, suPuesto.current, suEdad.current));
    };
    const hacerAlgo = () => {
      const cual = gestoDe(ultimo.current, Math.random, suPuesto.current, suEdad.current);
      if (!cual) return descansar();
      setGesto(cual);
      const ritmo: Ritmo = hechuraDe(ultimo.current.peso) === 'normal' ? 'normal' : 'pausado';
      reloj = setTimeout(descansar, DURACION[ritmo] * vueltasDe(cual, suEdad.current));
    };
    reloj = setTimeout(hacerAlgo, reposoMs(ultimo.current, Math.random, suPuesto.current, suEdad.current));
    return () => clearTimeout(reloj);
  }, [activa]);

  if (gesto) return { pose: gesto, ritmo: ritmoGesto };
  return { pose: reposoDe(estado), ritmo: 'lento' };
}
