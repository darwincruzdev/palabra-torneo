import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  type PanResponderInstance,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  ALIMENTOS,
  COMIDAS,
  costeDe,
  estaLlena,
  laCura,
  hechuraDe,
  MIMO_TOPE,
  RACHA_PELOTA,
  suciedad,
  type Accion,
  type Alimento,
  type Detalle,
  type Estado,
  type Mascota,
} from '../game/mascotas';
import {
  CORRER_HACIA,
  dentroDelSuelo,
  distancia,
  JADEO_MS,
  rumboHacia,
  TROPIEZA_CON_LA_PELOTA,
  velocidadTrasLaPelota,
  type Punto,
  type Suelo,
} from '../game/parque';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';
import { Texto } from './Texto';
import { edadDe } from '../game/edad';
import { llantoConstante } from '../game/llanto';
import { mimoApagado, poseDeMimo, zonaDe, type ZonaMimo } from '../game/mimos';
import { vueltas } from './ritmos';
import { bultoDe, manchasDe, MANCHAS } from './VistaMascota';
import { ManzanaEnvenenada } from './ManzanaEnvenenada';
import { VARIANTE, type EstadoSprite } from './hojasMascota';
import { LADO_HOJA } from './ladoHoja';
import { medidasDe } from './medidasEdad';
import { celebracion, golpe, negativa, roce } from './vibrar';

/**
 * Cuidar a tu mascota en el parque, con las manos.
 *
 * Antes esto eran tres botones en una pantalla aparte: pulsabas «Alimentar» y
 * una barra subía. Funcionaba y no significaba nada. Aquí le acercas la comida
 * y abre la boca, le frotas las manchas una a una, le tiras la pelota y sale
 * corriendo a por ella. Es el mismo número subiendo, pero cuesta un gesto.
 *
 * Todo lo que decide cuánto sube está en `game/mascotas.ts`. Aquí sólo se
 * recoge **cómo ha ido** —qué le diste, cuántas carreras hizo, cuánto rato la
 * estuviste mimando— y se manda de una pieza al acabar.
 *
 * **Se escribe en Firestore una vez por acción terminada**, nunca mientras
 * juegas. Una partida de pelota de seis carreras es una escritura, no seis, y
 * frotar una mancha no es ninguna.
 *
 * Los gestos van con `PanResponder` porque el proyecto no lleva
 * gesture-handler ni Reanimated, y meter dos librerías para esto no sale a
 * cuenta. La vibración sí es nativa, y en web se queda en nada.
 */

const NATIVO = Platform.OS !== 'web';

export type Herramienta = 'comida' | 'esponja' | 'pelota' | 'mano';

/**
 * El mando a distancia de tu mascota.
 *
 * Los minijuegos no pintan a la mascota ni saben dónde está: eso es del
 * parque. Lo que tienen es esto, lo justo para decirle qué cara poner y adónde
 * ir, y para contar lo que ha pasado cuando acaba.
 */
export type Mando = {
  mascota: Mascota;
  estado: Estado;
  comida: number;
  suelo: Suelo;
  /** El lado del sprite, en puntos, ya sin contar la profundidad. */
  lado: number;
  /** Dónde pisa ahora mismo, en coordenadas del escenario. */
  donde: () => Punto;
  /** Lo grande que se la ve donde está. */
  escala: () => number;
  /** Ponle esta cara durante este rato. */
  poner: (pose: EstadoSprite, ms: number) => void;
  /**
   * Mándala ahí. Devuelve lo que va a tardar.
   *
   * La velocidad entra desde fuera porque no es la misma paseando por el
   * parque que corriendo detrás de una pelota, y quien sabe a qué viene el
   * viaje es el minijuego.
   */
  mover: (destino: Punto, puntosPorSegundo: number) => number;
  /** El meneo de sacudirse el agua. */
  sacudir: () => void;
  /** Lo que queda de cada mancha, o null para volver a lo normal. */
  manchas: (vivas: number[] | null) => void;
  /** Guarda lo que ha pasado. Una sola vez, al terminar. */
  terminar: (accion: Accion, detalle?: Detalle) => void;
  /**
   * Si no hay de dónde sacar comida —visitas a la de otro sin tener mascota
   * propia, que es la que lleva la despensa—, por qué. La comida sale
   * bloqueada y al tocarla se dice esto.
   */
  sinDespensa?: string | null;
  /**
   * Si no se le puede hacer **nada**, por qué.
   *
   * Es el candado de toda la barra, no el de una herramienta: con tu mascota
   * muerta no se toca la de nadie, ni para darle de comer ni para tirarle la
   * pelota. A diferencia de `sinDespensa`, que sólo cierra la bandeja.
   */
  bloqueo?: string | null;
  /**
   * Si se le puede dar la manzana envenenada: sólo a la de otro.
   *
   * Sin esto la bandeja trae las tres comidas de siempre. Con esto trae una
   * cuarta ración que no alimenta.
   */
  puedeEnvenenar?: boolean;
  /**
   * Su comedero, si tiene uno en casa: adónde va a comer y dónde se le sirve.
   * En el parque no hay.
   */
  comedero?: { comer: Punto; servir: Punto } | null;
};

