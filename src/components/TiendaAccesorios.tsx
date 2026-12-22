import { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Texto } from './Texto';
import { SpriteMascota } from './SpriteMascota';
import { IMAGENES_ACCESORIOS } from './imagenesAccesorios';
import {
  ACCESORIOS,
  catalogo,
  NOMBRES_DE_RANURA,
  RANURAS,
  type AccesoriosMascota,
  type IdAccesorio,
  type Ranura,
} from '../game/accesorios';
import type { ColoresMascota } from '../game/colores';
import type { Especie, Hechura } from '../game/mascotas';
import {
  NIVELES,
  NIVEL_MAXIMO,
  NOMBRE_ESPECIE,
  POR_NIVEL,
  nivelDesbloqueado,
  nombreDeNivel,
  requisitoDe,
} from '../game/tiers';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

/**
 * La tienda de accesorios, en su propia vista.
 *
 * Cada accesorio se compra una vez con puntos de la despensa (1 punto = 1 de
 * comida) y al comprarlo se lo pone. Lo comprado se pone y se quita gratis.
 * Una ranura, una cosa: ponerle unas gafas le quita las otras, pero cada
 * ranura va a lo suyo.
 *
 * Arriba, fijo, el probador: la mascota con lo que lleva y lo que se está
 * probando. Debajo, el catálogo en cuadrícula, del más barato al más caro.
 * Tocar algo comprado se lo pone o se lo quita; tocar algo por comprar sólo
 * se lo prueba. Comprar es siempre un botón aparte, en el probador, y lo caro
 * pide una segunda pulsación: así no se compra nada al desplazar la lista.
 */
type Props = {
  visible: boolean;
  cerrar: () => void;
  especie: Especie;
  hechura: Hechura;
  pintura: ColoresMascota | null;
  puntos: number;
  puestos: AccesoriosMascota;
  comprados: IdAccesorio[];
  poner: (ranura: Ranura, id: IdAccesorio | null) => void;
  comprar: (id: IdAccesorio) => Promise<string | null>;
  /** El escaparate de mascotas. Sin esto, la tienda es sólo de accesorios. */
  mascotas?: Escaparate;
};

/**
 * Lo que la tienda necesita saber del escaparate de mascotas.
 *
 * Las doce se ven siempre, tenga el nivel que tenga: la progresión sólo
 * motiva si se ve lo que hay por delante. Lo que cambia con el nivel es
 * cuáles se pueden elegir.
 */
export type Escaparate = {
  /** Cuántas ha jubilado: de ahí sale hasta dónde llega. */
  jubiladas: number;
  /** Días que le faltan a la de ahora para ser adulta. Cero si ya lo es. */
  diasParaJubilar: number;
  /** Por qué no se la puede jubilar hoy, o null si sí. */
  impedimento: string | null;
  /** Cambios regalados por un código que le quedan sin gastar. */
  cambiosLibres: number;
  /** Abrir el relevo con esa especie ya marcada. */
  elegir: (especie: Especie, con: 'jubilar' | 'codigo') => void;
};

/** Las dos mitades de la tienda. */
type Seccion = 'accesorios' | 'mascotas';

/** Desde aquí la tienda es una hoja centrada; por debajo, pantalla entera. */
const ANCHO_HOJA = 600;
/** Lo más ancha que se pone la hoja en un monitor. */
const TOPE_HOJA = 560;
/** Con este ancho de catálogo caben tres tarjetas por fila. */
const ANCHO_TRES = 440;
/** Lo justo para que quepan las alas y el aura. */
const LADO_PROBADOR = 116;
/** A partir de este precio, comprar pide confirmación. */
const PRECIO_CARO = 25;
/** El bicho dentro de su tarjeta del escaparate. */
const LADO_BICHO = 64;

const pts = (n: number) => `${n} ${n === 1 ? 'pt' : 'pts'}`;

