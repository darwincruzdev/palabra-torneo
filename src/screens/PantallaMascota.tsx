import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SelectorColores } from '../components/SelectorColores';
import { coloresClasicos, normalizarColores, type ColoresMascota } from '../game/colores';
import { IMAGENES_ACCESORIOS } from '../components/imagenesAccesorios';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Texto } from '../components/Texto';
import { Boton, Rotulo, Sutil, Tarjeta } from '../components/ui';
import { VistaMascota } from '../components/VistaMascota';
import { SpriteMascota } from '../components/SpriteMascota';
import { CasaMascota } from '../components/CasaMascota';
import { animoDelPuesto, fraseDelPuesto } from '../game/puesto';
import { useApp } from '../estado/AppContext';
import {
  ACCESORIOS,
  catalogo,
  desbloqueadosDe,
  NOMBRES_DE_RANURA,
  RANURAS,
  normalizarAccesorios,
  type AccesoriosMascota,
  type IdAccesorio,
  type Ranura,
} from '../game/accesorios';
import { colorDeTorneo } from '../game/emblema';
import { fechaJuego } from '../game/fecha';
import {
  COMIDAS,
  ESPECIES,
  NECESIDAD_DIARIA,
  TOPE_DESPENSA,
  comioEl,
  tallaDe,
  tamanoDe,
  LARGO_NOMBRE,
  PESO_NORMAL,
  type Especie,
  type Hechura,
  type Estado,
  estadoAhora,
  hechuraDe,
  puedePintarse,
} from '../game/mascotas';
import {
  comidasDeHoy,
  cuandoFue,
  fraseDeVisita,
  ultimasVisitas,
  type VisitaGuardada,
} from '../game/visitas';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  /**
   * De quién es la que se mira. Sin él, o si es el mío, es la mía; si es de
   * otro, se abre de visita: se la puede cuidar, pero lo que es sólo de su
   * dueño —el nombre, su despensa, su libro de visitas— no se toca ni se ve.
   */
  duenyo?: string;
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

const SIN_DESPENSA =
  'Para darle de comer necesitas tu propia mascota en esta liga: la despensa va con ella.';

/**
 * La ficha de tu mascota: cómo está y cómo va.
 *
 * Las barras, la racha, el peso, lo que cuesta cada comida… y la mascota en
 * su sitio, donde se la puede cuidar igual que en el parque: darle de comer a
 * mano, frotarla con la esponja, tirarle la pelota o mimarla. Son los mismos
 * cuidados, no botones que suben una barra.
 *
 * Las barras bajan solas, así que la pantalla se repinta cada veinte segundos
 * aunque nadie toque nada. No se guarda nada al repintar: lo guardado son los
 * números de la última acción, y lo que se enseña se calcula al vuelo.
 */