/* --------------------------------------------------------------- chispas */

type Chispa = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  texto?: string;
  color?: string;
  tam: number;
  vida: number;
};

/** Migas, burbujas, gotas y corazones: todo lo que sale volando y se apaga. */
function Particula({ chispa }: { chispa: Chispa }) {
  const paso = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(paso, {
      toValue: 1,
      duration: chispa.vida,
      easing: Easing.out(Easing.quad),
      useNativeDriver: NATIVO,
    }).start();
  }, [paso, chispa.vida]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: chispa.x,
        top: chispa.y,
        opacity: paso.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 0.85, 0] }),
        transform: [
          { translateX: paso.interpolate({ inputRange: [0, 1], outputRange: [0, chispa.dx] }) },
          { translateY: paso.interpolate({ inputRange: [0, 1], outputRange: [0, chispa.dy] }) },
        ],
      }}
    >
      {chispa.texto ? (
        <Texto style={{ fontSize: chispa.tam }}>{chispa.texto}</Texto>
      ) : (
        <View
          style={{
            width: chispa.tam,
            height: chispa.tam,
            borderRadius: chispa.tam / 2,
            backgroundColor: chispa.color ?? '#D8CBA6',
          }}
        />
      )}
    </Animated.View>
  );
}

let contadorChispas = 0;

/** Suelta chispas y se encarga de recogerlas sola. */
function useChispas() {
  const [chispas, setChispas] = useState<Chispa[]>([]);
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);

  const soltar = useCallback((nuevas: Omit<Chispa, 'id'>[]) => {
    const conId = nuevas.map((chispa) => ({ ...chispa, id: (contadorChispas += 1) }));
    setChispas((previas) => [...previas, ...conId]);
    const ids = new Set(conId.map((c) => c.id));
    setTimeout(() => {
      if (!vivo.current) return;
      setChispas((previas) => previas.filter((c) => !ids.has(c.id)));
    }, Math.max(...conId.map((c) => c.vida)) + 60);
  }, []);

  const pintura = (
    <>
      {chispas.map((chispa) => (
        <Particula key={chispa.id} chispa={chispa} />
      ))}
    </>
  );
  return { pintura, soltar };
}

/* ------------------------------------------------------------ geometría */

/** El morro, que es adonde hay que acercarle la comida. */
function laBoca(mando: Mando): Punto {
  const donde = mando.donde();
  const alto = mando.lado * mando.escala() * bultoDe(edadDe(mando.mascota, Date.now()))[1];
  return { x: donde.x, y: donde.y - alto * 0.52 };
}

/** La esquina de arriba a la izquierda del cuerpo, para situar las manchas. */
function elCuerpo(mando: Mando) {
  const donde = mando.donde();
  const lado = mando.lado * mando.escala();
  return { x: donde.x - lado / 2, y: donde.y - lado, lado };
}

/** Dónde tiene la barbilla, de 0 a 1 desde lo alto del sprite. */
function laBarbilla(mando: Mando): number {
  const { especie } = mando.mascota;
  const hechura = hechuraDe(mando.estado.peso, mando.estado.flaca);
  const quieta = medidasDe(especie, VARIANTE[hechura], edadDe(mando.mascota, Date.now())).poses.idle.f[0];
  return (quieta?.[5] ?? 88) / LADO_HOJA;
}

/* ------------------------------------------------- la barra de herramientas */

const HERRAMIENTAS: { cual: Herramienta; icono: string; nombre: string }[] = [
  { cual: 'comida', icono: '🍎', nombre: 'Darle de comer' },
  { cual: 'esponja', icono: '🧽', nombre: 'Bañarla' },
  { cual: 'pelota', icono: '🎾', nombre: 'Jugar a la pelota' },
  { cual: 'mano', icono: '✋', nombre: 'Mimarla' },
];

