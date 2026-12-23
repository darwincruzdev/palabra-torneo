import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GAMAS, type Gama } from '../game/casa';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';
import { Texto } from './Texto';

/**
 * Lo que comparten las pestañas de la tienda: probarse algo, comprarlo y el
 * aspecto de las tarjetas. La ropa y los muebles se compran igual.
 */

/** A partir de este precio, comprar pide confirmación. */
export const PRECIO_CARO = 15;

export const pts = (n: number) => `${n} ${n === 1 ? 'pt' : 'pts'}`;

/**
 * Lo que se está probando y su compra. Lo caro pide una segunda pulsación, y
 * cambiar de artículo la olvida.
 */
export function useCompra<Id extends string>(
  precioDe: (id: Id) => number,
  comprarlo: (id: Id) => Promise<string | null>
) {
  const [probando, setProbando] = useState<Id | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [comprando, setComprando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const probar = (id: Id | null) => {
    setProbando(id);
    setConfirmando(false);
    setFallo(null);
  };

  const comprar = async () => {
    if (!probando || comprando) return;
    if (precioDe(probando) >= PRECIO_CARO && !confirmando) {
      setConfirmando(true);
      return;
    }
    setComprando(true);
    setFallo(null);
    const motivo = await comprarlo(probando);
    setComprando(false);
    setConfirmando(false);
    if (motivo) setFallo(motivo);
    else setProbando(null);
  };

  return { probando, probar, confirmando, comprando, fallo, comprar };
}

/** El artículo que se está probando y el botón para comprarlo. */
export function Prueba({
  sobre,
  nombre,
  precio,
  puntos,
  confirmando,
  comprando,
  fallo,
  comprar,
  quitar,
}: {
  /** De qué ranura es. */
  sobre: string;
  nombre: string;
  precio: number;
  puntos: number;
  confirmando: boolean;
  comprando: boolean;
  fallo: string | null;
  comprar: () => void;
  quitar: () => void;
}) {
  const falta = precio - puntos;
  const puede = falta <= 0 && !comprando;
  return (
    <View style={estilosTienda.prueba}>
      <View style={estilosTienda.pruebaCabeza}>
        <View style={estilosTienda.pruebaTexto}>
          <Texto style={estilosTienda.pruebaRanura}>{sobre}</Texto>
          <Texto style={estilosTienda.pruebaNombre} numberOfLines={2}>
            {nombre}
          </Texto>
        </View>
        <Pressable
          onPress={quitar}
          accessibilityRole="button"
          accessibilityLabel="Dejar de probarlo"
          hitSlop={8}
          style={estilosTienda.quitar}
        >
          <Texto style={estilosTienda.quitarTexto}>✕</Texto>
        </Pressable>
      </View>
      <Pressable
        onPress={comprar}
        disabled={!puede}
        accessibilityRole="button"
        accessibilityState={{ disabled: !puede }}
        accessibilityLabel={`Comprar ${nombre} por ${pts(precio)}`}
        style={({ pressed }) => [
          estilosTienda.comprar,
          confirmando && estilosTienda.comprarConfirma,
          falta > 0 && estilosTienda.comprarNo,
          pressed && puede && estilosTienda.comprarPulsado,
        ]}
      >
        <Texto style={[estilosTienda.comprarTexto, falta > 0 && estilosTienda.comprarTextoNo]}>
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
        <Texto style={estilosTienda.fallo} numberOfLines={2}>
          {fallo}
        </Texto>
      )}
    </View>
  );
}

/** Lo ancha que va cada tarjeta: tres por fila en un móvil, cuatro en la hoja. */
export function anchoDeTarjeta(anchoCatalogo: number): number {
  const columnas = anchoCatalogo >= 500 ? 4 : anchoCatalogo >= 310 ? 3 : 2;
  return Math.floor((anchoCatalogo - espaciado.sm * (columnas - 1)) / columnas);
}

export const TINTA_DE_GAMA: Record<Gama, string> = {
  humilde: '#B79A78',
  media: '#7FB8E0',
  alta: colores.oro,
};

/** Lo segundo que se filtra: la gama, o sólo lo que ya es tuyo. */
export type FiltroGama = Gama | 'mios' | null;

