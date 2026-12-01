import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { Boton, Sutil, Tarjeta } from './ui';
import { ganadorPorCriterios } from '../game/clasificacion';
import { mesLargo } from '../game/temporada';
import type { ResumenMes } from '../tipos';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

type Props = {
  mes: ResumenMes;
  /** Cómo se llama cada uno dentro de este torneo. */
  nombreDe: (uid: string) => string;
  /** Sólo el fundador decide; al resto se le cuenta que hay algo pendiente. */
  puedeDecidir: boolean;
  decidir: (ganador: string) => Promise<void>;
};

/**
 * Un mes cerrado en empate, esperando a que el fundador lo resuelva.
 *
 * Esto vive donde se mira la clasificación y no en una pestaña aparte: un
 * trofeo sin dueño es justo lo que hay que ver sin ir a buscarlo. Antes sólo
 * aparecía dentro del palmarés y un fundador podía pasarse semanas sin saber
 * que tenía algo que decidir.
 *
 * Las dos salidas son las que el grupo usa de verdad: o lo resolvéis vosotros
 * —un duelo, lo que sea— y se marca a mano quién se lo lleva, o que lo decida
 * la tabla con los mismos criterios del modo automático.
 */
export function EmpatePendiente({ mes, nombreDe, puedeDecidir, decidir }: Props) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const porCriterios = ganadorPorCriterios(mes.filas, mes.ganadores);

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

  return (
    <Tarjeta acento={colores.oro}>
      <Texto style={estilos.titulo}>Empate en {mesLargo(mes.mes)}</Texto>
      <Texto style={estilos.quienes}>{mes.ganadores.map(nombreDe).join(' y ')}</Texto>

      {!puedeDecidir && <Sutil>El trofeo espera a que lo decida quien fundó el torneo.</Sutil>}

      {puedeDecidir && (
        <>
          <Sutil>
            Resolvedlo como queráis —un duelo, lo que sea— y marca aquí quién se lo lleva.
          </Sutil>
          <View style={estilos.botones}>
            {mes.ganadores.map((candidato) => (
              <Boton
                key={candidato}
                titulo={`Gana ${nombreDe(candidato)}`}
                variante="secundario"
                deshabilitado={ocupado}
                onPress={() => resolver(candidato)}
              />
            ))}
          </View>

          <View style={estilos.separador} />

          {porCriterios ? (
            <>
              <Sutil>
                O que lo decida la tabla: más aciertos y, si siguen iguales, mejor media de
                intentos. Saldría {nombreDe(porCriterios)}.
              </Sutil>
              <Boton
                titulo="Que lo decida la tabla"
                variante="secundario"
                deshabilitado={ocupado}
                onPress={() => resolver(porCriterios)}
              />
            </>
          ) : (
            <Sutil>
              La tabla no puede decidirlo: empatan también en aciertos y en media. Si no lo
              marcáis, el mes queda compartido y cuenta entero para cada uno.
            </Sutil>
          )}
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
    letterSpacing: 0.8,
  },
  quienes: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
  },
  botones: { gap: espaciado.sm, marginTop: espaciado.xs },
  separador: {
    height: 1,
    backgroundColor: colores.borde,
    marginVertical: espaciado.sm,
  },
  fallo: { color: colores.peligro, fontFamily: fuentes.cuerpo, fontSize: escala.micro },
});