function BarraHerramientas({
  mando,
  elegida,
  elegir,
  cerrar,
  medidas,
}: {
  mando: Mando;
  elegida: Herramienta | null;
  elegir: (cual: Herramienta | null) => void;
  cerrar: () => void;
  medidas: { ancho: number; alto: number };
}) {
  const donde = mando.donde();
  const alto = mando.lado * mando.escala();
  const anchoBarra = 5 * 46;

  /*
    Flotando sobre la mascota, pero sin salirse del marco ni taparla: si está
    pegada al techo del escenario, la barra se pone debajo.
  */
  const arriba = donde.y - alto - 52;
  const cabeArriba = arriba > 4;
  const izquierda = Math.min(
    Math.max(4, donde.x - anchoBarra / 2),
    Math.max(4, medidas.ancho - anchoBarra - 4)
  );

  return (
    <View
      style={[
        estilos.barra,
        { left: izquierda, top: cabeArriba ? arriba : Math.min(donde.y + 12, medidas.alto - 50) },
      ]}
    >
      {HERRAMIENTAS.map((herramienta) => {
        // La bandeja se cierra sola sin despensa; con tu mascota muerta se
        // cierran las cuatro, pelota incluida.
        const cerrada = Boolean(
          mando.bloqueo || (herramienta.cual === 'comida' && mando.sinDespensa)
        );
        return (
          <Pressable
            key={herramienta.cual}
            onPress={() => elegir(elegida === herramienta.cual ? null : herramienta.cual)}
            accessibilityRole="button"
            accessibilityLabel={herramienta.nombre}
            accessibilityState={{ disabled: cerrada }}
            style={[
              estilos.util,
              elegida === herramienta.cual && estilos.utilElegida,
              cerrada && estilos.utilBloqueada,
            ]}
          >
            <Texto style={estilos.utilIcono}>{herramienta.icono}</Texto>
          </Pressable>
        );
      })}
      <Pressable
        onPress={cerrar}
        accessibilityRole="button"
        accessibilityLabel="Dejar de cuidarla"
        style={estilos.util}
      >
        <Texto style={estilos.utilIcono}>✕</Texto>
      </Pressable>
    </View>
  );
}

/* --------------------------------------------------------------- alimentar */

/** Lo cerca que hay que acercarle la comida para que abra la boca. */
const CERCA_DE_LA_BOCA = 58;

/** A qué paso va al comedero: con ganas, pero sin correr. */
const PASO_AL_COMEDERO = 90;

/** Lo que ocupa cada ración en la bandeja, y el hueco entre ellas. */
const LADO_RACION = 48;
const HUECO_RACION = 26;

/** Si ahí se la puede comer: cerca de la boca, o echada en su comedero. */
function alAlcance(mando: Mando, dedo: Punto): boolean {
  return (
    distancia(dedo, laBoca(mando)) < CERCA_DE_LA_BOCA ||
    Boolean(mando.comedero && distancia(dedo, mando.comedero.servir) < CERCA_DE_LA_BOCA)
  );
}

/**
 * Lo que se puede coger de la bandeja.
 *
 * Las tres comidas y, en la mascota de otro, la manzana envenenada. Va aquí y
 * no en `Alimento` porque no es un alimento: no llena, no engorda y no cuenta
 * para el día. Lo único que comparte con ellas es que se coge igual y se le
 * acerca igual a la boca, que es justo lo que la hace tan sucia.
 */
type Racion = Alimento | 'veneno';

/** Lo que cuesta cada ración de la bandeja. */
function costeDeRacion(cual: Racion): number {
  return cual === 'veneno'
    ? costeDe('envenenar')
    : costeDe('alimentar', { alimento: cual });
}

