import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  catalogoCasa,
  MUEBLES,
  NOMBRES_DE_GAMA,
  NOMBRES_DE_RANURA_CASA,
  RANURAS_CASA,
  type CasaMascota,
  type IdMueble,
  type RanuraCasa,
} from '../game/casa';
import { beneficioDe } from '../game/beneficios';
import type { AccesoriosMascota } from '../game/accesorios';
import type { ColoresMascota } from '../game/colores';
import type { Especie, Hechura } from '../game/mascotas';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';
import { ALTO_SALA, disposicion } from './disposicionCasa';
import { DibujoMueble, Habitacion, unidadPara } from './Habitacion';
import type { EstadoSprite } from './hojasMascota';
import { IMAGENES_CASA } from './imagenesCasa';
import { MEDIDAS_CASA } from './medidasCasa';
import {
  estilosTienda,
  Filtros,
  pasaElFiltro,
  Prueba,
  pts,
  PuntoDeGama,
  useCompra,
  useEstable,
  Vacio,
  type FiltroGama,
} from './piezasTienda';
import type { Edad } from '../game/edad';
import { SpriteMascota } from './SpriteMascota';
import { Texto } from './Texto';

/**
 * La pestaña de los muebles.
 *
 * Arriba, la habitación entera con la mascota dentro y lo que se esté
 * probando ya puesto: con una cama se la ve dormida en ella, y con un cuenco,
 * comiendo. Debajo, el catálogo por ranuras, cada una de humilde a alta.
 *
 * Se maneja como la ropa: tocar algo comprado lo pone o lo quita, tocar algo
 * por comprar sólo lo prueba, y comprar es siempre el botón aparte.
 */
type Props = {
  tam: number;
  puestos: CasaMascota;
  comprados: IdMueble[];
  poner: (ranura: RanuraCasa, id: IdMueble | null) => void;
  comprar: (id: IdMueble) => Promise<string | null>;
  especie: Especie;
  hechura: Hechura;
  edad: Edad;
  pintura: ColoresMascota | null;
  accesorios: AccesoriosMascota;
  puntos: number;
  /** Lo ancho que es el contenido de la tienda, y cada tarjeta. */
  ancho: number;
  anchoTarjeta: number;
  /** En la hoja centrada, la ficha va al lado de la habitación. */
  apaisada: boolean;
};

const ALTO_PROBADOR = 196;
const UNIDAD_PROBADOR = 1.3;
const ANCHO_FICHA = 190;
const ALTO_MINIATURA = 72;

