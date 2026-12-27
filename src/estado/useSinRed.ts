import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { sinRed } from '../firebase/fallos';

/**
 * ¿Estamos sin conexión? Y cómo apuntarlo cuando se descubre a la fuerza.
 *
 * El navegador avisa de cuándo se va y cuándo vuelve. En el móvil sólo se sabe
 * al fallar algo, así que se borra solo al rato: el siguiente intento dirá.
 */
export function useSinRed(): [boolean, (falta: boolean) => void] {
  const [falta, setFalta] = useState(sinRed);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const mirar = () => setFalta(sinRed());
    window.addEventListener('online', mirar);
    window.addEventListener('offline', mirar);
    return () => {
      window.removeEventListener('online', mirar);
      window.removeEventListener('offline', mirar);
    };
  }, []);

  useEffect(() => {
    if (!falta || sinRed()) return;
    const reloj = setTimeout(() => setFalta(false), 8000);
    return () => clearTimeout(reloj);
  }, [falta]);

  return [falta, setFalta];
}