function Alimentar({
  mando,
  aviso,
  medidas,
}: {
  mando: Mando;
  aviso: (que: string) => void;
  medidas: { ancho: number; alto: number };
}) {
  const { pintura, soltar } = useChispas();
  const [arrastrando, setArrastrando] = useState<Racion | null>(null);
  const [dedo, setDedo] = useState<Punto>({ x: 0, y: 0 });
  /** Lo que hay echado en el comedero mientras se lo come. */
  const [servida, setServida] = useState<Racion | null>(null);
  const bocaAbierta = useRef(false);
  const agarrado = useRef<Racion | null>(null);
  const relojes = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => relojes.current.forEach(clearTimeout), []);

  /*
    La bandeja se coloca a mano en vez de con flexbox porque hay que saber
    dónde cae cada alimento: el contenedor se queda todos los toques para que
    las coordenadas del dedo sean siempre suyas, así que acertar con lo que
    coges es cuenta nuestra, no del motor de disposición.
  */
  const raciones: Racion[] = useMemo(
    () => (mando.puedeEnvenenar ? [...ALIMENTOS, 'veneno'] : [...ALIMENTOS]),
    [mando.puedeEnvenenar]
  );
  const bandeja = useMemo(() => {
    // Con cuatro raciones el hueco se estrecha, que si no la de los extremos
    // se sale del marco en un móvil estrecho.
    const hueco = raciones.length > 3 ? HUECO_RACION / 2 : HUECO_RACION;
    const total = raciones.length * LADO_RACION + (raciones.length - 1) * hueco;
    const x0 = Math.max(6, (medidas.ancho - total) / 2);
    return raciones.map((cual, i) => ({
      cual,
      x: x0 + i * (LADO_RACION + hueco),
      y: Math.max(6, medidas.alto - 10 - LADO_RACION),
    }));
  }, [medidas, raciones]);

  const comer = useCallback(
    (cual: Racion) => {
      const boca = laBoca(mando);

      /*
        La manzana envenenada se la come igual que cualquier otra cosa —ésa es
        la gracia— y lo que pasa después no se ve hasta dentro de un rato:
        mastica, y a los dos segundos pone cara de asco. Ni llena ni alegra,
        así que no hay que mirar si está llena: siempre le cabe.
      */
      if (cual === 'veneno') {
        mando.poner('eat', 1400);
        golpe();
        mando.terminar('envenenar');
        relojes.current.push(
          setTimeout(() => {
            mando.poner('sick', 2600);
            negativa();
          }, 1500)
        );
        aviso(`${mando.mascota.nombre} se ha comido la manzana envenenada`);
        soltar(
          Array.from({ length: 6 }, (_, i) => ({
            x: boca.x - 10 + i * 4,
            y: boca.y - 6,
            dx: -26 + i * 10,
            dy: -40 - Math.random() * 20,
            texto: i % 2 ? '☠️' : '💀',
            tam: 13,
            vida: 1200,
          }))
        );
        return;
      }

      // La manzana a una enferma es medicina: se la toma aunque esté llena.
      const cura = laCura(mando.estado, 'alimentar', { alimento: cual });

      if (estaLlena(mando.estado) && !cura) {
        // Ni come ni cuesta: se escribe nada y se dice por qué.
        mando.poner('angry', 1500);
        negativa();
        aviso(`A ${mando.mascota.nombre} no le cabe más`);
        soltar([
          { x: boca.x, y: boca.y, dx: 46, dy: 40, texto: COMIDAS[cual].emoji, tam: 18, vida: 650 },
        ]);
        return;
      }

      const masticar = () => {
        const aqui = laBoca(mando);
        mando.poner('eat', 1500);
        golpe();
        // Migas: lo que se le cae mientras mastica.
        soltar(
          Array.from({ length: 7 }, (_, i) => ({
            x: aqui.x - 6 + (i % 3) * 6,
            y: aqui.y + 4,
            dx: -22 + Math.random() * 44,
            dy: 26 + Math.random() * 24,
            tam: 3 + Math.random() * 2,
            color: '#C9A227',
            vida: 520 + Math.random() * 320,
          }))
        );
      };

      /*
        Con comedero, la ración cae en él y ella va a comérsela allí. Se
        guarda al soltarla y no al llegar: si cierras por el camino, ya ha
        contado.
      */
      const comedero = mando.comedero;
      let paseo = 0;
      if (comedero) {
        const aqui = mando.donde();
        if (distancia(aqui, comedero.comer) > 6) {
          paseo = mando.mover(comedero.comer, PASO_AL_COMEDERO);
          mando.poner(comedero.comer.x >= aqui.x ? 'walk_right' : 'walk_left', paseo + 60);
        }
        relojes.current.forEach(clearTimeout);
        setServida(cual);
        relojes.current = [
          setTimeout(masticar, paseo),
          setTimeout(() => setServida(null), paseo + 1300),
        ];
      } else {
        masticar();
      }
      mando.terminar('alimentar', { alimento: cual });
      if (cura) {
        // Que se note: celebra, y salen corazones y el bocadillo.
        relojes.current.push(setTimeout(() => mando.poner('celebrate', 1700), paseo + 1500));
        aviso(`¡${mando.mascota.nombre} se ha curado!`);
        soltar(
          Array.from({ length: 6 }, (_, i) => ({
            x: boca.x - 10 + i * 4,
            y: boca.y - 10,
            dx: -30 + i * 12,
            dy: -50 - Math.random() * 20,
            texto: i % 2 ? '💚' : '✨',
            tam: 14,
            vida: 1100,
          }))
        );
      }
    },
    [mando, aviso, soltar]
  );

  const responder: PanResponderInstance = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          // Hay que mirar a mano qué se ha cogido: el contenedor se queda los
          // toques para que las coordenadas sean siempre suyas.
          const cogido = bandeja.find(
            (sitio) =>
              Math.abs(locationX - (sitio.x + LADO_RACION / 2)) < LADO_RACION * 0.8 &&
              Math.abs(locationY - (sitio.y + LADO_RACION / 2)) < LADO_RACION * 0.9
          );
          if (!cogido) return;
          if (costeDeRacion(cogido.cual) > mando.comida) {
            negativa();
            aviso(
              cogido.cual === 'veneno'
                ? `La manzana envenenada cuesta ${costeDeRacion('veneno')} puntos`
                : 'No te queda comida para eso'
            );
            return;
          }
          agarrado.current = cogido.cual;
          setArrastrando(cogido.cual);
          setDedo({ x: locationX, y: locationY });
        },
        onPanResponderMove: (evt) => {
          if (!agarrado.current) return;
          const { locationX, locationY } = evt.nativeEvent;
          setDedo({ x: locationX, y: locationY });

          // Abre la boca al acercarte, y la cierra si te alejas.
          const cerca = alAlcance(mando, { x: locationX, y: locationY });
          if (cerca !== bocaAbierta.current) {
            bocaAbierta.current = cerca;
            if (cerca) {
              mando.poner('surprised', 2000);
              roce();
            } else {
              mando.poner('idle', 300);
            }
          }
        },
        onPanResponderRelease: (evt) => {
          const cual = agarrado.current;
          agarrado.current = null;
          setArrastrando(null);
          if (!cual) return;
          const { locationX, locationY } = evt.nativeEvent;
          bocaAbierta.current = false;
          if (alAlcance(mando, { x: locationX, y: locationY })) {
            comer(cual);
          } else {
            mando.poner('idle', 200);
          }
        },
        onPanResponderTerminate: () => {
          agarrado.current = null;
          setArrastrando(null);
        },
      }),
    [bandeja, mando, comer, aviso]
  );

  return (
    <View style={estilos.lienzo} pointerEvents="box-only" {...responder.panHandlers}>
      {bandeja.map((sitio) => {
        const coste = costeDeRacion(sitio.cual);
        const sinSaldo = coste > mando.comida;
        const veneno = sitio.cual === 'veneno';
        return (
          <View
            key={sitio.cual}
            pointerEvents="none"
            style={[
              estilos.racion,
              { left: sitio.x, top: sitio.y },
              veneno && estilos.racionVeneno,
              sinSaldo && estilos.racionVacia,
            ]}
          >
            {arrastrando === sitio.cual ? (
              <Texto style={estilos.racionIcono}> </Texto>
            ) : sitio.cual === 'veneno' ? (
              <ManzanaEnvenenada lado={26} />
            ) : (
              <Texto style={estilos.racionIcono}>{COMIDAS[sitio.cual].emoji}</Texto>
            )}
            <Texto style={[estilos.racionCoste, veneno && estilos.racionCosteVeneno]}>
              {coste}
            </Texto>
          </View>
        );
      })}

      {servida && mando.comedero && (
        <View
          style={[
            estilos.servida,
            { left: mando.comedero.servir.x - 13, top: mando.comedero.servir.y - 17 },
          ]}
        >
          {servida === 'veneno' ? (
            <ManzanaEnvenenada lado={26} />
          ) : (
            <Texto style={estilos.servidaIcono}>{COMIDAS[servida].emoji}</Texto>
          )}
        </View>
      )}

      {arrastrando && (
        <View style={[estilos.enElDedo, { left: dedo.x - 15, top: dedo.y - 18 }]}>
          {arrastrando === 'veneno' ? (
            <ManzanaEnvenenada lado={30} />
          ) : (
            <Texto style={estilos.enElDedoIcono}>{COMIDAS[arrastrando].emoji}</Texto>
          )}
        </View>
      )}
      {pintura}
    </View>
  );
}

