import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Texto } from '../components/Texto';
import { Boton, Sutil, Tarjeta } from '../components/ui';
import { FondoParque, useFondoDelParque } from '../components/EntornoParque';
import { VistaMascota } from '../components/VistaMascota';
import { precargarHojas } from '../components/precargaHojas';
import type { EstadoSprite } from '../components/hojasMascota';
import { useApp } from '../estado/AppContext';
import { colorDeTorneo } from '../game/emblema';
import { entornoDe } from '../game/entornoParque';
import { NOMBRE_EDAD, edadDe } from '../game/edad';
import { estadoAhora, hechuraDe, type Mascota } from '../game/mascotas';
import {
  cariciasDe,
  diasEnLaResidencia,
  pelotazosDe,
  type Jubilada,
  type Mimo,
} from '../game/residencia';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  volver?: () => void;
};

/** Lo ancho que se pinta cada jubilada. */
const LADO = 92;

/**
 * La residencia: donde viven las mascotas jubiladas de la liga.
 *
 * Es el parque de las que ya cumplieron. Aquí no hay nada que cuidar —comen
 * todos los días, están limpias y no enferman— ni nada que perder: no se
 * puede envenenar a nadie, no hay barras que bajen y no se muere ninguna. Lo
 * único que corre es la edad, así que todas acaban viejas, tumbadas al sol.
 *
 * Lo que sí se puede es pasar a verlas: tirarles la pelota y hacerles
 * caricias, las de uno y las de los demás. Eso no cambia ninguna barra, sólo
 * suma el contador que se enseña debajo de su nombre, que es la manera de que
 * se note quién tiene visitas.
 */
