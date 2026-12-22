import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Emblema } from '../components/Emblema';
import { Hoja } from '../components/Hoja';
import { Texto } from '../components/Texto';
import { Boton, Sutil } from '../components/ui';
import { DURACION, type Ritmo } from '../components/SpriteMascota';
import { VistaMascota } from '../components/VistaMascota';
import type { EstadoSprite } from '../components/hojasMascota';
import { precargarHojas } from '../components/precargaHojas';
import { Cuidados, type Mando } from '../components/Cuidados';
import { useApp } from '../estado/AppContext';
import { clasificacion } from '../game/clasificacion';
import { animoDelPuesto, nivelDeBrillo } from '../game/puesto';
import { colorDeTorneo } from '../game/emblema';
import { fechaJuego } from '../game/fecha';
import {
  estadoAhora,
  tallaDe,
  tamanoDe,
  hechuraDe,
  reluce,
  type Especie,
  type Estado,
  type Hechura,
  type Mascota,
} from '../game/mascotas';
import {
  burbujaDe,
  cabeOtraDormida,
  cercania,
  CORRIENDO,
  dadoDe,
  dentroDelSuelo,
  destinoLibre,
  CORRER_HACIA,
  direccionHacia,
  distancia,
  elegirPorPeso,
  emparejar,
  entre,
  escalaPorCercania,
  ESTILO,
  humorDe,
  PAUSA,
  pesosDe,
  QUIETA_MS,
  SIESTA_MS,
  altoDelSalto,
  descansoTrasAndar,
  jadeaTrasCorrer,
  leRugenLasTripas,
  meneoDe,
  rumboHacia,
  velocidadDe,
  type Accion,
  type Candidata,
  type Humor,
  type Interaccion,
  type Punto,
  type Rumbo,
  type Suelo,
} from '../game/parque';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  volver?: () => void;
  /**
   * Saltar al parque de otra liga sin salir de aquí.
   *
   * Sólo llega cuando hay más de una: con una sola no hay nada que elegir y
   * la cabecera no enseña la flecha.
   */
  cambiarDeLiga?: (id: string) => void;
  irAMiMascota: () => void;
  /** La pantalla de la de otro, para cuidarla de visita. */
  irAMascotaDe: (duenyo: string) => void;
};

/**
 * El parque: todas las mascotas de la liga, cada una a lo suyo.
 *
 * Quién decide qué vive en `game/parque.ts`. Aquí sólo se obedece y se pinta.
 *
 * El reparto del trabajo es lo que permite que esto aguante con quince bichos.
 * Hay **un solo latido, ocho veces por segundo**, que piensa; entre latido y
 * latido no se toca nada. Andar es un `Animated.timing` recto con driver
 * nativo, y el tamaño sale interpolado de la propia Y, así que ni el
 * movimiento ni la profundidad pasan por JavaScript.
 *
 * Dónde está cada una en un instante dado **se calcula, no se consulta**: los
 * tramos son rectos y se sabe cuándo empiezan y cuándo acaban, así que la
 * posición sale de una regla de tres. Por eso se puede saber quién se cruza
 * con quién sin leer un solo valor animado, que es lo que haría falta si el
 * movimiento no fuera recto.
 *
 * Y React sólo repinta cuando cambia algo que se ve: una pose, un bocadillo o
 * el orden de delante a atrás. Moverse no repinta nada.
 *
 * Nada de lo que pasa aquí se guarda. El parque es decoración.
 */

const LADO = 64;
const TIC_MS = 125;
const NATIVO = Platform.OS !== 'web';
/** Lo cerca que pueden acabar dos sin parecer que están una encima de otra. */
const SEPARACION = 46;
/** Lo que dura un bocadillo en pantalla. */
const DURA_BURBUJA = 2800;

/* ---------------------------------------------------------------- el bicho */

type Fase = Accion | Interaccion | 'saludada' | 'cuidada';

type Vivo = {
  uid: string;
  mascota: Mascota;
  estado: Estado;
  humor: Humor;
  /** Cuánto brilla, de 0 a 3, por el puesto de su dueño en la tabla. */
  brillo: number;
  especie: Especie;
  hechura: Hechura;
  dado: () => number;
  /** Dónde arranca su vuelta de patas, para que no muevan todas a la vez. */
  desfase: number;

  /** El tramo recto que está recorriendo ahora mismo. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  t1: number;

  que: Fase;
  mira: 'izq' | 'der';
  /** Hacia dónde va el tramo: corriendo se la ve también de espaldas y de frente. */
  rumbo: Rumbo;
  /** Cuándo deja de hacer lo que hace, y cuándo vuelve a decidir. */
  finAccion: number;
  finPausa: number;
  /** Desde cuándo está echada: lo primero que se ve es cómo se tumba. */
  echadaDesde: number;
  pareja: string | null;
  /** Cuándo toca volver a apuntar, para perseguir o seguir. */
  reapunta: number;
  /** En el pilla-pilla, cuándo le toca a la otra perseguir. */
  cambioRoles: number;
  durmiendo: boolean;
  /**
   * La cara que le manda poner quien la está cuidando.
   *
   * Mientras dura, manda sobre todo lo demás. Es por donde los minijuegos
   * hacen que abra la boca, mastique o salga corriendo a por la pelota sin
   * tener que saber nada de cómo decide el parque.
   */
  poseFija: EstadoSprite | null;
  poseFijaHasta: number;
  burbuja: string | null;
  /**
   * Hasta cuándo se le ve el bocadillo.
   *
   * Sin esto, una siesta de un minuto deja un 💤 clavado ese minuto entero, y
   * con cuatro durmiendo el parque se llena de globos. Un bocadillo es un
   * pensamiento suelto, no una etiqueta.
   */
  burbujaHasta: number;

  ax: Animated.Value;
  ay: Animated.Value;
  salto: Animated.Value;
  /** El meneo de las tripas cuando rugen. */
  temblor: Animated.Value;
  animacion: Animated.CompositeAnimation | null;
};

/** Dónde está en este instante. Sale de la cuenta, no del valor animado. */
function posicionDe(v: Vivo, ahora: number): Punto {
  if (v.t1 <= v.t0 || ahora >= v.t1) return { x: v.x1, y: v.y1 };
  if (ahora <= v.t0) return { x: v.x0, y: v.y0 };
  const k = (ahora - v.t0) / (v.t1 - v.t0);
  return { x: v.x0 + (v.x1 - v.x0) * k, y: v.y0 + (v.y1 - v.y0) * k };
}

