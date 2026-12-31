import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Texto } from './Texto';
import { useApp } from '../estado/AppContext';
import { recargar } from '../web/versionViva';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

/** Lo que se espera antes de recargar: lo justo para leer el cartel. */
const ESPERA = 2000;

/**
 * «Hay una versión nueva, recarga» — y recarga.
 *
 * Una pestaña abierta se queda con el programa del día que se cargó, fallos
 * incluidos, y el servidor ya no la deja gastar comida. Antes de que alguien
 * se encuentre con que no puede comprar y no sepa por qué, se le dice y se
 * recarga la página: lo jugado está guardado, así que no se pierde nada.
 *
 * Sólo en la web. En el móvil el programa se cambia instalando, y recargar no
 * existe.
 */
export function AvisoVersion() {
  const { versionNueva } = useApp();

  useEffect(() => {
    if (!versionNueva || Platform.OS !== 'web') return;
    const reloj = setTimeout(recargar, ESPERA);
    return () => clearTimeout(reloj);
  }, [versionNueva]);

  if (!versionNueva || Platform.OS !== 'web') return null;

  return (
    <View style={estilos.banda} pointerEvents="none">
      <Texto style={estilos.texto}>Hay una versión nueva. Recargando…</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  banda: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingVertical: espaciado.sm,
    paddingHorizontal: espaciado.md,
    backgroundColor: colores.acento,
    alignItems: 'center',
  },
  texto: {
    fontFamily: fuentes.titularNegro,
    fontSize: escala.pequeno,
    color: colores.fondo,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
