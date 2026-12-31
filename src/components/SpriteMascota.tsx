import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import type { AccesoriosMascota } from '../game/accesorios';
import type { Edad } from '../game/edad';
import type { Especie, Hechura } from '../game/mascotas';
import { colocarTodos, LADO_HOJA, type Colocacion } from './accesoriosMascota';
import { claveColores, type ColoresMascota } from '../game/colores';
import { pideColores, precargarPoses, useHoja } from './hojaPintada';
import { VARIANTE, type EstadoSprite, type Variante } from './hojasMascota';
import { IMAGENES_ACCESORIOS } from './imagenesAccesorios';
import { precargarHojas } from './precargaHojas';
import { escalon, FOTOGRAMAS } from './escalon';
import { arrancarReloj, reloj } from './reloj';
import { DURACION, type Ritmo } from './ritmos';

/**
 * Un bicho animado, de una hoja de seis fotogramas.
 *
 * El truco es el mismo que el de `reloj.ts` y por el mismo motivo: en el parque
 * puede haber quince mascotas a la vez, y quince animaciones independientes
 * —cada una despertando al hilo de JavaScript sesenta veces por segundo— se
 * notan. Aquí hay **tres relojes para toda la app**, uno por ritmo, y cada
 * bicho interpola del suyo con su propio desfase. Da igual cuántos haya.
 *
 * Lo que se mueve es un `translateX`: la hoja entera, de seis veces el ancho,
 * resbala dentro de una ventana que la recorta. Eso lo entiende el driver
 * nativo, así que el paso de fotograma no pasa por JavaScript.
 *
 * La interpolación es una escalera, no una rampa: cada fotograma se queda
 * quieto su sexto de vuelta y luego salta. Una rampa enseñaría los sprites a
 * medio camino, con dos poses partidas por la mitad en la misma ventana.
 */

export { DURACION, type Ritmo };

const relojes: Record<Ritmo, Animated.Value> = {
  lento: new Animated.Value(0),
  pausado: new Animated.Value(0),
  normal: new Animated.Value(0),
  andar: new Animated.Value(0),
  andarPesado: new Animated.Value(0),
  andarLigero: new Animated.Value(0),
  andarLento: new Animated.Value(0),
  correr: new Animated.Value(0),
  correrPesado: new Animated.Value(0),
  correrLigero: new Animated.Value(0),
};

const RITMOS = Object.keys(relojes) as Ritmo[];

let arrancados = false;

export function arrancarRelojesMascota() {
  if (arrancados) return;
  arrancados = true;
  for (const ritmo of RITMOS) {
    Animated.loop(
      Animated.timing(relojes[ritmo], {
        toValue: 1,
        duration: DURACION[ritmo],
        easing: Easing.linear,
        // En web el driver nativo no llega al DOM y se quedaría quieto.
        useNativeDriver: Platform.OS !== 'web',
      })
    ).start();
  }
}

/**
 * Las anclas de los relojes. Van una vez, arriba del todo, y no se ven.
 *
 * `Animated` da por muerto un valor en cuanto se queda sin quien lo use:
 * `__removeChild` ve que ya no le quedan hijos, llama a `__detach` y eso hace
 * un `stopAnimation` del que no se vuelve. El reloj de correr sólo tiene
 * clientes mientras alguien corre, y el de dormir mientras alguien duerme, así
 * que a los pocos segundos de abrir el parque estaban los dos parados: el
 * siguiente bicho que echaba a correr se encontraba el reloj muerto y cruzaba
 * el parque clavado en el fotograma en el que se quedó.
 *
 * Estas vistas no se desmontan nunca, así que ningún reloj se queda sin hijos
 * y ninguno se detiene. Miden cero y no pintan nada.
 */
export function AnclaRelojes() {
  arrancarRelojesMascota();
  arrancarReloj();
  return (
    <>
      {RITMOS.map((ritmo) => (
        <Animated.View
          key={ritmo}
          pointerEvents="none"
          style={[styles.ancla, { transform: [{ translateX: relojes[ritmo] }] }]}
        />
      ))}
      {/*
        El reloj de todo lo demás —el contoneo al andar, las moscas, los
        avatares, el holográfico de los míticos— se moría por lo mismo en
        cuanto no se veía ninguno en pantalla.
      */}
      <Animated.View
        pointerEvents="none"
        style={[styles.ancla, { transform: [{ translateX: reloj }] }]}
      />
    </>
  );
}

/** La de la tira: cada fotograma, un lado más a la izquierda. */
function escalera(lado: number) {
  return escalon(Array.from({ length: FOTOGRAMAS }, (_, i) => -i * lado));
}

