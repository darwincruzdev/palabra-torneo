import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Texto } from '../components/Texto';
import { Boton, Rotulo, Sutil, Tarjeta } from '../components/ui';
import { VistaMascota } from '../components/VistaMascota';
import { SpriteMascota } from '../components/SpriteMascota';
import { useApp } from '../estado/AppContext';
import { colorDeTorneo } from '../game/emblema';
import { fechaJuego } from '../game/fecha';
import {
  COMIDAS,
  ESPECIES,
  NECESIDAD_DIARIA,
  TOPE_DESPENSA,
  comidoEl,
  tallaDe,
  tamanoDe,
  LARGO_NOMBRE,
  PESO_NORMAL,
  type Especie,
  type Estado,
  estadoAhora,
  hechuraDe,
} from '../game/mascotas';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  volver?: () => void;
  irAlParque: () => void;
};

/** Cada cuánto se repintan las barras para que bajen a la vista. */
const REFRESCO_MS = 20_000;

const NOMBRE_ESPECIE: Record<Especie, string> = {
  conejo: 'Conejo',
  gatito: 'Gato',
  hamster: 'Hámster',
  panda: 'Panda',
  rana: 'Rana',
};

/**
 * La ficha de tu mascota: cómo está y cómo va.
 *
 * Aquí **no se la cuida**. Esto es la hoja de datos —las barras, la racha, el
 * peso, lo que cuesta cada comida— y cuidarla se hace en el parque, donde se
 * le puede dar de comer a mano, frotarla con la esponja o tirarle la pelota.
 * Un botón que sube una barra no es cuidar a nadie.
 *
 * Las barras bajan solas, así que la pantalla se repinta cada veinte segundos
 * aunque nadie toque nada. No se guarda nada al repintar: lo guardado son los
 * números de la última acción, y lo que se enseña se calcula al vuelo.
 */
