import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Hoja } from '../components/Hoja';
import { Texto } from '../components/Texto';
import { Sutil } from '../components/ui';
import { VistaMascota } from '../components/VistaMascota';
import type { EstadoSprite } from '../components/hojasMascota';
import { useApp } from '../estado/AppContext';
import { colorDeTorneo } from '../game/emblema';
import {
  animo,
  escalaDeEtapa,
  estadoAhora,
  type Estado,
  type Mascota,
} from '../game/mascotas';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  volver?: () => void;
  irAMiMascota: () => void;
};

/**
 * El parque: todas las mascotas de la liga sueltas a la vez.
 *
 * Lo que decide que esto aguante con quince bichos es que **ningún fotograma
 * pasa por JavaScript**. Las patas las mueve el reloj compartido de
 * `SpriteMascota` y el desplazamiento es un `Animated.timing` con driver
 * nativo. JavaScript sólo se despierta cuando un bicho termina lo que estaba
 * haciendo y hay que decidir lo siguiente: una vez cada pocos segundos y por
 * bicho, no sesenta veces por segundo.
 *
 * Por eso cada mascota es su propio componente con su propio estado: así
 * decidir qué hace una no repinta a las otras catorce.
 */

const LADO = 68;
/** Puntos por segundo. */
const PASO = 26;
const CARRERA = 78;

/** De noche duermen. Hora local, que es la que vive quien mira. */
function esDeNoche(ahora: Date): boolean {
  const hora = ahora.getHours();
  return hora >= 21 || hora < 7;
}

type Plan =
  | { que: 'quieto'; ms: number }
  | { que: 'anda'; hacia: number; ms: number; derecha: boolean }
  | { que: 'corre'; hacia: number; ms: number; derecha: boolean }
  | { que: 'salta'; ms: number }
  | { que: 'juega'; ms: number };