export function TiendaCasa({
  tam,
  puestos,
  comprados,
  poner,
  comprar,
  especie,
  hechura,
  edad,
  pintura,
  accesorios,
  puntos,
  ancho,
  anchoTarjeta,
  apaisada,
}: Props) {
  const [filtro, setFiltro] = useState<RanuraCasa | null>(null);
  const [gama, setGama] = useState<FiltroGama>(null);
  const lista = useRef<ScrollView>(null);
  // Otro filtro es otra lista: se empieza por arriba.
  useEffect(() => lista.current?.scrollTo({ y: 0, animated: false }), [filtro, gama]);
  const { probando, probar, ...compra } = useCompra<IdMueble>((id) => MUEBLES[id].precio, comprar);

  const ranuraProbada = probando && MUEBLES[probando].ranura;
  const casa: CasaMascota =
    probando && ranuraProbada ? { ...puestos, [ranuraProbada]: probando } : puestos;
  // Sin los bordes del marco.
  const anchoSala = (apaisada ? ancho - ANCHO_FICHA - espaciado.md : ancho) - 2;

  const tocar = useEstable((id: IdMueble) => {
    const { ranura } = MUEBLES[id];
    if (!comprados.includes(id)) return probar(probando === id ? null : id);
    poner(ranura, puestos[ranura] === id ? null : id);
    if (ranuraProbada === ranura) probar(null);
  });
  const grupos = (filtro ? [filtro] : RANURAS_CASA)
    .map((ranura) => ({
      ranura,
      ids: catalogoCasa(ranura).filter((id) =>
        pasaElFiltro(gama, MUEBLES[id].gama, comprados.includes(id))
      ),
    }))
    .filter(({ ids }) => ids.length > 0);

  return (
    <>
      <View style={[estilos.probador, apaisada && estilos.probadorApaisado]}>
        <View style={[estilos.marco, { width: anchoSala + 2 }]}>
          <Habitacion
            casa={casa}
            ancho={anchoSala}
            alto={ALTO_PROBADOR}
            unidad={UNIDAD_PROBADOR}
            tam={tam}
            enLaCama={ranuraProbada === 'cama'}
          >
            <Modelo
              casa={casa}
              ancho={anchoSala}
              tam={tam}
              probada={ranuraProbada}
              especie={especie}
              hechura={hechura}
              edad={edad}
              pintura={pintura}
              accesorios={accesorios}
            />
          </Habitacion>
        </View>
        <View style={[estilos.ficha, apaisada && estilos.fichaApaisada]}>
          {probando ? (
            <Prueba
              sobre={`${NOMBRES_DE_RANURA_CASA[MUEBLES[probando].ranura]} · ${beneficioDe(probando)}`}
              nombre={MUEBLES[probando].nombre}
              precio={MUEBLES[probando].precio}
              puntos={puntos}
              {...compra}
              quitar={() => probar(null)}
            />
          ) : (
            <Puestos puestos={puestos} />
          )}
        </View>
      </View>

      <Filtros
        ranuras={RANURAS_CASA}
        nombres={NOMBRES_DE_RANURA_CASA}
        ranura={filtro}
        elegirRanura={setFiltro}
        nombresDeGama={GAMAS_EN_CORTO}
        gama={gama}
        elegirGama={setGama}
      />

      <ScrollView
        ref={lista}
        style={estilosTienda.catalogo}
        contentContainerStyle={estilos.catalogo}
        showsVerticalScrollIndicator={false}
      >
        {grupos.length === 0 && <Vacio />}
        {grupos.map(({ ranura, ids }) => (
          <View key={ranura} style={estilos.grupo}>
            {!filtro && (
              <Texto style={estilos.grupoNombre}>{NOMBRES_DE_RANURA_CASA[ranura]}</Texto>
            )}
            <View style={estilos.cuadricula}>
              {ids.map((id) => (
                <TarjetaMueble
                  key={id}
                  id={id}
                  ancho={anchoTarjeta}
                  estado={
                    puestos[ranura] === id
                      ? 'puesto'
                      : comprados.includes(id)
                        ? 'comprado'
                        : MUEBLES[id].precio > puntos
                          ? 'caro'
                          : 'venta'
                  }
                  elegido={probando === id}
                  tocar={tocar}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </>
  );
}

/**
 * La mascota en el probador, haciendo lo que se hace con lo que se prueba: en
 * la cama, dormir; con el cuenco, comer. Si no, de pie en su sitio.
 */
function Modelo({
  casa,
  ancho,
  tam,
  probada,
  especie,
  hechura,
  edad,
  pintura,
  accesorios,
}: {
  casa: CasaMascota;
  ancho: number;
  tam: number;
  probada: RanuraCasa | null;
  especie: Especie;
  hechura: Hechura;
  edad: Edad;
  pintura: ColoresMascota | null;
  accesorios: AccesoriosMascota;
}) {
  const sitios = disposicion(ancho / UNIDAD_PROBADOR, tam, casa);
  const [pose, sitio]: [EstadoSprite, { x: number; y: number }] =
    probada === 'cama'
      ? ['sleeping', sitios.dormir]
      : probada === 'cuenco'
        ? ['eat', sitios.comer]
        : ['idle', sitios.hogar];
  const lado = Math.round(64 * UNIDAD_PROBADOR * tam);
  const techo = ALTO_PROBADOR - ALTO_SALA * UNIDAD_PROBADOR;
  return (
    <View
      style={[
        estilos.modelo,
        { left: sitio.x * UNIDAD_PROBADOR - lado / 2, top: techo + sitio.y * UNIDAD_PROBADOR - lado },
      ]}
      pointerEvents="none"
    >
      <SpriteMascota
        especie={especie}
        estado={pose}
        lado={lado}
        ritmo={probada === 'cama' ? 'lento' : 'normal'}
        hechura={hechura}
        edad={edad}
        colores={pintura}
        accesorios={accesorios}
      />
    </View>
  );
}

/** Lo que hay puesto ahora, ranura a ranura. */
function Puestos({ puestos }: { puestos: CasaMascota }) {
  return (
    <View style={estilos.puestos}>
      {RANURAS_CASA.map((r) => {
        const id = puestos[r];
        return (
          <View key={r} style={estilos.puestosFila}>
            <Texto style={estilos.puestosRanura}>{NOMBRES_DE_RANURA_CASA[r]}</Texto>
            <Texto numberOfLines={1} style={[estilos.puestosNombre, !id && estilos.puestosNada]}>
              {id ? MUEBLES[id].nombre : '—'}
            </Texto>
            {id && <Texto style={estilos.beneficio}>{beneficioDe(id)}</Texto>}
          </View>
        );
      })}
    </View>
  );
}

type EstadoMueble = 'puesto' | 'comprado' | 'venta' | 'caro';

/** Con cincuenta en la lista, sólo se repinta la que cambia. */
const TarjetaMueble = memo(function TarjetaMueble({
  id,
  ancho,
  estado,
  elegido,
  tocar,
}: {
  id: IdMueble;
  ancho: number;
  estado: EstadoMueble;
  elegido: boolean;
  tocar: (id: IdMueble) => void;
}) {
  const { nombre, precio, gama } = MUEBLES[id];
  const etiqueta =
    estado === 'puesto'
      ? `Quitar ${nombre}`
      : estado === 'comprado'
        ? `Poner ${nombre}`
        : `Probar ${nombre}, ${pts(precio)}`;
  return (
    <Pressable
      onPress={() => tocar(id)}
      accessibilityRole="button"
      accessibilityState={{ selected: elegido || estado === 'puesto' }}
      accessibilityLabel={`${etiqueta}, ${NOMBRES_DE_GAMA[gama]}, ${beneficioDe(id)}`}
      style={({ pressed }) => [
        estilosTienda.articulo,
        { width: ancho },
        estado === 'puesto' && estilosTienda.articuloPuesto,
        elegido && estilosTienda.articuloElegido,
        pressed && estilosTienda.articuloPulsado,
      ]}
    >
      <Miniatura id={id} ancho={ancho - espaciado.sm * 2 - 2} apagada={estado === 'caro'} />
      <Texto
        numberOfLines={2}
        style={[estilosTienda.articuloNombre, estado === 'caro' && estilosTienda.textoAtenuado]}
      >
        {nombre}
      </Texto>
      <Texto style={estilos.beneficio}>
        {beneficioDe(id)}
      </Texto>
      <View style={estilosTienda.articuloPie}>
        {estado === 'puesto' ? (
          <View style={[estilosTienda.chapa, estilosTienda.chapaPuesto]}>
            <Texto style={[estilosTienda.chapaTexto, estilosTienda.chapaTextoPuesto]}>Puesto</Texto>
          </View>
        ) : estado === 'comprado' ? (
          <View style={estilosTienda.chapa}>
            <Texto style={estilosTienda.chapaTexto}>Comprado</Texto>
          </View>
        ) : (
          <Texto style={[estilosTienda.precio, estado === 'caro' && estilosTienda.precioCaro]}>
            {pts(precio)}
          </Texto>
        )}
        <PuntoDeGama gama={gama} />
      </View>
    </Pressable>
  );
});

/** El mueble en su tarjeta: entero, y los fondos por la ventana. */
function Miniatura({ id, ancho, apagada }: { id: IdMueble; ancho: number; apagada: boolean }) {
  const deFondo = MUEBLES[id].ranura === 'fondo';
  // De los fondos se ve la mitad del centro, que es lo que cabe en un móvil.
  const unidad = deFondo ? ancho / 156 : unidadPara(id, ancho - 12, ALTO_MINIATURA - 6);
  return (
    <View
      style={[
        estilosTienda.escaparate,
        estilos.miniatura,
        deFondo && estilos.miniaturaFondo,
        apagada && estilosTienda.atenuado,
      ]}
    >
      <View style={{ marginTop: -MEDIDAS_CASA[id].aire * unidad }}>
        <DibujoMueble pieza={id} unidad={unidad} quieta />
        {IMAGENES_CASA[id].delante !== undefined && (
          <View style={estilos.encima}>
            <DibujoMueble pieza={id} unidad={unidad} delante quieta />
          </View>
        )}
      </View>
    </View>
  );
}

/** Los de los filtros, sin el «clase», que no cabe. */
const GAMAS_EN_CORTO = { humilde: 'Humilde', media: 'Media', alta: 'Alta' };

const estilos = StyleSheet.create({
  probador: { marginHorizontal: espaciado.md, marginTop: espaciado.md, gap: espaciado.sm },
  probadorApaisado: { flexDirection: 'row', gap: espaciado.md },
  marco: {
    height: ALTO_PROBADOR + 2,
    borderRadius: radio.tarjeta,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
    overflow: 'hidden',
  },
  // De alto fijo: si cambiara al probar, el catálogo saltaría bajo el dedo.
  ficha: { height: 96, justifyContent: 'center' },
  fichaApaisada: { height: 'auto', width: ANCHO_FICHA },
  modelo: { position: 'absolute' },

  puestos: { gap: 1 },
  puestosFila: { flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm },
  puestosRanura: {
    width: 64,
    color: colores.textoTenue,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  puestosNombre: { flex: 1, color: colores.texto, fontSize: 12, lineHeight: 18 },
  puestosNada: { color: colores.textoTenue },
  beneficio: { color: colores.escudo, fontSize: escala.micro },

  catalogo: {
    gap: espaciado.md,
    paddingHorizontal: espaciado.md,
    paddingTop: espaciado.xs,
    paddingBottom: espaciado.lg,
  },
  grupo: { gap: espaciado.xs },
  grupoNombre: {
    color: colores.textoSuave,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.pequeno,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  miniatura: { height: ALTO_MINIATURA, overflow: 'hidden' },
  miniaturaFondo: { justifyContent: 'flex-start' },
  encima: { position: 'absolute', left: 0, top: 0 },
});