export function PantallaMascota({ torneoId, duenyo, volver, irAlParque }: Props) {
  const {
    torneos,
    miMascota,
    mascotasDe,
    comidaDe,
    adoptarMascota,
    pintarMascota,
    renombrarMascota,
    ponerAccesorio,
    comprarAccesorio,
    escucharVisitas,
    cargarResumenes,
    jornadas,
    uid,
    puestoDe,
    suerteDe,
  } = useApp();
  const insets = useSafeAreaInsets();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const deVisita = Boolean(duenyo && duenyo !== uid);
  const mia = miMascota(torneoId);
  // La de otro, tal cual está guardada, como en el parque: cerrarle los días
  // es cosa de su dueño.
  const mascota = deVisita ? (mascotasDe(torneoId)[duenyo!] ?? null) : mia;
  const nombreDe = (quien: string) => torneo?.perfiles?.[quien]?.nombre ?? 'Alguien';

  // Mi libro de visitas. El de otro no se lee: es suyo.
  const [visitas, setVisitas] = useState<VisitaGuardada[]>([]);
  const hayMascota = Boolean(mascota);
  useEffect(() => {
    if (deVisita || !hayMascota) return;
    return escucharVisitas(torneoId, setVisitas);
  }, [deVisita, hayMascota, torneoId, escucharVisitas]);

  // La comida sale de los puntos de todo el historial, que sólo llega con esto.
  useEffect(() => {
    if (torneo) cargarResumenes(torneo.id);
  }, [torneo, cargarResumenes]);

  const [, repintar] = useState(0);
  const [cuidando, setCuidando] = useState(false);
  useEffect(() => {
    const t = setInterval(() => repintar((n) => n + 1), REFRESCO_MS);
    return () => clearInterval(t);
  }, []);


  const cabecera = (
    <CabeceraTorneo
      nombre={torneo?.nombre ?? 'Mi mascota'}
      torneoId={torneoId}
      detalle={deVisita ? 'De visita' : 'Mi mascota'}
      volver={volver}
      color={colorDeTorneo(torneoId)}
    />
  );

  if (!mascota && deVisita) {
    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <View style={estilos.cuerpo}>
          <Sutil>Esa mascota ya no está en esta liga.</Sutil>
          <Boton titulo="Al parque" variante="secundario" onPress={irAlParque} />
        </View>
      </View>
    );
  }

  if (!mascota) {
    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <Adopcion
          onAdoptar={(especie, nombre, pintura) =>
            adoptarMascota(torneoId, especie, nombre, pintura)
          }
        />
      </View>
    );
  }

  // De quién es, para su puesto en la tabla: brilla o se ensucia por él.
  const suDuenyo = deVisita ? duenyo! : (uid ?? '');
  const puesto = puestoDe(torneoId, suDuenyo);
  const estado = estadoAhora(mascota, Date.now(), suerteDe(torneoId, suDuenyo));
  const porElPuesto = fraseDelPuesto(puesto, deVisita ? nombreDe(duenyo!) : null);
  const comida = comidaDe(torneoId);
  const hoy = fechaJuego();
  // Cuenta también lo que le hayan dado otros: comido es comido.
  const comidoHoy = comioEl(mascota, hoy);
  // Si hoy no hay jornada mía, hoy no ha entrado comida: es el enganche entre
  // jugar la palabra y tener algo que darle.
  const jugadaHoy = Boolean(jornadas[torneoId]?.find((d) => d.fecha === hoy)?.resultados?.[uid ?? '']);

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
      {cabecera}
      <ScrollView
        // Mientras la cuidas, arrastrar es frotar o lanzar, no desplazar.
        scrollEnabled={!cuidando}
        contentContainerStyle={[estilos.cuerpo, { paddingBottom: insets.bottom + espaciado.lg }]}
      >
        {deVisita ? (
          <Texto style={estilos.nombre}>
            {mascota.nombre} · de {nombreDe(duenyo!)}
          </Texto>
        ) : (
          <Nombre
            nombre={mascota.nombre}
            renombrar={(nuevo) => renombrarMascota(torneoId, nuevo)}
          />
        )}
        <Sutil>
          {NOMBRE_ESPECIE[mascota.especie]} · {tallaDe(tamanoDe(mascota))}
        </Sutil>

        <CasaMascota
          torneoId={torneoId}
          mascota={mascota}
          estado={estado}
          comida={comida}
          cuidando={cuidando}
          setCuidando={setCuidando}
          duenyo={deVisita ? duenyo : null}
          sinDespensa={deVisita && !mia ? SIN_DESPENSA : null}
          zona={puesto.zona}
        />

        {!deVisita && puedePintarse(mascota) && (
          <Pintado
            especie={mascota.especie}
            actuales={normalizarColores(mascota.colores)}
            hechura={hechuraDe(estado.peso)}
            pintar={(pintura) => pintarMascota(torneoId, pintura)}
          />
        )}

        <Comentario estado={estado} nombre={mascota.nombre} />
        {porElPuesto && (
          <Texto
            style={[
              estilos.porElPuesto,
              animoDelPuesto(puesto.zona) === 'arriba' && estilos.porElPuestoArriba,
            ]}
          >
            {porElPuesto}
          </Texto>
        )}

        <Tarjeta>
          <Barra nombre="Hambre" valor={estado.hambre} />
          <Barra nombre="Limpieza" valor={estado.limpieza} />
          <Barra nombre="Felicidad" valor={estado.felicidad} />
          <Barra nombre="Salud" valor={estado.salud} />
        </Tarjeta>

        <View style={estilos.botones}>
          <Boton
            titulo={cuidando ? 'Ya está' : 'Cuidarla'}
            variante={cuidando ? 'secundario' : 'principal'}
            onPress={() => setCuidando(!cuidando)}
            estilo={estilos.boton}
          />
          <Boton
            titulo="Al parque"
            variante="secundario"
            onPress={irAlParque}
            estilo={estilos.boton}
          />
        </View>

        <Tarjeta>
          <Fila
            etiqueta="Hoy ha comido"
            valor={`${comidoHoy}/${NECESIDAD_DIARIA}`}
            flojo={comidoHoy < NECESIDAD_DIARIA}
          />
          {!deVisita && <Fila etiqueta="Comida" valor={`${comida}`} />}
          <Fila etiqueta="Tamaño" valor={tallaDe(tamanoDe(mascota))} />
          <Fila etiqueta="Peso" valor={comoVaDePeso(estado.peso)} />
        </Tarjeta>

        {/*
          De visita, lo que importa de la comida es la tuya: es la que gastas.
        */}
        {deVisita && (
          <Tarjeta>
            {mia ? (
              <>
                <Fila etiqueta="Tu comida en esta liga" valor={`${comida}`} flojo={comida === 0} />
                <Sutil>Lo que le des a {mascota.nombre} sale de tu despensa.</Sutil>
              </>
            ) : (
              <Sutil>{SIN_DESPENSA} Bañarla, jugar con ella y mimarla sí puedes.</Sutil>
            )}
          </Tarjeta>
        )}

        {!deVisita && (
          <Tienda
            especie={mascota.especie}
            hechura={hechuraDe(estado.peso)}
            pintura={normalizarColores(mascota.colores)}
            puntos={comida}
            puestos={normalizarAccesorios(mascota.accesorios)}
            comprados={desbloqueadosDe(mascota)}
            poner={(ranura, id) => ponerAccesorio(torneoId, ranura, id)}
            comprar={(id) => comprarAccesorio(torneoId, id)}
          />
        )}

        {!deVisita && <Visitas visitas={visitas} hoy={hoy} nombreDe={nombreDe} />}

        {!deVisita && !jugadaHoy && (
          <Tarjeta>
            <Texto style={estilos.llamada}>
              Juega la palabra de hoy para conseguir comida.
            </Texto>
          </Tarjeta>
        )}

        {!deVisita && (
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
        )}

        {!deVisita && (
          <Sutil>
            Cada punto de la jornada es una comida, y necesita {NECESIDAD_DIARIA} al día para
            estar sana y seguir creciendo. Se guardan hasta {TOPE_DESPENSA} de un día para
            otro. Bañarla, jugar con ella y mimarla no cuestan nada.
          </Sutil>
        )}
      </ScrollView>
    </View>
  );
}

