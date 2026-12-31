import React, { useEffect, useRef, useState } from 'react';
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
  'la residencia': 'Residencia',
  'tu mascota': 'Mi mascota',
};

type Props = {
  /** Para las capturas: abre este torneo sin pasar por la lista. */
  forzarId?: string | null;
  /**
   * Que siga a la liga en la que estás.
   *
   * La tabla y las jornadas no lo hacen a propósito: mirar la clasificación
   * de otra liga mientras juegas la tuya es normal. Con la mascota no: "mi
   * mascota" es la de la liga en la que estoy, y sin esto el parque se
   * quedaba clavado en la liga que elegiste la última vez en esta pestaña,
   * que es justo lo que hacía parecer que la mascota de una liga salía en
   * otra.
   */
  seguirAlActivo?: boolean;
  que:
    | 'la tabla'
    | 'las jornadas'
    | 'los logros'
    | 'el parque'
    | 'la residencia'
    | 'tu mascota';
  /**
   * Salida del selector mismo, para cuando esto no es una pestaña sino una
   * pantalla apilada: sin ella no habría manera de volver.
   */
  salir?: () => void;
  /**
   * Lo de dentro.
   *
   * `cambiar` sólo llega cuando hay más de una liga, y es para las pantallas
   * que dejan saltar de una a otra sin salir —el parque—. Las demás no lo
   * usan y por eso es opcional.
   */
  children: (
    torneoId: string,
    volver?: () => void,
    cambiar?: (id: string) => void
  ) => React.ReactNode;
};

/**
 * Tabla y Jornadas empiezan eligiendo torneo.
 *
 * Con uno solo no hay nada que elegir: se abre directamente y sin flecha de
 * vuelta. Con varios, la flecha de la cabecera regresa a estas tarjetas.
 */
export function VistaTorneo({ forzarId, seguirAlActivo, que, salir, children }: Props) {
  const { torneos, activo } = useApp();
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

  /*
    Cuando te metes en otra liga, esto se va con ella.

    Se mira el cambio y no el valor: mientras sigas en la misma liga, la que
    hayas elegido aquí a mano se respeta —ver el parque de otra liga sin
    cambiarte a ella es una cosa que se hace—, pero en cuanto entras en otra,
    "mi mascota" pasa a ser la de esa otra. Sin esto, la pestaña se quedaba
    clavada para siempre en la primera liga que elegiste en ella, que es lo
    que hacía parecer que la mascota de una salía en la otra.
  */
  const activoId = activo.tipo === 'torneo' ? activo.id : null;
  /*
    Arranca vacía a propósito. La pestaña del parque se monta la primera vez
    que la abres, que suele ser *después* de haberte metido en una liga: si
    naciera ya igualada a la liga activa no vería ese cambio y te dejaría en
    el selector.
  */
  const ultimoActivo = useRef<string | null>(null);
  useEffect(() => {
    if (!seguirAlActivo || !activoId) return;
    if (activoId === ultimoActivo.current) return;
    ultimoActivo.current = activoId;
    setElegido(activoId);
  }, [seguirAlActivo, activoId]);

  if (torneos.length === 0) {
    return (
      <View style={[estilos.vacio, { paddingTop: insets.top }]}>
        <Texto style={estilos.titulo}>Sin torneos</Texto>
        <Sutil>Cuando estés en uno, aquí verás {que}. Se crean desde Jugar.</Sutil>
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

  /*
    Saltar de liga desde dentro no toca `ultimoActivo`: así sigue valiendo que
    meterte en otra liga en Jugar te traiga el parque de esa otra. Una cosa es
    asomarse y otra cambiarse.
  */
  const cambiar = torneos.length > 1 ? setElegido : undefined;

  return (
    <>{children(id, unico || !deLaLista ? undefined : () => setElegido(null), cambiar)}</>
  );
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
