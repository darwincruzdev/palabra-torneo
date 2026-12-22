import { memo } from 'react';
import Svg, { Rect } from 'react-native-svg';

/**
 * Un dibujito de píxeles escrito a mano: cada letra es un color y el punto,
 * nada. Para lo que es demasiado pequeño para merecer un PNG.
 *
 * Los tramos seguidos del mismo color van en un solo rectángulo, así que un
 * corazón son una docena y no sesenta.
 */
export const Pixelado = memo(function Pixelado({
  filas,
  tintas,
  pixel,
}: {
  filas: readonly string[];
  tintas: Readonly<Record<string, string>>;
  pixel: number;
}) {
  const ancho = Math.max(...filas.map((f) => f.length));
  const trozos: { x: number; y: number; largo: number; tinta: string }[] = [];
  filas.forEach((fila, y) => {
    for (let x = 0; x < fila.length; ) {
      const letra = fila[x];
      let largo = 1;
      while (fila[x + largo] === letra) largo += 1;
      if (tintas[letra]) trozos.push({ x, y, largo, tinta: tintas[letra] });
      x += largo;
    }
  });
  return (
    <Svg width={ancho * pixel} height={filas.length * pixel} pointerEvents="none">
      {trozos.map((t) => (
        <Rect
          key={`${t.x}-${t.y}`}
          x={t.x * pixel}
          y={t.y * pixel}
          width={t.largo * pixel}
          height={pixel}
          fill={t.tinta}
        />
      ))}
    </Svg>
  );
});
