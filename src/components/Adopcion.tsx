import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Texto } from './Texto';
import { SpriteMascota } from './SpriteMascota';
import { SelectorColores } from './SelectorColores';
import { Boton, Rotulo, Sutil } from './ui';
import { coloresClasicos, type ColoresMascota } from '../game/colores';
import { LARGO_NOMBRE, type Especie } from '../game/mascotas';
import {
  NIVELES,
  NIVEL_DE,
  NOMBRE_ESPECIE,
  POR_NIVEL,
  nivelDesbloqueado,
  nombreDeNivel,
  requisitoDe,
  type Nivel,
} from '../game/tiers';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

/**
 * Elegir mascota: especie, colores y nombre.
 *
 * Lo usan los cuatro sitios en los que entra una mascota nueva —la primera,
 * la de después de morirse, la que entra al jubilar y la de un código—, que
 * son el mismo formulario con otro botón y otras especies a mano. Tenerlo
 * cuatro veces acababa con cuatro corrales distintos.
 *
 * Las que no están a su alcance **se ven igual**, apagadas y con lo que hace
 * falta para tenerlas. Esconderlas sería esconder la progresión entera: el
 * unicornio motiva porque se ve desde el primer día.
 */
type Props = {
  onAdoptar: (especie: Especie, nombre: string, pintura: ColoresMascota) => void;
  /** Cuántas ha jubilado: de ahí sale hasta dónde puede elegir. */
  jubiladas?: number;
  /** Con un código no hay niveles: valen las doce. */
  todas?: boolean;
  /** Con cuál empieza marcada, si se entró tocándola en la tienda. */
  inicial?: Especie;
  titulo?: string;
  nota?: string;
  cancelar?: () => void;
};

const LADO_JAULA = 72;

export function Adopcion({
  onAdoptar,
  jubiladas = 0,
  todas = false,
  inicial,
  titulo = 'Adoptar',
  nota = 'Es tuya para esta liga y no se puede cambiar por otra, ni sus colores; el nombre sí. En otra liga puedes tener otra distinta.',
  cancelar,
}: Props) {
  const tope: Nivel = todas ? 4 : nivelDesbloqueado(jubiladas);
  const alcanza = (cual: Especie) => NIVEL_DE[cual] <= tope;
  /* La que venga marcada de la tienda, si la tiene; si no, la primera suya. */
  const arranque = inicial && alcanza(inicial) ? inicial : POR_NIVEL[1][0];

  const [especie, setEspecie] = useState<Especie>(arranque);
  const [nombre, setNombre] = useState('');
  // Cada especie empieza con los suyos: las paletas no valen de una a otra.
  const [pintura, setPintura] = useState<ColoresMascota>(() => coloresClasicos(arranque));
  const elegir = (cual: Especie) => {
    if (cual !== especie) setPintura(coloresClasicos(cual));
    setEspecie(cual);
  };
  const listo = nombre.trim().length > 0;

  return (
    <ScrollView contentContainerStyle={estilos.cuerpo}>
      {NIVELES.map((nivel) => {
        const abierto = nivel <= tope;
        return (
          <View key={nivel} style={estilos.grupo}>
            <View style={estilos.cabeceraNivel}>
              <Texto style={[estilos.nivel, !abierto && estilos.nivelCerrado]}>
                {nombreDeNivel(nivel)}
              </Texto>
              {!abierto && <Texto style={estilos.requisito}>{requisitoDe(nivel)}</Texto>}
            </View>
            <View style={estilos.corral}>
              {POR_NIVEL[nivel].map((cual) => (
                <Jaula
                  key={cual}
                  especie={cual}
                  elegida={cual === especie}
                  abierta={abierto}
                  onPress={() => elegir(cual)}
                />
              ))}
            </View>
          </View>
        );
      })}

      <Rotulo>Sus colores</Rotulo>
      <SelectorColores especie={especie} edad="cachorra" valor={pintura} onCambio={setPintura} />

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
        titulo={titulo}
        onPress={() => onAdoptar(especie, nombre, pintura)}
        deshabilitado={!listo}
      />
      {cancelar && <Boton titulo="Mejor no" variante="secundario" onPress={cancelar} />}
      <Sutil>{nota}</Sutil>
    </ScrollView>
  );
}

function Jaula({
  especie,
  elegida,
  abierta,
  onPress,
}: {
  especie: Especie;
  elegida: boolean;
  abierta: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={abierta ? onPress : undefined}
      disabled={!abierta}
      accessibilityRole="radio"
      accessibilityState={{ selected: elegida, disabled: !abierta }}
      accessibilityLabel={
        abierta
          ? NOMBRE_ESPECIE[especie]
          : `${NOMBRE_ESPECIE[especie]}, bloqueada: ${requisitoDe(NIVEL_DE[especie])}`
      }
      style={[
        estilos.jaula,
        elegida && abierta && estilos.jaulaElegida,
        !abierta && estilos.jaulaCerrada,
      ]}
    >
      <SpriteMascota
        especie={especie}
        estado={elegida && abierta ? 'happy' : 'idle'}
        lado={LADO_JAULA}
        ritmo="lento"
        desfase={NIVEL_DE[especie] / 4}
        edad="cachorra"
        quieta={!abierta}
      />
      <Texto style={[estilos.nombreEspecie, !abierta && estilos.nombreCerrado]}>
        {NOMBRE_ESPECIE[especie]}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { padding: espaciado.md, gap: espaciado.md },
  grupo: { gap: espaciado.xs },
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
  corral: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm },
  jaula: {
    alignItems: 'center',
    padding: espaciado.xs,
    borderRadius: radio.tarjeta,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  jaulaElegida: { borderColor: colores.acento, backgroundColor: colores.acentoApagado },
  /* Apagada, no escondida: se ve lo que hay por delante. */
  jaulaCerrada: { opacity: 0.32 },
  nombreEspecie: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  nombreCerrado: { color: colores.textoTenue },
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
