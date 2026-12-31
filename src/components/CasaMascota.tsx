import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useApp } from '../estado/AppContext';
import { edadDe } from '../game/edad';
import { hechuraDe, reluce, tamanoDe, type Estado, type Mascota } from '../game/mascotas';
import { dentroDelSuelo, distancia, VELOCIDAD_EDAD, type Punto, type Suelo } from '../game/parque';
import { normalizarCasa } from '../game/casa';
import { llantoConstante } from '../game/llanto';
import { reposoDe } from '../game/rutina';
import { colores, radio } from '../tema';
import { Cuidados, type Mando } from './Cuidados';
import { ALTO_SALA, disposicion, LINEA_SUELO, PISA, type Sitio } from './disposicionCasa';
import { Habitacion } from './Habitacion';
import type { EstadoSprite } from './hojasMascota';
import { precargarHojas } from './precargaHojas';
import { ritmoDe, vueltas } from './ritmos';
import type { Ritmo } from './SpriteMascota';
import { useRutina } from './useRutina';
import { useSiesta } from './useSiesta';
import { animoDelPuesto, nivelDeBrillo, type Zona } from '../game/puesto';
import { VistaMascota } from './VistaMascota';

/**
 * Una mascota en su pantalla, y cuidarla ahí mismo: la tuya, o la de otro si
 * vienes de visita (`duenyo`).
 *
 * Los cuidados son los del parque, tal cual: la comida a mano, la esponja, la
 * pelota y los mimos. Lo que cambia es el escenario —uno pequeño, sólo para
 * ella— y quién le da el mando: aquí no hay latido ni más bichos, así que el
 * mando mueve y pone caras directamente.
 *
 * Mientras no la cuidas va a su rutina: de pie, y de vez en cuando un gesto.
 *
 * El escenario es su casa, con lo que su dueño tenga puesto: si hay cama se
 * echa la siesta en ella, y si hay comedero come allí. De visita se ve igual.
 */

const NATIVO = Platform.OS !== 'web';
/** El lado del sprite a tamaño de adulta. Crece o encoge con la etapa. */
const LADO = 140;
const ALTO = 340;
/** Puntos por unidad de la rejilla: la de la casa y la del sprite, la misma. */
const UNIDAD = LADO / 64;

type Props = {
  torneoId: string;
  mascota: Mascota;
  estado: Estado;
  comida: number;
  cuidando: boolean;
  setCuidando: (si: boolean) => void;
  /**
   * De quién es, si no es tuya. Entonces lo que le hagas va por
   * `cuidarAjena`: la comida sale de tu despensa y queda firmado en su libro.
   */
  duenyo?: string | null;
  /** Por qué no se le puede dar de comer, si no se puede. Ver `Mando`. */
  sinDespensa?: string | null;
  /** Por qué no se le puede hacer nada de nada. Ver `Mando`. */
  bloqueo?: string | null;
  /** Por dónde va su dueño en la tabla del mes: cuánto brilla y cómo anda. */
  zona?: Zona;
};

