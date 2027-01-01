import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '../components/Texto';
import { Avatar } from '../components/Avatar';
import { Spray } from '../components/Spray';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Rotulo, Sutil, Tarjeta, Titulo } from '../components/ui';
import { useApp } from '../estado/AppContext';
import { normalizarAvatar } from '../game/avatares';
import { colorDeTorneo } from '../game/emblema';
import { fechaCorta } from '../game/fecha';
import {
  LOGROS,
  MITICOS,
  comidaDeLogro,
  logroPorId,
  logrosVisiblesDe,
  pagaElLogro,
  pendientesPorCercania,
  resumenDeLogros,
  tieneElPrimero,
  type Categoria,
  type Logro,
  type Medida,
} from '../game/logros';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  volver?: () => void;
};

const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: 'constancia', nombre: 'Constancia' },
  { id: 'hazanas', nombre: 'Hazañas en el tablero' },
  { id: 'rivalidad', nombre: 'Rivalidad y caos' },
  { id: 'copas', nombre: 'Copas' },
  { id: 'secretos', nombre: 'Secretos' },
];

/**
 * Los logros de una liga: lo conseguido, lo que falta y el salón de la fama.
 *
 * Todo sale del mismo catálogo que las pegatinas, así que no hay dos listas que
 * puedan dejar de coincidir.
 */
