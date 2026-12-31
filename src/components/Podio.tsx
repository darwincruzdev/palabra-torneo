import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { IconoTrofeo } from './Iconos';
import type { Medallas, Podio as DatosPodio } from '../game/clasificacion';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

/**
 * Las medallas de un mes y el medallero de alguien.
 *
 * Los tres metales son el mismo trofeo de la pestaña Tabla con otra tinta. No
 * se usan emojis: cada sistema dibuja los suyos a su manera y aquí hay que
 * distinguir tres cosas parecidas de un vistazo y en pequeño.
 */

const TINTA: Record<keyof Medallas, string> = {
  oro: colores.oro,
  plata: colores.plata,
  bronce: colores.bronce,
};

const PUESTO: Record<keyof Medallas, string> = {
  oro: '1º',
  plata: '2º',
  bronce: '3º',
};

type PropsPodio = {
  podio: DatosPodio;
  /** Cómo se llama cada uno dentro de este torneo. */
  nombreDe: (uid: string) => string;
};

/**
 * El podio de un mes cerrado, un renglón por metal.
 *
 * Un puesto vacío no deja hueco: en una liga de tres no hay bronce, y un
 * renglón en blanco sólo parecería que falta alguien por cargar.
 */
export function Podio({ podio, nombreDe }: PropsPodio) {
  const metales: (keyof Medallas)[] = ['oro', 'plata', 'bronce'];
  return (
    <View style={estilos.lista}>
      {metales.map((metal) => {
        const quienes = podio[metal];
        if (quienes.length === 0) return null;
        return (
          <View key={metal} style={estilos.fila}>
            <IconoTrofeo color={TINTA[metal]} tamano={15} />
            <Texto style={[estilos.puesto, { color: TINTA[metal] }]}>{PUESTO[metal]}</Texto>
            <Texto style={estilos.quienes} numberOfLines={1}>
              {quienes.map(nombreDe).join(' y ')}
              {quienes.length > 1 ? ' (compartido)' : ''}
            </Texto>
          </View>
        );
      })}
    </View>
  );
}

type PropsMedallero = {
  medallas: Medallas | undefined;
  tamano?: number;
};

/**
 * Cuántas lleva de cada metal, para ponerlo junto a un nombre.
 *
 * Con cero de un metal no se pinta ese metal, y sin ninguna no se pinta nada:
 * la vitrina de quien acaba de entrar no tiene por qué enseñar tres ceros.
 */
export function Medallero({ medallas, tamano = 15 }: PropsMedallero) {
  if (!medallas) return null;
  const metales = (['oro', 'plata', 'bronce'] as (keyof Medallas)[]).filter(
    (metal) => medallas[metal] > 0
  );
  if (metales.length === 0) return null;
  return (
    <View
      style={estilos.medallero}
      accessibilityLabel={metales
        .map((metal) => `${medallas[metal]} de ${metal}`)
        .join(', ')}
    >
      {metales.map((metal) => (
        <View key={metal} style={estilos.cuenta}>
          <IconoTrofeo color={TINTA[metal]} tamano={tamano} />
          <Texto style={[estilos.numero, { color: TINTA[metal], fontSize: tamano - 2 }]}>
            {medallas[metal]}
          </Texto>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  puesto: { fontFamily: fuentes.titularNegro, fontSize: escala.pequeno },
  quienes: { color: colores.texto, fontSize: escala.normal, flexShrink: 1 },
  medallero: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  cuenta: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  numero: { fontFamily: fuentes.titularNegro },
});
