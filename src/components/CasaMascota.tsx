import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useApp } from '../estado/AppContext';
import { hechuraDe, reluce, tamanoDe, type Estado, type Mascota } from '../game/mascotas';
import { dentroDelSuelo, distancia, type Punto, type Suelo } from '../game/parque';
import { reposoDe } from '../game/rutina';
import { colores, radio } from '../tema';
import { Cuidados, type Mando } from './Cuidados';
import type { EstadoSprite } from './hojasMascota';
import { precargarHojas } from './precargaHojas';
import type { Ritmo } from './SpriteMascota';
import { useRutina } from './useRutina';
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
 */

const NATIVO = Platform.OS !== 'web';
/** El lado del sprite a tamaño de adulta. Crece o encoge con la etapa. */
const LADO = 140;
const ALTO = 340;
/**
 * Lo que se aparta del borde de abajo. Deja sitio debajo para las raciones al
 * darle de comer, que si no le tapaban los pies.
 */
const PIES = 66;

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
  /** Por dónde va su dueño en la tabla del mes: cuánto brilla y cómo anda. */
  zona?: Zona;
};

/** A qué paso pasa los fotogramas cada pose. */
function ritmoDe(pose: EstadoSprite, pesada: boolean, deRutina: Ritmo): Ritmo {
  if (pose.startsWith('run')) return pesada ? 'correrPesado' : 'correr';
  if (pose.startsWith('walk')) return pesada ? 'andarPesado' : 'andar';
  return deRutina;
}

export function CasaMascota({
  torneoId,
  mascota,
  estado,
  comida,
  cuidando,
  setCuidando,
  duenyo = null,
  sinDespensa = null,
  zona = 'media',
}: Props) {
  const { cuidar, cuidarAjena } = useApp();
  const [medidas, setMedidas] = useState({ ancho: 0, alto: ALTO });
  const [fija, setFija] = useState<EstadoSprite | null>(null);
  const [manchasVivas, setManchasVivas] = useState<number[] | null>(null);
  const rutina = useRutina(estado, !cuidando, animoDelPuesto(zona));

  const tam = tamanoDe(mascota);
  const hechura = hechuraDe(estado.peso);
  const pesada = hechura === 'gordita' || hechura === 'enclenque';

  // Sus veintiséis hojas, antes de que la rutina o los cuidados le cambien la pose.
  useEffect(() => {
    precargarHojas(mascota.especie, hechura);
  }, [mascota.especie, hechura]);

  /*
    Por dónde se puede mover: una franja abajo, que es adonde va a por la
    pelota. Lo justo para que la carrera se vea sin que se salga del marco.
  */
  const suelo = useMemo<Suelo>(
    () => ({
      x0: LADO * 0.4,
      y0: medidas.alto * 0.62,
      x1: Math.max(LADO * 0.4, medidas.ancho - LADO * 0.4),
      y1: medidas.alto - PIES,
    }),
    [medidas]
  );
  const casa = useMemo<Punto>(
    () => ({ x: medidas.ancho / 2, y: medidas.alto - PIES }),
    [medidas]
  );

  /* ---------------------------------------------------- dónde está ahora */

  const ax = useRef(new Animated.Value(0)).current;
  const ay = useRef(new Animated.Value(ALTO - PIES)).current;
  const temblor = useRef(new Animated.Value(0)).current;
  const tramo = useRef({ x0: 0, y0: ALTO - PIES, x1: 0, y1: ALTO - PIES, t0: 0, t1: 0 });

  const donde = useCallback((): Punto => {
    const t = tramo.current;
    const ahora = Date.now();
    if (t.t1 <= t.t0 || ahora >= t.t1) return { x: t.x1, y: t.y1 };
    const k = (ahora - t.t0) / (t.t1 - t.t0);
    return { x: t.x0 + (t.x1 - t.x0) * k, y: t.y0 + (t.y1 - t.y0) * k };
  }, []);

  const mover = useCallback(
    (destino: Punto, velocidad: number): number => {
      const desde = donde();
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

  // En cuanto se sabe lo ancho que es el escenario, a su sitio, sin paseo.
  useEffect(() => {
    if (medidas.ancho === 0) return;
    tramo.current = { x0: casa.x, y0: casa.y, x1: casa.x, y1: casa.y, t0: 0, t1: 0 };
    ax.setValue(casa.x);
    ay.setValue(casa.y);
  }, [medidas.ancho, casa, ax, ay]);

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
  const alDia = useRef({ mascota, estado, comida, suelo, tam, sinDespensa });
  alDia.current = { mascota, estado, comida, suelo, tam, sinDespensa };
  const hacerle: Mando['terminar'] = (accion, detalle) => {
    void (duenyo
      ? cuidarAjena(torneoId, duenyo, accion, detalle)
      : cuidar(torneoId, accion, detalle));
  };
  const cuidarRef = useRef(hacerle);
  cuidarRef.current = hacerle;

  const mando = useMemo<Mando | null>(() => {
    if (!cuidando) return null;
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
  }, [cuidando, donde, poner, mover, sacudir]);

  const empezar = useCallback(() => {
    if (cuidando) return;
    setCuidando(true);
    poner('surprised', 800);
  }, [cuidando, setCuidando, poner]);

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
    if (distancia(aqui, casa) > 4) {
      const ms = mover(casa, 60);
      poner(casa.x >= aqui.x ? 'walk_right' : 'walk_left', ms);
    }
  }, [cuidando, donde, casa, mover, poner]);

  /* ------------------------------------------------------------ pintarla */

  const pose: EstadoSprite = fija ?? (cuidando ? reposoDe(estado) : rutina.pose);
  const lado = Math.round(LADO * tam);

  return (
    <View
      style={estilos.escenario}
      onLayout={(e) =>
        setMedidas({ ancho: e.nativeEvent.layout.width, alto: e.nativeEvent.layout.height })
      }
    >
      <View style={estilos.suelo} />

      {medidas.ancho > 0 && (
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
            <View style={[estilos.sombra, { width: lado * 0.5, height: lado * 0.14, left: lado * 0.25 }]} />
            <Animated.View style={{ transform: [{ translateX: temblor }] }}>
              <VistaMascota
                mascota={mascota}
                estado={estado}
                lado={lado}
                sprite={pose}
                ritmo={ritmoDe(pose, pesada, fija ? 'normal' : rutina.ritmo)}
                conEtapa={false}
                brillo={nivelDeBrillo(zona, reluce(estado))}
                manchasVivas={manchasVivas ?? undefined}
              />
            </Animated.View>
          </Pressable>
        </Animated.View>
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
    /*
      En web, `hidden` recorta pero deja desplazar: el resplandor asoma por
      debajo y, al pulsarla, el navegador corría el escenario para enfocarla y
      la dejaba flotando. `clip` recorta sin dejar desplazar nada.
    */
    ...(Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : {}),
  },
  suelo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '38%',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  bicho: { position: 'absolute' },
  sombra: {
    position: 'absolute',
    bottom: 0,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
});
