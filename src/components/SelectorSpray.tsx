import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { Hoja } from './Hoja';
import { Spray } from './Spray';
import { Boton, Sutil } from './ui';
import { useApp } from '../estado/AppContext';
import { LOGROS, tieneElPrimero } from '../game/logros';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  fecha: string;
};

/**
 * La tira para elegir la pegatina del día, al terminar la palabra.
 *
 * Se puede cambiar mientras dure la jornada: el spray vive en su propio mapa,
 * aparte del resultado, justamente para eso. Y sólo se ve cuando el historial
 * de la liga está cargado, que es lo único que sabe qué tiene desbloqueado.
 */
export function TiraSpray({ torneoId, fecha }: Props) {
  const { uid, logrosDe, sprayDe, elegirSpray, primerosDe } = useApp();
  const [abierto, setAbierto] = useState(false);

  const medido = uid ? logrosDe(torneoId, uid) : null;
  const puesto = uid ? sprayDe(torneoId, fecha, uid) : null;
  const primeros = primerosDe(torneoId);

  const suyos = useMemo(
    () => (medido ? LOGROS.filter((logro) => medido.get(logro.id)?.desbloqueado) : []),
    [medido]
  );

  // Sin historial cargado no se sabe qué tiene, y enseñar una lista vacía
  // parecería que no tiene ninguno.
  if (!uid || !medido) return null;

  return (
    <View style={estilos.tira}>
      <Texto style={estilos.rotulo}>Tu pegatina</Texto>
      <Pressable
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel="Elegir pegatina"
        style={({ pressed }) => [estilos.hueco, pressed && { opacity: 0.7 }]}
      >
        {puesto ? (
          <Spray
            logro={puesto}
            uid={uid}
            fecha={fecha}
            numerada={tieneElPrimero(primeros, puesto.id, uid)}
          />
        ) : (
          <Texto style={estilos.vacio}>Elegir</Texto>
        )}
      </Pressable>

      <Hoja visible={abierto} cerrar={() => setAbierto(false)} titulo="Tu pegatina de hoy">
        <View style={estilos.contenido}>
          <Sutil>
            La verán los demás cuando hayan jugado. Puedes cambiarla hasta que acabe
            la jornada.
          </Sutil>

          <View style={estilos.rejilla}>
            {suyos.map((logro) => {
              const elegido = puesto?.id === logro.id;
              return (
                <Pressable
                  key={logro.id}
                  onPress={() => {
                    elegirSpray(torneoId, fecha, logro.id);
                    setAbierto(false);
                  }}
                  accessibilityRole="button"
                  style={[estilos.opcion, elegido && estilos.elegida]}
                >
                  <Spray
                    logro={logro}
                    uid={uid}
                    fecha={fecha}
                    quieta
                    numerada={tieneElPrimero(primeros, logro.id, uid)}
                  />
                </Pressable>
              );
            })}
          </View>

          <Boton
            titulo="Sin pegatina"
            variante="secundario"
            onPress={() => {
              elegirSpray(torneoId, fecha, null);
              setAbierto(false);
            }}
          />
        </View>
      </Hoja>
    </View>
  );
}

const estilos = StyleSheet.create({
  tira: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: espaciado.xs,
  },
  rotulo: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  hueco: {
    minHeight: 44,
    justifyContent: 'center',
  },
  vacio: {
    color: colores.acento,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.pequeno,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colores.borde,
    borderRadius: radio.md,
    paddingHorizontal: espaciado.sm,
    paddingVertical: 6,
  },
  contenido: { gap: espaciado.md },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  opcion: {
    padding: 4,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  elegida: { borderColor: colores.acento, backgroundColor: colores.superficie },
});
