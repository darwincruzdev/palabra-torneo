import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { Hoja } from './Hoja';
import { Spray } from './Spray';
import { Boton, Sutil } from './ui';
import { useApp } from '../estado/AppContext';
import { LOGROS, logroPorId, tieneElPrimero, type Logro } from '../game/logros';
import { logrosDeHoy, sprayRecomendado } from '../game/recomendado';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Partida = { intentos: number; acertada: boolean };

/**
 * Elegir la pegatina del día.
 *
 * Sale sola al terminar la palabra, con una ya marcada para que ponerla cueste
 * un toque. Se puede cambiar mientras dure la jornada: el spray vive en su
 * propio mapa, aparte del resultado, justamente para eso.
 *
 * Sin historial de la liga cargado no se sabe qué tiene desbloqueado, así que
 * no se abre: una lista vacía parecería que no tiene ninguno.
 */
export function HojaSpray({
  torneoId,
  fecha,
  partida,
  ganadoHoy,
  visible,
  cerrar,
}: {
  torneoId: string;
  fecha: string;
  /** Cómo le fue hoy, para proponer algo que no desentone. */
  partida: Partida | null;
  /**
   * La comida que acaba de ganar, si viene de terminar la palabra.
   *
   * Se pasa de fuera porque el resultado recién jugado tarda en estar en las
   * jornadas: quien acaba de puntuar lo sabe antes que la lista.
   */
  ganadoHoy?: number;
  visible: boolean;
  cerrar: () => void;
}) {
  const { uid, logrosDe, sprayDe, elegirSpray, primerosDe, miMascota, jornadas } = useApp();
  const medido = uid ? logrosDe(torneoId, uid) : null;
  const puesto = uid ? sprayDe(torneoId, fecha, uid) : null;
  const primeros = primerosDe(torneoId);
  const mascota = miMascota(torneoId);
  const ganado = Math.max(
    0,
    ganadoHoy ??
      (uid
        ? jornadas[torneoId]?.find((d) => d.fecha === fecha)?.resultados?.[uid]?.puntos ?? 0
        : 0)
  );

  const suyos = useMemo(
    () => (medido ? LOGROS.filter((logro) => medido.get(logro.id)?.desbloqueado) : []),
    [medido]
  );

  const recomendado = useMemo(() => {
    if (!medido || suyos.length === 0) return null;
    return logroPorId(
      sprayRecomendado(
        suyos.map((l) => l.id),
        // Sin partida a mano —se abre desde la lista de la jornada— se juzga
        // como un día del montón y manda la rareza.
        partida ?? { intentos: 4, acertada: true },
        logrosDeHoy(medido, fecha)
      )
    );
  }, [medido, suyos, partida, fecha]);

  /** Lo marcado ahora mismo: lo que ya llevaba, o lo propuesto. */
  const [elegido, setElegido] = useState<string | null>(null);
  useEffect(() => {
    // Sólo al abrirse: si siguiera a cada cambio, pisaría lo que vaya tocando.
    if (visible) setElegido(puesto?.id ?? recomendado?.id ?? null);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!uid || !medido || suyos.length === 0) return null;

  const resto = suyos.filter((logro) => logro.id !== recomendado?.id);

  return (
    <Hoja visible={visible} cerrar={cerrar} titulo="Tu pegatina de hoy">
      <View style={estilos.contenido}>
        <Sutil>La verán los demás cuando hayan jugado.</Sutil>

        {/*
          Si la pegatina se elige nada más terminar, esta hoja tapa el panel
          del resultado: la comida ganada tiene que decirse también aquí o no
          se ve nunca.
        */}
        {ganado > 0 && mascota && (
          <Texto style={estilos.comida}>
            +{ganado} 🍎 para {mascota.nombre}
          </Texto>
        )}

        {recomendado && (
          <View style={estilos.bloque}>
            <Texto style={estilos.rotulo}>Recomendado</Texto>
            <Opcion
              logro={recomendado}
              uid={uid}
              fecha={fecha}
              elegida={elegido === recomendado.id}
              numerada={tieneElPrimero(primeros, recomendado.id, uid)}
              marcar={() => setElegido(recomendado.id)}
            />
          </View>
        )}

        {resto.length > 0 && (
          <View style={estilos.rejilla}>
            {resto.map((logro) => (
              <Opcion
                key={logro.id}
                logro={logro}
                uid={uid}
                fecha={fecha}
                elegida={elegido === logro.id}
                numerada={tieneElPrimero(primeros, logro.id, uid)}
                marcar={() => setElegido(logro.id)}
              />
            ))}
          </View>
        )}

        <View style={estilos.botones}>
          <Boton
            titulo="Poner"
            estilo={{ flex: 1 }}
            deshabilitado={!elegido}
            onPress={() => {
              if (elegido) elegirSpray(torneoId, fecha, elegido);
              cerrar();
            }}
          />
          <Boton
            titulo="Ahora no"
            variante="secundario"
            estilo={{ flex: 1 }}
            onPress={cerrar}
          />
        </View>

        {puesto && (
          <Pressable
            onPress={() => {
              elegirSpray(torneoId, fecha, null);
              cerrar();
            }}
            accessibilityRole="button"
          >
            <Texto style={estilos.quitar}>Quitar la pegatina</Texto>
          </Pressable>
        )}
      </View>
    </Hoja>
  );
}

function Opcion({
  logro,
  uid,
  fecha,
  elegida,
  numerada,
  marcar,
}: {
  logro: Logro;
  uid: string;
  fecha: string;
  elegida: boolean;
  numerada: boolean;
  marcar: () => void;
}) {
  return (
    <Pressable
      onPress={marcar}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      accessibilityLabel={logro.texto}
      style={[estilos.opcion, elegida && estilos.marcada]}
    >
      <Spray logro={logro} uid={uid} fecha={fecha} quieta numerada={numerada} />
    </Pressable>
  );
}

/**
 * La pegatina puesta hoy, en el panel final. Tocarla vuelve a abrir el
 * selector, que es como se cambia durante el día.
 */
export function TiraSpray({
  torneoId,
  fecha,
  partida,
  ganadoHoy,
}: {
  torneoId: string;
  fecha: string;
  partida: Partida | null;
  /** La comida ganada hoy, que la hoja enseña porque tapa el resultado. */
  ganadoHoy?: number;
}) {
  const { uid, logrosDe, sprayDe, primerosDe } = useApp();
  const [abierto, setAbierto] = useState(false);

  const medido = uid ? logrosDe(torneoId, uid) : null;
  const puesto = uid ? sprayDe(torneoId, fecha, uid) : null;
  const primeros = primerosDe(torneoId);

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

      <HojaSpray
        torneoId={torneoId}
        fecha={fecha}
        partida={partida}
        ganadoHoy={ganadoHoy}
        visible={abierto}
        cerrar={() => setAbierto(false)}
      />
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
  comida: {
    color: colores.correcta,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    textAlign: 'center',
  },
  rotulo: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  hueco: { minHeight: 44, justifyContent: 'center' },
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
  bloque: { gap: espaciado.xs },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  opcion: {
    padding: 4,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  marcada: { borderColor: colores.acento, backgroundColor: colores.superficie },
  botones: { flexDirection: 'row', gap: espaciado.sm },
  quitar: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
    textAlign: 'center',
    paddingVertical: espaciado.xs,
  },
});