export function PantallaMascota({ torneoId, volver, irAlParque }: Props) {
  const { torneos, miMascota, comidaDe, adoptarMascota, cargarResumenes, jornadas, uid } =
    useApp();
  const insets = useSafeAreaInsets();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const mascota = miMascota(torneoId);

  // La comida sale de los puntos de todo el historial, que sólo llega con esto.
  useEffect(() => {
    if (torneo) cargarResumenes(torneo.id);
  }, [torneo, cargarResumenes]);

  const [, repintar] = useState(0);
  useEffect(() => {
    const t = setInterval(() => repintar((n) => n + 1), REFRESCO_MS);
    return () => clearInterval(t);
  }, []);


  const cabecera = (
    <CabeceraTorneo
      nombre={torneo?.nombre ?? 'Mi mascota'}
      torneoId={torneoId}
      detalle="Mi mascota"
      volver={volver}
      color={colorDeTorneo(torneoId)}
    />
  );

  if (!mascota) {
    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <Adopcion onAdoptar={(especie, nombre) => adoptarMascota(torneoId, especie, nombre)} />
      </View>
    );
  }

  const estado = estadoAhora(mascota, Date.now());
  const comida = comidaDe(torneoId);
  const hoy = fechaJuego();
  const comidoHoy = comidoEl(mascota, hoy);
  // Si hoy no hay jornada mía, hoy no ha entrado comida: es el enganche entre
  // jugar la palabra y tener algo que darle.
  const jugadaHoy = Boolean(jornadas[torneoId]?.find((d) => d.fecha === hoy)?.resultados?.[uid ?? '']);

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
      {cabecera}
      <ScrollView
        contentContainerStyle={[estilos.cuerpo, { paddingBottom: insets.bottom + espaciado.lg }]}
      >
        <Texto style={estilos.nombre}>{mascota.nombre}</Texto>
        <Sutil>
          {NOMBRE_ESPECIE[mascota.especie]} · {tallaDe(tamanoDe(mascota))}
        </Sutil>

        <Pressable
          onPress={irAlParque}
          accessibilityRole="button"
          accessibilityLabel={`Cuidar a ${mascota.nombre} en el parque`}
          style={estilos.escenario}
        >
          <VistaMascota mascota={mascota} estado={estado} lado={200} ritmo="lento" />
        </Pressable>

        <Comentario estado={estado} nombre={mascota.nombre} />

        <Tarjeta>
          <Barra nombre="Hambre" valor={estado.hambre} />
          <Barra nombre="Limpieza" valor={estado.limpieza} />
          <Barra nombre="Felicidad" valor={estado.felicidad} />
          <Barra nombre="Salud" valor={estado.salud} />
        </Tarjeta>

        <Boton titulo="Cuidarla en el parque" onPress={irAlParque} />

        <Tarjeta>
          <Fila
            etiqueta="Hoy ha comido"
            valor={`${comidoHoy}/${NECESIDAD_DIARIA}`}
            flojo={comidoHoy < NECESIDAD_DIARIA}
          />
          <Fila etiqueta="Comida" valor={`${comida}`} />
          <Fila etiqueta="Tamaño" valor={tallaDe(tamanoDe(mascota))} />
          <Fila etiqueta="Peso" valor={comoVaDePeso(estado.peso)} />
        </Tarjeta>

        {!jugadaHoy && (
          <Tarjeta>
            <Texto style={estilos.llamada}>
              Juega la palabra de hoy para conseguir comida.
            </Texto>
          </Tarjeta>
        )}

        <Tarjeta>
          <Rotulo>La despensa</Rotulo>
          {(['manzana', 'galleta', 'tarta'] as const).map((cual) => (
            <Fila
              key={cual}
              etiqueta={`${COMIDAS[cual].emoji}  ${COMIDAS[cual].nombre}`}
              valor={`${COMIDAS[cual].coste} de comida`}
            />
          ))}
        </Tarjeta>

        <Sutil>
          Cada punto de la jornada es una comida, y necesita {NECESIDAD_DIARIA} al día para
          estar sana y seguir creciendo. Se guardan hasta {TOPE_DESPENSA} de un día para
          otro. Bañarla, jugar con ella y mimarla no cuestan nada, y todo se hace en el
          parque.
        </Sutil>
      </ScrollView>
    </View>
  );
}

function comoVaDePeso(peso: number): string {
  const diferencia = peso - PESO_NORMAL;
  if (diferencia > 20) return 'se está poniendo gordita';
  if (diferencia > 8) return 'un poco rellenita';
  if (diferencia < -20) return 'muy flaca';
  if (diferencia < -8) return 'algo delgada';
  return 'en su peso';
}

/** Lo que hay que arreglar, dicho en una frase. */
function Comentario({ estado, nombre }: { estado: Estado; nombre: string }) {
  const frase = estado.enferma
    ? `${nombre} está enferma. Dale de comer y báñala y se le pasará.`
    : estado.hambre < 25
      ? `${nombre} tiene hambre.`
      : estado.limpieza < 25
        ? `${nombre} está hecha un asco.`
        : estado.felicidad < 25
          ? `${nombre} se aburre.`
          : null;
  if (!frase) return null;
  return <Texto style={estilos.comentario}>{frase}</Texto>;
}

function colorDeBarra(valor: number): string {
  if (valor < 25) return colores.peligro;
  if (valor < 55) return colores.presente;
  return colores.correcta;
}

function Barra({ nombre, valor }: { nombre: string; valor: number }) {
  return (
    <View style={estilos.barraFila}>
      <Texto style={estilos.barraNombre}>{nombre}</Texto>
      <View style={estilos.carril}>
        <View
          style={[
            estilos.relleno,
            { width: `${Math.round(valor)}%`, backgroundColor: colorDeBarra(valor) },
          ]}
        />
      </View>
      <Texto style={estilos.barraCifra}>{Math.round(valor)}</Texto>
    </View>
  );
}