/**
 * Las poses que cuentan algo de principio a fin: se tumba, se despereza, coge
 * impulso y salta. Con el reloj de todos empezaban por donde pillara, y se la
 * veía echarse, ponerse de pie y volver a echarse. Llevan uno propio, que
 * arranca cuando su hoja sale en pantalla.
 *
 * `una` se queda en el último fotograma, que es con el que empieza lo que
 * viene después; `bucle` vuelve a empezar.
 */
const CON_PRINCIPIO: Partial<Record<EstadoSprite, 'una' | 'bucle'>> = {
  sleep: 'una',
  wake: 'una',
  jump: 'bucle',
  celebrate: 'bucle',
  surprised: 'bucle',
  stretch: 'una',
  call: 'bucle',
  trip: 'una',
  feliz: 'bucle',
  juntas: 'bucle',
  baile: 'bucle',
  mimo_cabeza: 'bucle',
  mimo_barriga: 'bucle',
  mimo_pies: 'bucle',
  triste_cabeza: 'bucle',
  triste_barriga: 'bucle',
  triste_pies: 'bucle',
  espera: 'bucle',
  suspiro: 'bucle',
  rincon: 'bucle',
};

const A_LA_DERECHA: Partial<Record<EstadoSprite, EstadoSprite>> = {
  walk_left: 'walk_right',
  run_left: 'run_right',
};

/** Por dónde va la vuelta, de 0 a 1: del reloj de todos o del suyo. */
type Fase = Pick<Animated.Value, 'interpolate'>;

type Props = {
  especie: Especie;
  estado: EstadoSprite;
  /** Lado de la ventana, en puntos. El sprite es cuadrado. */
  lado: number;
  ritmo?: Ritmo;
  /** De 0 a 1: dónde empieza su vuelta, para que no vayan todos a la vez. */
  desfase?: number;
  /** Para mirar a la izquierda sin otra hoja. */
  espejo?: boolean;
  /** Cómo está de carnes: elige el juego de hojas, flaco, obeso… */
  hechura?: Hechura;
  /** Elige entre los dibujos de cachorra, joven, adulta y vieja. */
  edad?: Edad;
  /** Lo que crece comiendo. */
  escala?: number;
  /** Se queda en el primer fotograma. Para fichas y listas. */
  quieta?: boolean;
  /** Opacidad del bicho, y de lo que lleve encima. */
  opacidad?: number;
  /** Lo que lleva puesto: gafas, gorro… Ver `accesoriosMascota.ts`. */
  accesorios?: AccesoriosMascota;
  /** Sus colores. Sin ellos, los de siempre. Ver `hojaPintada.ts`. */
  colores?: ColoresMascota | null;
};

