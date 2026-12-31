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
import { FondoParque, HojasSueltas, VistaVolador } from '../components/EntornoParque';
import { IconoParque } from '../components/IconoParque';
import { ritmoDe } from '../components/ritmos';
import { VistaMascota } from '../components/VistaMascota';
import type { EstadoSprite } from '../components/hojasMascota';
import { precargarHojas } from '../components/precargaHojas';
import { Cuidados, type Mando } from '../components/Cuidados';
import { useApp } from '../estado/AppContext';
import { clasificacion } from '../game/clasificacion';
import { animoDelPuesto, nivelDeBrillo } from '../game/puesto';
import { colorDeTorneo } from '../game/emblema';
import { estiloDe, NOMBRE_SITUACION, situacionDe, type Situacion } from '../game/estilo';
import { edadDe, edadEnTexto, type Edad } from '../game/edad';
import { fechaJuego } from '../game/fecha';
import {
  estadoAhora,
  tamanoDe,
  estaFlaca,
  estaMuerta,
  hechuraDe,
  reluce,
  type Especie,
  type Estado,
  type Hechura,
  type Mascota,
} from '../game/mascotas';
import { entornoDe, sitioAlAzar } from '../game/entornoParque';
import {
  cambiarSuelo,
  dejarDeCuidar,
  espejoDe,
  irA,
  latir as latirElMundo,
  mundoNuevo,
  muertosDe,
  ponerACuidar,
  poseDe,
  posicionDe,
  saludarla,
  serNuevo,
  soltar,
  type Efectos,
  type Ser,
  type Volador,
} from '../game/mundoParque';
import {
  altoDelSalto,
  cercania,
  dadoDe,
  dentroDelSuelo,
  escalaPorCercania,
  humorDe,
  meneoDe,
  type Icono,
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
  /** La casa de las jubiladas, que está al lado del parque. */
  irALaResidencia: () => void;
};

/**
 * El parque: todas las mascotas de la liga, cada una a lo suyo.
 *
 * Quién decide qué vive en `game/`: `parque.ts` lo que apetece,
 * `guionesParque.ts` cómo se hace paso a paso y `mundoParque.ts` quién está con
 * qué ahora mismo. Aquí sólo se obedece y se pinta.
 *
 * El reparto del trabajo es lo que permite que esto aguante con quince bichos.
 * Hay **un solo latido, unas ocho veces por segundo**, que piensa; entre latido
 * y latido no se toca nada. Andar es un `Animated.timing` recto con driver
 * nativo, y el tamaño sale interpolado de la propia Y, así que ni el
 * movimiento ni la profundidad pasan por JavaScript.
 *
 * Y React sólo repinta cuando cambia algo que se ve: una pose, un icono o
 * el orden de delante a atrás. Moverse no repinta nada.
 *
 * Nada de lo que pasa aquí se guarda. El parque es decoración.
 */

const LADO = 64;
const NATIVO = Platform.OS !== 'web';

/* ---------------------------------------------------------------- el bicho */

/** Lo que sabe de ella el parque, y lo que hace falta para pintarla. */
type Vivo = Ser & {
  mascota: Mascota;
  /** Cuánto brilla, de 0 a 3, por el puesto de su dueño en la tabla. */
  brillo: number;
  /** Dónde arranca su vuelta de patas, para que no muevan todas a la vez. */
  desfase: number;
  ax: Animated.Value;
  ay: Animated.Value;
  salto: Animated.Value;
  /** El meneo de las tripas cuando rugen. */
  temblor: Animated.Value;
  animacion: Animated.CompositeAnimation | null;
};

function hasta(valor: Animated.Value, toValue: number, duration: number, easing = Easing.linear) {
  return Animated.timing(valor, { toValue, duration, easing, useNativeDriver: NATIVO });
}

/** El vuelo de lo que cruza el parque: uno, porque sólo hay uno. */
type Vuelo = { x: Animated.Value; y: Animated.Value };