export function PantallaLogros({ torneoId, volver }: Props) {
  const { torneos, uid, logrosDe, misLogrosDeSiempreDe, primerosDe, cargarResumenes } =
    useApp();
  const insets = useSafeAreaInsets();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const [mirando, setMirando] = useState<string | null>(null);

  useEffect(() => {
    if (torneo) cargarResumenes(torneo.id);
  }, [torneo, cargarResumenes]);

  const aQuienMiro = mirando ?? uid;
  const medido = aQuienMiro ? logrosDe(torneoId, aQuienMiro) : null;
  /**
   * Mi medida de siempre, sólo para saber qué paga.
   *
   * Lo que se enseña es la medida de la temporada, que el 1 de enero vuelve a
   * cero; la comida la paga la de siempre. Sin esta distinción, un logro
   * reconquistado en enero se vería con su cifra en claro prometiendo una
   * comida que ya se cobró el año pasado y que la despensa no va a dar.
   */
  const deSiempre = misLogrosDeSiempreDe(torneoId);
  const primeros = primerosDe(torneoId);
  const soyYo = aQuienMiro === uid;

  const resumen = useMemo(() => (medido ? resumenDeLogros(medido) : null), [medido]);
  const pendientes = useMemo(
    () => (medido && soyYo ? pendientesPorCercania(medido) : []),
    [medido, soyYo]
  );
  const conseguidos = useMemo(
    () => (medido ? logrosVisiblesDe(medido) : []),
    [medido]
  );

  if (!torneo) return null;

  return (
    <View style={estilos.pantalla}>
      <CabeceraTorneo
        nombre={torneo.nombre}
        torneoId={torneo.id}
        color={colorDeTorneo(torneo.id)}
        volver={volver}
        detalle={resumen ? `${resumen.hechos}/${resumen.total} logros` : 'Logros'}
      />

      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          { paddingBottom: insets.bottom + espaciado.xl },
        ]}
      >
        {!medido ? (
          <Sutil>Cargando el historial de la liga…</Sutil>
        ) : (
          <>
            {/* A quién miro. Los logros de otro son sólo los que ya tiene. */}
            <View style={estilos.jugadores}>
              {torneo.miembros.map((miembro) => {
                const activo = miembro === aQuienMiro;
                return (
                  <Pressable
                    key={miembro}
                    onPress={() => setMirando(miembro === uid ? null : miembro)}
                    accessibilityRole="button"
                    style={[estilos.jugador, activo && estilos.jugadorActivo]}
                  >
                    <Avatar
                      avatar={normalizarAvatar(torneo.perfiles?.[miembro]?.avatar)}
                      lado={22}
                    />
                    <Texto style={estilos.nombreJugador} numberOfLines={1}>
                      {miembro === uid
                        ? 'Tú'
                        : torneo.perfiles?.[miembro]?.nombre ?? 'Jugador'}
                    </Texto>
                  </Pressable>
                );
              })}
            </View>

            {resumen && <Resumen resumen={resumen} />}

            {soyYo && <Sutil>Se elige al terminar la palabra del día.</Sutil>}

            <SalonDeLaFama
              torneoId={torneoId}
              medido={medido}
              primeros={primeros}
              aQuienMiro={aQuienMiro as string}
              soyYo={soyYo}
            />

            {CATEGORIAS.map(({ id, nombre }) => {
              const hechos = conseguidos.filter((l) => l.categoria === id);
              const faltan = pendientes.filter((l) => l.categoria === id);
              if (hechos.length === 0 && faltan.length === 0) return null;
              return (
                <View key={id} style={estilos.bloque}>
                  <Titulo>{nombre}</Titulo>
                  {hechos.map((logro) => (
                    <Conseguido
                      key={logro.id}
                      logro={logro}
                      medida={medido.get(logro.id) as Medida}
                      uid={aQuienMiro as string}
                      numerada={tieneElPrimero(primeros, logro.id, aQuienMiro as string)}
                      soyYo={soyYo}
                      paga={pagaElLogro(deSiempre?.get(logro.id))}
                    />
                  ))}
                  {faltan.map((logro) => (
                    <Pendiente
                      key={logro.id}
                      logro={logro}
                      medida={medido.get(logro.id) as Medida}
                      soyYo={soyYo}
                    />
                  ))}
                </View>
              );
            })}

            <Sutil>
              Los logros cuentan desde el 1 de enero: cada temporada se empieza de
              cero. Los tres míticos, el INMORTAL y la pegatina numerada del primero no
              se borran nunca.
            </Sutil>

            {!soyYo && (
              <Sutil>
                De los demás sólo se ven los logros conseguidos. Lo que les falta es
                asunto suyo.
              </Sutil>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------- resumen */

function Resumen({
  resumen,
}: {
  resumen: { hechos: number; total: number; ultimo: { logro: Logro; fecha: string } | null };
}) {
  const parte = resumen.total === 0 ? 0 : resumen.hechos / resumen.total;
  return (
    <Tarjeta acento={colores.acento} estilo={estilos.resumen}>
      <View style={estilos.filaResumen}>
        <Texto style={estilos.cifra}>
          {resumen.hechos}
          <Texto style={estilos.deTotal}>/{resumen.total}</Texto>
        </Texto>
        <Rotulo>logros de esta liga</Rotulo>
      </View>
      <Barra parte={parte} color={colores.acento} />
      {resumen.ultimo && (
        <Texto style={estilos.ultimo}>
          Último: {resumen.ultimo.logro.emoji} {resumen.ultimo.logro.texto} ·{' '}
          {fechaCorta(resumen.ultimo.fecha)}
        </Texto>
      )}
    </Tarjeta>
  );
}

function Barra({ parte, color }: { parte: number; color: string }) {
  return (
    <View style={estilos.barra}>
      <View
        style={[
          estilos.relleno,
          { width: `${Math.round(Math.min(1, Math.max(0, parte)) * 100)}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
}

/* ------------------------------------------------------ salón de la fama */

function SalonDeLaFama({
  torneoId,
  medido,
  primeros,
  aQuienMiro,
  soyYo,
}: {
  torneoId: string;
  medido: Map<string, Medida>;
  primeros: { logro: string; uids: string[]; fecha: string }[];
  aQuienMiro: string;
  soyYo: boolean;
}) {
  const { torneos, logrosDe } = useApp();
  const torneo = torneos.find((t) => t.id === torneoId);

  return (
    <View style={estilos.bloque}>
      <Titulo>Míticos</Titulo>
      {MITICOS.map((id) => {
        const logro = logroPorId(id);
        if (!logro) return null;
        const mia = medido.get(id) as Medida;
        const primero = primeros.find((p) => p.logro === id);

        /** Quién de la liga lo tiene, para el salón de la fama. */
        const dueños = (torneo?.miembros ?? []).filter(
          (miembro) => logrosDe(torneoId, miembro)?.get(id)?.desbloqueado
        );

        return (
          <Tarjeta
            key={id}
            acento={mia.desbloqueado ? colores.oro : colores.borde}
            estilo={estilos.mitico}
          >
            <View style={estilos.filaMitico}>
              <Spray
                logro={logro}
                uid={aQuienMiro}
                fecha={mia.fecha ?? '2026-01-01'}
                quieta
                numerada={tieneElPrimero(primeros, id, aQuienMiro)}
              />
              {mia.desbloqueado && mia.fecha && (
                <Texto style={estilos.fecha}>{fechaCorta(mia.fecha)}</Texto>
              )}
            </View>

            <Texto style={estilos.descripcion}>{logro.descripcion}</Texto>

            {!mia.desbloqueado && soyYo && mia.meta > 1 && (
              <>
                <Barra parte={mia.hechos / mia.meta} color={colores.oro} />
                <Texto style={estilos.progreso}>
                  {logro.id === 'centenario' ? 'Racha actual' : 'Llevas'}: {mia.hechos}/
                  {mia.meta}
                </Texto>
              </>
            )}

            {dueños.length > 0 ? (
              <Texto style={estilos.quienes}>
                {dueños
                  .map((miembro) => {
                    const nombre =
                      miembro === aQuienMiro && soyYo
                        ? 'Tú'
                        : torneo?.perfiles?.[miembro]?.nombre ?? 'Jugador';
                    return primero?.uids.includes(miembro) ? `${nombre} #1` : nombre;
                  })
                  .join(' · ')}
              </Texto>
            ) : (
              <Texto style={estilos.quienes}>Nadie lo tiene todavía en esta liga.</Texto>
            )}
          </Tarjeta>
        );
      })}
    </View>
  );
}