/* ------------------------------------------------------------------ bañar */

/** Lo gorda que es la esponja al frotar. */
const RADIO_ESPONJA = 30;
/** Lo que se lleva por delante cada movimiento del dedo. */
const FROTE = 0.11;

function Banar({ mando, aviso }: { mando: Mando; aviso: (que: string) => void }) {
  const { pintura, soltar } = useChispas();
  /*
    Siempre hay al menos una mancha, aunque venga limpia: un baño sin nada que
    frotar no es un minijuego, es un botón con pasos de más. Si está impecable,
    es un enjuague de un frote y listo.
  */
  /*
    Las mismas que ya se le ven encima, ni una más ni una menos: la cuenta sale
    de `suciedad`, igual que en el resto de la app. Rehacerla aquí a mano
    costaba que al abrir la esponja desapareciera una mancha sola.
  */
  const cuantas = Math.max(1, Math.ceil(suciedad(mando.estado) * MANCHAS.length));
  const [vivas, setVivas] = useState<number[]>(() =>
    MANCHAS.map((_, i) => (i < cuantas ? 1 : 0))
  );
  const [esponja, setEsponja] = useState<Punto | null>(null);
  const acabado = useRef(false);
  const vivasRef = useRef(vivas);
  vivasRef.current = vivas;

  // El parque es quien pinta las manchas, así que se le van pasando.
  useEffect(() => {
    mando.manchas(vivas);
  }, [vivas, mando]);
  useEffect(() => () => mando.manchas(null), [mando]);

  const rematar = useCallback(() => {
    if (acabado.current) return;
    acabado.current = true;
    const cuerpo = elCuerpo(mando);
    mando.sacudir();
    mando.poner('happy', 1600);
    celebracion();
    // Las gotas que suelta al sacudirse.
    soltar(
      Array.from({ length: 12 }, () => ({
        x: cuerpo.x + Math.random() * cuerpo.lado,
        y: cuerpo.y + cuerpo.lado * 0.45,
        dx: -46 + Math.random() * 92,
        dy: 20 + Math.random() * 40,
        tam: 3 + Math.random() * 3,
        color: '#8FD3F4',
        vida: 620 + Math.random() * 260,
      }))
    );
    setTimeout(() => mando.manchas(null), 500);
    mando.terminar('banar');
  }, [mando, soltar]);

  const frotar = useCallback(
    (donde: Punto) => {
      if (acabado.current) return;
      const cuerpo = elCuerpo(mando);
      const suyas = manchasDe(edadDe(mando.mascota, Date.now()));
      let tocada = false;
      const siguientes = vivasRef.current.map((vida, i) => {
        if (vida <= 0) return 0;
        const mancha = suyas[i];
        const centro = {
          x: cuerpo.x + mancha.x * cuerpo.lado,
          y: cuerpo.y + mancha.y * cuerpo.lado,
        };
        if (distancia(donde, centro) > RADIO_ESPONJA) return vida;
        tocada = true;
        return Math.max(0, vida - FROTE);
      });

      if (tocada) {
        roce();
        if (Math.random() < 0.5) {
          soltar([
            {
              x: donde.x - 8,
              y: donde.y - 8,
              dx: -14 + Math.random() * 28,
              dy: -26 - Math.random() * 20,
              texto: '🫧',
              tam: 12 + Math.random() * 6,
              vida: 700,
            },
          ]);
        }
      }
      setVivas(siguientes);
      if (siguientes.every((vida) => vida <= 0)) rematar();
    },
    [mando, soltar, rematar]
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const p = { x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY };
          setEsponja(p);
          frotar(p);
        },
        onPanResponderMove: (evt) => {
          const p = { x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY };
          setEsponja(p);
          frotar(p);
        },
        onPanResponderRelease: () => setEsponja(null),
        onPanResponderTerminate: () => setEsponja(null),
      }),
    [frotar]
  );

  useEffect(() => {
    aviso(`Frota las manchas de ${mando.mascota.nombre}`);
  }, [aviso, mando.mascota.nombre]);

  return (
    <View style={estilos.lienzo} pointerEvents="box-only" {...responder.panHandlers}>
      {esponja && (
        <Texto style={[estilos.enElDedo, { left: esponja.x - 16, top: esponja.y - 18 }]}>🧽</Texto>
      )}
      {pintura}
    </View>
  );
}