/** La manda a un sitio. Devuelve lo que va a tardar en llegar. */
function irA(v: Vivo, destino: Punto, velocidad: number, ahora: number): number {
  const desde = posicionDe(v, ahora);
  const ms = Math.max(140, (distancia(desde, destino) / velocidad) * 1000);

  v.x0 = desde.x;
  v.y0 = desde.y;
  v.x1 = destino.x;
  v.y1 = destino.y;
  v.t0 = ahora;
  v.t1 = ahora + ms;
  v.mira = direccionHacia(desde, destino, v.mira);
  v.rumbo = rumboHacia(desde, destino, v.rumbo);

  v.animacion?.stop();
  v.ax.setValue(desde.x);
  v.ay.setValue(desde.y);
  v.animacion = Animated.parallel([
    Animated.timing(v.ax, {
      toValue: destino.x,
      duration: ms,
      easing: Easing.linear,
      useNativeDriver: NATIVO,
    }),
    Animated.timing(v.ay, {
      toValue: destino.y,
      duration: ms,
      easing: Easing.linear,
      useNativeDriver: NATIVO,
    }),
  ]);
  v.animacion.start();
  return ms;
}

/** La deja donde esté, sin tramo pendiente. */
function plantar(v: Vivo, ahora: number) {
  const aqui = posicionDe(v, ahora);
  v.animacion?.stop();
  v.animacion = null;
  v.x0 = aqui.x;
  v.x1 = aqui.x;
  v.y0 = aqui.y;
  v.y1 = aqui.y;
  v.t0 = ahora;
  v.t1 = ahora;
  v.ax.setValue(aqui.x);
  v.ay.setValue(aqui.y);
}

/**
 * Un salto, al compás de su hoja: los dos primeros fotogramas coge impulso, los
 * dos siguientes está en el aire y luego cae. Devuelve lo que dura.
 */
function brincar(v: Vivo): number {
  v.salto.stopAnimation();
  // Una gordita despega poco del suelo, y eso se ve antes que cualquier barra.
  const alto = altoDelSalto(v.hechura);
  const dura = DURACION[ritmoDe('jump', v.hechura, false)];
  Animated.sequence([
    Animated.delay(dura / 3),
    Animated.timing(v.salto, {
      toValue: -alto,
      duration: dura / 6,
      easing: Easing.out(Easing.quad),
      useNativeDriver: NATIVO,
    }),
    Animated.timing(v.salto, {
      toValue: 0,
      duration: dura / 6,
      easing: Easing.in(Easing.quad),
      useNativeDriver: NATIVO,
    }),
  ]).start();
  return dura;
}

/** El sacudón de quitarse el agua de encima al salir del baño. */
function sacudirse(v: Vivo) {
  v.temblor.stopAnimation();
  Animated.sequence(
    [6, -6, 5, -5, 3, -3, 0].map((donde) =>
      Animated.timing(v.temblor, {
        toValue: donde,
        duration: 62,
        useNativeDriver: NATIVO,
      })
    )
  ).start();
}

/** El tembleque de cuando le suenan las tripas. */
function temblar(v: Vivo) {
  v.temblor.stopAnimation();
  Animated.sequence(
    [2, -2, 1.5, -1.5, 0].map((donde) =>
      Animated.timing(v.temblor, {
        toValue: donde,
        duration: 70,
        useNativeDriver: NATIVO,
      })
    )
  ).start();
}

function pausaDe(v: Vivo): number {
  const [corta, larga] = PAUSA[ESTILO[v.especie]];
  return entre(v.dado, corta, larga);
}

/* ------------------------------------------------------ qué sprite le toca */

/**
 * La cara que pone cuando no está haciendo nada en concreto.
 *
 * Radiante también está de pie normal: antes ponía `happy`, que bota, y una
 * mascota bien cuidada se pasaba el parque entero dando saltitos. Lo contenta
 * que está ya se ve en el brillo y en que celebra más a menudo.
 */
function poseParada(humor: Humor): EstadoSprite {
  if (humor === 'enferma') return 'sick';
  if (humor === 'hambrienta') return 'hungry';
  if (humor === 'triste') return 'sad';
  return 'idle';
}

function andando(v: Vivo, corriendo: boolean): EstadoSprite {
  if (corriendo) return CORRER_HACIA[v.rumbo];
  return v.mira === 'der' ? 'walk_right' : 'walk_left';
}

/** Lo que tarda en tumbarse, y en levantarse: su hoja entera y un respiro. */
const ECHARSE_MS = DURACION.lento + 100;

/**
 * La siesta tiene tres tiempos: se tumba, duerme y se despereza.
 *
 * Son tres hojas distintas y se nota usarlas: una mascota que aparece y
 * desaparece dormida de golpe parece un fallo de pintado, no un bicho.
 */
function poseDurmiendo(v: Vivo, ahora: number): EstadoSprite {
  if (v.finAccion - ahora < ECHARSE_MS) return 'wake';
  if (ahora - v.echadaDesde < ECHARSE_MS) return 'sleep';
  return 'sleeping';
}

function poseDe(v: Vivo, ahora: number): EstadoSprite {
  // Lo que mande quien la esté cuidando va por delante de todo.
  if (v.poseFija && ahora < v.poseFijaHasta) return v.poseFija;
  if (v.que === 'cuidada') return poseParada(v.humor);
  if (ahora >= v.finAccion) return poseParada(v.humor);

  // Lo que se hace al llegar a algún sitio: primero el camino, luego la cosa.
  const deCamino = ahora < v.t1;

  switch (v.que) {
    case 'deambular':
      return deCamino ? andando(v, false) : poseParada(v.humor);
    case 'seguir':
      return deCamino ? andando(v, false) : 'idle';
    case 'saludar':
      return deCamino ? andando(v, false) : 'surprised';
    case 'jugarJuntas':
      return deCamino ? andando(v, false) : 'play';
    case 'dormirJunto':
      return deCamino ? andando(v, false) : poseDurmiendo(v, ahora);
    case 'correr':
      return deCamino ? andando(v, true) : poseParada(v.humor);
    case 'pillar':
    case 'huir':
      return andando(v, true);
    case 'olisquear':
      return 'surprised';
    case 'saltar':
      return 'jump';
    case 'jugar':
      return 'play';
    case 'rascarse':
    case 'enfadarse':
      return 'angry';
    case 'celebrar':
      return 'celebrate';
    case 'siesta':
      return poseDurmiendo(v, ahora);
    case 'saludada':
      return v.durmiendo ? 'wake' : 'happy';
    case 'quieta':
    default:
      return poseParada(v.humor);
  }
}

/* ----------------------------------------------------------------- pintarlo */

type Pinta = { uid: string; pose: EstadoSprite; burbuja: string | null };


/** Cómo va de peso, para la ficha. En su peso no se dice nada. */
const CARNES: Record<Hechura, string | null> = {
  enclenque: 'En los huesos',
  flaca: 'Flaca',
  normal: null,
  gordita: 'Gordita',
};

function comoEsta(estado: Estado): string {
  if (estado.enferma) return 'Enferma';
  if (estado.hambre < 25) return 'Hambrienta';
  if (estado.limpieza < 25) return 'Sucia';
  if (estado.felicidad < 25) return 'Aburrida';
  if (estado.felicidad > 75 && estado.salud > 75) return 'Como unas castañuelas';
  return 'Tranquila';
}