export function SpriteMascota({
  especie,
  estado: pedido,
  lado,
  ritmo = 'normal',
  desfase = 0,
  espejo: delReves = false,
  hechura = 'normal',
  edad = 'adulta',
  escala = 1,
  quieta = false,
  opacidad = 1,
  accesorios,
  colores,
}: Props) {
  arrancarRelojesMascota();

  // Fuera de la adulta, las que miran a la izquierda son las de la derecha.
  const girada = edad === 'adulta' ? undefined : A_LA_DERECHA[pedido];
  const estado = girada ?? pedido;
  const espejo = girada ? !delReves : delReves;

  const variante = VARIANTE[hechura];
  const pinta = pideColores(especie, colores);
  const claveDeColores = pinta ? claveColores(colores!) : '';
  useEffect(() => {
    precargarHojas(especie, hechura, edad);
    precargarPoses(especie, variante, edad, colores);
    // `claveDeColores` resume los colores.
  }, [especie, hechura, variante, edad, claveDeColores]);

  /*
    Doble búfer. Cambiar el `source` de una `<Image>` ya montada la deja en
    blanco hasta que la hoja nueva llega y se descodifica: en web, el `<div>`
    de react-native-web cambia su `background-image` al instante y no pinta
    nada mientras tanto. Así que la hoja nueva se monta aparte, invisible,
    encima de la que se ve, y sólo cuando avisa de que está lista pasa a ser
    la visible y la vieja se va. Hasta entonces se sigue viendo la anterior,
    con su ritmo: cambiar el ritmo antes que la hoja haría que la pose vieja
    diera un tirón al compás de la nueva.
  */
  /*
    Con colores, o si no es adulta, la hoja hay que prepararla antes (`useHoja`), y mientras
    tanto no hay hoja: se sigue viendo la anterior, como si aún cargara. Si es
    la primera, no se ve nada ese instante, que es mejor que verla un momento
    con los colores de otra.
  */
  const clave = `${especie}/${variante}/${edad}/${estado}/${claveDeColores}`;
  const hoja = useHoja(especie, variante, estado, edad, colores);
  const nueva = { clave, hoja, ritmo, espejo, especie, variante, edad, estado };
  const [vista, setVista] = useState<Capa>(() => nueva);
  const esperando = vista.clave !== clave || !vista.hoja;
  const pendiente: Capa | null = esperando && hoja ? nueva : null;
  const ritmoVisto = esperando && vista.hoja ? vista.ritmo : ritmo;
  // Lo mismo con el espejo: si se diera la vuelta antes de llegar la hoja, la
  // pose vieja miraría un instante hacia el otro lado.
  const espejoVisto = esperando && vista.hoja ? vista.espejo : espejo;

  // Al terminar de cargar coge el ritmo y el lado que haya entonces, no los de
  // cuando se pidió: pueden haber cambiado mientras tanto sin cambiar de hoja.
  const alDia = useRef({ ritmo, espejo });
  alDia.current = { ritmo, espejo };

  // Estable mientras no cambie la hoja pedida: react-native-web vuelve a
  // empezar la descarga cada vez que le cambian el `onLoad`.
  const alCargar = useCallback(
    () => setVista({ ...nueva, ...alDia.current }),
    // `nueva` cambia en cada pintado; lo que cuenta es la hoja pedida.
    [clave, hoja]
  );

  // Por dónde va la vuelta, de 0 a 1. El desfase corre el reloj y `modulo`
  // lo devuelve al tramo 0..1, que es lo que deja a cada bicho en un
  // fotograma distinto sin un reloj propio. La tira y los accesorios leen de
  // aquí, así que van al mismo paso sin ningún reloj más.
  const poseVista = esperando && vista.hoja ? vista.estado : estado;
  const modo = quieta ? undefined : CON_PRINCIPIO[poseVista];
  const suReloj = useMemo(() => (modo ? new Animated.Value(0) : null), [modo, poseVista]);
  useEffect(() => {
    if (!suReloj) return;
    const vuelta = Animated.timing(suReloj, {
      toValue: 1,
      duration: DURACION[ritmoVisto],
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    const animacion = modo === 'bucle' ? Animated.loop(vuelta) : vuelta;
    animacion.start();
    return () => animacion.stop();
  }, [suReloj, modo, ritmoVisto]);
  const fase = useMemo<Fase | null>(
    () =>
      quieta
        ? null
        : (suReloj ?? Animated.modulo(Animated.add(relojes[ritmoVisto], desfase), 1)),
    [suReloj, ritmoVisto, desfase, quieta]
  );
  // Las dos capas van dentro de la misma tira, así que la nueva entra en el
  // fotograma que toca según el reloj compartido, sin saltos.
  const x = useMemo(() => fase?.interpolate(escalera(lado)) ?? null, [fase, lado]);

  // Lo que lleva puesto va con la hoja que se ve, no con la que se espera:
  // si no, el gorro saltaría a la pose nueva antes que el bicho.
  const cabeza = accesorios?.cabeza ?? null;
  const ojos = accesorios?.ojos ?? null;
  const cuello = accesorios?.cuello ?? null;
  const espalda = accesorios?.espalda ?? null;
  const [detras, encima] = useMemo(() => {
    if (!cabeza && !ojos && !cuello && !espalda) return [[], []];
    const todo = colocarTodos(vista.especie, vista.variante, vista.estado, {
      cabeza,
      ojos,
      cuello,
      espalda,
    }, vista.edad);
    return [todo.filter((c) => c.detras), todo.filter((c) => !c.detras)];
  }, [vista.especie, vista.variante, vista.edad, vista.estado, cabeza, ojos, cuello, espalda]);

  const medidas = { width: lado * FOTOGRAMAS, height: lado };

  /*
    Dos cajas: la de fuera escala, da la vuelta y transparenta, y no recorta,
    para que el gorro pueda asomar por arriba; la de dentro recorta la tira a
    un fotograma. Los accesorios van entre las dos: heredan todo lo de fuera
    y no los recorta nada. Lo de la espalda va antes que el bicho, y así queda
    detrás; lo demás, después.
  */
  return (
    <View
      style={{
        width: lado,
        height: lado,
        opacity: opacidad,
        transform: [{ scale: escala }, { scaleX: espejoVisto ? -1 : 1 }],
      }}
      pointerEvents="none"
    >
      {detras.map((sitio) => (
        <CapaAccesorio key={sitio.id} sitio={sitio} unidad={lado / LADO_HOJA} fase={fase} />
      ))}
      <View style={[styles.ventana, { width: lado, height: lado }]}>
        <Animated.View
          style={{
            width: lado * FOTOGRAMAS,
            height: lado,
            transform: x ? [{ translateX: x }] : undefined,
          }}
        >
          {/*
          Con `key` por hoja: la capa que acaba de cargar es la misma instancia
          al pasar a visible, sólo le cambia la opacidad. Si se le cambiara el
          `source` a la de abajo volvería a quedarse en blanco.
        */}
          {vista.hoja && (
            <Image
              key={vista.clave}
              source={vista.hoja}
              style={[styles.hoja, medidas]}
              resizeMode="stretch"
              fadeDuration={0}
            />
          )}
          {pendiente && (
            <Image
              key={pendiente.clave}
              source={pendiente.hoja!}
              style={[styles.hoja, medidas, styles.oculta]}
              resizeMode="stretch"
              fadeDuration={0}
              onLoad={alCargar}
            />
          )}
        </Animated.View>
      </View>
      {encima.map((sitio) => (
        <CapaAccesorio key={sitio.id} sitio={sitio} unidad={lado / LADO_HOJA} fase={fase} />
      ))}
    </View>
  );
}

/**
 * Un accesorio encima del bicho (o detrás, el de la espalda).
 *
 * Se mueve con la misma escalera que la tira, leída de la misma `fase`: si la
 * cabeza baja en el tercer fotograma, el gorro baja en el tercer fotograma.
 * Donde no debe verse —tumbada, con la cara tapada— la escalera de opacidad
 * lo apaga. Quieta, se queda como en el primer fotograma.
 */
function CapaAccesorio({
  sitio,
  unidad,
  fase,
}: {
  sitio: Colocacion;
  unidad: number;
  fase: Fase | null;
}) {
  const fuentes = IMAGENES_ACCESORIOS[sitio.id];
  const fuente = (sitio.dibujo === 'perfil' ? fuentes.perfil : undefined) ?? fuentes.frente;
  const [x0, y0] = [sitio.x[0], sitio.y[0]];

  const animado = useMemo(() => {
    if (!fase) return null;
    const cambia = (valores: number[]) => valores.some((v) => v !== valores[0]);
    return {
      x: cambia(sitio.x) ? fase.interpolate(escalon(sitio.x.map((v) => (v - x0) * unidad))) : 0,
      y: cambia(sitio.y) ? fase.interpolate(escalon(sitio.y.map((v) => (v - y0) * unidad))) : 0,
      opacidad: sitio.visible.every(Boolean)
        ? 1
        : fase.interpolate(escalon(sitio.visible.map((v) => (v ? 1 : 0)))),
    };
  }, [fase, sitio, unidad, x0, y0]);

  return (
    <Animated.Image
      source={fuente}
      resizeMode="stretch"
      fadeDuration={0}
      style={[
        styles.accesorio,
        {
          left: x0 * unidad,
          top: y0 * unidad,
          width: sitio.ancho * unidad,
          height: sitio.alto * unidad,
          opacity: animado ? animado.opacidad : sitio.visible[0] ? 1 : 0,
          transform: [
            { translateX: animado?.x ?? 0 },
            { translateY: animado?.y ?? 0 },
            { rotate: `${sitio.giro}deg` },
            { scaleX: sitio.espejo ? -1 : 1 },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ancla: { position: 'absolute', width: 0, height: 0, opacity: 0 },
  ventana: { overflow: 'hidden' },
  // Pixel art: al escalar queremos cuadrados, no manchas difuminadas. En web
  // lo entiende el navegador; en el móvil se ignora y a este tamaño no se nota.
  // Las dos capas, una encima de otra: cambiar de visible a oculta es sólo
  // la opacidad, sin mover nada de sitio.
  hoja: {
    position: 'absolute',
    left: 0,
    top: 0,
    ...(Platform.select({
      web: { imageRendering: 'pixelated' } as object,
      default: {},
    }) as object),
  },
  oculta: { opacity: 0 },
  accesorio: {
    position: 'absolute',
    ...(Platform.select({
      web: { imageRendering: 'pixelated' } as object,
      default: {},
    }) as object),
  },
});

type Capa = {
  clave: string;
  /** Null mientras se pinta con sus colores. */
  hoja: ImageSourcePropType | null;
  ritmo: Ritmo;
  espejo: boolean;
  especie: Especie;
  variante: Variante;
  edad: Edad;
  estado: EstadoSprite;
};