/**
 * Quién ha venido a cuidarla, de lo más nuevo a lo más viejo, y quién le ha
 * dado de comer hoy: para enterarse de que alguien te la está cebando, o de
 * quién la sacó de un apuro.
 */
function Visitas({
  visitas,
  hoy,
  nombreDe,
}: {
  visitas: VisitaGuardada[];
  hoy: string;
  nombreDe: (uid: string) => string;
}) {
  const ahora = Date.now();
  const hoyComio = comidasDeHoy(visitas, hoy);
  return (
    <Tarjeta>
      <Rotulo>Visitas</Rotulo>
      {visitas.length === 0 ? (
        <Sutil>Todavía no ha venido nadie a verla.</Sutil>
      ) : (
        <>
          {hoyComio.length > 0 && (
            <Texto style={estilos.resumen}>
              Hoy le han dado de comer:{' '}
              {hoyComio.map((c) => `${nombreDe(c.quien)} ${c.veces}`).join(', ')}
            </Texto>
          )}
          {ultimasVisitas(visitas).map((v) => (
            <View key={v.id} style={estilos.fila}>
              <Texto style={estilos.visitaQue} numberOfLines={1}>
                {fraseDeVisita(v, nombreDe(v.quien))}
              </Texto>
              <Texto style={estilos.visitaCuando}>{cuandoFue(v.cuando, ahora)}</Texto>
            </View>
          ))}
        </>
      )}
    </Tarjeta>
  );
}