type BichoProps = {
  vivo: Vivo;
  pose: EstadoSprite;
  burbuja: string | null;
  duenyo: string;
  esMia: boolean;
  lleveCorona: boolean;
  suelo: Suelo;
  orden: number;
  /** Lo que queda de cada mancha mientras la están bañando. */
  manchasVivas: number[] | null;
  onTocar: () => void;
};

/**
 * A qué velocidad pasa los fotogramas.
 *
 * Andar y correr tienen su propio reloj para que el ciclo de patas cuadre con
 * lo que se desplaza: a seis por segundo parecía que patinaba. Las gorditas
 * van por el suyo, más lento, que es parte de que se les note el peso.
 */
function ritmoDe(pose: EstadoSprite, hechura: Hechura, durmiendo: boolean): Ritmo {
  // A la enclenque le pesan las patas por lo contrario que a la gordita.
  const pesada = hechura === 'gordita' || hechura === 'enclenque';
  if (pose.startsWith('run')) return pesada ? 'correrPesado' : 'correr';
  if (pose.startsWith('walk')) return pesada ? 'andarPesado' : 'andar';
  if (durmiendo) return 'lento';
  // Fuera de su peso le falta fuelle hasta para respirar o poner caras.
  return hechura === 'normal' ? 'normal' : 'pausado';
}

/**
 * Una mascota en el escenario.
 *
 * Memorizada a conciencia: en un latido normal cambia la pose de una o dos, y
 * sin esto se repintarían las quince. Los valores animados no entran en la
 * comparación —son los mismos objetos siempre—, así que moverse no repinta.
 */
