import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { Medallero } from './Podio';
import { Boton, Sutil, Tarjeta } from './ui';
import type { Campeonato } from '../game/clasificacion';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

type Props = {
  campeonato: Campeonato;
  /** El año en curso: ahí todavía no hay título, sólo quién va ganando. */
  enCurso: boolean;
  nombreDe: (uid: string) => string;
  /** Sólo el fundador decide; al resto se le cuenta que hay algo pendiente. */
  puedeDecidir: boolean;
  decidir: (ganador: string) => Promise<void>;
};

/** Cómo se ganó el año, dicho para quien lo lee. */
function porQue(campeonato: Campeonato): string {
  switch (campeonato.criterio) {
    case 'oros':
      return 'Por meses ganados.';
    case 'platas':
      return 'Empate a meses ganados: mandan las platas.';
    case 'bronces':
      return 'Empate a oros y platas: mandan los bronces.';
    case 'aciertos':
      return 'Empate en el podio: gana quien más palabras acertó en el año.';
    case 'media':
      return 'Empate hasta en los aciertos: gana quien las sacó en menos intentos.';
    case 'mano':
      return 'Empate absoluto, resuelto fuera del juego.';
    default:
      return 'Empate absoluto.';
  }
}

/**
 * El campeonato de un año.
 *
 * En el año en curso es un marcador: quién va mandando y por qué. En uno ya
 * cerrado es un título, y se luce en el nombre para siempre.
 *
 * Cuando el año acaba en empate absoluto —mismas medallas, mismos aciertos y
 * misma media— no lo decide la app: lo resuelve el grupo con un duelo fuera
 * del juego y el fundador apunta aquí quién ganó. Sólo puede señalar a uno de
 * los empatados, así que no es una puerta para repartir títulos a dedo.
 */
export function CampeonDelAno({
  campeonato,
  enCurso,
  nombreDe,
  puedeDecidir,
  decidir,
}: Props) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  async function resolver(ganador: string) {
    setOcupado(true);
    setFallo(null);
    try {
      await decidir(ganador);
    } catch (e) {
      setFallo(e instanceof Error ? e.message : 'No se ha podido guardar');
    } finally {
      setOcupado(false);
    }
  }

  const quienes = campeonato.uids.map(nombreDe).join(' y ');

  return (
    <Tarjeta acento={colores.oro}>
      <Texto style={estilos.titulo}>
        {enCurso
          ? campeonato.uids.length === 1
            ? `${quienes} manda en ${campeonato.ano}`
            : `${campeonato.ano}: empate entre ${quienes}`
          : campeonato.pendiente
            ? `${campeonato.ano} sin decidir`
            : `Campeón ${campeonato.ano}: ${quienes}`}
      </Texto>

      <View style={estilos.linea}>
        <Medallero medallas={campeonato.medallas} />
        <Texto style={estilos.porQue}>{porQue(campeonato)}</Texto>
      </View>

      {enCurso && <Sutil>A final de año, el título se luce para siempre.</Sutil>}

      {campeonato.pendiente && !puedeDecidir && (
        <Sutil>El título espera a que lo decida quien fundó el torneo.</Sutil>
      )}

      {campeonato.pendiente && puedeDecidir && (
        <>
          <Sutil>
            Resolvedlo como queráis y apunta aquí quién ganó. Sólo se puede elegir entre
            los que empataron.
          </Sutil>
          <View style={estilos.botones}>
            {campeonato.uids.map((quien) => (
              <Boton
                key={quien}
                titulo={nombreDe(quien)}
                onPress={() => resolver(quien)}
                deshabilitado={ocupado}
                estilo={estilos.boton}
              />
            ))}
          </View>
        </>
      )}

      {fallo && <Texto style={estilos.fallo}>{fallo}</Texto>}
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  titulo: {
    color: colores.oro,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  linea: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm, flexWrap: 'wrap' },
  porQue: { color: colores.textoSuave, fontSize: escala.micro, flexShrink: 1 },
  botones: { flexDirection: 'row', gap: espaciado.sm, flexWrap: 'wrap' },
  boton: { flexGrow: 1 },
  fallo: { color: colores.peligro, fontSize: escala.micro },
});