export function TiendaAccesorios({
  visible,
  cerrar,
  especie,
  hechura,
  pintura,
  puntos,
  puestos,
  comprados,
  poner,
  comprar,
  mascotas,
}: Props) {
  const ventana = useWindowDimensions();
  const ancha = ventana.width >= ANCHO_HOJA;
  const anchoHoja = ancha ? Math.min(TOPE_HOJA, ventana.width - espaciado.xl * 2) : ventana.width;
  // Sin el borde de la hoja, que también ocupa.
  const anchoCatalogo = anchoHoja - espaciado.md * 2 - (ancha ? 2 : 0);
  const columnas = anchoCatalogo >= ANCHO_TRES ? 3 : 2;
  const anchoTarjeta = Math.floor((anchoCatalogo - espaciado.sm * (columnas - 1)) / columnas);

  const [seccion, setSeccion] = useState<Seccion>('accesorios');
  const [filtro, setFiltro] = useState<Ranura | null>(null);
  const [probando, setProbando] = useState<IdAccesorio | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [comprando, setComprando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const probar = (id: IdAccesorio | null) => {
    setProbando(id);
    setConfirmando(false);
    setFallo(null);
  };

  const salir = () => {
    probar(null);
    cerrar();
  };

  const alComprar = async (id: IdAccesorio) => {
    if (ACCESORIOS[id].precio >= PRECIO_CARO && !confirmando) {
      setConfirmando(true);
      return;
    }
    setComprando(true);
    setFallo(null);
    const motivo = await comprar(id);
    setComprando(false);
    setConfirmando(false);
    if (motivo) setFallo(motivo);
    else setProbando(null);
  };

  const enElProbador: AccesoriosMascota = probando
    ? { ...puestos, [ACCESORIOS[probando].ranura]: probando }
    : puestos;

  const hoja = (
    <SafeAreaView
      edges={ancha ? [] : ['top', 'bottom', 'left', 'right']}
      style={[
        estilos.hoja,
        ancha
          ? { width: anchoHoja, height: Math.min(ventana.height - espaciado.xl * 2, 860) }
          : estilos.hojaEntera,
      ]}
    >
      <View style={estilos.cabecera}>
        <Texto style={estilos.titulo}>Tienda</Texto>
        <View style={estilos.saldo} accessibilityLabel={`Tienes ${puntos} puntos`}>
          <Texto style={estilos.saldoCifra}>{puntos}</Texto>
          <Texto style={estilos.saldoUnidad}>{puntos === 1 ? 'pt' : 'pts'}</Texto>
        </View>
        <Pressable
          onPress={salir}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la tienda"
          hitSlop={8}
          style={({ pressed }) => [estilos.cerrar, pressed && estilos.cerrarPulsado]}
        >
          <Texto style={estilos.cerrarTexto}>✕</Texto>
        </Pressable>
      </View>

      {mascotas && (
        <View style={estilos.secciones} accessibilityRole="tablist">
          {(['accesorios', 'mascotas'] as Seccion[]).map((cual) => {
            const activa = seccion === cual;
            return (
              <Pressable
                key={cual}
                onPress={() => {
                  setSeccion(cual);
                  probar(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: activa }}
                style={[estilos.seccion, activa && estilos.seccionActiva]}
              >
                <Texto
                  style={[estilos.seccionTexto, activa && estilos.seccionTextoActiva]}
                >
                  {cual === 'accesorios' ? 'Accesorios' : 'Mascotas'}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={estilos.probador}>
        <View style={estilos.peana}>
          <SpriteMascota
            especie={especie}
            estado="idle"
            lado={LADO_PROBADOR}
            hechura={hechura}
            colores={pintura}
            accesorios={enElProbador}
          />
        </View>
        <View style={estilos.ficha}>
          {probando ? (
            <Prueba
              id={probando}
              puntos={puntos}
              confirmando={confirmando}
              comprando={comprando}
              fallo={fallo}
              comprar={() => alComprar(probando)}
              quitar={() => probar(null)}
            />
          ) : (
            <Lleva puestos={puestos} />
          )}
        </View>
      </View>

      {mascotas && seccion === 'mascotas' ? (
        <Corral
          escaparate={mascotas}
          actual={especie}
          ancho={anchoTarjeta}
          cerrar={salir}
        />
      ) : (
        <>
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
              <Texto
                numberOfLines={1}
                style={[estilos.pestanaTexto, activa && estilos.pestanaTextoActiva]}
              >
                {r ? NOMBRES_DE_RANURA[r] : 'Todo'}
              </Texto>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={estilos.catalogo}
        contentContainerStyle={estilos.cuadricula}
        showsVerticalScrollIndicator={false}
      >
        {catalogo(filtro ?? undefined).map((id) => {
          const { ranura, nombre, precio } = ACCESORIOS[id];
          const tiene = comprados.includes(id);
          const puesto = puestos[ranura] === id;
          return (
            <Articulo
              key={id}
              id={id}
              ancho={anchoTarjeta}
              estado={puesto ? 'puesto' : tiene ? 'armario' : precio > puntos ? 'caro' : 'venta'}
              elegido={probando === id}
              ranura={filtro ? null : NOMBRES_DE_RANURA[ranura]}
              onPress={() => {
                if (tiene) {
                  poner(ranura, puesto ? null : id);
                  if (probando && ACCESORIOS[probando].ranura === ranura) probar(null);
                } else {
                  probar(probando === id ? null : id);
                }
              }}
              etiqueta={
                tiene
                  ? `${puesto ? 'Quitarle' : 'Ponerle'} ${nombre}`
                  : `Probarle ${nombre}, ${pts(precio)}`
              }
            />
          );
        })}
      </ScrollView>
        </>
      )}
    </SafeAreaView>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType={ancha ? 'fade' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={salir}
    >
      {ancha ? (
        <View style={estilos.velo}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={salir}
            accessibilityLabel="Cerrar la tienda"
          />
          {hoja}
        </View>
      ) : (
        hoja
      )}
    </Modal>
  );
}

/** Lo que lleva puesto ahora, ranura a ranura. */
function Lleva({ puestos }: { puestos: AccesoriosMascota }) {
  return (
    <View style={estilos.lleva}>
      {RANURAS.map((r) => {
        const id = puestos[r];
        return (
          <View key={r} style={estilos.llevaFila}>
            <Texto style={estilos.llevaRanura}>{NOMBRES_DE_RANURA[r]}</Texto>
            <Texto
              numberOfLines={1}
              style={[estilos.llevaNombre, !id && estilos.llevaNada]}
            >
              {id ? ACCESORIOS[id].nombre : '—'}
            </Texto>
          </View>
        );
      })}
    </View>
  );
}

/** El artículo que se está probando y el botón para comprarlo. */
function Prueba({
  id,
  puntos,
  confirmando,
  comprando,
  fallo,
  comprar,
  quitar,
}: {
  id: IdAccesorio;
  puntos: number;
  confirmando: boolean;
  comprando: boolean;
  fallo: string | null;
  comprar: () => void;
  quitar: () => void;
}) {
  const { nombre, precio, ranura } = ACCESORIOS[id];
  const falta = precio - puntos;
  const puede = falta <= 0 && !comprando;
  return (
    <View style={estilos.prueba}>
      <View style={estilos.pruebaCabeza}>
        <View style={estilos.pruebaTexto}>
          <Texto style={estilos.pruebaRanura}>{NOMBRES_DE_RANURA[ranura]}</Texto>
          <Texto style={estilos.pruebaNombre} numberOfLines={2}>
            {nombre}
          </Texto>
        </View>
        <Pressable
          onPress={quitar}
          accessibilityRole="button"
          accessibilityLabel="Dejar de probarlo"
          hitSlop={8}
          style={estilos.quitar}
        >
          <Texto style={estilos.quitarTexto}>✕</Texto>
        </Pressable>
      </View>
      <Pressable
        onPress={comprar}
        disabled={!puede}
        accessibilityRole="button"
        accessibilityState={{ disabled: !puede }}
        accessibilityLabel={`Comprar ${nombre} por ${pts(precio)}`}
        style={({ pressed }) => [
          estilos.comprar,
          confirmando && estilos.comprarConfirma,
          falta > 0 && estilos.comprarNo,
          pressed && puede && estilos.comprarPulsado,
        ]}
      >
        <Texto style={[estilos.comprarTexto, falta > 0 && estilos.comprarTextoNo]}>
          {comprando
            ? 'Comprando…'
            : falta > 0
              ? `Faltan ${pts(falta)}`
              : confirmando
                ? `Confirmar · ${pts(precio)}`
                : `Comprar · ${pts(precio)}`}
        </Texto>
      </Pressable>
      {fallo && (
        <Texto style={estilos.fallo} numberOfLines={2}>
          {fallo}
        </Texto>
      )}
    </View>
  );
}

type EstadoArticulo = 'puesto' | 'armario' | 'venta' | 'caro';

function Articulo({
  id,
  ancho,
  estado,
  elegido,
  ranura,
  onPress,
  etiqueta,
}: {
  id: IdAccesorio;
  ancho: number;
  estado: EstadoArticulo;
  elegido: boolean;
  /** En «Todo», de qué ranura es. */
  ranura: string | null;
  onPress: () => void;
  etiqueta: string;
}) {
  const { nombre, precio } = ACCESORIOS[id];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: elegido || estado === 'puesto' }}
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        estilos.articulo,
        { width: ancho },
        estado === 'puesto' && estilos.articuloPuesto,
        elegido && estilos.articuloElegido,
        pressed && estilos.articuloPulsado,
      ]}
    >
      <View style={[estilos.escaparate, estado === 'caro' && estilos.atenuado]}>
        <Image
          source={IMAGENES_ACCESORIOS[id].frente}
          resizeMode="contain"
          fadeDuration={0}
          style={estilos.miniatura}
        />
      </View>
      <Texto
        numberOfLines={1}
        style={[estilos.articuloNombre, estado === 'caro' && estilos.textoAtenuado]}
      >
        {nombre}
      </Texto>
      <View style={estilos.articuloPie}>
        {estado === 'puesto' ? (
          <View style={[estilos.chapa, estilos.chapaPuesto]}>
            <Texto style={[estilos.chapaTexto, estilos.chapaTextoPuesto]}>Puesto</Texto>
          </View>
        ) : estado === 'armario' ? (
          <View style={estilos.chapa}>
            <Texto style={estilos.chapaTexto}>En tu armario</Texto>
          </View>
        ) : (
          <Texto style={[estilos.precio, estado === 'caro' && estilos.precioCaro]}>
            {pts(precio)}
          </Texto>
        )}
        {ranura && (
          <Texto style={estilos.articuloRanura} numberOfLines={1}>
            {ranura}
          </Texto>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Las doce mascotas, por niveles.
 *
 * Se ven todas desde el primer día, también las que faltan: cada grupo dice
 * lo que hay que hacer para llegar. Elegir una sólo se puede cuando hay un
 * relevo a mano —la de ahora es adulta, o queda un cambio de código—, y la
 * cabecera dice cuál de los dos es y cuánto falta si no hay ninguno.
 */
function Corral({
  escaparate,
  actual,
  ancho,
  cerrar,
}: {
  escaparate: Escaparate;
  actual: Especie;
  ancho: number;
  cerrar: () => void;
}) {
  const { jubiladas, diasParaJubilar, impedimento, cambiosLibres, elegir } = escaparate;
  const conCodigo = cambiosLibres > 0;
  const puedeJubilar = impedimento === null;
  /*
    Con el código valen las doce; jubilando, sólo hasta el nivel que estrena
    al jubilar, que es el siguiente al de ahora.
  */
  const tope = conCodigo ? NIVEL_MAXIMO : nivelDesbloqueado(jubiladas + 1);
  const abierto = conCodigo || puedeJubilar;

  return (
    <ScrollView
      style={estilos.catalogo}
      contentContainerStyle={estilos.corral}
      showsVerticalScrollIndicator={false}
    >
      <View style={estilos.estadoRelevo}>
        <Texto style={estilos.estadoRelevoTitulo}>
          {conCodigo
            ? 'Tienes un cambio de código'
            : puedeJubilar
              ? 'Ya se puede jubilar'
              : 'Todavía no se puede jubilar'}
        </Texto>
        <Texto style={estilos.estadoRelevoTexto}>
          {conCodigo
            ? 'Elige cualquiera de las doce, sin esperar y sin subir de nivel.'
            : puedeJubilar
              ? 'Elige la que entra. Se queda con todo lo que has comprado en la tienda.'
              : (impedimento ?? `Le faltan ${diasParaJubilar} días.`)}
        </Texto>
      </View>

      {NIVELES.map((nivel) => {
        const dentro = nivel <= nivelDesbloqueado(jubiladas);
        return (
          <View key={nivel} style={estilos.grupoNivel}>
            <View style={estilos.cabeceraNivel}>
              <Texto style={[estilos.nivel, !dentro && estilos.nivelCerrado]}>
                {nombreDeNivel(nivel)}
              </Texto>
              <Texto style={estilos.requisito}>{requisitoDe(nivel)}</Texto>
            </View>
            <View style={estilos.rejillaBichos}>
              {POR_NIVEL[nivel].map((cual) => (
                <Bicho
                  key={cual}
                  especie={cual}
                  ancho={ancho}
                  esLaDeAhora={cual === actual}
                  aMano={abierto && nivel <= tope}
                  onPress={() => {
                    cerrar();
                    elegir(cual, conCodigo ? 'codigo' : 'jubilar');
                  }}
                />
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

/** Una mascota del escaparate. */
function Bicho({
  especie,
  ancho,
  esLaDeAhora,
  aMano,
  onPress,
}: {
  especie: Especie;
  ancho: number;
  esLaDeAhora: boolean;
  aMano: boolean;
  onPress: () => void;
}) {
  const nombre = NOMBRE_ESPECIE[especie];
  return (
    <Pressable
      onPress={aMano ? onPress : undefined}
      disabled={!aMano}
      accessibilityRole="button"
      accessibilityState={{ selected: esLaDeAhora, disabled: !aMano }}
      accessibilityLabel={aMano ? `Cambiar a ${nombre}` : nombre}
      style={({ pressed }) => [
        estilos.articulo,
        { width: ancho },
        esLaDeAhora && estilos.articuloPuesto,
        pressed && aMano && estilos.articuloPulsado,
      ]}
    >
      <View style={[estilos.escaparate, !aMano && estilos.atenuado]}>
        <SpriteMascota especie={especie} estado="idle" lado={LADO_BICHO} ritmo="lento" quieta={!aMano} />
      </View>
      <Texto numberOfLines={1} style={[estilos.articuloNombre, !aMano && estilos.textoAtenuado]}>
        {nombre}
      </Texto>
      <View style={estilos.articuloPie}>
        {esLaDeAhora ? (
          <View style={[estilos.chapa, estilos.chapaPuesto]}>
            <Texto style={[estilos.chapaTexto, estilos.chapaTextoPuesto]}>La tuya</Texto>
          </View>
        ) : aMano ? (
          <View style={estilos.chapa}>
            <Texto style={estilos.chapaTexto}>Cambiar</Texto>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * El botón de la tienda en la casa de la mascota: como un botón secundario
 * de la app, con los puntos que hay para gastar.
 */
export function BotonTienda({
  puntos,
  onPress,
  estilo,
}: {
  puntos: number;
  onPress: () => void;
  estilo?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Tienda, ${puntos} ${puntos === 1 ? 'punto' : 'puntos'}`}
      style={({ pressed }) => [
        estilos.botonTienda,
        { borderBottomWidth: pressed ? 1 : 3, marginTop: pressed ? 2 : 0 },
        estilo,
      ]}
    >
      <Texto style={estilos.botonTiendaTexto}>Tienda</Texto>
      <View style={estilos.botonTiendaSaldo}>
        <Texto style={estilos.botonTiendaCifra}>{puntos}</Texto>
      </View>
    </Pressable>
  );
}

const pixelado = Platform.select({
  web: { imageRendering: 'pixelated' } as object,
  default: {},
}) as object;

const estilos = StyleSheet.create({
  velo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoja: {
    backgroundColor: colores.fondo,
    borderRadius: radio.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    overflow: 'hidden',
  },
  hojaEntera: { flex: 1, borderRadius: 0, borderWidth: 0 },

  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
  },
  titulo: {
    flex: 1,
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  saldo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    paddingHorizontal: espaciado.sm + 2,
    paddingVertical: 3,
    borderRadius: radio.pastilla,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  saldoCifra: { color: colores.oro, fontFamily: fuentes.titularNegro, fontSize: escala.medio },
  saldoUnidad: { color: colores.textoSuave, fontFamily: fuentes.titular, fontSize: escala.pequeno },
  cerrar: {
    width: 36,
    height: 36,
    borderRadius: radio.pastilla,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.superficie,
  },
  cerrarPulsado: { backgroundColor: colores.elevado },
  cerrarTexto: { color: colores.textoSuave, fontSize: 16 },

  probador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.md,
    marginHorizontal: espaciado.md,
    marginTop: espaciado.md,
    padding: espaciado.sm,
    borderRadius: radio.tarjeta,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  peana: {
    width: LADO_PROBADOR + espaciado.sm,
    height: LADO_PROBADOR + espaciado.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radio.md,
    backgroundColor: colores.elevado,
  },
  ficha: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },

  lleva: { gap: 5 },
  llevaFila: { flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm },
  llevaRanura: {
    width: 56,
    color: colores.textoTenue,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  llevaNombre: { flex: 1, color: colores.texto, fontSize: escala.pequeno },
  llevaNada: { color: colores.textoTenue },

  prueba: { gap: espaciado.sm },
  pruebaCabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: espaciado.xs },
  pruebaTexto: { flex: 1 },
  pruebaRanura: {
    color: colores.textoTenue,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  pruebaNombre: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte, fontSize: escala.normal },
  quitar: {
    width: 26,
    height: 26,
    borderRadius: radio.pastilla,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.elevado,
  },
  quitarTexto: { color: colores.textoSuave, fontSize: 12 },
  comprar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: espaciado.sm,
    borderRadius: radio.md,
    backgroundColor: colores.correcta,
    borderWidth: 1,
    borderColor: '#2E7A46',
    borderBottomWidth: 3,
  },
  comprarConfirma: { backgroundColor: '#2E7A46', borderColor: colores.oro },
  comprarNo: { backgroundColor: colores.elevado, borderColor: colores.borde },
  comprarPulsado: { borderBottomWidth: 1, marginTop: 2 },
  comprarTexto: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  comprarTextoNo: { color: colores.textoTenue },
  fallo: { color: colores.peligro, fontSize: escala.micro },

  /* El conmutador grande: accesorios o mascotas. */
  secciones: {
    flexDirection: 'row',
    gap: espaciado.sm,
    paddingHorizontal: espaciado.md,
    paddingBottom: espaciado.sm,
  },
  seccion: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  seccionActiva: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  seccionTexto: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.pequeno,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  seccionTextoActiva: { color: colores.texto, fontFamily: fuentes.titularNegro },
  corral: { padding: espaciado.md, gap: espaciado.md },
  estadoRelevo: {
    gap: 2,
    padding: espaciado.sm,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
  },
  estadoRelevoTitulo: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
  },
  estadoRelevoTexto: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  grupoNivel: { gap: espaciado.xs },
  rejillaBichos: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  cabeceraNivel: { flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm },
  nivel: {
    color: colores.acento,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.pequeno,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  nivelCerrado: { color: colores.textoTenue },
  requisito: { color: colores.textoTenue, fontFamily: fuentes.cuerpo, fontSize: escala.micro },
  pestanas: {
    flexDirection: 'row',
    gap: espaciado.xs,
    paddingHorizontal: espaciado.md,
    paddingTop: espaciado.md,
    paddingBottom: espaciado.sm,
  },
  pestana: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: radio.pastilla,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  pestanaActiva: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  pestanaTexto: { color: colores.textoSuave, fontSize: 12 },
  pestanaTextoActiva: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte },

  catalogo: { flex: 1 },
  cuadricula: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espaciado.sm,
    paddingHorizontal: espaciado.md,
    paddingTop: espaciado.xs,
    paddingBottom: espaciado.lg,
  },
  articulo: {
    padding: espaciado.sm,
    gap: 6,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  articuloPuesto: { borderColor: colores.acento },
  articuloElegido: { borderColor: colores.oro, backgroundColor: colores.elevado },
  articuloPulsado: { opacity: 0.8 },
  escaparate: {
    height: 64,
    borderRadius: radio.md - 2,
    backgroundColor: colores.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniatura: { width: 60, height: 48, ...pixelado },
  atenuado: { opacity: 0.45 },
  articuloNombre: { color: colores.texto, fontSize: escala.pequeno },
  textoAtenuado: { color: colores.textoSuave },
  articuloPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaciado.xs,
    minHeight: 22,
  },
  articuloRanura: { flexShrink: 1, color: colores.textoTenue, fontSize: escala.micro },
  precio: { color: colores.oro, fontFamily: fuentes.titularNegro, fontSize: escala.normal },
  precioCaro: { color: colores.textoTenue },
  chapa: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radio.pastilla,
    backgroundColor: colores.elevado,
  },
  chapaPuesto: { backgroundColor: colores.acentoApagado },
  chapaTexto: { color: colores.textoSuave, fontSize: escala.micro },
  chapaTextoPuesto: { color: colores.acento, fontFamily: fuentes.cuerpoFuerte },

  botonTienda: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.elevado,
  },
  botonTiendaTexto: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.medio,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  botonTiendaSaldo: {
    minWidth: 22,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radio.pastilla,
    backgroundColor: colores.fondo,
    alignItems: 'center',
  },
  botonTiendaCifra: { color: colores.oro, fontFamily: fuentes.titular, fontSize: escala.pequeno },
});
