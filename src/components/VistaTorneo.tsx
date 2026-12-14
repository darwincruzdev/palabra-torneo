import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from './Texto';
import { Emblema } from './Emblema';
import { CabeceraTorneo } from './CabeceraTorneo';
import { Sutil } from './ui';
import { colorDeTorneo } from '../game/emblema';
import { useApp } from '../estado/AppContext';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

/** El titular de la cabecera cuando el selector es una pantalla propia. */
const TITULOS: Record<Props['que'], string> = {
  'la tabla': 'Tabla',
  'las jornadas': 'Jornadas',
  'los logros': 'Logros',
  'el parque': 'Parque',
  'tu mascota': 'Mi mascota',
};

type Props = {
  /** Para las capturas: abre este torneo sin pasar por la lista. */
  forzarId?: string | null;
  que: 'la tabla' | 'las jornadas' | 'los logros' | 'el parque' | 'tu mascota';
  /**
   * Salida del selector mismo, para cuando esto no es una pestaña sino una
   * pantalla apilada: sin ella no habría manera de volver.
   */
  salir?: () => void;
  children: (torneoId: string, volver?: () => void) => React.ReactNode;
};

/**
 * Tabla y Jornadas empiezan eligiendo torneo.
 *
 * Con uno solo no hay nada que elegir: se abre directamente y sin flecha de
 * vuelta. Con varios, la flecha de la cabecera regresa a estas tarjetas.
 */
export function VistaTorneo({ forzarId, que, salir, children }: Props) {
  const { torneos } = useApp();
  const insets = useSafeAreaInsets();
  const [elegido, setElegido] = useState<string | null>(forzarId ?? null);
  /**
   * Si la liga la eligió aquí el jugador, la vuelta atrás trae de nuevo a esta
   * lista. Si llegó con una liga puesta —el botón de logros de un torneo, por
   * ejemplo—, no: volver tiene que llevar al sitio del que vino, no a un
   * selector que nunca vio.
   */
  const [deLaLista, setDeLaLista] = useState(false);

  useEffect(() => {
    if (!forzarId) return;
    setElegido(forzarId);
    setDeLaLista(false);
  }, [forzarId]);

  if (torneos.length === 0) {
    return (
      <View style={[estilos.vacio, { paddingTop: insets.top }]}>
        <Texto style={estilos.titulo}>Sin torneos</Texto>
        <Sutil>Cuando estés en uno, {que} salen aquí. Se crean desde Jugar.</Sutil>
      </View>
    );
  }

  const unico = torneos.length === 1 ? torneos[0].id : null;
  const id =
    unico ?? (elegido && torneos.some((t) => t.id === elegido) ? elegido : null);

  if (!id) {
    return (
      <>
        {salir && (
          <CabeceraTorneo nombre={TITULOS[que]} detalle="Elige un torneo" volver={salir} />
        )}
        <ScrollView
          contentContainerStyle={[
            estilos.contenido,
            // Con cabecera, el hueco de arriba ya lo pone ella.
            { paddingTop: salir ? espaciado.lg : insets.top + espaciado.lg },
          ]}
        >
          {!salir && <Texto style={estilos.rotulo}>Elige un torneo</Texto>}
          <Sutil>Para ver {que}.</Sutil>
          {torneos.map((torneo) => (
            <Pressable
              key={torneo.id}
              onPress={() => {
                setElegido(torneo.id);
                setDeLaLista(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Ver ${que} de ${torneo.nombre}`}
              style={[estilos.tarjeta, { borderColor: colorDeTorneo(torneo.id) }]}
            >
              <Emblema nombre={torneo.nombre} id={torneo.id} lado={40} />
              <Texto style={estilos.nombre} numberOfLines={1}>
                {torneo.nombre}
              </Texto>
              <Texto style={[estilos.ver, { color: colorDeTorneo(torneo.id) }]}>Ver ›</Texto>
            </Pressable>
          ))}
        </ScrollView>
      </>
    );
  }

  return <>{children(id, unico || !deLaLista ? undefined : () => setElegido(null))}</>;
}

const estilos = StyleSheet.create({
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaciado.md,
    padding: espaciado.lg,
  },
  titulo: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    textTransform: 'uppercase',
  },
  contenido: { padding: espaciado.lg, gap: espaciado.sm },
  rotulo: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    backgroundColor: colores.superficie,
    borderRadius: 16,
    borderWidth: 1,
    padding: espaciado.md,
  },
  nombre: {
    flex: 1,
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.medio,
  },
  ver: { fontFamily: fuentes.cuerpoFuerte, fontSize: escala.pequeno },
});
