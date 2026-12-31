import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { Hoja } from './Hoja';
import { Spray } from './Spray';
import { Boton } from './ui';
import { useApp } from '../estado/AppContext';
import { logroPorId } from '../game/logros';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

type Props = {
  /** Lleva a la pantalla de Logros de esa liga. */
  irALogros: (torneoId: string) => void;
};

/**
 * Lo que has desbloqueado en una liga, y lo que han conseguido los demás.
 *
 * Al estrenar esto, la primera liga que tenga algo saca de una vez todo lo que
 * ya estaba ganado; a partir de ahí sólo lo nuevo. Un logro que no desbloquea
 * nada no saca aviso, porque sencillamente no aparece en la lista.
 *
 * Se avisa de una liga cada vez. Son pop-ups, y encadenar tres seguidos al
 * abrir la app sería insoportable: al cerrar uno, el siguiente espera a la
 * próxima vez.
 *
 * Sólo sale cuando el historial de esa liga está cargado, que es lo que sabe
 * quién tiene qué. En la práctica eso pasa al entrar en la Tabla o en las
 * Jornadas; no se fuerza la carga de todas las ligas al abrir la app porque
 * costaría una lectura del historial entero de cada una.
 */
export function AvisoLogros({ irALogros }: Props) {
  const {
    torneos,
    uid,
    logrosNuevosDe,
    miticosNuevosDe,
    marcarLogrosAvisados,
    marcarMiticosAvisados,
    recienJugado,
  } = useApp();
  const [callado, setCallado] = useState(false);
  /**
   * Al terminar la palabra del día, los avisos vuelven a hablar.
   *
   * Lo de una liga por arranque es para no encadenar pop-ups al abrir la app.
   * Pero un logro que acaba de caer es otra cosa: ésa es justo la alegría que
   * hay que contar, y contarla en el momento.
   */
  useEffect(() => {
    if (recienJugado) setCallado(false);
  }, [recienJugado]);

  const liga = callado
    ? undefined
    : torneos.find(
        (torneo) =>
          logrosNuevosDe(torneo.id).length > 0 || miticosNuevosDe(torneo.id).length > 0
      );

  if (!uid || !liga) return null;

  const nuevos = logrosNuevosDe(liga.id);
  const miticos = miticosNuevosDe(liga.id);

  async function cerrar() {
    const id = (liga as { id: string }).id;
    // Una liga por arranque: con tres encadenadas, cerrar la primera abriría
    // la siguiente al instante y aquello sería un muro de pop-ups.
    setCallado(true);
    await marcarLogrosAvisados(id);
    await marcarMiticosAvisados(id);
  }

  return (
    <Hoja
      visible
      cerrar={cerrar}
      titulo={nuevos.length > 0 ? '¡Sprays nuevos!' : 'En tu liga'}
    >
      <View style={estilos.zona}>
        <Texto style={estilos.liga}>{liga.nombre}</Texto>

        {nuevos.length > 0 && (
          <View style={estilos.bloque}>
            <Texto style={estilos.rotulo}>
              {nuevos.length === 1 ? 'Has desbloqueado' : `Has desbloqueado ${nuevos.length}`}
            </Texto>
            <View style={estilos.rejilla}>
              {nuevos.map((logro) => (
                <Spray key={logro.id} logro={logro} uid={uid} fecha={liga.id} quieta />
              ))}
            </View>
          </View>
        )}

        {miticos.length > 0 && (
          <View style={estilos.bloque}>
            <Texto style={estilos.rotulo}>Míticos de la liga</Texto>
            {miticos.map((aviso) => {
              const logro = logroPorId(aviso.logro);
              const nombre = liga.perfiles?.[aviso.uid]?.nombre ?? 'Alguien';
              return (
                <Texto key={`${aviso.uid}:${aviso.logro}`} style={estilos.mitico}>
                  {logro?.emoji} {nombre} ha conseguido {logro?.texto}
                </Texto>
              );
            })}
          </View>
        )}

        <Boton
          titulo="Ver mis logros"
          onPress={() => {
            const id = liga.id;
            cerrar();
            irALogros(id);
          }}
        />
      </View>
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  zona: { gap: espaciado.md },
  liga: {
    color: colores.acento,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  bloque: { gap: espaciado.xs },
  rotulo: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  mitico: {
    color: colores.oro,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
});