export function pasaElFiltro(filtro: FiltroGama, gama: Gama, esMio: boolean): boolean {
  return filtro === null || (filtro === 'mios' ? esMio : filtro === gama);
}

/** Las dos filas de filtros: la ranura, y debajo la gama o lo tuyo. */
export function Filtros<R extends string>({
  ranuras,
  nombres,
  ranura,
  elegirRanura,
  nombresDeGama,
  gama,
  elegirGama,
}: {
  ranuras: readonly R[];
  nombres: Record<R, string>;
  ranura: R | null;
  elegirRanura: (ranura: R | null) => void;
  nombresDeGama: Record<Gama, string>;
  gama: FiltroGama;
  /** Tocar la que está puesta la quita. */
  elegirGama: (gama: FiltroGama) => void;
}) {
  return (
    <View style={estilosTienda.filtros}>
      <View style={estilosTienda.pestanas} accessibilityRole="tablist">
        {[null, ...ranuras].map((r) => {
          const activa = ranura === r;
          return (
            <Pressable
              key={r ?? 'todo'}
              onPress={() => elegirRanura(r)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              hitSlop={{ top: 6, bottom: 2 }}
              style={[estilosTienda.pestana, activa && estilosTienda.pestanaActiva]}
            >
              <Texto
                numberOfLines={1}
                style={[estilosTienda.pestanaTexto, activa && estilosTienda.pestanaTextoActiva]}
              >
                {r ? nombres[r] : 'Todo'}
              </Texto>
            </Pressable>
          );
        })}
      </View>
      <View style={estilosTienda.pestanas}>
        {([...GAMAS, 'mios'] as const).map((g) => {
          const activa = gama === g;
          return (
            <Pressable
              key={g}
              onPress={() => elegirGama(activa ? null : g)}
              accessibilityRole="button"
              accessibilityState={{ selected: activa }}
              hitSlop={{ top: 2, bottom: 6 }}
              style={[
                estilosTienda.pestana,
                estilosTienda.pestanaGama,
                activa && estilosTienda.pestanaActiva,
              ]}
            >
              {g !== 'mios' && <PuntoDeGama gama={g} />}
              <Texto
                numberOfLines={1}
                style={[estilosTienda.pestanaTexto, activa && estilosTienda.pestanaTextoActiva]}
              >
                {g === 'mios' ? 'Lo mío' : nombresDeGama[g]}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function PuntoDeGama({ gama }: { gama: Gama }) {
  return <View style={[estilosTienda.punto, { backgroundColor: TINTA_DE_GAMA[gama] }]} />;
}

/** Cuando con ese filtro no queda nada. */
export function Vacio() {
  return <Texto style={estilosTienda.vacio}>Nada por aquí</Texto>;
}

/** Siempre la misma función, que llama a la de la última vez que se pintó. */
export function useEstable<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
  const ultima = useRef(fn);
  useEffect(() => {
    ultima.current = fn;
  });
  return useCallback((...args: A) => ultima.current(...args), []);
}

export const estilosTienda = StyleSheet.create({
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
  pestanas: {
    flexDirection: 'row',
    gap: espaciado.xs,
  },
  filtros: {
    gap: 6,
    paddingHorizontal: espaciado.md,
    paddingTop: espaciado.sm,
    paddingBottom: espaciado.sm,
  },
  // Cada una lo que mida su nombre: las seis de la casa caben en un móvil.
  pestana: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: radio.pastilla,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  pestanaGama: { flexDirection: 'row', gap: 6, paddingVertical: 4 },
  punto: { width: 7, height: 7, borderRadius: radio.pastilla },
  vacio: { color: colores.textoTenue, fontSize: escala.pequeno, paddingVertical: espaciado.lg, textAlign: 'center', width: '100%' },
  pestanaActiva: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  pestanaTexto: { color: colores.textoSuave, fontSize: 12 },
  pestanaTextoActiva: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte },
  catalogo: { flex: 1 },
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
  atenuado: { opacity: 0.45 },
  // Dos líneas siempre: así las filas quedan parejas.
  articuloNombre: { color: colores.texto, fontSize: 12, lineHeight: 15, minHeight: 30 },
  textoAtenuado: { color: colores.textoSuave },
  articuloPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaciado.xs,
    minHeight: 22,
  },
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
});