function Fila({
  etiqueta,
  valor,
  flojo,
}: {
  etiqueta: string;
  valor: string;
  /** En rojo, para lo que hay que arreglar hoy. */
  flojo?: boolean;
}) {
  return (
    <View style={estilos.fila}>
      <Texto style={estilos.filaEtiqueta}>{etiqueta}</Texto>
      <Texto style={[estilos.filaValor, flojo && estilos.filaFloja]}>{valor}</Texto>
    </View>
  );
}

/** Elegir especie y ponerle nombre. Sólo la primera vez, y por liga. */
function Adopcion({
  onAdoptar,
}: {
  onAdoptar: (especie: Especie, nombre: string) => void;
}) {
  const [especie, setEspecie] = useState<Especie>('panda');
  const [nombre, setNombre] = useState('');
  const listo = nombre.trim().length > 0;

  return (
    <ScrollView contentContainerStyle={estilos.cuerpo}>
      <Rotulo>Elige una</Rotulo>
      <View style={estilos.corral}>
        {ESPECIES.map((cual) => (
          <Pressable
            key={cual}
            onPress={() => setEspecie(cual)}
            accessibilityRole="radio"
            accessibilityState={{ selected: cual === especie }}
            accessibilityLabel={NOMBRE_ESPECIE[cual]}
            style={[estilos.jaula, cual === especie && estilos.jaulaElegida]}
          >
            <SpriteMascota
              especie={cual}
              estado={cual === especie ? 'happy' : 'idle'}
              lado={72}
              ritmo="lento"
              desfase={ESPECIES.indexOf(cual) / ESPECIES.length}
            />
            <Texto style={estilos.nombreEspecie}>{NOMBRE_ESPECIE[cual]}</Texto>
          </Pressable>
        ))}
      </View>

      <Rotulo>Cómo se llama</Rotulo>
      <TextInput
        value={nombre}
        onChangeText={setNombre}
        maxLength={LARGO_NOMBRE}
        placeholder="Tomate"
        placeholderTextColor={colores.textoTenue}
        style={estilos.campo}
        accessibilityLabel="Nombre de la mascota"
      />

      <Boton
        titulo="Adoptar"
        onPress={() => onAdoptar(especie, nombre)}
        deshabilitado={!listo}
      />
      <Sutil>
        Es tuya para esta liga y no se puede cambiar después. En otra liga puedes tener
        otra distinta.
      </Sutil>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cuerpo: { padding: espaciado.md, gap: espaciado.md },
  nombre: {
    fontFamily: fuentes.titular,
    fontSize: escala.titulo,
    color: colores.texto,
    textAlign: 'center',
  },
  escenario: { alignItems: 'center', justifyContent: 'center', paddingVertical: espaciado.sm },
  comentario: { color: colores.presente, textAlign: 'center' },
  aviso: { color: colores.peligro, textAlign: 'center' },
  botones: { flexDirection: 'row', gap: espaciado.sm },
  boton: { flex: 1 },

  barraFila: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm, paddingVertical: 4 },
  barraNombre: { color: colores.textoSuave, width: 78, fontSize: escala.pequeno },
  carril: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colores.elevado,
    overflow: 'hidden',
  },
  relleno: { height: 8, borderRadius: 4 },
  barraCifra: { color: colores.textoSuave, width: 28, textAlign: 'right', fontSize: escala.pequeno },

  fila: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  filaEtiqueta: { color: colores.textoSuave },
  filaFloja: { color: colores.penalizacion },
  llamada: {
    color: colores.acento,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    textAlign: 'center',
  },
  filaValor: { color: colores.texto },

  corral: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm, justifyContent: 'center' },
  jaula: {
    alignItems: 'center',
    padding: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  jaulaElegida: { borderColor: colores.acento, backgroundColor: colores.elevado },
  nombreEspecie: { color: colores.textoSuave, fontSize: escala.pequeno },
  campo: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
    color: colores.texto,
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.normal,
  },
});