function alAzar(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Andar y correr tienen hoja propia para cada lado.
 *
 * Se usan las dos en vez de voltear la de la derecha: el dibujo de la
 * izquierda no es el mismo del revés —las sombras y la pose cambian—, y
 * volteando se pierde justo eso. Las cien hojas van en el paquete de todas
 * formas, así que no cuesta nada.
 */
function poseAndando(plan: Plan): EstadoSprite | null {
  if (plan.que === 'anda') return plan.derecha ? 'walk_right' : 'walk_left';
  if (plan.que === 'corre') return plan.derecha ? 'run_right' : 'run_left';
  return null;
}

const SPRITE: Record<Plan['que'], EstadoSprite> = {
  quieto: 'idle',
  anda: 'walk_right',
  corre: 'run_right',
  salta: 'jump',
  juega: 'play',
};

type BichoProps = {
  uid: string;
  mascota: Mascota;
  estado: Estado;
  duenyo: string;
  ancho: number;
  /** 0 es el fondo del escenario y 1 la primera fila. */
  fondo: number;
  alto: number;
  noche: boolean;
  /** Dónde está cada bicho ahora, para poder ir a jugar con alguno. */
  posiciones: React.MutableRefObject<Record<string, number>>;
  onTocar: () => void;
};

function Bicho({
  uid,
  mascota,
  estado,
  duenyo,
  ancho,
  fondo,
  alto,
  noche,
  posiciones,
  onTocar,
}: BichoProps) {
  const limite = Math.max(0, ancho - LADO);
  const inicial = useRef(alAzar(0, limite)).current;
  const x = useRef(new Animated.Value(inicial)).current;
  const salto = useRef(new Animated.Value(0)).current;
  const donde = useRef(inicial);
  const vivo = useRef(true);

  const [plan, setPlan] = useState<Plan>({ que: 'quieto', ms: alAzar(300, 2500) });

  useEffect(() => {
    posiciones.current[uid] = inicial;
    return () => {
      vivo.current = false;
      delete posiciones.current[uid];
    };
  }, [uid, inicial, posiciones]);

  /** Lo siguiente que le apetece hacer. */
  const siguiente = useCallback(() => {
    if (!vivo.current) return;
    const suerte = Math.random();
    const aqui = donde.current;

    if (suerte < 0.18) {
      setPlan({ que: 'quieto', ms: alAzar(1200, 3800) });
      return;
    }
    if (suerte < 0.28) {
      setPlan({ que: 'salta', ms: 900 });
      return;
    }
    if (suerte < 0.4) {
      // Irse a jugar con alguien: primero se acerca, y el juego sale solo
      // cuando llega, porque al acabar el paseo vuelve a tocar decidir.
      const otros = Object.entries(posiciones.current).filter(([otro]) => otro !== uid);
      if (otros.length > 0) {
        const [, suX] = otros[Math.floor(Math.random() * otros.length)];
        const meta = Math.min(limite, Math.max(0, suX + alAzar(-34, 34)));
        if (Math.abs(meta - aqui) < 40) {
          setPlan({ que: 'juega', ms: alAzar(1800, 3200) });
          return;
        }
        setPlan({
          que: 'anda',
          hacia: meta,
          ms: (Math.abs(meta - aqui) / PASO) * 1000,
          derecha: meta > aqui,
        });
        return;
      }
    }

    const corriendo = suerte > 0.82;
    const meta = alAzar(0, limite);
    const velocidad = corriendo ? CARRERA : PASO;
    setPlan({
      que: corriendo ? 'corre' : 'anda',
      hacia: meta,
      ms: Math.max(600, (Math.abs(meta - aqui) / velocidad) * 1000),
      derecha: meta > aqui,
    });
  }, [limite, posiciones, uid]);

  useEffect(() => {
    if (noche) return;

    if (plan.que === 'anda' || plan.que === 'corre') {
      donde.current = plan.hacia;
      posiciones.current[uid] = plan.hacia;
      const animacion = Animated.timing(x, {
        toValue: plan.hacia,
        duration: plan.ms,
        useNativeDriver: true,
      });
      animacion.start(({ finished }) => {
        if (finished) siguiente();
      });
      return () => animacion.stop();
    }

    if (plan.que === 'salta') {
      const brinco = Animated.sequence([
        Animated.timing(salto, { toValue: -22, duration: 280, useNativeDriver: true }),
        Animated.timing(salto, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]);
      brinco.start(({ finished }) => {
        if (finished) siguiente();
      });
      return () => brinco.stop();
    }

    const espera = setTimeout(siguiente, plan.ms);
    return () => clearTimeout(espera);
  }, [plan, noche, siguiente, x, salto, posiciones, uid]);

  // Las de atrás se ven más pequeñas y más arriba: es lo que da escenario.
  const lejania = 0.68 + fondo * 0.4;
  const arriba = alto * (0.14 + fondo * 0.62);

  const pose: EstadoSprite = noche
    ? 'sleeping'
    : plan.que === 'quieto'
      ? (animo(estado) as EstadoSprite)
      : poseAndando(plan) ?? SPRITE[plan.que];

  return (
    <Animated.View
      style={[
        estilos.bicho,
        {
          top: arriba,
          transform: [{ translateX: x }, { translateY: salto }, { scale: lejania }],
        },
      ]}
    >
      <Pressable
        onPress={onTocar}
        accessibilityRole="button"
        accessibilityLabel={`${mascota.nombre}, de ${duenyo}`}
        style={estilos.toque}
      >
        <Texto style={estilos.duenyo} numberOfLines={1}>
          {duenyo}
        </Texto>
        <VistaMascota
          mascota={mascota}
          estado={estado}
          lado={LADO}
          sprite={pose}
          ritmo={plan.que === 'corre' ? 'rapido' : noche ? 'lento' : 'normal'}
          desfase={(inicial % 97) / 97}
          conEtapa={false}
        />
      </Pressable>
    </Animated.View>
  );
}

const ETIQUETA_ETAPA = ['Cría', 'Joven', 'Adulta', 'Veterana'];

function comoEsta(estado: Estado): string {
  if (estado.enferma) return 'Enferma';
  if (estado.hambre < 25) return 'Hambrienta';
  if (estado.limpieza < 25) return 'Sucia';
  if (estado.felicidad < 25) return 'Aburrida';
  if (estado.felicidad > 75 && estado.salud > 75) return 'Como unas castañuelas';
  return 'Tranquila';
}

export function PantallaParque({ torneoId, volver, irAMiMascota }: Props) {
  const { torneos, mascotasDe, uid } = useApp();
  const insets = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const bichos = mascotasDe(torneoId);

  const [mirando, setMirando] = useState<string | null>(null);
  const posiciones = useRef<Record<string, number>>({});

  // La noche se mira cada poco: si alguien deja la pantalla abierta a las nueve,
  // se van a dormir solas.
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const noche = esDeNoche(ahora);

  /**
   * Cada mascota en su profundidad, y pintadas de atrás hacia delante.
   *
   * El orden importa: en una capa absoluta manda quien se dibuja después, así
   * que sin ordenar, una del fondo podía taparle la cara a una de delante.
   */
  const lista = useMemo(() => {
    const entradas = Object.entries(bichos);
    return entradas
      .map(([suUid, mascota], i) => ({
        uid: suUid,
        mascota,
        fondo: entradas.length > 1 ? i / (entradas.length - 1) : 0.5,
      }))
      .sort((a, b) => a.fondo - b.fondo);
  }, [bichos]);
  /**
   * El ancho por el que pueden andar se mide del escenario, no de la ventana.
   *
   * La app va en una columna con tope, así que en una pantalla grande el
   * escenario es bastante más estrecho que la ventana; calculándolo de ella,
   * los bichos se salían por la derecha del marco.
   */
  const [ancho, setAncho] = useState(0);
  const alto = Math.max(260, ventana.height - insets.top - insets.bottom - 250);

  const elegida = mirando ? bichos[mirando] : null;

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
      <CabeceraTorneo
        nombre={torneo?.nombre ?? 'Parque'}
        torneoId={torneoId}
        detalle={noche ? 'El parque de noche' : 'El parque'}
        volver={volver}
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
        style={[estilos.escenario, noche && estilos.escenarioNoche, { height: alto }]}
        onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      >
        <View style={[estilos.cielo, noche && estilos.cieloNoche]} />
        <View style={estilos.suelo} />
        {ancho === 0 ? null : lista.length === 0 ? (
          <View style={estilos.vacio}>
            <Sutil>Aquí no hay todavía ninguna mascota. Adopta la tuya y ábrele la verja.</Sutil>
          </View>
        ) : (
          lista.map(({ uid: suUid, mascota, fondo }) => (
            <Bicho
              key={suUid}
              uid={suUid}
              mascota={mascota}
              estado={estadoAhora(mascota, ahora.getTime())}
              duenyo={
                suUid === uid
                  ? 'Tú'
                  : torneo?.perfiles?.[suUid]?.nombre ?? 'Alguien'
              }
              ancho={ancho}
              fondo={fondo}
              alto={alto}
              noche={noche}
              posiciones={posiciones}
              onTocar={() => setMirando(suUid)}
            />
          ))
        )}
      </View>

      <View style={estilos.pie}>
        <Sutil>
          {noche
            ? 'Están durmiendo. De día andan sueltas por aquí.'
            : 'Toca una para ver de quién es.'}
        </Sutil>
      </View>

      <Hoja visible={Boolean(elegida)} cerrar={() => setMirando(null)} titulo={elegida?.nombre}>
        {elegida && mirando && (
          <View style={estilos.ficha}>
            <VistaMascota
              mascota={elegida}
              estado={estadoAhora(elegida, ahora.getTime())}
              lado={110}
              ritmo="lento"
              conEtapa={false}
            />
            <View style={estilos.fichaDatos}>
              <Texto style={estilos.fichaNombre}>{elegida.nombre}</Texto>
              <Sutil>
                De {mirando === uid ? 'ti' : torneo?.perfiles?.[mirando]?.nombre ?? 'alguien'}
              </Sutil>
              <Texto style={estilos.fichaLinea}>
                {ETIQUETA_ETAPA[elegida.etapa]} ·{' '}
                {comoEsta(estadoAhora(elegida, ahora.getTime()))}
              </Texto>
            </View>
          </View>
        )}
      </Hoja>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  escenario: {
    margin: espaciado.md,
    borderRadius: radio.tarjeta,
    overflow: 'hidden',
    backgroundColor: '#1B2A1E',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  escenarioNoche: { backgroundColor: '#101722' },
  cielo: { position: 'absolute', top: 0, left: 0, right: 0, height: '34%', backgroundColor: '#2C4A6B' },
  cieloNoche: { backgroundColor: '#141C2B' },
  suelo: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '30%', backgroundColor: '#1E2C1B' },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espaciado.lg },

  bicho: { position: 'absolute', left: 0 },
  toque: { alignItems: 'center' },
  duenyo: {
    color: colores.texto,
    fontSize: escala.micro,
    fontFamily: fuentes.cuerpoFuerte,
    backgroundColor: 'rgba(10,13,18,0.66)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radio.pastilla,
    maxWidth: LADO + 28,
    marginBottom: -4,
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
});