/* --------------------------------------------------------- cada logro */

function Conseguido({
  logro,
  medida,
  uid,
  numerada,
  soyYo,
  paga,
}: {
  logro: Logro;
  medida: Medida;
  uid: string;
  numerada: boolean;
  /** La comida es de cada cual: en la pantalla de otro no pinta nada. */
  soyYo: boolean;
  /** ¿Éste paga? Lo dice la medida de siempre, no la de la temporada. */
  paga: boolean;
}) {
  return (
    <Tarjeta estilo={estilos.logro}>
      <View style={estilos.filaLogro}>
        <Spray
          logro={logro}
          uid={uid}
          fecha={medida.fecha ?? '2026-01-01'}
          quieta
          numerada={numerada}
        />
        {medida.fecha && <Texto style={estilos.fecha}>{fechaCorta(medida.fecha)}</Texto>}
      </View>
      <View style={estilos.filaPie}>
        <Texto style={estilos.descripcion}>{logro.descripcion}</Texto>
        {/*
          Los que ya estaban conseguidos antes de que la comida existiera no
          pagan, así que enseñar su cifra en claro sería mentir.
        */}
        {soyYo && (
          <Texto style={paga ? estilos.comida : estilos.comidaApagada}>
            🍎 {comidaDeLogro(logro)}
          </Texto>
        )}
      </View>
    </Tarjeta>
  );
}

function Pendiente({
  logro,
  medida,
  soyYo,
}: {
  logro: Logro;
  medida: Medida;
  soyYo: boolean;
}) {
  const secreto = logro.secreto === true;
  return (
    <Tarjeta estilo={[estilos.logro, estilos.apagado]}>
      <View style={estilos.filaLogro}>
        <Texto style={estilos.emojiApagado}>{secreto ? '❔' : logro.emoji}</Texto>
        <Texto style={estilos.textoApagado} numberOfLines={1}>
          {secreto ? '???' : logro.texto}
        </Texto>
      </View>
      <View style={estilos.filaPie}>
        <Texto style={estilos.descripcionApagada}>
          {secreto ? logro.pista : logro.descripcion}
        </Texto>
        {soyYo && <Texto style={estilos.comidaApagada}>🍎 {comidaDeLogro(logro)}</Texto>}
      </View>
      {/* Un secreto con barra de progreso dejaría de ser un secreto. */}
      {!secreto && medida.meta > 1 && (
        <>
          <Barra parte={medida.hechos / medida.meta} color={colores.textoSuave} />
          <Texto style={estilos.progreso}>
            {medida.hechos}/{medida.meta}
          </Texto>
        </>
      )}
      {logro.desdeElParche && (
        <Texto style={estilos.aviso}>Cuenta desde la actualización.</Texto>
      )}
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  filaPie: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: espaciado.sm,
  },
  comida: { color: colores.acento, fontSize: escala.micro },
  comidaApagada: { color: colores.textoSuave, fontSize: escala.micro },
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espaciado.md, gap: espaciado.lg },
  jugadores: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.xs },
  jugador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: espaciado.sm,
    borderRadius: radio.pastilla,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  jugadorActivo: { borderColor: colores.acento, backgroundColor: colores.elevado },
  nombreJugador: {
    color: colores.texto,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
    maxWidth: 90,
  },
  resumen: { gap: espaciado.sm },
  filaResumen: { flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm },
  cifra: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.cifra,
  },
  deTotal: { color: colores.textoSuave, fontSize: escala.grande },
  ultimo: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  barra: {
    height: 6,
    borderRadius: radio.pastilla,
    backgroundColor: colores.elevado,
    overflow: 'hidden',
  },
  relleno: { height: '100%', borderRadius: radio.pastilla },
  bloque: { gap: espaciado.sm },
  mitico: { gap: espaciado.sm },
  filaMitico: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaciado.sm,
  },
  logro: { gap: 6 },
  apagado: { opacity: 0.55 },
  filaLogro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaciado.sm,
  },
  emojiApagado: { fontSize: escala.normal },
  textoApagado: {
    flex: 1,
    color: colores.textoSuave,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.micro,
    letterSpacing: 0.8,
  },
  fecha: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  descripcion: {
    color: colores.texto,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  descripcionApagada: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  progreso: {
    color: colores.textoSuave,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 1,
  },
  quienes: {
    color: colores.oro,
    fontFamily: fuentes.titular,
    fontSize: escala.micro,
    letterSpacing: 0.8,
  },
  aviso: {
    color: colores.textoTenue,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
});