/* ------------------------------------------------------------------ jugar */

type FasePelota = 'esperando' | 'volando' | 'yendo' | 'volviendo' | 'resoplando';

function Jugar({ mando, aviso }: { mando: Mando; aviso: (que: string) => void }) {
  const { pintura, soltar } = useChispas();
  const [fase, setFase] = useState<FasePelota>('esperando');
  const [pelota, setPelota] = useState<Punto | null>(null);
  const cobros = useRef(0);
  const desdeLaUltimaPausa = useRef(0);
  /** Abandonada, la primera pelota la mira caer y no va. Si insistes, sí. */
  const desganada = useRef(llantoConstante(mando.estado.felicidad));
  const base = useRef<Punto>(mando.donde());
  const relojes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const faseRef = useRef<FasePelota>('esperando');
  faseRef.current = fase;

  const hechura = hechuraDe(mando.estado.peso, mando.estado.flaca);

  const esperar = useCallback((ms: number, que: () => void) => {
    relojes.current.push(setTimeout(que, ms));
  }, []);

  // Al salir, se guarda de una vez todo lo que ha corrido.
  useEffect(
    () => () => {
      relojes.current.forEach(clearTimeout);
      if (cobros.current > 0) mando.terminar('jugar', { cobros: cobros.current });
    },
    [mando]
  );

  useEffect(() => {
    aviso('Desliza para lanzarle la pelota');
  }, [aviso]);

  /** Una carrera hasta un sitio. La cachorra, a veces, se cae por el camino. */
  const correrHasta = useCallback(
    (sitio: Punto, alLlegar: () => void) => {
      const edad = edadDe(mando.mascota, Date.now());
      const correr = (a: Punto, luego: () => void) => {
        const rumbo = rumboHacia(mando.donde(), a);
        const ms = mando.mover(a, velocidadTrasLaPelota(mando.mascota.especie, hechura, edad));
        mando.poner(CORRER_HACIA[rumbo], ms);
        esperar(ms, luego);
      };
      const desde = mando.donde();
      const seCae =
        edad === 'cachorra' &&
        distancia(desde, sitio) > 50 &&
        Math.random() < TROPIEZA_CON_LA_PELOTA;
      if (!seCae) return correr(sitio, alLlegar);
      const medio = { x: (desde.x + sitio.x) / 2, y: (desde.y + sitio.y) / 2 };
      correr(medio, () => {
        const ms = vueltas('trip', hechura, 1, edad);
        mando.poner('trip', ms);
        esperar(ms, () => correr(sitio, alLlegar));
      });
    },
    [mando, esperar, hechura]
  );

  const traerla = useCallback(
    (donde: Punto) => {
      // Va a por ella…
      setFase('yendo');
      correrHasta(donde, () => {
        golpe();
        setPelota(null);
        // …y la trae.
        setFase('volviendo');
        correrHasta(base.current, () => {
          cobros.current += 1;
          desdeLaUltimaPausa.current += 1;

          if (cobros.current % RACHA_PELOTA === 0) {
            mando.poner('celebrate', 1700);
            celebracion();
            soltar(
              Array.from({ length: 6 }, (_, i) => ({
                x: base.current.x - 18 + i * 7,
                y: base.current.y - mando.lado * mando.escala(),
                dx: -30 + Math.random() * 60,
                dy: -40 - Math.random() * 30,
                texto: '✨',
                tam: 13,
                vida: 900,
              }))
            );
            esperar(1700, () => setFase('esperando'));
            return;
          }

          /*
            A la gordita y a la vieja les dura poco el fuelle: cada dos carreras se sienta a
            resoplar antes de la siguiente. Es la misma pausa que se le ve en
            el parque cuando corre por su cuenta.
          */
          const sinFuelle =
            hechura === 'gordita' || edadDe(mando.mascota, Date.now()) === 'vieja';
          if (sinFuelle && desdeLaUltimaPausa.current >= 2) {
            desdeLaUltimaPausa.current = 0;
            mando.poner('idle', JADEO_MS);
            setFase('resoplando');
            soltar([
              {
                x: base.current.x + 16,
                y: base.current.y - mando.lado * mando.escala() * 0.7,
                dx: 24,
                dy: -16,
                texto: '💨',
                tam: 15,
                vida: 1100,
              },
            ]);
            esperar(JADEO_MS, () => setFase('esperando'));
            return;
          }

          mando.poner('happy', 600);
          setFase('esperando');
        });
      });
    },
    [mando, esperar, soltar, hechura, correrHasta]
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderRelease: (evt, gesto) => {
          if (faseRef.current !== 'esperando') return;
          const salida = {
            x: evt.nativeEvent.locationX,
            y: evt.nativeEvent.locationY,
          };
          // Donde cae depende de hacia dónde y con cuánta fuerza deslices.
          const caida = dentroDelSuelo(
            { x: salida.x + gesto.vx * 110, y: salida.y + gesto.vy * 70 },
            mando.suelo
          );
          setPelota(caida);
          setFase('volando');
          roce();
          if (desganada.current) {
            desganada.current = false;
            esperar(420, () => {
              const ms = vueltas('suspiro', hechura, 1, edadDe(mando.mascota, Date.now()));
              mando.poner('suspiro', ms);
              aviso(`${mando.mascota.nombre} no tiene ganas. Insiste`);
              esperar(ms, () => {
                setPelota(null);
                setFase('esperando');
              });
            });
            return;
          }
          // La vieja la ve caer y se lo piensa.
          const vieja = edadDe(mando.mascota, Date.now()) === 'vieja';
          esperar(vieja ? 1100 : 420, () => traerla(caida));
        },
      }),
    [mando, esperar, traerla, hechura, aviso]
  );

  return (
    <View style={estilos.lienzo} pointerEvents="box-only" {...responder.panHandlers}>
      {pelota && (
        <Texto style={[estilos.pelota, { left: pelota.x - 10, top: pelota.y - 20 }]}>🎾</Texto>
      )}
      {pintura}
      <View style={estilos.marcador} pointerEvents="none">
        <Texto style={estilos.marcadorTexto}>
          {cobros.current === 0 ? '—' : `${cobros.current} ${cobros.current === 1 ? 'carrera' : 'carreras'}`}
        </Texto>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ mimar */

function Mimar({ mando, aviso }: { mando: Mando; aviso: (que: string) => void }) {
  const { pintura, soltar } = useChispas();
  const segundos = useRef(0);
  const ultimo = useRef(0);
  const ultimoRoce = useRef(0);
  const zona = useRef<ZonaMimo | null>(null);
  const harta = useRef(false);

  useEffect(() => {
    aviso(`Pasa el dedo por ${mando.mascota.nombre}`);
  }, [aviso, mando.mascota.nombre]);

  useEffect(
    () => () => {
      if (segundos.current > 0) mando.terminar('acariciar', { mimo: segundos.current });
    },
    [mando]
  );

  const acariciar = useCallback(
    (donde: Punto) => {
      if (harta.current) return;
      const cuerpo = elCuerpo(mando);
      const encima =
        donde.x > cuerpo.x - 14 &&
        donde.x < cuerpo.x + cuerpo.lado + 14 &&
        donde.y > cuerpo.y - 10 &&
        donde.y < cuerpo.y + cuerpo.lado + 16;
      if (!encima) return;

      const ahora = Date.now();
      if (ultimo.current) {
        segundos.current += Math.min(0.25, (ahora - ultimo.current) / 1000);
      }
      ultimo.current = ahora;

      // Cada zona, con su reacción: dura una vuelta entera desde el último roce.
      const apagada = mimoApagado(mando.estado);
      zona.current = zonaDe((donde.y - cuerpo.y) / cuerpo.lado, laBarbilla(mando), zona.current);
      const pose = poseDeMimo(zona.current, apagada);
      const hechura = hechuraDe(mando.estado.peso, mando.estado.flaca);
      mando.poner(pose, vueltas(pose, hechura, 1, edadDe(mando.mascota, Date.now())));
      if (ahora - ultimoRoce.current > (apagada ? 1500 : 320)) {
        ultimoRoce.current = ahora;
        roce();
        soltar([
          {
            x: donde.x - 8,
            y: donde.y - 14,
            dx: -12 + Math.random() * 24,
            dy: -34 - Math.random() * 18,
            texto: '❤️',
            tam: apagada ? 8 : 11 + Math.random() * 5,
            vida: 820,
          },
        ]);
      }

      /*
        Pasado el tope se cansa y se aparta. No es un castigo: es lo que hace
        que mimarla sea un gesto y no un botón que se mantiene pulsado.
      */
      if (segundos.current > MIMO_TOPE) {
        harta.current = true;
        negativa();
        aviso(`Ya está bien, dice ${mando.mascota.nombre}`);
        mando.poner('angry', 1400);
        const donde2 = mando.donde();
        const huida = dentroDelSuelo(
          { x: donde2.x + (donde2.x > mando.suelo.x1 / 2 ? -46 : 46), y: donde2.y + 8 },
          mando.suelo
        );
        setTimeout(() => {
          mando.mover(huida, 26);
        }, 700);
      }
    },
    [mando, aviso, soltar]
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          ultimo.current = 0;
          zona.current = null;
          acariciar({ x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY });
        },
        onPanResponderMove: (evt) =>
          acariciar({ x: evt.nativeEvent.locationX, y: evt.nativeEvent.locationY }),
        onPanResponderRelease: () => {
          ultimo.current = 0;
        },
      }),
    [acariciar]
  );

  return (
    <View style={estilos.lienzo} pointerEvents="box-only" {...responder.panHandlers}>
      {pintura}
    </View>
  );
}