/** Cómo se ve cada cosa que pasa en el parque. */
function efectosDe(vuelo: Vuelo): Efectos<Vivo> {
  return {
    alMover(v, desde, alli, ms) {
      v.animacion?.stop();
      v.ax.setValue(desde.x);
      v.ay.setValue(desde.y);
      v.animacion = Animated.parallel([hasta(v.ax, alli.x, ms), hasta(v.ay, alli.y, ms)]);
      v.animacion.start();
    },
    alPlantar(v, aqui) {
      v.animacion?.stop();
      v.animacion = null;
      v.ax.setValue(aqui.x);
      v.ay.setValue(aqui.y);
    },
    /*
      Un salto, al compás de su hoja: los dos primeros fotogramas coge impulso,
      los dos siguientes está en el aire y luego cae. Si salta a otro sitio, se
      desplaza sólo mientras vuela.
    */
    alBrincar(v, desde, alli, ms) {
      v.salto.stopAnimation();
      // Una gordita despega poco del suelo, y eso se ve antes que cualquier barra.
      const alto = altoDelSalto(v.hechura, v.edad);
      Animated.sequence([
        Animated.delay(ms / 3),
        hasta(v.salto, -alto, ms / 6, Easing.out(Easing.quad)),
        hasta(v.salto, 0, ms / 6, Easing.in(Easing.quad)),
      ]).start();
      if (desde.x === alli.x && desde.y === alli.y) return;
      v.animacion?.stop();
      v.animacion = Animated.sequence([
        Animated.delay(ms / 3),
        Animated.parallel([hasta(v.ax, alli.x, ms / 3), hasta(v.ay, alli.y, ms / 3)]),
      ]);
      v.animacion.start();
    },
    alTemblar: temblar,
    alVolar(vol: Volador, ms) {
      vuelo.x.stopAnimation();
      vuelo.y.stopAnimation();
      vuelo.x.setValue(vol.x0);
      vuelo.y.setValue(vol.y0);
      Animated.parallel([hasta(vuelo.x, vol.x1, ms), hasta(vuelo.y, vol.y1, ms)]).start();
    },
  };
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

/* ----------------------------------------------------------------- pintarlo */

type Pinta = {
  uid: string;
  pose: EstadoSprite;
  espejo: boolean;
  icono: Icono | null;
  /** Distingue dos iconos iguales seguidos: el segundo vuelve a asomar. */
  iconoDesde: number;
};


/** Cómo va de peso, para la ficha. En su peso no se dice nada. */
const CARNES: Record<Hechura, string | null> = {
  enclenque: 'En los huesos',
  flaca: 'Flaca',
  normal: null,
  gordita: 'Gordita',
};

function comoEsta(estado: Estado): string {
  // Lo que le han hecho va primero: enferma lo está mucha gente, envenenada
  // la ha dejado alguien, y eso es lo que hay que leer en su ficha.
  if (estado.envenenada) return 'Envenenada';
  if (estado.flaca) return 'Molida a pelotazos';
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
  espejo: boolean;
  icono: Icono | null;
  iconoDesde: number;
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
 * Una mascota en el escenario.
 *
 * Memorizada a conciencia: en un latido normal cambia la pose de una o dos, y
 * sin esto se repintarían las quince. Los valores animados no entran en la
 * comparación —son los mismos objetos siempre—, así que moverse no repinta.
 */
const Bicho = memo(function Bicho({
  vivo,
  pose,
  espejo,
  icono,
  iconoDesde,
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
  const suyo = tamanoDe(vivo.mascota, Date.now());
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
              vivo.estado.envenenada && !vivo.estado.muerta && estilos.etiquetaVeneno,
              vivo.estado.agonia && estilos.etiquetaAgonia,
              vivo.estado.muerta && estilos.etiquetaMuerta,
            ]}
            numberOfLines={1}
          >
            {vivo.estado.muerta
              ? `💀 ${vivo.mascota.nombre}`
              : vivo.estado.agonia
                ? `⚠️ ${vivo.mascota.nombre}`
                : /*
                    Envenenada y flaca también salen en el cartel: de eso va
                    tener el parque a la vista, de que se sepa a quién le están
                    dando y de que a alguien le dé por ir a ayudar.
                  */
                  vivo.estado.envenenada
                  ? `☠️ ${vivo.mascota.nombre}`
                  : vivo.estado.flaca
                    ? `🎾 ${vivo.mascota.nombre}`
                    : lleveCorona
                      ? `👑 ${vivo.mascota.nombre}`
                      : vivo.mascota.nombre}
          </Texto>
          <VistaMascota
            mascota={vivo.mascota}
            estado={vivo.estado}
            lado={LADO}
            sprite={pose}
            ritmo={ritmoDe(pose, vivo.hechura, vivo.edad)}
            desfase={vivo.desfase}
            espejo={espejo}
            conEtapa={false}
            brillo={vivo.brillo}
            meneo={
              pose.startsWith('walk') && !vivo.estado.muerta
                ? meneoDe(vivo.hechura)
                : 'ninguno'
            }
            manchasVivas={manchasVivas ?? undefined}
          />
          {icono && <IconoParque key={iconoDesde} icono={icono} />}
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
  irALaResidencia,
}: Props) {
  const { torneos, mascotasDe, uid, jornadas, cuidarAjena, comidaDe, puestoDe, suerteDe, realceDe } =
    useApp();
  const insets = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const bichos = mascotasDe(torneoId);
  const hoy = fechaJuego();
  const tengoMascota = Boolean(uid && bichos[uid]);

  // Las hojas de todas las que hay, antes de que les dé por cambiar de pose.
  const quienesHay = Object.values(bichos)
    .map((m) => {
      const suyo = estadoAhora(m, Date.now());
      return `${m.especie}:${hechuraDe(suyo.peso, suyo.flaca)}:${edadDe(m, Date.now())}`;
    })
    .sort()
    .join(',');
  useEffect(() => {
    for (const par of quienesHay.split(',').filter(Boolean)) {
      const [especie, hechura, edad] = par.split(':') as [Especie, Hechura, Edad];
      precargarHojas(especie, hechura, edad);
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

  const entorno = useMemo(() => entornoDe(suelo), [suelo]);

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

  const [vuelo] = useState<Vuelo>(() => ({ x: new Animated.Value(-200), y: new Animated.Value(0) }));
  const [parque] = useState(() => mundoNuevo<Vivo>(torneoId, suelo, efectosDe(vuelo)));
  const mundo = parque.seres;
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
  const [volando, setVolando] = useState<Volador['tipo'] | null>(null);
  const firmaRef = useRef('');

  // Altas y bajas: el mundo sigue a las mascotas que haya, sin reiniciarse.
  useEffect(() => {
    if (medidas.ancho === 0) return;
    const ahora = Date.now();
    if (parque.suelo !== suelo) cambiarSuelo(parque, suelo, ahora);

    const recien: Vivo[] = [];
    for (const [suUid, mascota] of Object.entries(bichos)) {
      // Cómo le va a su dueño en la tabla del mes: brilla, se ensucia antes o
      // anda alicaída. Ver `puesto.ts`.
      const zona = puestoDe(torneoId, suUid).zona;
      const estado = estadoAhora(mascota, ahora, suerteDe(torneoId, suUid));
      const humor = humorDe(estado, reluce(estado), animoDelPuesto(zona));
      const brillo = nivelDeBrillo(zona, reluce(estado));
      const existente = mundo.get(suUid);
      if (existente && existente.especie === mascota.especie) {
        existente.mascota = mascota;
        existente.destacada = destacados.has(suUid);
        existente.realce = realceDe(torneoId, suUid);
        existente.estado = estado;
        existente.humor = humor;
        existente.brillo = brillo;
        existente.hechura = hechuraDe(estado.peso, estado.flaca);
        existente.edad = edadDe(mascota, ahora);
        continue;
      }
      const dado = dadoDe(`${torneoId}:${suUid}`);
      existente?.animacion?.stop();
      recien.push({
        ...serNuevo(
          {
            uid: suUid,
            especie: mascota.especie,
            hechura: hechuraDe(estado.peso, estado.flaca),
            edad: edadDe(mascota, ahora),
            humor,
            estado,
            destacada: destacados.has(suUid),
            realce: realceDe(torneoId, suUid),
            dado,
          },
          { x: 0, y: 0 },
          ahora
        ),
        mascota,
        brillo,
        desfase: dado(),
        ax: new Animated.Value(0),
        ay: new Animated.Value(0),
        salto: new Animated.Value(0),
        temblor: new Animated.Value(0),
        animacion: null,
      });
    }

    // Primero los muertos, para que las demás no aparezcan encima.
    recien.sort((a, b) => Number(b.humor === 'muerta') - Number(a.humor === 'muerta'));
    for (const v of recien) {
      const donde = sitioAlAzar(suelo, muertosDe(parque, ahora), v.dado);
      v.x0 = v.x1 = donde.x;
      v.y0 = v.y1 = donde.y;
      v.ax.setValue(donde.x);
      v.ay.setValue(donde.y);
      mundo.set(v.uid, v);
    }

    for (const suUid of [...mundo.keys()]) {
      if (!bichos[suUid]) {
        const v = mundo.get(suUid)!;
        soltar(parque, v, ahora);
        v.animacion?.stop();
        mundo.delete(suUid);
      }
    }
  }, [bichos, parque, mundo, suelo, medidas.ancho, torneoId, puestoDe, suerteDe, realceDe, destacados]);

  /* ------------------------------------------------------------- el latido */

  useEffect(() => {
    if (medidas.ancho === 0) return;
    let reloj: ReturnType<typeof setTimeout> | undefined;

    const latir = () => {
      clearTimeout(reloj);
      const ahora = Date.now();
      const falta = latirElMundo(parque, ahora);
      reloj = setTimeout(latir, falta);

      /*
        Lo único que se repinta: poses, iconos y quién va delante de quién. Se
        ordena por Y para que las de abajo tapen a las del fondo. Si nada de
        esto ha cambiado respecto al latido anterior, React no se entera de que
        ha pasado nada, que es lo normal la mayoría de los latidos.
      */
      const todas = [...mundo.values()];
      const nuevoOrden = todas
        .map((v) => ({ uid: v.uid, y: posicionDe(v, ahora).y }))
        .sort((a, b) => a.y - b.y)
        .map((v) => v.uid);
      const nuevasPintas: Pinta[] = todas.map((v) => {
        const pose = poseDe(v, ahora);
        const icono = ahora < v.iconoHasta ? v.icono : null;
        return { uid: v.uid, pose, espejo: espejoDe(v, pose), icono, iconoDesde: icono ? v.iconoHasta : 0 };
      });
      const firma = `${nuevoOrden.join(',')}|${nuevasPintas
        .map((p) => `${p.uid}:${p.pose}:${p.espejo ? 1 : 0}:${p.icono ?? ''}:${p.iconoDesde}`)
        .join(',')}`;

      if (firma !== firmaRef.current) {
        firmaRef.current = firma;
        setPintas(nuevasPintas);
        setOrden(nuevoOrden);
      }
      setVolando(parque.volador?.tipo ?? null);
    };

    /*
      Los minijuegos necesitan que la cara cambie al instante —la boca se abre
      cuando le acercas la comida, no un octavo de segundo después—, así que se
      les deja un tirador para adelantar el latido en vez de esperarlo.
    */
    latirRef.current = latir;
    latir();
    return () => {
      clearTimeout(reloj);
      latirRef.current = () => {};
    };
  }, [medidas.ancho, parque, mundo]);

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
    ponerACuidar(parque, v, ahora);
    // Sólo a una a la vez: si ya cuidabas a otra, se la suelta.
    setCuidandoA((antes) => {
      const otra = antes && antes !== suUid ? mundo.get(antes) : null;
      if (otra) dejarDeCuidar(parque, otra, ahora);
      return suUid;
    });
    setManchasVivas(null);
    latirRef.current();
  }, [mundo, parque]);

  const dejarDeCuidarla = useCallback(() => {
    const v = cuidandoA ? mundo.get(cuidandoA) : null;
    if (v) dejarDeCuidar(parque, v, Date.now());
    setManchasVivas(null);
    setCuidandoA(null);
    latirRef.current();
  }, [cuidandoA, mundo, parque]);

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
      if (v) saludarla(parque, v, Date.now());
      setMirando(suUid);
    },
    [mundo, parque, uid, cuidandoA, ponerseACuidarla]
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
  const alDia = useRef({
    mascota: null as Mascota | null,
    comida: 0,
    suelo,
    bloqueo: null as string | null,
  });
  alDia.current = {
    mascota: cuidandoA ? bichos[cuidandoA] ?? null : null,
    comida: comidaDe(torneoId),
    suelo,
    /*
      En el parque sólo se cuida la tuya —las de otros se abren en su ficha—,
      así que aquí el candado es uno: si se ha muerto, la barra entera se
      apaga. La pelota incluida, que es lo primero que la gente intenta.
    */
    bloqueo:
      cuidandoA && bichos[cuidandoA] && estaMuerta(bichos[cuidandoA], Date.now(), hoy, suerteDe(torneoId, cuidandoA))
        ? `${bichos[cuidandoA].nombre} ha muerto. Resucítala o empieza con otra.`
        : null,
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
      get bloqueo() {
        return alDia.current.bloqueo;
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
        irA(parque, v, dentroDelSuelo(destino, alDia.current.suelo), puntosPorSegundo, Date.now()),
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
        {medidas.ancho > 0 && <FondoParque entorno={entorno} noche={noche} />}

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
              espejo={pinta.espejo}
              icono={pinta.icono}
              iconoDesde={pinta.iconoDesde}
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

        {medidas.ancho > 0 && <HojasSueltas entorno={entorno} />}
        {volando && (
          <VistaVolador tipo={volando} noche={noche} x={vuelo.x} y={vuelo.y} suelo={suelo} />
        )}

        {mando && (
          <Cuidados mando={mando} medidas={medidas} cerrar={dejarDeCuidarla} />
        )}
      </View>

      <View style={estilos.pie}>
        <Boton
          titulo="A la residencia"
          variante="secundario"
          onPress={irALaResidencia}
        />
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
                  edadEnTexto(elegida, Date.now()),
                  CARNES[
                    hechuraDe(
                      estadoAhora(elegida, Date.now()).peso,
                      estaFlaca(elegida)
                    )
                  ],
                  comoEsta(estadoAhora(elegida, Date.now(), suerteDe(torneoId, mirando))),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Texto>
              {!estadoAhora(elegida, Date.now(), suerteDe(torneoId, mirando)).muerta && (
                <Texto
                  style={{ color: TINTA_DE_SITUACION[situacionDe(realceDe(torneoId, mirando))] }}
                >
                  {NOMBRE_SITUACION[situacionDe(realceDe(torneoId, mirando))]} · Estilo{' '}
                  {estiloDe(elegida.accesorios)}
                </Texto>
              )}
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

/** Dorada la admirada, verde la envidiosa, como su bocadillo. */
const TINTA_DE_SITUACION: Record<Situacion, string> = {
  admirada: colores.oro,
  media: colores.textoSuave,
  envidia: '#7CCB86',
};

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
  /* Verde tóxico, el de la manzana: alguien le ha hecho esto a propósito. */
  etiquetaVeneno: { color: '#A8D66A' },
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
