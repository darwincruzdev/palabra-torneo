import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  MUESTRARIO,
  ZONAS,
  mismosColores,
  normalizarHex,
  paletasDe,
  type ColoresMascota,
  type Zona,
} from '../game/colores';
import type { Edad } from '../game/edad';
import type { Especie, Hechura } from '../game/mascotas';
import { colores as tema, espaciado, fuentes, radio } from '../tema';
import { SpriteMascota } from './SpriteMascota';
import { Texto } from './Texto';

const NOMBRE_ZONA: Record<Zona, string> = {
  principal: 'Principal',
  secundario: 'Secundario',
  ojos: 'Ojos',
};

/**
 * Elegir los colores de una mascota: la mascota en vivo, unas paletas de un
 * toque y, por zonas, un muestrario o un `#RRGGBB` a mano. La primera paleta
 * es la clásica, que es la manera de volver a ella.
 */
export function SelectorColores({
  especie,
  hechura = 'normal',
  edad,
  valor,
  onCambio,
}: {
  especie: Especie;
  hechura?: Hechura;
  edad: Edad;
  valor: ColoresMascota;
  onCambio: (colores: ColoresMascota) => void;
}) {
  const [zona, setZona] = useState<Zona>('principal');
  const [escrito, setEscrito] = useState(valor[zona]);
  // Lo escrito sigue a la zona y a lo que se elija con un toque.
  useEffect(() => setEscrito(valor[zona]), [valor, zona]);

  const poner = (color: string) => onCambio({ ...valor, [zona]: color });
  const alEscribir = (texto: string) => {
    setEscrito(texto);
    const hex = normalizarHex(texto);
    if (hex && /^#?[0-9a-f]{6}$/i.test(texto.trim())) poner(hex);
  };

  return (
    <View style={estilos.caja}>
      <View style={estilos.escenario}>
        <SpriteMascota
          especie={especie}
          estado="happy"
          lado={112}
          ritmo="lento"
          hechura={hechura}
          edad={edad}
          colores={valor}
        />
      </View>

      <View style={estilos.paletas}>
        {paletasDe(especie).map((paleta) => {
          const elegida = mismosColores(paleta.colores, valor);
          return (
            <Pressable
              key={paleta.nombre}
              onPress={() => onCambio(paleta.colores)}
              accessibilityRole="radio"
              accessibilityState={{ selected: elegida }}
              accessibilityLabel={`Paleta ${paleta.nombre}`}
              style={[estilos.paleta, elegida && estilos.elegida]}
            >
              <View style={estilos.puntos}>
                {ZONAS.map((z) => (
                  <View
                    key={z}
                    style={[
                      estilos.punto,
                      z === 'principal' && estilos.puntoGrande,
                      { backgroundColor: paleta.colores[z] },
                    ]}
                  />
                ))}
              </View>
              <Texto style={estilos.nombrePaleta}>{paleta.nombre}</Texto>
            </Pressable>
          );
        })}
      </View>

      <View style={estilos.zonas} accessibilityRole="tablist">
        {ZONAS.map((z) => (
          <Pressable
            key={z}
            onPress={() => setZona(z)}
            accessibilityRole="tab"
            accessibilityState={{ selected: z === zona }}
            style={[estilos.zona, z === zona && estilos.zonaElegida]}
          >
            <View style={[estilos.muestraZona, { backgroundColor: valor[z] }]} />
            <Texto style={[estilos.textoZona, z === zona && estilos.textoZonaElegida]}>
              {NOMBRE_ZONA[z]}
            </Texto>
          </Pressable>
        ))}
      </View>

      <View style={estilos.muestrario}>
        {MUESTRARIO.map((color) => (
          <Pressable
            key={color}
            onPress={() => poner(color)}
            accessibilityRole="button"
            accessibilityLabel={`${NOMBRE_ZONA[zona]} ${color}`}
            style={[
              estilos.cuadro,
              { backgroundColor: color },
              valor[zona] === color && estilos.cuadroElegido,
            ]}
          />
        ))}
      </View>

      <View style={estilos.hexFila}>
        <View style={[estilos.muestraHex, { backgroundColor: valor[zona] }]} />
        <TextInput
          value={escrito}
          onChangeText={alEscribir}
          onBlur={() => setEscrito(valor[zona])}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          placeholder="#RRGGBB"
          placeholderTextColor={tema.textoTenue}
          style={estilos.hex}
          accessibilityLabel={`Color ${NOMBRE_ZONA[zona].toLowerCase()} en hexadecimal`}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espaciado.md },
  escenario: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 128,
    borderRadius: radio.lg,
    backgroundColor: tema.elevado,
  },
  paletas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  paleta: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: espaciado.xs + 2,
    paddingHorizontal: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: tema.borde,
    backgroundColor: tema.superficie,
    minWidth: 68,
  },
  elegida: { borderColor: tema.acento, backgroundColor: tema.acentoApagado },
  puntos: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  punto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  puntoGrande: { width: 16, height: 16, borderRadius: 8 },
  nombrePaleta: { color: tema.textoSuave, fontSize: 12 },
  zonas: {
    flexDirection: 'row',
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: tema.borde,
    overflow: 'hidden',
  },
  zona: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: espaciado.sm,
    backgroundColor: tema.superficie,
  },
  zonaElegida: { backgroundColor: tema.elevado },
  muestraZona: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  textoZona: { color: tema.textoSuave, fontSize: 13 },
  textoZonaElegida: { color: tema.texto, fontFamily: fuentes.cuerpoFuerte },
  muestrario: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  cuadro: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  cuadroElegido: { borderWidth: 2, borderColor: tema.texto },
  hexFila: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm },
  muestraHex: {
    width: 36,
    height: 36,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: tema.borde,
  },
  hex: {
    flex: 1,
    color: tema.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: 16,
    letterSpacing: 1,
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: tema.borde,
    backgroundColor: tema.superficie,
  },
});