const Bicho = memo(function Bicho({
  vivo,
  pose,
  burbuja,
  duenyo,
  esMia,
  lleveCorona,
  suelo,
  orden,
  manchasVivas,
  onTocar,
}: BichoProps) {
  /**
   * El tamaño sale de la propia Y, interpolado.
   *
   * Es lo que hace que la profundidad no cueste nada: nadie calcula un tamaño
   * en cada fotograma, lo deduce el mismo valor que ya está moviendo al bicho.
   */
  /*
    Lo grande que se ha hecho a base de comer, con la profundidad encima. Van
    multiplicados y no sumados porque son dos cosas distintas: una es cuánto
    ha crecido el bicho y la otra cuánto se aleja, y las dos tienen que verse
    a la vez. Metido en el rango de la interpolación sigue sin costar nada:
    lo resuelve el driver nativo con el mismo valor que ya lo está moviendo.
  */
  const suyo = tamanoDe(vivo.mascota);
  const tam = vivo.ay.interpolate({
    inputRange: [suelo.y0, Math.max(suelo.y0 + 1, suelo.y1)],
    outputRange: [escalaPorCercania(0) * suyo, escalaPorCercania(1) * suyo],
    extrapolate: 'clamp',
  });

  /**
   * Al encoger, la caja encoge por su centro y los pies se levantan del suelo.
   * Esto los baja otra vez, para que pise donde dice que pisa. Vale para
   * cualquier tamaño: una cría pequeña pisa el suelo igual que una grandota.
   */
  const bajada = Animated.multiply(Animated.subtract(1, tam), LADO / 2);

  return (
    <Animated.View
      style={[
        estilos.bicho,
        {
          zIndex: orden,
          transform: [
            { translateX: vivo.ax },
            { translateY: Animated.add(vivo.ay, bajada) },
            { scale: tam },
          ],
        },
      ]}
    >
      <Pressable
        onPress={onTocar}
        accessibilityRole="button"
        accessibilityLabel={`${vivo.mascota.nombre}, ${esMia ? 'la tuya' : `de ${duenyo}`}`}
        style={estilos.toque}
      >
        <View style={estilos.sombra} />
        {esMia && <View style={estilos.marcaMia} />}

        <Animated.View
          style={{
            transform: [{ translateY: vivo.salto }, { translateX: vivo.temblor }],
          }}
        >
          {/*
            El cartel es de ella; de quién es lo dice su ficha.

            Si se está muriendo o ya se ha muerto, el cartel lo dice y se
            pinta aparte: es la única forma de que la liga entera se entere a
            tiempo de ir a rescatarla, y de que se sepa quién ha dejado morir
            a la suya.
          */}
          <Texto
            style={[
              estilos.etiqueta,
              vivo.estado.agonia && estilos.etiquetaAgonia,
              vivo.estado.muerta && estilos.etiquetaMuerta,
            ]}
            numberOfLines={1}
          >
            {vivo.estado.muerta
              ? `💀 ${vivo.mascota.nombre}`
              : vivo.estado.agonia
                ? `⚠️ ${vivo.mascota.nombre}`
                : lleveCorona
                  ? `👑 ${vivo.mascota.nombre}`
                  : vivo.mascota.nombre}
          </Texto>
          <VistaMascota
            mascota={vivo.mascota}
            estado={vivo.estado}
            lado={LADO}
            sprite={pose}
            ritmo={ritmoDe(pose, vivo.hechura, vivo.durmiendo)}
            desfase={vivo.desfase}
            conEtapa={false}
            brillo={vivo.brillo}
            meneo={
              pose.startsWith('walk') && !vivo.estado.muerta
                ? meneoDe(vivo.hechura)
                : 'ninguno'
            }
            manchasVivas={manchasVivas ?? undefined}
          />
          {burbuja && (
            <View style={estilos.burbuja}>
              <Texto style={estilos.burbujaTexto}>{burbuja}</Texto>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

/* ------------------------------------------------------------- la pantalla */

export function PantallaParque({
  torneoId,
  volver,
  cambiarDeLiga,
  irAMiMascota,
  irAMascotaDe,
}: Props) {
  const { torneos, mascotasDe, uid, jornadas, cuidarAjena, comidaDe, puestoDe, suerteDe } =
    useApp();
  const insets = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const bichos = mascotasDe(torneoId);
  const hoy = fechaJuego();
  const tengoMascota = Boolean(uid && bichos[uid]);

  // Las hojas de todas las que hay, antes de que les dé por cambiar de pose.
  const quienesHay = Object.values(bichos)
    .map((m) => `${m.especie}:${hechuraDe(estadoAhora(m, Date.now()).peso)}`)
    .sort()
    .join(',');
  useEffect(() => {
    for (const par of quienesHay.split(',').filter(Boolean)) {
      const [especie, hechura] = par.split(':') as [Especie, Hechura];
      precargarHojas(especie, hechura);
    }
  }, [quienesHay]);

  const [mirando, setMirando] = useState<string | null>(null);
  const [eligiendoLiga, setEligiendoLiga] = useState(false);
  const [medidas, setMedidas] = useState({ ancho: 0, alto: 0 });

  const alto = Math.max(280, ventana.height - insets.top - insets.bottom - 250);

  /**
   * El suelo pisable, en coordenadas del escenario.
   *
   * Arriba se deja el cielo, que es decoración. Por los lados y abajo va un
   * margen: el ancla de la mascota es donde pisa, no su esquina, así que sin
   * margen medio cuerpo asomaría por fuera del marco.
   */
  const suelo: Suelo = useMemo(
    () => ({
      x0: LADO * 0.72,
      x1: Math.max(LADO * 0.72 + 1, medidas.ancho - LADO * 0.72),
      y0: medidas.alto * 0.3,
      y1: Math.max(medidas.alto * 0.3 + 1, medidas.alto - 8),
    }),
    [medidas]
  );

  /** Quién lidera el mes y quiénes han quedado arriba hoy. */
  const { lider, destacados } = useMemo(() => {
    const dias = jornadas[torneoId] ?? [];
    const filas = torneo ? clasificacion(torneo, dias, { hasta: hoy }) : [];
    const deHoy = dias.find((d) => d.fecha === hoy);
    const jugados = Object.values(deHoy?.resultados ?? {}).filter((r) => r.acertada);
    const mejor = jugados.length ? Math.min(...jugados.map((r) => r.intentos)) : Infinity;
    return {
      lider: filas.length > 0 && filas[0].puntos > 0 ? filas[0].uid : null,
      destacados: new Set(jugados.filter((r) => r.intentos === mejor).map((r) => r.uid)),
    };
  }, [torneo, jornadas, torneoId, hoy]);

  /* -------------------------------------------------------------- el mundo */

  const mundo = useRef<Map<string, Vivo>>(new Map()).current;
  const dadoDelParque = useRef(dadoDe(`parque:${torneoId}`)).current;
  const latirRef = useRef<() => void>(() => {});
  /**
   * A quién estás cuidando: la tuya o la de otro, o null si a ninguna.
   *
   * La de otro se cuida igual que la tuya —de comer, la pelota, la esponja,
   * los mimos—; la diferencia es de quién sale la comida, y eso lo resuelve
   * `cuidarAjena`. Así se puede cebar a la de un rival o echarle una mano a la
   * que pasa hambre.
   */
  const [cuidandoA, setCuidandoA] = useState<string | null>(null);
  const cuidando = cuidandoA !== null;
  const [manchasVivas, setManchasVivas] = useState<number[] | null>(null);
  const [pintas, setPintas] = useState<Pinta[]>([]);
  const [orden, setOrden] = useState<string[]>([]);
  const firmaRef = useRef('');

  // Altas y bajas: el mundo sigue a las mascotas que haya, sin reiniciarse.
  useEffect(() => {
    if (medidas.ancho === 0) return;
    const ahora = Date.now();

    for (const [suUid, mascota] of Object.entries(bichos)) {
      // Cómo le va a su dueño en la tabla del mes: brilla, se ensucia antes o
      // anda alicaída. Ver `puesto.ts`.
      const zona = puestoDe(torneoId, suUid).zona;
      const estado = estadoAhora(mascota, ahora, suerteDe(torneoId, suUid));
      const humor = humorDe(estado, reluce(estado), animoDelPuesto(zona));
      const brillo = nivelDeBrillo(zona, reluce(estado));
      const existente = mundo.get(suUid);
      if (existente) {
        existente.mascota = mascota;
        existente.estado = estado;
        existente.humor = humor;
        existente.brillo = brillo;
        existente.hechura = hechuraDe(estado.peso);
        continue;
      }
      const dado = dadoDe(`${torneoId}:${suUid}`);
      const donde = dentroDelSuelo(
        { x: entre(dado, suelo.x0, suelo.x1), y: entre(dado, suelo.y0, suelo.y1) },
        suelo
      );
      mundo.set(suUid, {
        uid: suUid,
        mascota,
        estado,
        humor,
        brillo,
        especie: mascota.especie,
        hechura: hechuraDe(estado.peso),
        dado,
        desfase: dado(),
        x0: donde.x,
        y0: donde.y,
        x1: donde.x,
        y1: donde.y,
        t0: ahora,
        t1: ahora,
        que: 'quieta',
        mira: dado() > 0.5 ? 'der' : 'izq',
        rumbo: 'der',
        finAccion: ahora,
        // Cada una arranca cuando le toca: si todas deciden a la vez, se ve
        // el latido y el parque parece una coreografía.
        finPausa: ahora + entre(dado, 0, 2500),
        echadaDesde: 0,
        pareja: null,
        reapunta: 0,
        cambioRoles: Infinity,
        durmiendo: false,
        poseFija: null,
        poseFijaHasta: 0,
        burbuja: null,
        burbujaHasta: 0,
        ax: new Animated.Value(donde.x),
        ay: new Animated.Value(donde.y),
        salto: new Animated.Value(0),
        temblor: new Animated.Value(0),
        animacion: null,
      });
    }

    for (const suUid of [...mundo.keys()]) {
      if (!bichos[suUid]) {
        mundo.get(suUid)?.animacion?.stop();
        mundo.delete(suUid);
      }
    }
  }, [bichos, mundo, suelo, medidas.ancho, torneoId, puestoDe, suerteDe]);

  /** Deja lo que estuviera haciendo y suelta a su pareja. */
  const soltar = useCallback(
    (v: Vivo, ahora: number) => {
      if (v.pareja) {
        const otra = mundo.get(v.pareja);
        if (otra && otra.pareja === v.uid) {
          otra.pareja = null;
          // Dormida, se despereza; si no, se queda donde esté.
          const dormida = otra.durmiendo && ahora >= otra.echadaDesde;
          otra.finAccion = Math.min(otra.finAccion, dormida ? ahora + ECHARSE_MS : ahora);
          otra.finPausa = Math.max(ahora, otra.finAccion) + 300;
          if (!dormida) {
            otra.durmiendo = false;
            plantar(otra, ahora);
          }
        }
      }
      v.pareja = null;
    },
    [mundo]
  );

  /** Qué hace ahora una que acaba de quedarse libre. */
  const decidir = useCallback(
    (v: Vivo, ahora: number, dormidas: number, total: number, ocupados: Punto[]) => {
      soltar(v, ahora);
      v.durmiendo = false;

      const accion = elegirPorPeso(
        pesosDe({
          humor: v.humor,
          especie: v.especie,
          hechura: v.hechura,
          estado: v.estado,
          puedeDormir: cabeOtraDormida(dormidas, total),
          destacada: destacados.has(v.uid),
        }),
        v.dado()
      );
      v.que = accion;
      v.burbuja = burbujaDe(v.humor, accion, v.dado, v.hechura);
      v.burbujaHasta = ahora + DURA_BURBUJA;

      if (accion === 'deambular' || accion === 'correr') {
        const corriendo = accion === 'correr';
        const destino = destinoLibre(
          posicionDe(v, ahora),
          ESTILO[v.especie],
          suelo,
          ocupados,
          v.dado,
          SEPARACION
        );
        const ms = irA(
          v,
          destino,
          velocidadDe(v.especie, v.hechura) * (corriendo ? CORRIENDO : 1),
          ahora
        );
        // Una gordita, después de la carrera, se sienta a resoplar; y si el
        // paseo ha sido largo, la gordita y la enclenque se paran a coger
        // aire. Va dentro de la misma acción: mientras dura sigue siendo
        // "correr" o "deambular", pero ya ha llegado, así que se la pinta
        // parada.
        const jadeo = corriendo
          ? jadeaTrasCorrer(v.hechura)
          : descansoTrasAndar(v.hechura, ms);
        v.finAccion = ahora + ms + jadeo;
        if (jadeo > 0) {
          v.burbuja = '💨';
          v.burbujaHasta = v.finAccion;
        }
      } else if (accion === 'siesta') {
        plantar(v, ahora);
        v.echadaDesde = ahora;
        v.finAccion = ahora + entre(v.dado, SIESTA_MS.min, SIESTA_MS.max);
        v.durmiendo = true;
      } else if (accion === 'saltar') {
        plantar(v, ahora);
        v.finAccion = ahora + brincar(v);
      } else {
        // Quieta, olisquear, jugar, rascarse, celebrar: se queda y lo hace.
        // Estar quieta dura más: es el rato de pie sin hacer nada.
        plantar(v, ahora);
        const [desde, hasta] = accion === 'quieta' ? QUIETA_MS : [1200, 3200];
        v.finAccion = ahora + entre(v.dado, desde, hasta);

        // Y si está en los huesos y con el estómago vacío, le suenan.
        if (
          accion === 'quieta' &&
          leRugenLasTripas(v.hechura, v.estado.hambre, v.dado)
        ) {
          temblar(v);
          v.burbuja = 'grrr';
          v.burbujaHasta = ahora + 1600;
        }
      }

      v.finPausa = v.finAccion + pausaDe(v);
    },
    [soltar, suelo, destacados]
  );

  /** Las pone a hacer algo juntas. */
  const juntar = useCallback(
    (una: Vivo, otra: Vivo, que: Interaccion, ahora: number) => {
      // Quién dormía hay que mirarlo antes de tocar nada: lo primero que hace
      // esto es despertarlas a las dos.
      const dormiaUna = una.durmiendo;

      if (que === 'seguir') {
        // Seguir es cosa de una sola: la de delante ni se entera y sigue a lo
        // suyo. Si se la atara también, se quedaría plantada esperando, que es
        // lo contrario de lo que se quiere ver.
        una.pareja = otra.uid;
        una.que = 'seguir';
        una.durmiendo = false;
        una.burbuja = null;
        una.reapunta = 0;
        una.finAccion = ahora + entre(una.dado, 4500, 8000);
        una.finPausa = una.finAccion + pausaDe(una);
        return;
      }

      una.pareja = otra.uid;
      otra.pareja = una.uid;
      una.que = que;
      una.durmiendo = false;
      otra.durmiendo = false;
      una.burbuja = burbujaDe(una.humor, que, una.dado);
      otra.burbuja = una.burbuja;
      una.burbujaHasta = ahora + DURA_BURBUJA;
      otra.burbujaHasta = una.burbujaHasta;

      const aqui = posicionDe(una, ahora);
      const alli = posicionDe(otra, ahora);

      if (que === 'pillar') {
        otra.que = 'huir';
        una.reapunta = 0;
        otra.reapunta = 0;
        const dura = entre(una.dado, 5000, 8000);
        una.finAccion = ahora + dura;
        otra.finAccion = ahora + dura;
        // A mitad se cambian los papeles: la que huía pasa a perseguir, que
        // es lo que convierte una persecución en un pilla-pilla.
        una.cambioRoles = ahora + dura / 2;
        otra.cambioRoles = Infinity;
      } else if (que === 'enfadarse') {
        otra.que = 'enfadarse';
        plantar(una, ahora);
        plantar(otra, ahora);
        // Se miran mientras bufan, y al acabar cada una por su lado.
        una.mira = aqui.x < alli.x ? 'der' : 'izq';
        otra.mira = aqui.x < alli.x ? 'izq' : 'der';
        una.finAccion = ahora + 1500;
        otra.finAccion = ahora + 1500;
      } else if (que === 'dormirJunto') {
        // La dormida no se mueve: la otra se le echa al lado.
        const durmiente = dormiaUna ? una : otra;
        const visita = durmiente === una ? otra : una;
        const sitio = dentroDelSuelo(
          {
            x: posicionDe(durmiente, ahora).x + (visita.dado() > 0.5 ? 30 : -30),
            y: posicionDe(durmiente, ahora).y + 4,
          },
          suelo
        );
        plantar(durmiente, ahora);
        const ms = irA(visita, sitio, velocidadDe(visita.especie, visita.hechura), ahora);
        const dura = entre(una.dado, SIESTA_MS.min, SIESTA_MS.max);
        durmiente.que = 'dormirJunto';
        visita.que = 'dormirJunto';
        // La que ya dormía sigue durmiendo: sólo se tumba la que llega.
        visita.echadaDesde = ahora + ms;
        durmiente.finAccion = ahora + ms + dura;
        visita.finAccion = ahora + ms + dura;
        durmiente.durmiendo = true;
        visita.durmiendo = true;
      } else {
        // Saludar y jugar juntas: las dos se acercan de verdad y se encaran.
        otra.que = que;
        const medio = dentroDelSuelo(
          { x: (aqui.x + alli.x) / 2, y: (aqui.y + alli.y) / 2 },
          suelo
        );
        // Cada una por su lado: si se cruzaran, irían andando de espaldas.
        const lado = aqui.x <= alli.x ? 22 : -22;
        const msUna = irA(una, { x: medio.x - lado, y: medio.y }, velocidadDe(una.especie, una.hechura), ahora);
        const msOtra = irA(otra, { x: medio.x + lado, y: medio.y }, velocidadDe(otra.especie, otra.hechura), ahora);
        const dura = que === 'jugarJuntas' ? 3200 : 2400;
        una.finAccion = ahora + Math.max(msUna, msOtra) + dura;
        otra.finAccion = una.finAccion;
      }

      una.finPausa = una.finAccion + pausaDe(una);
      otra.finPausa = otra.finAccion + pausaDe(otra);
    },
    [suelo]
  );

  /* ------------------------------------------------------------- el latido */

  useEffect(() => {
    if (medidas.ancho === 0) return;

    const latir = () => {
      const ahora = Date.now();
      const todas = [...mundo.values()];
      if (todas.length === 0) return;

      const donde = new Map(todas.map((v) => [v.uid, posicionDe(v, ahora)]));

      // Se le ha acabado la persecución a media carrera: ahí se queda. Si no,
      // seguiría resbalando hasta el final del tramo sin mover las patas.
      for (const v of todas) {
        if (ahora >= v.finAccion && ahora < v.t1) plantar(v, ahora);
      }

      // Perseguir y seguir hay que reapuntarlo: el objetivo se mueve.
      for (const v of todas) {
        if (!v.pareja || ahora >= v.finAccion || ahora < v.reapunta) continue;
        const otra = mundo.get(v.pareja);
        if (!otra) continue;
        const yo = donde.get(v.uid)!;
        const suya = donde.get(otra.uid)!;

        if (v.que === 'pillar' && ahora >= v.cambioRoles) {
          v.que = 'huir';
          otra.que = 'pillar';
          v.cambioRoles = Infinity;
          otra.cambioRoles = Infinity;
          v.reapunta = 0;
          otra.reapunta = 0;
        }

        if (v.que === 'pillar') {
          irA(v, suya, velocidadDe(v.especie, v.hechura) * CORRIENDO, ahora);
          v.reapunta = ahora + 420;
        } else if (v.que === 'huir') {
          // Con la perseguidora encima no hay vector del que huir, así que
          // sale por donde sea; si no, se quedaría clavada esperando a que la
          // pillen.
          const dx = yo.x - suya.x;
          const dy = yo.y - suya.y;
          const largo = Math.hypot(dx, dy);
          const angulo = largo < 4 ? v.dado() * Math.PI * 2 : Math.atan2(dy, dx);
          irA(
            v,
            dentroDelSuelo(
              {
                x: yo.x + Math.cos(angulo) * 120,
                y: yo.y + Math.sin(angulo) * 60,
              },
              suelo
            ),
            velocidadDe(v.especie, v.hechura) * CORRIENDO,
            ahora
          );
          v.reapunta = ahora + 420;
        } else if (v.que === 'seguir' && distancia(yo, suya) > 38) {
          irA(
            v,
            dentroDelSuelo({ x: suya.x - 32, y: suya.y + 5 }, suelo),
            velocidadDe(v.especie, v.hechura),
            ahora
          );
          v.reapunta = ahora + 620;
        }
      }

      // Quien ha terminado, decide otra cosa.
      for (const v of todas) {
        if (v.que === 'cuidada' || ahora < v.finPausa) continue;
        const ocupados = todas
          .filter((otra) => otra.uid !== v.uid)
          .map((otra) => donde.get(otra.uid)!);
        decidir(v, ahora, todas.filter((o) => o.durmiendo).length, todas.length, ocupados);
        donde.set(v.uid, posicionDe(v, ahora));
      }

      // Y las que están libres y cerca, se encuentran.
      const libres: Candidata[] = todas
        .filter((v) => v.pareja === null && v.que !== 'saludada' && v.que !== 'cuidada')
        .map((v) => ({
          uid: v.uid,
          punto: donde.get(v.uid)!,
          humor: v.humor,
          durmiendo: v.durmiendo,
          // Ocupada si está metida en algo que no sea pasear o estar quieta.
          ocupada:
            ahora < v.finAccion &&
            v.que !== 'deambular' &&
            v.que !== 'quieta' &&
            // Desperezándose tampoco: si se le echara otra al lado, volvería a
            // caer dormida de golpe.
            (v.que !== 'siesta' || v.finAccion - ahora < ECHARSE_MS),
          especie: v.especie,
        }));

      const dormidas = todas.filter((v) => v.durmiendo).length;
      for (const pareja of emparejar(libres, dadoDelParque)) {
        const una = mundo.get(pareja.una);
        const otra = mundo.get(pareja.otra);
        if (!una || !otra) continue;
        if (pareja.que === 'dormirJunto' && !cabeOtraDormida(dormidas, todas.length)) {
          continue;
        }
        juntar(una, otra, pareja.que, ahora);
      }

      /*
        Lo único que se repinta: poses, bocadillos y quién va delante de quién.
        Se ordena por Y para que las de abajo tapen a las del fondo. Si nada de
        esto ha cambiado respecto al latido anterior, React no se entera de que
        ha pasado nada, que es lo normal la mayoría de los latidos.
      */
      const nuevoOrden = [...todas]
        .sort((a, b) => posicionDe(a, ahora).y - posicionDe(b, ahora).y)
        .map((v) => v.uid);
      const nuevasPintas: Pinta[] = todas.map((v) => ({
        uid: v.uid,
        pose: poseDe(v, ahora),
        burbuja: ahora < v.burbujaHasta ? v.burbuja : null,
      }));
      const firma = `${nuevoOrden.join(',')}|${nuevasPintas
        .map((p) => `${p.uid}:${p.pose}:${p.burbuja ?? ''}`)
        .join(',')}`;

      if (firma !== firmaRef.current) {
        firmaRef.current = firma;
        setPintas(nuevasPintas);
        setOrden(nuevoOrden);
      }
    };

    /*
      Los minijuegos necesitan que la cara cambie al instante —la boca se abre
      cuando le acercas la comida, no un octavo de segundo después—, así que se
      les deja un tirador para adelantar el latido en vez de esperarlo.
    */
    latirRef.current = latir;
    latir();
    const reloj = setInterval(latir, TIC_MS);
    return () => clearInterval(reloj);
  }, [medidas.ancho, mundo, decidir, juntar, suelo, dadoDelParque]);

  /**
   * Ponerse a cuidarla: se para donde está y se gira hacia ti.
   *
   * Mientras dura, el latido no decide por ella ni la empareja con nadie: deja
   * de ser una mascota del parque y pasa a ser la tuya, quieta y a tu
   * disposición. Las demás siguen a lo suyo, que es lo que hace que esto no
   * parezca una pantalla aparte.
   */
  const ponerseACuidarla = useCallback((suUid: string) => {
    const v = mundo.get(suUid);
    if (!v) return;
    const ahora = Date.now();
    soltar(v, ahora);
    plantar(v, ahora);
    v.que = 'cuidada';
    v.poseFija = 'surprised';
    v.poseFijaHasta = ahora + 800;
    v.burbuja = null;
    v.finAccion = Infinity;
    v.finPausa = Infinity;
    // Sólo a una a la vez: si ya cuidabas a otra, se la suelta.
    setCuidandoA((antes) => {
      const otra = antes && antes !== suUid ? mundo.get(antes) : null;
      if (otra) {
        plantar(otra, ahora);
        otra.que = 'quieta';
        otra.poseFija = null;
        otra.finAccion = ahora + 500;
        otra.finPausa = ahora + 700;
      }
      return suUid;
    });
    setManchasVivas(null);
    latirRef.current();
  }, [mundo, soltar]);

  const dejarDeCuidarla = useCallback(() => {
    const v = cuidandoA ? mundo.get(cuidandoA) : null;
    if (v) {
      const ahora = Date.now();
      plantar(v, ahora);
      v.que = 'quieta';
      v.poseFija = null;
      v.poseFijaHasta = 0;
      v.finAccion = ahora + 500;
      v.finPausa = ahora + 700;
    }
    setManchasVivas(null);
    setCuidandoA(null);
    latirRef.current();
  }, [cuidandoA, mundo]);

  /** Tocarla: la tuya se deja cuidar; las demás se saludan y enseñan su ficha. */
  const tocar = useCallback(
    (suUid: string) => {
      if (suUid === uid) {
        ponerseACuidarla(suUid);
        return;
      }
      // La que ya estás cuidando no se saluda: se sigue cuidando.
      if (suUid === cuidandoA) return;
      const v = mundo.get(suUid);
      if (v) {
        const ahora = Date.now();
        soltar(v, ahora);
        plantar(v, ahora);
        // `durmiendo` se deja puesto hasta que acabe el saludo: es lo que hace
        // que una dormida ponga cara de recién despertada y no de fiesta.
        v.que = 'saludada';
        v.burbuja = v.durmiendo ? '💤' : '❤️';
        v.burbujaHasta = ahora + DURA_BURBUJA;
        v.finAccion = ahora + (v.durmiendo ? ECHARSE_MS : 1600);
        v.finPausa = v.finAccion + 200;
      }
      setMirando(suUid);
    },
    [mundo, soltar, uid, cuidandoA, ponerseACuidarla]
  );

  /*
    El mando que se les da a los minijuegos.

    Tiene que ser **el mismo objeto** mientras dure la sesión de cuidados: los
    minijuegos guardan lo que ha pasado al desmontarse, y si el mando cambiara
    de identidad en cada repintado, una partida de pelota se guardaría a
    medias cada vez que baja una barra. Por eso lo de dentro se lee con
    captadores desde una referencia que sí se actualiza en cada vuelta.
  */
  const cuidarRef = useRef(cuidarAjena);
  cuidarRef.current = cuidarAjena;
  const alDia = useRef({ mascota: null as Mascota | null, comida: 0, suelo });
  alDia.current = {
    mascota: cuidandoA ? bichos[cuidandoA] ?? null : null,
    comida: comidaDe(torneoId),
    suelo,
  };

  const mando = useMemo<Mando | null>(() => {
    if (!cuidandoA) return null;
    const v = mundo.get(cuidandoA);
    if (!v) return null;
    return {
      get mascota() {
        return alDia.current.mascota as Mascota;
      },
      get estado() {
        const suya = alDia.current.mascota;
        return suya ? estadoAhora(suya, Date.now(), suerteDe(torneoId, v.uid)) : v.estado;
      },
      get comida() {
        return alDia.current.comida;
      },
      get suelo() {
        return alDia.current.suelo;
      },
      lado: LADO,
      donde: () => posicionDe(v, Date.now()),
      escala: () =>
        escalaPorCercania(cercania(posicionDe(v, Date.now()).y, alDia.current.suelo)),
      poner: (pose, ms) => {
        v.poseFija = pose;
        v.poseFijaHasta = Date.now() + ms;
        latirRef.current();
      },
      mover: (destino, puntosPorSegundo) =>
        irA(v, dentroDelSuelo(destino, alDia.current.suelo), puntosPorSegundo, Date.now()),
      sacudir: () => sacudirse(v),
      manchas: setManchasVivas,
      terminar: (accion, detalle) => {
        void cuidarRef.current(torneoId, cuidandoA, accion, detalle);
      },
    };
  }, [cuidandoA, mundo, torneoId]);

  const porUid = useMemo(() => new Map(pintas.map((p) => [p.uid, p])), [pintas]);
  const elegida = mirando ? bichos[mirando] : null;
  const nombreDe = useCallback(
    (suUid: string) =>
      suUid === uid ? 'Tú' : torneo?.perfiles?.[suUid]?.nombre ?? 'Alguien',
    [uid, torneo]
  );

  /*
    El cielo de noche es decoración y nada más. Las mascotas duermen cuando les
    apetece, no cuando lo diga el reloj: un parque que se apaga a una hora fija
    es un horario, no un sitio vivo.
  */
  const hora = new Date().getHours();
  const noche = hora >= 21 || hora < 7;

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
      <CabeceraTorneo
        nombre={torneo?.nombre ?? 'Parque'}
        torneoId={torneoId}
        detalle="El parque"
        volver={volver}
        onPress={cambiarDeLiga ? () => setEligiendoLiga(true) : undefined}
        color={colorDeTorneo(torneoId)}
        derecha={
          <Pressable
            onPress={irAMiMascota}
            accessibilityRole="button"
            accessibilityLabel="Mi mascota"
            style={estilos.atajo}
          >
            <Texto style={estilos.atajoTexto}>MI MASCOTA</Texto>
          </Pressable>
        }
      />

      <View
        style={[estilos.escenario, { height: alto }]}
        onLayout={(e) =>
          setMedidas({
            ancho: e.nativeEvent.layout.width,
            alto: e.nativeEvent.layout.height,
          })
        }
      >
        <View style={[estilos.cielo, noche && estilos.cieloNoche]} />
        <View style={estilos.hierba} />

        {medidas.ancho > 0 && orden.length === 0 && (
          <View style={estilos.vacio}>
            <Sutil>Aquí no hay todavía ninguna mascota. Adopta la tuya y ábrele la verja.</Sutil>
          </View>
        )}

        {orden.map((suUid, i) => {
          const vivo = mundo.get(suUid);
          const pinta = porUid.get(suUid);
          if (!vivo || !pinta) return null;
          return (
            <Bicho
              key={suUid}
              vivo={vivo}
              pose={pinta.pose}
              burbuja={pinta.burbuja}
              duenyo={nombreDe(suUid)}
              esMia={suUid === uid}
              lleveCorona={suUid === lider}
              suelo={suelo}
              orden={i + 1}
              manchasVivas={suUid === cuidandoA ? manchasVivas : null}
              onTocar={() => tocar(suUid)}
            />
          );
        })}

        {mando && (
          <Cuidados mando={mando} medidas={medidas} cerrar={dejarDeCuidarla} />
        )}
      </View>

      <View style={estilos.pie}>
        {/*
          Sin mascota en *esta* liga, lo único que hay que decir es cómo
          conseguir una: el parque de una liga en la que no has adoptado no es
          una pantalla de cuidados, es una invitación.
        */}
        {!tengoMascota ? (
          <Boton titulo="Adoptar una mascota" onPress={irAMiMascota} />
        ) : (
          <Sutil>
            {cuidandoA && cuidandoA !== uid
              ? `Cuidando a ${bichos[cuidandoA]?.nombre ?? 'la de otro'}. Lo que le des sale de tu despensa: te quedan ${comidaDe(torneoId)}.`
              : cuidando
                ? 'Elige una herramienta y úsala sobre ella.'
                : 'Toca la tuya para cuidarla, o cualquier otra para saludarla.'}
          </Sutil>
        )}
      </View>

      <Hoja
        visible={Boolean(elegida)}
        cerrar={() => setMirando(null)}
        titulo={
          elegida && mirando
            ? `${elegida.nombre} · ${mirando === uid ? 'la tuya' : `de ${nombreDe(mirando)}`}`
            : undefined
        }
      >
        {elegida && mirando && (
          <View style={estilos.ficha}>
            <VistaMascota
              mascota={elegida}
              estado={estadoAhora(elegida, Date.now(), suerteDe(torneoId, mirando))}
              lado={110}
              ritmo="lento"
              conEtapa={false}
              brillo={nivelDeBrillo(
                puestoDe(torneoId, mirando).zona,
                reluce(estadoAhora(elegida, Date.now(), suerteDe(torneoId, mirando)))
              )}
            />
            <View style={estilos.fichaDatos}>
              <Texto style={estilos.fichaNombre}>{elegida.nombre}</Texto>
              <Sutil>De {mirando === uid ? 'ti' : nombreDe(mirando)}</Sutil>
              <Texto style={estilos.fichaLinea}>
                {[
                  tallaDe(tamanoDe(elegida)),
                  CARNES[hechuraDe(estadoAhora(elegida, Date.now()).peso)],
                  comoEsta(estadoAhora(elegida, Date.now(), suerteDe(torneoId, mirando))),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Texto>
            </View>
          </View>
        )}
        {/*
          La de otro también se puede cuidar: darle de comer de tu despensa
          —para sacarla de un apuro o para cebarla a traición—, jugar con ella,
          bañarla o mimarla. Se hace en su pantalla, la misma que la de la tuya
          pero de visita: ahí se ven sus barras y su peso con calma.
        */}
        {elegida && mirando && mirando !== uid && (
          <View style={estilos.fichaAcciones}>
            <Boton
              titulo={`Cuidar a ${elegida.nombre}`}
              onPress={() => {
                const suya = mirando;
                setMirando(null);
                irAMascotaDe(suya);
              }}
            />
            <Sutil>
              {tengoMascota
                ? `La comida que le des sale de tu despensa. Te quedan ${comidaDe(torneoId)}.`
                : 'Para darle de comer necesitas tu propia mascota: la comida va con ella.'}
            </Sutil>
          </View>
        )}
      </Hoja>

      {/*
        Saltar al parque de otra liga sin salir de aquí. Se dice de cada una
        quién vive en ella, que es lo que de verdad quieres saber antes de
        entrar: en las que aún no has adoptado sólo están las de los demás.
      */}
      <Hoja
        visible={eligiendoLiga}
        cerrar={() => setEligiendoLiga(false)}
        titulo="Cambiar de parque"
      >
        <View style={estilos.ligas}>
          {torneos.map((otro) => {
            const mia = uid ? mascotasDe(otro.id)[uid] : undefined;
            const aqui = otro.id === torneoId;
            return (
              <Pressable
                key={otro.id}
                onPress={() => {
                  setEligiendoLiga(false);
                  if (!aqui) cambiarDeLiga?.(otro.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Ver el parque de ${otro.nombre}`}
                style={({ pressed }) => [
                  estilos.liga,
                  { borderColor: aqui ? colorDeTorneo(otro.id) : colores.borde },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Emblema nombre={otro.nombre} id={otro.id} lado={34} />
                <View style={estilos.ligaTextos}>
                  <Texto style={estilos.ligaNombre} numberOfLines={1}>
                    {otro.nombre}
                  </Texto>
                  <Sutil>{mia ? mia.nombre : 'Sin mascota'}</Sutil>
                </View>
                {aqui && (
                  <Texto style={[estilos.ligaAqui, { color: colorDeTorneo(otro.id) }]}>
                    AQUÍ
                  </Texto>
                )}
              </Pressable>
            );
          })}
        </View>
      </Hoja>
    </View>
  );
}

const estilos = StyleSheet.create({
  ligas: { gap: espaciado.sm, paddingBottom: espaciado.sm },
  liga: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    backgroundColor: colores.superficie,
    borderRadius: radio.tarjeta,
    borderWidth: 1,
    padding: espaciado.sm,
  },
  ligaTextos: { flex: 1 },
  ligaNombre: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.medio,
  },
  ligaAqui: {
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1,
  },
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  escenario: {
    margin: espaciado.md,
    borderRadius: radio.tarjeta,
    overflow: 'hidden',
    backgroundColor: '#1E2C1B',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  cielo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '27%',
    backgroundColor: '#2C4A6B',
  },
  cieloNoche: { backgroundColor: '#141C2B' },
  hierba: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '75%',
    backgroundColor: '#24351F',
  },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espaciado.lg },

  // El ancla de la mascota es donde pisa, así que la caja cuelga de ahí.
  bicho: { position: 'absolute', left: -LADO / 2, top: -LADO, width: LADO },
  toque: { alignItems: 'center' },
  sombra: {
    position: 'absolute',
    bottom: 2,
    width: LADO * 0.5,
    height: LADO * 0.15,
    borderRadius: LADO * 0.25,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  marcaMia: {
    position: 'absolute',
    bottom: -2,
    width: LADO * 0.68,
    height: LADO * 0.23,
    borderRadius: LADO * 0.34,
    borderWidth: 2,
    borderColor: colores.acento,
    opacity: 0.5,
  },
  etiqueta: {
    color: colores.texto,
    fontSize: escala.micro,
    fontFamily: fuentes.cuerpoFuerte,
    backgroundColor: 'rgba(10,13,18,0.66)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radio.pastilla,
    maxWidth: LADO + 58,
    textAlign: 'center',
    marginBottom: -6,
  },
  /* Rojo de aviso: se está muriendo y todavía se puede hacer algo. */
  etiquetaAgonia: {
    color: colores.peligro,
    backgroundColor: 'rgba(60,10,6,0.85)',
  },
  /* Verde podrido: ya no. */
  etiquetaMuerta: {
    color: '#9FB07A',
    backgroundColor: 'rgba(22,30,14,0.88)',
  },
  burbuja: {
    position: 'absolute',
    // Pegado al cuerpo, no al cartel del nombre: ahí se pisaban.
    top: 16,
    right: -6,
    backgroundColor: 'rgba(10,13,18,0.82)',
    borderRadius: radio.pastilla,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  burbujaTexto: { fontSize: 13 },

  pie: { paddingHorizontal: espaciado.md },
  atajo: {
    paddingHorizontal: espaciado.sm,
    paddingVertical: 6,
    borderRadius: radio.pastilla,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.elevado,
  },
  atajoTexto: {
    color: colores.texto,
    fontSize: escala.micro,
    fontFamily: fuentes.titular,
    letterSpacing: 0.6,
  },

  ficha: { flexDirection: 'row', alignItems: 'center', gap: espaciado.md },
  fichaDatos: { flex: 1, gap: 2 },
  fichaNombre: { fontFamily: fuentes.titular, fontSize: escala.grande, color: colores.texto },
  fichaLinea: { color: colores.textoSuave },
  fichaAcciones: { gap: espaciado.sm, marginTop: espaciado.md },
});
