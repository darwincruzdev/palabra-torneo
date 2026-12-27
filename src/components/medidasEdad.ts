import type { Edad } from '../game/edad';
import type { Especie } from '../game/mascotas';
import { ANCLAJES_EDAD } from './anclajesEdades';
import { MEDIDAS, type FotogramaAnclado, type MedidasHoja, type MedidasVariante } from './anclajesMascota';
import { FOTOGRAMAS } from './escalon';
import { LADO_HOJA } from './ladoHoja';
import type { EstadoSprite, Variante } from './hojasMascota';

/**
 * Dónde caen la cabeza, los ojos y el cuello en cada edad.
 *
 * La adulta está medida entera (`MEDIDAS`). De las otras tres se guarda sólo
 * el cuello en cada fotograma: la cabeza y los ojos están respecto a él donde
 * en la adulta, a la escala de esa cabeza. Se monta la primera vez que hace
 * falta y se guarda.
 */
const hechas = new Map<string, MedidasVariante>();

export function medidasDe(especie: Especie, variante: Variante, edad: Edad): MedidasVariante {
  const adulta = MEDIDAS[especie][variante];
  if (edad === 'adulta') return adulta;
  const clave = `${especie}/${variante}/${edad}`;
  let suya = hechas.get(clave);
  if (!suya) {
    suya = montar(adulta, especie, variante, edad);
    hechas.set(clave, suya);
  }
  return suya;
}

function montar(
  adulta: MedidasVariante,
  especie: Especie,
  variante: Variante,
  edad: Exclude<Edad, 'adulta'>
): MedidasVariante {
  const { k, espalda, cuellos } = ANCLAJES_EDAD[especie][edad][variante];
  const poses: Partial<Record<EstadoSprite, MedidasHoja>> = {};
  for (const [pose, codigo] of Object.entries(cuellos) as [EstadoSprite, string][]) {
    // El tropiezo no lo tiene la adulta: la cabeza, como en su primer paso.
    const base = adulta.poses[pose] ?? adulta.poses.walk_right;
    const f = Array.from({ length: FOTOGRAMAS }, (_, i): FotogramaAnclado => {
      const suyo = adulta.poses[pose] ? base.f[i] : base.f[0];
      const trozo = codigo.slice(i * 4, i * 4 + 4);
      if (!suyo || trozo === '----') return null;
      const [cx, cy, ox, oy, nx, ny] = suyo;
      const [x, y] = [parseInt(trozo.slice(0, 2), 16) / 2, parseInt(trozo.slice(2), 16) / 2];
      return [
        x + (cx - nx) * k,
        y + (cy - ny) * k,
        ox === null ? null : x + (ox - nx) * k,
        oy === null ? null : y + (oy - ny) * k,
        x,
        y,
      ];
    });
    poses[pose] = { vista: base.vista, f };
  }
  // Hacia la izquierda no tienen hoja: son las de la derecha, del revés.
  poses.walk_left = delReves(poses.walk_right!);
  poses.run_left = delReves(poses.run_right!);
  return { ojos: adulta.ojos * k, cabeza: adulta.cabeza * k, espalda, poses: poses as MedidasVariante['poses'] };
}

function delReves(hoja: MedidasHoja): MedidasHoja {
  return {
    vista: 'izq',
    f: hoja.f.map((f) =>
      f && [LADO_HOJA - f[0], f[1], f[2] === null ? null : LADO_HOJA - f[2], f[3], LADO_HOJA - f[4], f[5]]
    ),
  };
}