/** Su nombre. Tocándolo se cambia. */
function Nombre({
  nombre,
  renombrar,
}: {
  nombre: string;
  renombrar: (nuevo: string) => void;
}) {
  const [nuevo, setNuevo] = useState<string | null>(null);

  if (nuevo === null) {
    return (
      <Pressable
        onPress={() => setNuevo(nombre)}
        accessibilityRole="button"
        accessibilityLabel={`${nombre}. Cambiar nombre`}
        style={estilos.nombreFila}
      >
        <Texto style={estilos.nombre}>{nombre}</Texto>
        <Texto style={estilos.lapiz}>✎</Texto>
      </Pressable>
    );
  }

  const listo = nuevo.trim().length > 0;
  const guardar = () => {
    if (!listo) return;
    renombrar(nuevo);
    setNuevo(null);
  };
  return (
    <View style={estilos.renombrar}>
      <TextInput
        value={nuevo}
        onChangeText={setNuevo}
        onSubmitEditing={guardar}
        maxLength={LARGO_NOMBRE}
        autoFocus
        selectTextOnFocus
        placeholder={nombre}
        placeholderTextColor={colores.textoTenue}
        style={estilos.campo}
        accessibilityLabel="Nuevo nombre"
      />
      <View style={estilos.botones}>
        <Boton
          titulo="Guardar"
          onPress={guardar}
          deshabilitado={!listo}
          estilo={estilos.boton}
        />
        <Boton
          titulo="Cancelar"
          variante="secundario"
          onPress={() => setNuevo(null)}
          estilo={estilos.boton}
        />
      </View>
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
    ? `${nombre} está enferma. Una manzana la cura.`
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

/**
 * La tienda: lo que se le puede poner, y lo que cuesta.
 *
 * Cada accesorio se compra una vez con puntos de la despensa (1 punto = 1 de
 * comida) y al comprarlo se lo pone. Lo comprado se pone y se quita gratis.
 * Una ranura, una cosa: ponerle unas gafas le quita las otras, pero cada
 * ranura va a lo suyo.
 *
 * Arriba, el probador: tocar un artículo se lo prueba encima de lo que ya
 * lleva, sin comprar nada. Las pestañas filtran por ranura, y dentro de cada
 * una va del más barato al más caro.
 */
function Tienda({
  especie,
  hechura,
  pintura,
  puntos,
  puestos,
  comprados,
  poner,
  comprar,
}: {
  especie: Especie;
  hechura: Hechura;
  pintura: ColoresMascota | null;
  puntos: number;
  puestos: AccesoriosMascota;
  comprados: IdAccesorio[];
  poner: (ranura: Ranura, id: IdAccesorio | null) => void;
  comprar: (id: IdAccesorio) => Promise<string | null>;
}) {
  const [filtro, setFiltro] = useState<Ranura | null>(null);
  const [probando, setProbando] = useState<IdAccesorio | null>(null);
  const [comprando, setComprando] = useState<IdAccesorio | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  const alComprar = async (id: IdAccesorio) => {
    setComprando(id);
    setFallo(null);
    const motivo = await comprar(id);
    setFallo(motivo);
    setComprando(null);
    if (!motivo) setProbando(null);
  };

  const enElProbador: AccesoriosMascota = probando
    ? { ...puestos, [ACCESORIOS[probando].ranura]: probando }
    : puestos;

  return (
    <Tarjeta>
      <View style={estilos.cabeceraTienda}>
        <Rotulo>Tienda</Rotulo>
        <Texto style={estilos.puntos}>
          {puntos} {puntos === 1 ? 'punto' : 'puntos'}
        </Texto>
      </View>

      <View style={estilos.probador}>
        <SpriteMascota
          especie={especie}
          estado="idle"
          lado={LADO_PROBADOR}
          hechura={hechura}
          colores={pintura}
          accesorios={enElProbador}
        />
        {probando && (
          <Texto style={estilos.probandoTexto}>{ACCESORIOS[probando].nombre}</Texto>
        )}
      </View>

      <View style={estilos.pestanas} accessibilityRole="tablist">
        {([null, ...RANURAS] as (Ranura | null)[]).map((r) => {
          const activa = filtro === r;
          return (
            <Pressable
              key={r ?? 'todo'}
              onPress={() => setFiltro(r)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              style={[estilos.pestana, activa && estilos.pestanaActiva]}
            >
              <Texto style={[estilos.pestanaTexto, activa && estilos.pestanaTextoActiva]}>
                {r ? NOMBRES_DE_RANURA[r] : 'Todo'}
              </Texto>
            </Pressable>
          );
        })}
      </View>

      {catalogo(filtro ?? undefined).map((id) => {
        const { ranura, nombre, precio } = ACCESORIOS[id];
        const tiene = comprados.includes(id);
        const puesto = puestos[ranura] === id;
        const falta = precio - puntos;
        const elegido = probando === id;
        return (
          <View key={id} style={[estilos.articulo, elegido && estilos.articuloElegido]}>
            <Pressable
              onPress={() => setProbando(elegido ? null : id)}
              accessibilityRole="button"
              accessibilityState={{ selected: elegido }}
              accessibilityLabel={`Probarle ${nombre}`}
              style={estilos.articuloPrueba}
            >
              <View style={estilos.escaparate}>
                <Image
                  source={IMAGENES_ACCESORIOS[id].frente}
                  resizeMode="contain"
                  fadeDuration={0}
                  style={estilos.miniatura}
                />
              </View>
              <View style={estilos.articuloTexto}>
                <Texto style={estilos.articuloNombre}>{nombre}</Texto>
                {!tiene && falta > 0 ? (
                  <Texto style={estilos.falta}>
                    Te {falta === 1 ? 'falta 1 punto' : `faltan ${falta} puntos`}
                  </Texto>
                ) : (
                  !filtro && <Texto style={estilos.falta}>{NOMBRES_DE_RANURA[ranura]}</Texto>
                )}
              </View>
            </Pressable>
            {tiene ? (
              <Pressable
                onPress={() => {
                  poner(ranura, puesto ? null : id);
                  if (elegido) setProbando(null);
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: puesto }}
                accessibilityLabel={`Llevar ${nombre}`}
                style={[estilos.prenda, puesto && estilos.prendaPuesta]}
              >
                <Texto style={[estilos.prendaTexto, puesto && estilos.prendaTextoPuesta]}>
                  {puesto ? 'Puesto' : 'Ponérselo'}
                </Texto>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => alComprar(id)}
                disabled={falta > 0 || comprando !== null}
                accessibilityRole="button"
                accessibilityState={{ disabled: falta > 0 }}
                accessibilityLabel={`Comprar ${nombre} por ${precio} ${precio === 1 ? 'punto' : 'puntos'}`}
                style={[estilos.comprar, falta > 0 && estilos.comprarNo]}
              >
                <Texto style={[estilos.comprarTexto, falta > 0 && estilos.comprarTextoNo]}>
                  {comprando === id ? 'Comprando…' : `${precio} ${precio === 1 ? 'pt' : 'pts'}`}
                </Texto>
              </Pressable>
            )}
          </View>
        );
      })}
      {fallo && <Texto style={estilos.aviso}>{fallo}</Texto>}
      <Sutil>Toca uno para probárselo. Se pagan con la comida de la despensa.</Sutil>
    </Tarjeta>
  );
}

/** El probador de la tienda: lo justo para que quepan las alas y el aura. */
const LADO_PROBADOR = 112;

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

/**
 * Pintar una vez una mascota de antes de que hubiera colores.
 *
 * Las nuevas los eligen al adoptarlas; éstas no tuvieron ocasión, así que se
 * les da una, gratis. En cuanto se guardan, quedan fijos y esto desaparece.
 */
function Pintado({
  especie,
  actuales,
  hechura,
  pintar,
}: {
  especie: Especie;
  actuales: ColoresMascota | null;
  hechura: Hechura;
  pintar: (pintura: ColoresMascota) => Promise<string | null>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pintura, setPintura] = useState<ColoresMascota>(() => actuales ?? coloresClasicos(especie));
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const guardar = async () => {
    setGuardando(true);
    setFallo(null);
    const motivo = await pintar(pintura);
    setGuardando(false);
    if (motivo) setFallo(motivo);
    else setAbierto(false);
  };

  return (
    <>
      <Boton titulo="🎨 Elegir sus colores" variante="secundario" onPress={() => setAbierto(true)} />
      <Modal
        visible={abierto}
        transparent
        animationType="fade"
        onRequestClose={() => setAbierto(false)}
      >
        <View style={estilos.velo}>
          <ScrollView
            style={estilos.lienzo}
            contentContainerStyle={estilos.lienzoDentro}
            keyboardShouldPersistTaps="handled"
          >
            <Texto style={estilos.tituloLienzo}>Sus colores</Texto>
            <SelectorColores
              especie={especie}
              hechura={hechura}
              valor={pintura}
              onCambio={setPintura}
            />
            {fallo && <Texto style={estilos.aviso}>{fallo}</Texto>}
            <Sutil>Sólo se pintan una vez.</Sutil>
            <View style={estilos.botones}>
              <Boton
                titulo="Cancelar"
                variante="secundario"
                onPress={() => setAbierto(false)}
                estilo={estilos.boton}
              />
              <Boton titulo="Guardar" onPress={guardar} cargando={guardando} estilo={estilos.boton} />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/** Elegir especie y ponerle nombre. Sólo la primera vez, y por liga. */
function Adopcion({
  onAdoptar,
}: {
  onAdoptar: (especie: Especie, nombre: string, pintura: ColoresMascota) => void;
}) {
  const [especie, setEspecie] = useState<Especie>('panda');
  const [nombre, setNombre] = useState('');
  // Cada especie empieza con los suyos: las paletas no valen de una a otra.
  const [pintura, setPintura] = useState<ColoresMascota>(() => coloresClasicos('panda'));
  const elegir = (cual: Especie) => {
    if (cual !== especie) setPintura(coloresClasicos(cual));
    setEspecie(cual);
  };
  const listo = nombre.trim().length > 0;

  return (
    <ScrollView contentContainerStyle={estilos.cuerpo}>
      <Rotulo>Elige una</Rotulo>
      <View style={estilos.corral}>
        {ESPECIES.map((cual) => (
          <Pressable
            key={cual}
            onPress={() => elegir(cual)}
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

      <Rotulo>Sus colores</Rotulo>
      <SelectorColores especie={especie} valor={pintura} onCambio={setPintura} />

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
        onPress={() => onAdoptar(especie, nombre, pintura)}
        deshabilitado={!listo}
      />
      <Sutil>
        Es tuya para esta liga y no se puede cambiar por otra, ni sus colores; el nombre sí.
        En otra liga puedes tener otra distinta.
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
  nombreFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaciado.sm,
  },
  lapiz: { color: colores.textoTenue, fontSize: escala.pequeno },
  renombrar: { gap: espaciado.sm },
  escenario: { alignItems: 'center', justifyContent: 'center', paddingVertical: espaciado.sm },
  comentario: { color: colores.presente, textAlign: 'center' },
  porElPuesto: { color: colores.textoSuave, textAlign: 'center', fontSize: 13 },
  porElPuestoArriba: { color: colores.oro },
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
  cabeceraTienda: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  puntos: { color: colores.oro, fontFamily: fuentes.cuerpoFuerte, fontSize: 15 },
  probador: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: espaciado.lg,
    borderRadius: radio.md,
    backgroundColor: colores.elevado,
    gap: espaciado.xs,
  },
  probandoTexto: { color: colores.textoSuave, fontSize: 13 },
  pestanas: { flexDirection: 'row', gap: espaciado.xs },
  pestana: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  pestanaActiva: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  pestanaTexto: { color: colores.textoSuave, fontSize: 12 },
  pestanaTextoActiva: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte },
  articulo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: espaciado.md,
    paddingVertical: espaciado.xs,
    paddingHorizontal: espaciado.xs,
    borderRadius: radio.md,
  },
  articuloElegido: { backgroundColor: colores.elevado },
  articuloPrueba: {
    flex: 1,
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.md,
  },
  escaparate: {
    width: 48,
    height: 36,
    borderRadius: 8,
    backgroundColor: colores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniatura: {
    width: 36,
    height: 26,
    ...(Platform.select({ web: { imageRendering: 'pixelated' } as object, default: {} }) as object),
  },
  // Si no cabe todo en una línea, el botón baja y el nombre se queda entero.
  articuloTexto: { flex: 1, minWidth: 110 },
  articuloNombre: { color: colores.texto, fontSize: 15 },
  falta: { color: colores.textoTenue, fontSize: 12 },
  comprar: {
    marginLeft: 'auto',
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    borderRadius: 999,
    backgroundColor: colores.correcta,
  },
  comprarNo: { backgroundColor: colores.elevado },
  comprarTexto: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte, fontSize: 13 },
  comprarTextoNo: { color: colores.textoTenue },
  prenda: {
    marginLeft: 'auto',
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.elevado,
  },
  prendaPuesta: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  prendaTexto: { color: colores.textoSuave, fontSize: 13 },
  prendaTextoPuesta: { color: colores.texto },
  llamada: {
    color: colores.acento,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    textAlign: 'center',
  },
  filaValor: { color: colores.texto },
  resumen: { color: colores.texto, paddingVertical: 4 },
  visitaQue: { color: colores.texto, flex: 1 },
  visitaCuando: { color: colores.textoSuave, marginLeft: espaciado.sm },

  velo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: espaciado.md,
  },
  lienzo: {
    flexGrow: 0,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  lienzoDentro: { padding: espaciado.lg, gap: espaciado.md },
  tituloLienzo: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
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