export function CasaMascota({
  torneoId,
  mascota,
  estado,
  comida,
  cuidando,
  setCuidando,
  duenyo = null,
  sinDespensa = null,
  bloqueo = null,
  zona = 'media',
}: Props) {
  const { cuidar, cuidarAjena } = useApp();
  const [medidas, setMedidas] = useState({ ancho: 0, alto: ALTO });
  const [fija, setFija] = useState<EstadoSprite | null>(null);
  const [manchasVivas, setManchasVivas] = useState<number[] | null>(null);

  const edad = edadDe(mascota, Date.now());
  const tam = tamanoDe(mascota, Date.now());
  const { fondo, alfombra, cama, cuenco, adorno } = normalizarCasa(mascota.casa);
  const muebles = useMemo(
    () => ({ fondo, alfombra, cama, cuenco, adorno }),
    [fondo, alfombra, cama, cuenco, adorno]
  );
  /** Dónde cae cada cosa, ya en puntos de pantalla. */
  const sitios = useMemo(() => {
    const d = disposicion(medidas.ancho / UNIDAD, tam, muebles);
    // La sala se apoya abajo, igual que en `Habitacion`.
    const techo = medidas.alto - ALTO_SALA * UNIDAD;
    const punto = (s: Sitio): Punto => ({ x: s.x * UNIDAD, y: techo + s.y * UNIDAD });
    return {
      hogar: punto(d.hogar),
      dormir: punto(d.dormir),
      comedero: { comer: punto(d.comer), servir: punto(d.servir) },
      pared: techo + LINEA_SUELO * UNIDAD,
      frente: techo + PISA * UNIDAD,
    };
  }, [medidas, tam, muebles]);
  const hechura = hechuraDe(estado.peso, estado.flaca);

  // Sus hojas, antes de que la rutina o los cuidados le cambien la pose.
  useEffect(() => {
    precargarHojas(mascota.especie, hechura, edad);
  }, [mascota.especie, hechura, edad]);

  /*
    Por dónde se puede mover: una franja abajo, que es adonde va a por la
    pelota. Lo justo para que la carrera se vea sin que se salga del marco.
    Con cama, sin meterse por detrás de ella.
  */
  const suelo = useMemo<Suelo>(
    () => ({
      x0: LADO * 0.4,
      y0: sitios.pared + (cama ? 34 : 4),
      x1: Math.max(LADO * 0.4, medidas.ancho - LADO * 0.4),
      y1: sitios.frente,
    }),
    [medidas, sitios, cama]
  );
  const casa = sitios.hogar;

  /* ---------------------------------------------------- dónde está ahora */

  const ax = useRef(new Animated.Value(0)).current;
  const ay = useRef(new Animated.Value(casa.y)).current;
  const temblor = useRef(new Animated.Value(0)).current;
  const tramo = useRef({ x0: 0, y0: casa.y, x1: 0, y1: casa.y, t0: 0, t1: 0 });

  const donde = useCallback((): Punto => {
    const t = tramo.current;
    const ahora = Date.now();
    if (t.t1 <= t.t0 || ahora >= t.t1) return { x: t.x1, y: t.y1 };
    const k = (ahora - t.t0) / (t.t1 - t.t0);
    return { x: t.x0 + (t.x1 - t.x0) * k, y: t.y0 + (t.y1 - t.y0) * k };
  }, []);

  /** Si lo último que ha andado ha sido hacia la izquierda. */
  const aLaIzquierda = useRef(false);

  const mover = useCallback(
    (destino: Punto, velocidad: number): number => {
      const desde = donde();
      aLaIzquierda.current = destino.x < desde.x;
      const ms = Math.max(140, (distancia(desde, destino) / velocidad) * 1000);
      const ahora = Date.now();
      tramo.current = { x0: desde.x, y0: desde.y, x1: destino.x, y1: destino.y, t0: ahora, t1: ahora + ms };
      ax.setValue(desde.x);
      ay.setValue(desde.y);
      Animated.parallel([
        Animated.timing(ax, { toValue: destino.x, duration: ms, easing: Easing.linear, useNativeDriver: NATIVO }),
        Animated.timing(ay, { toValue: destino.y, duration: ms, easing: Easing.linear, useNativeDriver: NATIVO }),
      ]).start();
      return ms;
    },
    [ax, ay, donde]
  );

  /**
   * Dónde duerme, o null si no duerme. Si cambia, se levanta de golpe. Sin
   * cama, la cachorra y la vieja se echan donde estén.
   */
  const duerme = Boolean(cama) || edad === 'cachorra' || edad === 'vieja';
  const suCama =
    duerme && medidas.ancho > 0 && !estado.muerta
      ? `${cama ?? 'suelo'} ${sitios.dormir.x} ${sitios.dormir.y}`
      : null;

  // En cuanto se sabe lo ancho que es el escenario, a su sitio, sin paseo.
  useEffect(() => {
    if (medidas.ancho === 0) return;
    tramo.current = { x0: casa.x, y0: casa.y, x1: casa.x, y1: casa.y, t0: 0, t1: 0 };
    ax.setValue(casa.x);
    ay.setValue(casa.y);
  }, [medidas.ancho, casa.x, casa.y, suCama, ax, ay]);

  /* ------------------------------------------------------------ la siesta */

  /** Un paseo, con la pose de ir hacia ese lado. */
  const pasear = useCallback(
    (destino: Punto, velocidad: number) => {
      // Ya está ahí.
      if (distancia(donde(), destino) < 4) return { ms: 0, pose: 'idle' as EstadoSprite };
      const pose: EstadoSprite = destino.x >= donde().x ? 'walk_right' : 'walk_left';
      return { ms: mover(destino, velocidad * VELOCIDAD_EDAD[edad]), pose };
    },
    [donde, mover, edad]
  );
  const siesta = useSiesta({
    sitio: suCama,
    // Con hambre no pega ojo: que se vea lo que le pasa.
    puede: reposoDe(estado) !== 'hungry',
    hayQueLevantarse: cuidando,
    irALaCama: () => pasear(cama ? sitios.dormir : casa, 55),
    volver: () => pasear(casa, cuidando ? 130 : 55),
    edad,
    prisa: Boolean(cama),
  });
  const rutina = useRutina(estado, !cuidando && !siesta.pose, animoDelPuesto(zona), edad);
  // Hasta que no ha vuelto de la cama no se la puede cuidar.
  const lista = cuidando && !siesta.pose;

  /* ------------------------------------------------------- cara y gestos */

  const relojFija = useRef<ReturnType<typeof setTimeout> | null>(null);
  const poner = useCallback((pose: EstadoSprite, ms: number) => {
    if (relojFija.current) clearTimeout(relojFija.current);
    setFija(pose);
    relojFija.current = setTimeout(() => setFija(null), ms);
  }, []);
  useEffect(() => () => {
    if (relojFija.current) clearTimeout(relojFija.current);
  }, []);

  /*
    La que tienen abandonada, al verte entrar: se ilusiona, espera un rato por
    si es para ella y, si no le haces caso, se apaga. En cuanto la cuidas, o se
    va a dormir, se acabó.
  */
  const recibimiento = useRef<ReturnType<typeof setTimeout>[]>([]);
  const dejarDeEsperar = useCallback(() => {
    recibimiento.current.forEach(clearTimeout);
    recibimiento.current = [];
  }, []);
  const enCasa = medidas.ancho > 0;
  const ocupada = cuidando || Boolean(siesta.pose);
  useEffect(() => {
    if (!enCasa || ocupada || estado.muerta || estado.enferma || !llantoConstante(estado.felicidad)) return;
    let cuando = 500;
    for (const [pose, veces] of [['surprised', 1], ['espera', 3], ['suspiro', 2]] as const) {
      const ms = vueltas(pose, hechura, veces, edad);
      recibimiento.current.push(setTimeout(() => poner(pose, ms + 60), cuando));
      cuando += ms;
    }
    return dejarDeEsperar;
    // Sólo al entrar: que baje una barra mientras la miras no es volver a verte.
  }, [enCasa]);
  useEffect(() => {
    if (ocupada) dejarDeEsperar();
  }, [ocupada, dejarDeEsperar]);

  const sacudir = useCallback(() => {
    temblor.stopAnimation();
    Animated.sequence(
      [6, -6, 5, -5, 3, -3, 0].map((x) =>
        Animated.timing(temblor, { toValue: x, duration: 62, useNativeDriver: NATIVO })
      )
    ).start();
  }, [temblor]);

  /* ----------------------------------------------------------- el mando */

  /*
    Igual que en el parque: el mando es el mismo objeto toda la sesión, y lo
    que cambia se lee de aquí. Si cambiara, los minijuegos guardarían a medias
    cada vez que baja una barra.
  */
  const comedero = cuenco ? sitios.comedero : null;
  const alDia = useRef({
    mascota,
    estado,
    comida,
    suelo,
    tam,
    sinDespensa,
    bloqueo,
    comedero,
  });
  alDia.current = { mascota, estado, comida, suelo, tam, sinDespensa, bloqueo, comedero };
  const hacerle: Mando['terminar'] = (accion, detalle) => {
    void (duenyo
      ? cuidarAjena(torneoId, duenyo, accion, detalle)
      : cuidar(torneoId, accion, detalle));
  };
  const cuidarRef = useRef(hacerle);
  cuidarRef.current = hacerle;

  const mando = useMemo<Mando | null>(() => {
    if (!lista) return null;
    return {
      get mascota() {
        return alDia.current.mascota;
      },
      get estado() {
        return alDia.current.estado;
      },
      get comida() {
        return alDia.current.comida;
      },
      get suelo() {
        return alDia.current.suelo;
      },
      get sinDespensa() {
        return alDia.current.sinDespensa;
      },
      get bloqueo() {
        return alDia.current.bloqueo;
      },
      // La manzana envenenada sólo para la de otro: es lo que la define.
      puedeEnvenenar: Boolean(duenyo),
      get comedero() {
        return alDia.current.comedero;
      },
      lado: LADO,
      donde,
      escala: () => alDia.current.tam,
      poner,
      mover: (destino, velocidad) => mover(dentroDelSuelo(destino, alDia.current.suelo), velocidad),
      sacudir,
      manchas: setManchasVivas,
      terminar: (accion, detalle) => {
        cuidarRef.current(accion, detalle);
      },
    };
  }, [lista, donde, poner, mover, sacudir, duenyo]);

  const empezar = useCallback(() => {
    if (cuidando) return;
    setCuidando(true);
    if (!siesta.pose) poner('surprised', 800);
  }, [cuidando, setCuidando, poner, siesta.pose]);

  const terminar = useCallback(() => setCuidando(false), [setCuidando]);

  /*
    Al dejar de cuidarla, cierre por la ✕ o por el botón de la pantalla: fuera
    las manchas a medio frotar y, si la pelota la ha dejado lejos, de vuelta a
    su sitio andando.
  */
  const estabaCuidando = useRef(cuidando);
  useEffect(() => {
    const antes = estabaCuidando.current;
    estabaCuidando.current = cuidando;
    if (!antes || cuidando) return;
    setManchasVivas(null);
    const aqui = donde();
    if (!siesta.pose && distancia(aqui, casa) > 4) {
      const ms = mover(casa, 60 * VELOCIDAD_EDAD[edad]);
      poner(casa.x >= aqui.x ? 'walk_right' : 'walk_left', ms);
    }
  }, [cuidando, donde, casa, mover, poner, siesta.pose, edad]);

  /* ------------------------------------------------------------ pintarla */

  const pose: EstadoSprite =
    siesta.pose ?? fija ?? (cuidando ? reposoDe(estado) : rutina.pose);
  // Dormir va siempre despacio; lo demás, a lo suyo.
  const conCompas = fija && /^(mimo|triste|espera|suspiro)/.test(fija);
  const deBase: Ritmo = siesta.pose
    ? 'lento'
    : fija
      ? conCompas
        ? ritmoDe(fija, hechura, edad)
        : 'normal'
      : rutina.ritmo;
  const andando = pose.startsWith('run') || pose.startsWith('walk');
  const enCama = siesta.enLaCama && Boolean(cama);
  const lado = Math.round(LADO * tam);

  return (
    <View
      style={estilos.escenario}
      onLayout={(e) =>
        setMedidas({ ancho: e.nativeEvent.layout.width, alto: e.nativeEvent.layout.height })
      }
    >
      {medidas.ancho > 0 && (
        <Habitacion
          casa={muebles}
          ancho={medidas.ancho}
          alto={medidas.alto}
          unidad={UNIDAD}
          tam={tam}
          enLaCama={enCama}
          alTocarCama={cuidando || estado.muerta ? undefined : siesta.acostar}
          etiquetaCama={`Mandar a ${mascota.nombre} a la cama`}
        >
          <Animated.View
            style={[
              estilos.bicho,
              {
                width: lado,
                height: lado,
                left: -lado / 2,
                top: -lado,
                transform: [{ translateX: ax }, { translateY: ay }],
              },
            ]}
          >
            <Pressable
              onPress={empezar}
              disabled={cuidando}
              accessibilityRole="button"
              accessibilityLabel={`Cuidar a ${mascota.nombre}`}
            >
              {!enCama && (
                <View style={[estilos.sombra, { width: lado * 0.5, height: lado * 0.14, left: lado * 0.25 }]} />
              )}
              <Animated.View style={{ transform: [{ translateX: temblor }] }}>
                <VistaMascota
                  mascota={mascota}
                  estado={estado}
                  lado={lado}
                  sprite={pose}
                  ritmo={andando ? ritmoDe(pose, hechura, edad) : deBase}
                  // Se cae hacia donde iba.
                  espejo={pose === 'trip' && aLaIzquierda.current}
                  conEtapa={false}
                  brillo={nivelDeBrillo(zona, reluce(estado))}
                  manchasVivas={manchasVivas ?? undefined}
                />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </Habitacion>
      )}

      {mando && <Cuidados mando={mando} medidas={medidas} cerrar={terminar} />}
    </View>
  );
}

const estilos = StyleSheet.create({
  escenario: {
    height: ALTO,
    alignSelf: 'stretch',
    borderRadius: radio.tarjeta,
    overflow: 'hidden',
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    // Que arrastrar con el ratón no seleccione los emojis y corte el gesto.
    userSelect: 'none',
    /*
      En web, `hidden` recorta pero deja desplazar: el resplandor asoma por
      debajo y, al pulsarla, el navegador corría el escenario para enfocarla y
      la dejaba flotando. `clip` recorta sin dejar desplazar nada.
    */
    ...(Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : {}),
  },
  bicho: { position: 'absolute' },
  sombra: {
    position: 'absolute',
    bottom: 0,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
});
