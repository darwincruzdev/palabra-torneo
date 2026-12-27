import { useCallback, useEffect, useRef, useState } from 'react';
import type { Edad } from '../game/edad';
import { duracionSiesta, esperaSiesta } from '../game/rutina';
import type { EstadoSprite } from './hojasMascota';
import { DURACION } from './ritmos';

/** Lo que se tarda en despertarla si vienes a cuidarla: sin remolonear. */
const DESPERTAR_YA = 700;

/**
 * La siesta en su cama: va andando, se tumba, duerme un rato, se despereza y
 * vuelve a su sitio. Sola de vez en cuando, o al tocar la cama (`acostar`).
 *
 * Mientras dura, `pose` es la que toca pintar y manda sobre la rutina; con
 * `enLaCama`, está dentro y el borde de la cama va por delante.
 *
 * Con `hayQueLevantarse` se corta a medias: se despierta y vuelve. `pose` no
 * es nula hasta que ha llegado, y ahí es cuando se la puede empezar a cuidar.
 */
export function useSiesta({
  sitio,
  puede,
  hayQueLevantarse,
  irALaCama,
  volver,
  edad,
  prisa,
}: {
  /** Cambia si cambia la cama o el escenario. Null, si no hay dónde. */
  sitio: string | null;
  /** Si le apetece dormir: con hambre, no. */
  puede: boolean;
  hayQueLevantarse: boolean;
  /** Echar a andar. Devuelven lo que tardan y hacia dónde mira. */
  irALaCama: () => { ms: number; pose: EstadoSprite };
  volver: () => { ms: number; pose: EstadoSprite };
  edad: Edad;
  /** Si la primera es pronto: con cama nueva, que se vea usada. */
  prisa: boolean;
}): { pose: EstadoSprite | null; enLaCama: boolean; acostar: () => void } {
  const [pose, setPose] = useState<EstadoSprite | null>(null);
  const [enLaCama, setEnLaCama] = useState(false);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fase = useRef<'despierta' | 'yendo' | 'dentro' | 'volviendo'>('despierta');
  const alDia = useRef({ puede, hayQueLevantarse, irALaCama, volver, edad, prisa });
  alDia.current = { puede, hayQueLevantarse, irALaCama, volver, edad, prisa };

  const luego = useCallback((ms: number, hacer: () => void) => {
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(hacer, ms);
  }, []);

  /** A esperar a que le entre el sueño. */
  const esperar = useCallback(
    (primera: boolean) => {
      const { edad: suya, prisa: corre } = alDia.current;
      luego(esperaSiesta(new Date().getHours(), Math.random, primera && corre, suya), () => {
        if (alDia.current.puede) dormir();
        else esperar(false);
      });
    },
    // `dormir` va declarada debajo y no cambia nunca.
    [luego]
  );

  const levantarse = useCallback(() => {
    const paseo = alDia.current.volver();
    fase.current = 'volviendo';
    setEnLaCama(false);
    setPose(paseo.pose);
    luego(paseo.ms, () => {
      fase.current = 'despierta';
      setPose(null);
      // Si la están cuidando, ya esperará cuando acaben.
      if (!alDia.current.hayQueLevantarse) esperar(false);
    });
  }, [luego, esperar]);

  const dormir = useCallback(() => {
    const paseo = alDia.current.irALaCama();
    fase.current = 'yendo';
    setPose(paseo.pose);
    luego(paseo.ms, () => {
      fase.current = 'dentro';
      setEnLaCama(true);
      setPose('sleep');
      luego(DURACION.lento, () => {
        setPose('sleeping');
        luego(duracionSiesta(new Date().getHours(), Math.random, alDia.current.edad), () => {
          setPose('wake');
          luego(DURACION.lento, levantarse);
        });
      });
    });
  }, [luego, levantarse]);

  const acostar = useCallback(() => {
    if (fase.current === 'despierta') dormir();
  }, [dormir]);

  // Al llegar, al dejar de cuidarla y al cambiar de cama, a esperar el sueño.
  useEffect(() => {
    if (!sitio || hayQueLevantarse) return;
    if (fase.current === 'despierta') esperar(true);
  }, [sitio, hayQueLevantarse, esperar]);

  // Vienen a cuidarla: si estaba dormida, se despierta y vuelve.
  useEffect(() => {
    if (!hayQueLevantarse) return;
    if (fase.current === 'dentro') {
      setPose('wake');
      luego(DESPERTAR_YA, levantarse);
    } else if (fase.current === 'yendo') {
      levantarse();
    } else if (fase.current === 'despierta' && reloj.current) {
      clearTimeout(reloj.current);
    }
  }, [hayQueLevantarse, luego, levantarse]);

  // Sin esa cama, o en otro escenario, no hay siesta que valga: quien la
  // pinta ya la ha puesto en su sitio.
  useEffect(
    () => () => {
      if (reloj.current) clearTimeout(reloj.current);
      fase.current = 'despierta';
      setPose(null);
      setEnLaCama(false);
    },
    [sitio]
  );

  return { pose, enLaCama, acostar };
}