/* ----------------------------------------------------------------- el todo */

export function Cuidados({
  mando,
  medidas,
  cerrar,
}: {
  mando: Mando;
  medidas: { ancho: number; alto: number };
  cerrar: () => void;
}) {
  const [herramienta, setHerramienta] = useState<Herramienta | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Cada aviso dura lo que dura y se va solo: son recados, no errores.
  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(() => setAviso(null), 2600);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const decir = useCallback((que: string) => setAviso(que), []);

  const elegir = useCallback(
    (cual: Herramienta | null) => {
      if (cual !== null && mando.bloqueo) {
        negativa();
        decir(mando.bloqueo);
        return;
      }
      if (cual === 'comida' && mando.sinDespensa) {
        negativa();
        decir(mando.sinDespensa);
        return;
      }
      setHerramienta(cual);
    },
    [mando, decir]
  );

  return (
    <>
      {herramienta === 'comida' && (
        <Alimentar mando={mando} aviso={decir} medidas={medidas} />
      )}
      {herramienta === 'esponja' && <Banar mando={mando} aviso={decir} />}
      {herramienta === 'pelota' && <Jugar mando={mando} aviso={decir} />}
      {herramienta === 'mano' && <Mimar mando={mando} aviso={decir} />}

      {aviso && (
        <View style={estilos.aviso} pointerEvents="none">
          <Texto style={estilos.avisoTexto}>{aviso}</Texto>
        </View>
      )}

      <BarraHerramientas
        mando={mando}
        elegida={herramienta}
        elegir={elegir}
        cerrar={cerrar}
        medidas={medidas}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  lienzo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 400 },

  barra: {
    position: 'absolute',
    zIndex: 500,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radio.pastilla,
    backgroundColor: 'rgba(10,13,18,0.9)',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  util: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.elevado,
  },
  utilElegida: { backgroundColor: colores.acento },
  utilBloqueada: { opacity: 0.35 },
  utilIcono: { fontSize: 18 },

  racion: {
    position: 'absolute',
    width: LADO_RACION,
    height: LADO_RACION,
    borderRadius: LADO_RACION / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,13,18,0.85)',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  /* La que no es comida va con su borde verde: no se coge sin querer. */
  racionVeneno: { borderColor: '#7FB23F' },
  racionVacia: { opacity: 0.35 },
  racionIcono: { fontSize: 20 },
  racionCoste: {
    fontSize: escala.micro,
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpoFuerte,
  },
  racionCosteVeneno: { color: '#A8D66A' },

  enElDedo: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  enElDedoIcono: { fontSize: 30 },
  servida: { position: 'absolute', width: 30, alignItems: 'center' },
  servidaIcono: { fontSize: 22, textAlign: 'center' },
  pelota: { position: 'absolute', fontSize: 20 },

  marcador: { position: 'absolute', top: 8, right: 10 },
  marcadorTexto: {
    fontSize: escala.micro,
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    backgroundColor: 'rgba(10,13,18,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radio.pastilla,
  },

  aviso: {
    position: 'absolute',
    top: 10,
    left: espaciado.md,
    right: espaciado.md,
    alignItems: 'center',
    zIndex: 600,
  },
  avisoTexto: {
    color: colores.texto,
    fontSize: escala.micro,
    fontFamily: fuentes.cuerpoFuerte,
    backgroundColor: 'rgba(10,13,18,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radio.pastilla,
    overflow: 'hidden',
  },
});
