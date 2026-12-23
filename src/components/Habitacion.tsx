import { memo, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { CasaMascota, IdMueble } from '../game/casa';
import { ALTO_SALA, COLGADOS, disposicion, type Colocada } from './disposicionCasa';
import { escalon } from './escalon';
import { IMAGENES_CASA } from './imagenesCasa';
import { MEDIDAS_CASA, type PiezaCasa } from './medidasCasa';

/**
 * La habitación de una mascota, por capas: la pared, el adorno, la alfombra y
 * la cama; luego la mascota (`children`), y delante de ella el comedero y, si
 * está acostada, el borde de la cama.
 *
 * La usan su pantalla, la de quien viene de visita y el probador de la tienda,
 * así que lo que se ve antes de comprar es lo que hay después.
 */

const NATIVO = Platform.OS !== 'web';

/** Lo que tarda en dar la vuelta cada pieza que se mueve. */
const VUELTA_MS: Partial<Record<PiezaCasa, number>> = {
  adorno_bombilla: 5200,
  adorno_planta: 4200,
  adorno_lava: 5600,
  adorno_acuario: 5200,
  adorno_chimenea: 1300,
  adorno_vitrina: 3600,
  // Los de dos fotogramas: medio tictac, media llama, medio aleteo cada uno.
  adorno_reloj: 2000,
  adorno_vela: 1000,
  adorno_radio: 1200,
  adorno_cactus: 900,
  cuenco_marmol: 1300,
};

type Props = {
  casa: CasaMascota;
  /** Lo que ocupa en pantalla, en puntos. Si falta alto, se corta el techo. */
  ancho: number;
  alto: number;
  /** Puntos por unidad de la rejilla. */
  unidad: number;
  /** Lo grande que está la mascota: la cama va a su medida. */
  tam: number;
  enLaCama?: boolean;
  /** Tocar la cama. Sin esto, la cama no se toca. */
  alTocarCama?: () => void;
  etiquetaCama?: string;
  children?: ReactNode;
};

export function Habitacion({
  casa,
  ancho,
  alto,
  unidad,
  tam,
  enLaCama = false,
  alTocarCama,
  etiquetaCama,
  children,
}: Props) {
  const { fondo, adorno, alfombra, cama, cuenco } = casa;
  const sitio = useMemo(
    () => disposicion(ancho / unidad, tam, { cama, adorno }),
    [ancho, unidad, tam, cama, adorno]
  );
  // Se apoya abajo: lo que no quepa se corta por el techo.
  const techo = alto - ALTO_SALA * unidad;
  const deLaCama = cama && IMAGENES_CASA[cama].delante !== undefined && (
    <Mueble pieza={cama} sitio={sitio.cama} unidad={unidad} delante />
  );

  return (
    <View style={estilos.sala}>
      <View style={[estilos.capa, { top: techo }]} pointerEvents="none">
        <Mueble
          pieza={fondo ?? 'fondo_base'}
          sitio={sitio.fondo}
          unidad={unidad}
        />
        {adorno && (
          <Mueble pieza={adorno} sitio={sitio.adorno} unidad={unidad} sombra={COLGADOS[adorno] === undefined} />
        )}
        {alfombra && <Mueble pieza={alfombra} sitio={sitio.alfombra} unidad={unidad} />}
        {cama && <Mueble pieza={cama} sitio={sitio.cama} unidad={unidad} sombra />}
        {!enLaCama && deLaCama}
      </View>
      {cama && alTocarCama && (
        <Pressable
          onPress={alTocarCama}
          accessibilityRole="button"
          accessibilityLabel={etiquetaCama}
          style={[
            estilos.capa,
            {
              left: (sitio.cama.x - 38 * sitio.cama.escala) * unidad,
              top: techo + (sitio.cama.y - 38 * sitio.cama.escala) * unidad,
              width: 76 * sitio.cama.escala * unidad,
              height: 38 * sitio.cama.escala * unidad,
            },
          ]}
        />
      )}
      {children}
      <View style={[estilos.capa, { top: techo }]} pointerEvents="none">
        {enLaCama && deLaCama}
        {cuenco && <Mueble pieza={cuenco} sitio={sitio.cuenco} unidad={unidad} sombra />}
      </View>
    </View>
  );
}

const Mueble = memo(function Mueble({
  pieza,
  sitio,
  unidad,
  delante = false,
  sombra = false,
}: {
  pieza: PiezaCasa;
  sitio: Colocada;
  unidad: number;
  delante?: boolean;
  sombra?: boolean;
}) {
  const { ancho, alto } = MEDIDAS_CASA[pieza];
  const u = unidad * sitio.escala;
  return (
    <View
      style={[
        estilos.capa,
        { left: sitio.x * unidad - (ancho * u) / 2, top: sitio.y * unidad - alto * u },
      ]}
    >
      {sombra && (
        <View
          style={[
            estilos.sombra,
            { left: ancho * u * 0.04, width: ancho * u * 0.92, height: 7 * u, bottom: -3 * u },
          ]}
        />
      )}
      <DibujoMueble key={pieza} pieza={pieza} unidad={u} delante={delante} />
    </View>
  );
});

/** El dibujo de una pieza a esa escala. Con `quieta`, el primer fotograma. */
export function DibujoMueble({
  pieza,
  unidad,
  delante = false,
  quieta = false,
}: {
  pieza: PiezaCasa;
  unidad: number;
  delante?: boolean;
  quieta?: boolean;
}) {
  const { ancho, alto, cuadros } = MEDIDAS_CASA[pieza];
  const imagenes = IMAGENES_CASA[pieza];
  const caja = { width: ancho * unidad, height: alto * unidad };
  const tira = { width: caja.width * cuadros, height: caja.height };
  const dibujo = (
    <Image
      source={(delante ? imagenes.delante : undefined) ?? imagenes.detras}
      style={[tira, pixelado]}
      resizeMode="stretch"
      fadeDuration={0}
    />
  );
  if (cuadros === 1) return dibujo;
  return (
    <View style={[estilos.ventana, caja]}>
      {quieta ? dibujo : <Tira pieza={pieza} ancho={caja.width}>{dibujo}</Tira>}
    </View>
  );
}

/**
 * La tira que resbala un fotograma cada vez, como la de las mascotas. Con su
 * propio reloj y no el de todos: hay dos como mucho a la vez, cada una a su
 * paso, y así se para en cuanto deja de verse.
 */
function Tira({ pieza, ancho, children }: { pieza: PiezaCasa; ancho: number; children: ReactNode }) {
  const reloj = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const vueltas = Animated.loop(
      Animated.timing(reloj, {
        toValue: 1,
        duration: VUELTA_MS[pieza] ?? 3000,
        easing: Easing.linear,
        useNativeDriver: NATIVO,
      })
    );
    vueltas.start();
    return () => vueltas.stop();
  }, [reloj, pieza]);
  const x = useMemo(() => {
    const { cuadros } = MEDIDAS_CASA[pieza];
    return reloj.interpolate(escalon(Array.from({ length: cuadros }, (_, i) => -i * ancho)));
  }, [reloj, pieza, ancho]);
  return <Animated.View style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>;
}

/** Lo grande que hay que pintar un mueble para que quepa en esa caja, sin su aire. */
export function unidadPara(id: IdMueble, ancho: number, alto: number): number {
  const medida = MEDIDAS_CASA[id];
  return Math.min(ancho / medida.ancho, alto / (medida.alto - medida.aire));
}

const pixelado = Platform.select({
  web: { imageRendering: 'pixelated' } as object,
  default: {},
}) as object;

const estilos = StyleSheet.create({
  sala: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    // En web, `hidden` recorta pero se deja desplazar (ver `CasaMascota`).
    ...(Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : {}),
  },
  capa: { position: 'absolute', left: 0, top: 0 },
  ventana: { overflow: 'hidden' },
  sombra: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.28)' },
});