export function PantallaResidencia({ torneoId, volver }: Props) {
  const { torneos, uid, residenciaDe, cargarResidencia, mimarJubilada } = useApp();
  const insets = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const vecinas = residenciaDe(torneoId);

  useEffect(() => {
    cargarResidencia(torneoId);
  }, [torneoId, cargarResidencia]);

  // Las hojas de las que viven aquí, antes de pintarlas.
  const quienesHay = vecinas
    .map(({ jubilada }) => {
      const suyo = estadoAhora(jubilada, Date.now());
      return `${jubilada.especie}:${hechuraDe(suyo.peso, suyo.flaca)}:${edadDe(jubilada, Date.now())}`;
    })
    .sort()
    .join(',');
  useEffect(() => {
    for (const par of quienesHay.split(',').filter(Boolean)) {
      const [especie, hechura, edad] = par.split(':');
      precargarHojas(especie as never, hechura as never, edad as never);
    }
  }, [quienesHay]);

  const [mirando, setMirando] = useState<string | null>(null);
  /** Lo que está haciendo ahora mismo cada una, para la animación. */
  const [haciendo, setHaciendo] = useState<Record<string, EstadoSprite>>({});
  const [medidas, setMedidas] = useState({ ancho: 0, alto: 0 });

  const alto = Math.max(220, Math.min(340, ventana.height - insets.top - 420));
  /**
   * El mismo suelo y el mismo fondo que el parque.
   *
   * La residencia está al lado, así que comparte sitio y hora: si en el parque
   * está anocheciendo, aquí también. Lo que cambia es quién vive en ella.
   */
  const suelo = useMemo(
    () => ({
      x0: LADO * 0.6,
      x1: Math.max(LADO * 0.6 + 1, medidas.ancho - LADO * 0.6),
      y0: medidas.alto * 0.3,
      y1: Math.max(medidas.alto * 0.3 + 1, medidas.alto - 8),
    }),
    [medidas]
  );
  const entorno = useMemo(() => entornoDe(suelo), [suelo]);
  const { sitio, hora } = useFondoDelParque();

  const elegida = vecinas.find(({ jubilada }) => clave(jubilada) === mirando) ?? null;

  async function mimar(que: Mimo) {
    if (!elegida) return;
    const id = clave(elegida.jubilada);
    const pose: EstadoSprite = que === 'jugar' ? 'play' : 'mimo_cabeza';
    setHaciendo((previo) => ({ ...previo, [id]: pose }));
    setTimeout(
      () =>
        setHaciendo((previo) => {
          const { [id]: _, ...resto } = previo;
          return resto;
        }),
      1800
    );
    await mimarJubilada(torneoId, elegida.duenyo, String(elegida.jubilada.adoptada), que);
  }

  return (
    <View style={estilos.pantalla}>
      <CabeceraTorneo
        nombre="Residencia"
        torneoId={torneoId}
        detalle={torneo?.nombre}
        volver={volver}
        color={colorDeTorneo(torneoId)}
      />

      <ScrollView
        contentContainerStyle={[estilos.contenido, { paddingBottom: insets.bottom + 24 }]}
      >
        <View
          style={[estilos.escenario, { height: alto }]}
          onLayout={(e) =>
            setMedidas({
              ancho: e.nativeEvent.layout.width,
              alto: e.nativeEvent.layout.height,
            })
          }
        >
          {medidas.ancho > 0 && (
            <FondoParque entorno={entorno} suelo={suelo} sitio={sitio} hora={hora} />
          )}

          {vecinas.length === 0 && (
            <View style={estilos.vacio}>
              <Sutil>
                Aquí todavía no vive nadie. Cuando jubiles a una mascota se vendrá a esta
                casa, y podrás pasar a verla siempre que quieras.
              </Sutil>
            </View>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={estilos.fila}
          >
            {vecinas.map(({ jubilada }, i) => (
              <Pressable
                key={clave(jubilada)}
                onPress={() =>
                  setMirando((previo) =>
                    previo === clave(jubilada) ? null : clave(jubilada)
                  )
                }
                style={estilos.sitio}
                accessibilityRole="button"
                accessibilityState={{ selected: mirando === clave(jubilada) }}
              >
                <VistaMascota
                  mascota={jubilada as Mascota}
                  estado={estadoAhora(jubilada, Date.now())}
                  lado={LADO}
                  sprite={haciendo[clave(jubilada)]}
                  desfase={i * 220}
                  espejo={i % 2 === 1}
                  conEtapa={false}
                  brillo={mirando === clave(jubilada)}
                />
                <Texto style={estilos.nombre} numberOfLines={1}>
                  {jubilada.nombre}
                </Texto>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {elegida ? (
          <Ficha
            jubilada={elegida.jubilada}
            duenyo={elegida.duenyo}
            mia={elegida.duenyo === uid}
            nombreDe={(quien) => torneo?.perfiles?.[quien]?.nombre ?? 'Alguien'}
            mimar={mimar}
          />
        ) : (
          vecinas.length > 0 && <Sutil>Toca a una para saludarla.</Sutil>
        )}

        <Tarjeta>
          <Texto style={estilos.rotulo}>Cómo se vive aquí</Texto>
          <Sutil>
            Están bien cuidadas: comen todos los días, duermen calientes y nadie les puede
            hacer nada. No hay barras que bajen ni hambre que pasar. Lo único que sigue
            corriendo es la edad, así que todas terminan haciéndose viejas, y aquí se
            quedan.
          </Sutil>
        </Tarjeta>
      </ScrollView>
    </View>
  );
}

/** "1 caricia", "3 caricias": el singular canta mucho en una tarjeta. */
function cuenta(cuantas: number, nombre: string): string {
  return `${cuantas} ${cuantas === 1 ? nombre : `${nombre}s`}`;
}

/** El nombre con el que se distingue a cada una en la pantalla. */
function clave(jubilada: Jubilada): string {
  return `${jubilada.adoptada}`;
}

function Ficha({
  jubilada,
  duenyo,
  mia,
  nombreDe,
  mimar,
}: {
  jubilada: Jubilada;
  duenyo: string;
  mia: boolean;
  nombreDe: (uid: string) => string;
  mimar: (que: Mimo) => void;
}) {
  const ahora = Date.now();
  const dias = diasEnLaResidencia(jubilada, ahora);
  return (
    <Tarjeta>
      <Texto style={estilos.rotulo}>{jubilada.nombre}</Texto>
      <Sutil>
        {NOMBRE_EDAD[edadDe(jubilada, ahora)]} · {mia ? 'tuya' : `de ${nombreDe(duenyo)}`} ·{' '}
        {dias === 0 ? 'llegó hoy' : dias === 1 ? '1 día aquí' : `${dias} días aquí`}
      </Sutil>
      <Texto style={estilos.cuentas}>
        {cuenta(pelotazosDe(jubilada), 'pelotazo')} · {cuenta(cariciasDe(jubilada), 'caricia')}
      </Texto>
      <View style={estilos.botones}>
        <Boton
          titulo="La pelota"
          variante="secundario"
          onPress={() => mimar('jugar')}
          estilo={estilos.boton}
        />
        <Boton
          titulo="Caricias"
          variante="secundario"
          onPress={() => mimar('acariciar')}
          estilo={estilos.boton}
        />
      </View>
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espaciado.md, gap: espaciado.md },
  escenario: {
    borderRadius: radio.tarjeta,
    overflow: 'hidden',
    backgroundColor: '#1E2C1B',
    borderWidth: 1,
    borderColor: colores.borde,
    justifyContent: 'flex-end',
  },
  vacio: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: espaciado.lg,
  },
  fila: {
    alignItems: 'flex-end',
    gap: espaciado.md,
    paddingHorizontal: espaciado.sm,
    paddingBottom: espaciado.md,
  },
  sitio: { alignItems: 'center', width: LADO },
  // Igual que el cartel del parque: el fondo pintado es claro a mediodía y
  // sin pastilla el nombre se pierde encima de él.
  nombre: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.micro,
    backgroundColor: 'rgba(10,13,18,0.66)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radio.pastilla,
    textAlign: 'center',
    maxWidth: LADO,
  },
  rotulo: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cuentas: { color: colores.acento, fontSize: escala.pequeno },
  botones: { flexDirection: 'row', gap: espaciado.sm },
  boton: { flex: 1, flexBasis: 0 },
});
