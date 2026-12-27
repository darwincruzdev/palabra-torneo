import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Texto } from './Texto';
import { Hoja } from './Hoja';
import { IconoCampana } from './Iconos';
import { useAvisos } from '../estado/useAvisos';
import type { Aviso, TipoAviso } from '../game/avisos';
import type { PreferenciasAvisos } from '../almacen/local';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

type Props = {
  torneoId: string | null;
  /** A mi mascota de esta liga. */
  irAMiMascota: () => void;
  /** A ver la de otro, para salvarla o para devolvérsela. */
  irAMascotaDe: (duenyo: string) => void;
  /** A jugar la palabra del día de esta liga. */
  irAJugar: () => void;
};

/** De qué va cada aviso, de un vistazo. */
const MARCAS: Record<TipoAviso, { signo: string; color: string }> = {
  ataque: { signo: '☠', color: colores.peligro },
  enfermas: { signo: '✚', color: colores.presente },
  peligro: { signo: '!', color: colores.peligro },
  edad: { signo: '★', color: colores.oro },
  diaria: { signo: '▶', color: colores.acento },
};

const INTERRUPTORES: { clave: keyof PreferenciasAvisos; titulo: string; pie: string }[] = [
  { clave: 'ataque', titulo: 'Ataques recibidos', pie: 'Veneno, pelotazos y flacura.' },
  { clave: 'enfermas', titulo: 'Mascotas enfermas', pie: 'Las de toda la liga, para ir a salvarlas.' },
  { clave: 'peligro', titulo: 'Peligro de la mía', pie: 'Hambre, salud y cuenta atrás.' },
  { clave: 'edad', titulo: 'Cambios de edad', pie: 'Cuando la tuya pasa a joven, adulta o vieja.' },
  { clave: 'diaria', titulo: 'Palabra diaria', pie: 'Si aún no has jugado la de hoy.' },
];

/**
 * La campana y su panel.
 *
 * El número rojo es lo que no se ha leído. Al abrir el panel no se marca nada:
 * se marca con el botón, que es lo que deja claro que se ha visto. La lista no
 * se guarda en ningún sitio —se deriva, ver `src/game/avisos.ts`—, así que
 * abrirla no cuesta ni una lectura de más.
 */
export function Campana({ torneoId, irAMiMascota, irAMascotaDe, irAJugar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const campana = useAvisos(torneoId);
  const cuantos = campana.pendientes.length;
  const pendiente = useMemo(
    () => new Set(campana.pendientes.map((a) => a.id)),
    [campana.pendientes]
  );

  function ir(aviso: Aviso) {
    setAbierto(false);
    if (aviso.destino.a === 'mia') irAMiMascota();
    else if (aviso.destino.a === 'visitar') irAMascotaDe(aviso.destino.duenyo);
    else irAJugar();
  }

  return (
    <>
      <Pressable
        onPress={() => setAbierto(true)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={cuantos > 0 ? `Avisos: ${cuantos} sin leer` : 'Avisos'}
        style={({ pressed }) => [estilos.boton, pressed && { opacity: 0.6 }]}
      >
        <IconoCampana color={cuantos > 0 ? colores.texto : colores.textoSuave} tamano={22} />
        {cuantos > 0 ? (
          <View style={estilos.globo}>
            <Texto style={estilos.globoTexto}>{cuantos > 9 ? '9+' : cuantos}</Texto>
          </View>
        ) : null}
      </Pressable>

      <Hoja visible={abierto} cerrar={() => setAbierto(false)} titulo="Avisos">
        {campana.avisos.length === 0 ? (
          <Texto style={estilos.vacio}>Nada que contar.</Texto>
        ) : (
          campana.avisos.map((aviso) => {
            const marca = MARCAS[aviso.tipo];
            return (
              <Pressable
                key={aviso.id}
                onPress={() => ir(aviso)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  estilos.fila,
                  pendiente.has(aviso.id) && estilos.filaSinLeer,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Texto
                  style={[
                    estilos.signo,
                    { color: aviso.urgente ? colores.peligro : marca.color },
                  ]}
                >
                  {marca.signo}
                </Texto>
                <View style={estilos.cuerpo}>
                  <Texto style={estilos.titulo}>{aviso.titulo}</Texto>
                  {aviso.detalle ? (
                    <Texto style={estilos.detalle}>{aviso.detalle}</Texto>
                  ) : null}
                </View>
                {pendiente.has(aviso.id) ? <View style={estilos.punto} /> : null}
              </Pressable>
            );
          })
        )}

        {cuantos > 0 ? (
          <Pressable
            onPress={campana.marcarLeidos}
            accessibilityRole="button"
            style={({ pressed }) => [estilos.leer, pressed && { opacity: 0.7 }]}
          >
            <Texto style={estilos.leerTexto}>Marcar como leídos</Texto>
          </Pressable>
        ) : null}

        <Texto style={estilos.seccion}>Qué avisar</Texto>
        {INTERRUPTORES.map(({ clave, titulo, pie }) => (
          <View key={clave} style={estilos.ajuste}>
            <View style={estilos.cuerpo}>
              <Texto style={estilos.titulo}>{titulo}</Texto>
              <Texto style={estilos.detalle}>{pie}</Texto>
            </View>
            <Switch
              value={campana.preferencias[clave]}
              onValueChange={(v) => campana.cambiarPreferencia(clave, v)}
              trackColor={{ false: colores.borde, true: colores.acentoApagado }}
              thumbColor={campana.preferencias[clave] ? colores.acento : colores.textoTenue}
            />
          </View>
        ))}

        {campana.hayDispositivo ? (
          <>
            <Texto style={estilos.seccion}>Avisos del aparato</Texto>
            <View style={estilos.ajuste}>
              <View style={estilos.cuerpo}>
                <Texto style={estilos.titulo}>Avisarme fuera de la app</Texto>
                <Texto style={estilos.detalle}>
                  {campana.permisoDenegado
                    ? 'No has dado permiso. Se cambia en los ajustes del navegador o del móvil.'
                    : 'Notificaciones en el móvil o en el navegador, sin abrir el juego.'}
                </Texto>
              </View>
              <Switch
                value={campana.preferencias.dispositivo}
                onValueChange={(v) => campana.cambiarPreferencia('dispositivo', v)}
                trackColor={{ false: colores.borde, true: colores.acentoApagado }}
                thumbColor={
                  campana.preferencias.dispositivo ? colores.acento : colores.textoTenue
                }
              />
            </View>
          </>
        ) : null}
      </Hoja>
    </>
  );
}

const estilos = StyleSheet.create({
  boton: { paddingHorizontal: espaciado.xs, paddingVertical: espaciado.xs },
  globo: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colores.peligro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  globoTexto: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: 11,
    lineHeight: 13,
  },
  vacio: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.normal,
    paddingVertical: espaciado.md,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: espaciado.sm,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
  },
  filaSinLeer: { backgroundColor: colores.elevado },
  signo: {
    width: 22,
    textAlign: 'center',
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
  },
  cuerpo: { flex: 1, gap: 2 },
  titulo: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.normal,
  },
  detalle: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colores.acento,
  },
  leer: { alignSelf: 'flex-start', paddingVertical: espaciado.sm },
  leerTexto: {
    color: colores.acento,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  seccion: {
    color: colores.textoTenue,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.pequeno,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingTop: espaciado.md,
    paddingBottom: espaciado.xs,
  },
  ajuste: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: espaciado.xs,
  },
});
