import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Texto } from '../components/Texto';
import { Avatar } from '../components/Avatar';
import { Copas } from '../components/Copas';
import { EtiquetaTitulo } from '../components/EtiquetaTitulo';
import { SpriteMascota } from '../components/SpriteMascota';
import { SprayIcono } from '../components/Spray';
import { EmpatePendiente } from '../components/EmpatePendiente';
import { eleccionValida, marcoDe, marcoDeTitulo, tituloPorId } from '../game/rangos';
import type { FilaClasificacion } from '../tipos';
import { IconoTrofeo } from '../components/Iconos';
import { Ficha } from '../components/Ficha';
import { RejillaMini } from '../components/RejillaMini';
import { BotonCabecera, CabeceraTorneo } from '../components/CabeceraTorneo';
import { IconoCompartir } from '../components/Iconos';
import { FichaArcade } from '../components/FichaArcade';
import { Boton, Sutil, Tarjeta } from '../components/ui';
import { HojaInvitar } from './HojaInvitar';
import { HojaArsenal } from './HojaArsenal';
import { normalizarAvatar } from '../game/avatares';
import { edadDe } from '../game/edad';
import { estadoAhora, estaFlaca, hechuraDe, reluce } from '../game/mascotas';
import { nivelDeBrillo } from '../game/puesto';
import { normalizarAccesorios } from '../game/accesorios';
import { normalizarColores } from '../game/colores';
import { Aura } from '../components/VistaMascota';
import { CampeonDelAno } from '../components/CampeonDelAno';
import { Medallero, Podio } from '../components/Podio';
import {
  campeonDelAno,
  clasificacion,
  liderDestacado,
  empatesPendientes,
  medallasPorJugador,
  puedeDecidirCampeon,
  podiosDeResumenes,
  puedeDesempatar,
  puntosDeVitrina,
  trofeosDeResumenes,
  resumenesDeLaTemporada,
  trofeosPorJugador,
} from '../game/clasificacion';
import { PLAZAS_CON_PREMIO, premioDe } from '../game/ladder';
import { PALABRAS_POR_RONDA, reloj } from '../game/arcade';
import { PUNTOS_POR_FALTA, PUNTOS_POR_INTENTO } from '../game/constantes';
import { fechaJuego, fechaLarga } from '../game/fecha';
import { colorDeTorneo } from '../game/emblema';
import { rejillasVisibles } from '../game/pendientes';
import { numeroJornada } from '../game/palabras';
import {
  anoDe,
  mesAnterior,
  mesDe,
  mesLargo,
  mesSiguiente,
  primerDiaDelMes,
  temporadaDe,
} from '../game/temporada';
import { estaProtegido } from '../game/reglas';
import { balasContra } from '../game/balas';
import { useApp } from '../estado/AppContext';
import { colores, espaciado, fuentes, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  /** Vuelve al selector. Sin ella, sólo hay un torneo y no hay a dónde volver. */
  volver?: () => void;
  irAAjustes: (torneoId: string) => void;
  irALogros: (torneoId: string) => void;
  /** La pantalla de su mascota: la mía, o la de otro de visita. */
  irAMascota: (duenyo: string) => void;
  /** Abre la hoja de invitar al entrar. Sólo capturas. */
  invitarInicial?: boolean;
  arsenalInicial?: boolean;
};

type Vista = 'mes' | 'hoy' | 'arcade' | 'palmares';

/**
 * Lo que mide la pegatina del día en la tabla.
 *
 * Como la corona y el escudo que lleva al lado, no como la de la jornada: la
 * fila del mes ya carga con avatar, nombre, título, mascota, copas y
 * distintivos, y a tamaño de jornada la pegatina parte la línea en dos.
 */
const LADO_PEGATINA = 18;

const COLOR_PUESTO = [colores.oro, colores.presente, colores.bronce];

/** La clasificación, y nada más: mes, hoy y palmarés. */
export function PantallaTabla({
  torneoId,
  volver,
  irAAjustes,
  irALogros,
  irAMascota,
  invitarInicial,
  arsenalInicial,
}: Props) {
  const {
    torneos,
    jornadas,
    uid,
    reglasDe,
    resumenes,
    cargarResumenes,
    mascotasDe,
    puestoDe,
    suerteDe,
    sprayDe,
    decidirDesempate,
    decidirCampeon,
    campeonatos: misCampeonatos,
    ladderDe,
    copas,
    copasDeAntes,
    titulo: mioTitulo,
  } = useApp();
  const [vista, setVista] = useState<Vista>('mes');
  const [invitar, setInvitar] = useState(Boolean(invitarInicial));
  const [arsenal, setArsenal] = useState(Boolean(arsenalInicial));
  const [mirando, setMirando] = useState<string | null>(null);
  const hoy = fechaJuego();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const dias = torneo ? (jornadas[torneo.id] ?? []) : [];

  useEffect(() => {
    if (torneo) cargarResumenes(torneo.id);
  }, [torneo, cargarResumenes]);

  const filas = useMemo(() => (torneo ? clasificacion(torneo, dias) : []), [torneo, dias]);
  const lider = useMemo(
    () => (torneo ? liderDestacado(clasificacion(torneo, dias, { hasta: hoy })) : null),
    [torneo, dias, hoy]
  );
  const mes = mesDe(hoy);
  const misResumenes = torneo ? (resumenes[torneo.id] ?? []) : [];
  /**
   * Las copas que se enseñan al lado de cada nombre: las de esta temporada.
   *
   * El 1 de enero vuelven a cero y hay que ganárselas otra vez, igual que los
   * rangos, que salen de este mismo recuento. Las de los años anteriores no se
   * pierden: siguen en la vitrina y en las copas del año, que es su sitio.
   */
  const trofeos = useMemo(
    () => trofeosDeResumenes(resumenesDeLaTemporada(misResumenes, temporadaDe(hoy))),
    [misResumenes, hoy]
  );
  const trofeosDe = useMemo(() => trofeosPorJugador(trofeos), [trofeos]);
  const podios = useMemo(() => podiosDeResumenes(misResumenes), [misResumenes]);
  const medallasDe = useMemo(() => medallasPorJugador(podios), [podios]);
  /** La vitrina: quién tiene medallas, de más a menos. */
  const vitrina = useMemo(
    () =>
      Object.keys(medallasDe)
        .filter((quien) => torneo?.miembros.includes(quien))
        .sort((a, b) => puntosDeVitrina(medallasDe[b]) - puntosDeVitrina(medallasDe[a])),
    [medallasDe, torneo]
  );
  /** Meses cerrados en empate que esperan al fundador. */
  const pendientes = useMemo(() => empatesPendientes(misResumenes), [misResumenes]);
  /**
   * El campeonato de cada año con meses cerrados, del más nuevo al más viejo.
   *
   * El del año en curso es un marcador de cómo va; los de los años cerrados
   * son títulos, y uno puede estar esperando a que el fundador lo decida.
   */
  const campeonatos = useMemo(() => {
    if (!torneo) return [];
    const anos = new Set(misResumenes.map((r) => anoDe(r.mes)));
    anos.add(anoDe(mes));
    return [...anos]
      .sort((a, b) => b.localeCompare(a))
      .map((ano) => campeonDelAno(torneo, misResumenes, ano, hoy))
      .filter((c) => c.uids.length > 0);
  }, [torneo, misResumenes, mes, hoy]);
  const campeonato = campeonatos.find((c) => c.ano === anoDe(mes)) ?? null;
  const ladderDelMes = ladderDe(torneoId, mes);
  const ladderAnterior = ladderDe(torneoId, mesAnterior(mes));
  const anterior = misResumenes.find((r) => r.mes === mesAnterior(mes));
  const jornadaHoy = dias.find((d) => d.fecha === hoy);
  const yaJugue = Boolean(uid && jornadaHoy?.resultados?.[uid]);
  const reglas = torneo ? reglasDe(torneo.id) : null;

  if (!torneo || !reglas) {
    return (
      <View style={estilos.vacio}>
        <Texto style={estilos.tituloVacio}>Todavía no hay tabla</Texto>
        <Sutil>Crea un torneo o únete a uno y aquí verás cómo vais.</Sutil>
        <Sutil>Elige un torneo en Jugar.</Sutil>
      </View>
    );
  }

  const nombreDe = (id: string) => torneo.perfiles?.[id]?.nombre ?? 'Jugador';
  const bichos = mascotasDe(torneo.id);

  /**
   * El título que se le pinta a una fila.
   *
   * El mío sale de mi perfil y no de la copia que guarda el torneo. La copia la
   * escribe `propagarPerfil`, que se traga los fallos a propósito para que
   * cambiarse el nombre no reviente si un torneo no responde: si fallara, me
   * vería sin título en mi propia tabla y pensaría que no funciona. Encima el
   * mío sí se puede comprobar, porque mis copas sí las sé.
   *
   * El de los demás es el que ellos guardaron: sus copas salen de torneos en
   * los que puedo no estar, y las reglas no me dejan leerlos.
   */
  const tituloDeLaFila = (fila: FilaClasificacion) =>
    fila.uid === uid
      ? eleccionValida(
          copas,
          { avatar: fila.avatar, titulo: mioTitulo },
          misCampeonatos,
          copasDeAntes
        ).titulo
      : tituloPorId(fila.titulo);
  const detalle = `Temporada ${mesLargo(mes).split(' de ')[0]} · quedan ${diasQueQuedan(hoy)} jornadas`;

  return (
    <View style={estilos.pantalla}>
      <CabeceraTorneo
        nombre={torneo.nombre}
        torneoId={torneo.id}
        detalle={detalle}
        volver={volver}
        etiquetaVolver="Elegir otro torneo"
        color={colorDeTorneo(torneo.id)}
        derecha={
          <>
            <BotonCabecera etiqueta="Invitar" onPress={() => setInvitar(true)}>
              <IconoCompartir color={colores.texto} tamano={16} />
            </BotonCabecera>
            <BotonCabecera etiqueta="Logros y sprays" onPress={() => irALogros(torneo.id)}>
              <Texto style={estilos.engranaje}>🏅</Texto>
            </BotonCabecera>
            <BotonCabecera etiqueta="Ajustes del torneo" onPress={() => irAAjustes(torneo.id)}>
              <Texto style={estilos.engranaje}>⚙</Texto>
            </BotonCabecera>
          </>
        }
      />

      <View style={estilos.segmento}>
        {(
          [
            ['mes', 'Mes'],
            ['hoy', 'Hoy'],
            ['arcade', 'Arcade'],
            ['palmares', 'Palmarés'],
          ] as const
        ).map(([id, etiqueta]) => (
          <Pressable
            key={id}
            onPress={() => setVista(id)}
            accessibilityRole="button"
            style={[estilos.segmentoBoton, vista === id && estilos.segmentoActivo]}
          >
            <Texto style={[estilos.segmentoTexto, vista === id && estilos.segmentoTextoActivo]}>
              {etiqueta}
            </Texto>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={estilos.contenido}>
        {vista === 'mes' && (
          <>
            {pendientes.map((pendiente) => (
              <EmpatePendiente
                key={pendiente.mes}
                mes={pendiente}
                nombreDe={nombreDe}
                puedeDecidir={puedeDesempatar(torneo, uid)}
                decidir={(ganador) => decidirDesempate(torneo.id, pendiente.mes, ganador)}
              />
            ))}
            {filas.map((fila, i) => {
              const hoySuyo = jornadaHoy?.resultados?.[fila.uid];
              const protegido = estaProtegido(jornadaHoy, fila.uid);
              const recibidas = torneo
                ? balasContra(jornadaHoy, torneo, dias, fila.uid).length
                : 0;
              const pegatina = sprayDe(torneo.id, hoy, fila.uid);
              return (
                <Pressable
                  key={fila.uid}
                  onPress={() => setMirando(fila.uid)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver la marca de arcade de ${fila.nombre}`}
                  style={[estilos.fila, fila.uid === uid && estilos.filaTu]}
                >
                  <Ficha
                    letra={String(i + 1)}
                    lado={32}
                    color={i < 3 && fila.puntos > 0 ? COLOR_PUESTO[i] : colores.elevado}
                    tinta={i < 3 ? colores.fondo : colores.texto}
                  />
                  <Avatar
                    avatar={fila.avatar}
                    lado={36}
                    marco={
                      fila.uid === uid
                        ? marcoDe(copas)
                        : marcoDeTitulo(fila.titulo)
                    }
                  />
                  <View style={{ flex: 1 }}>
                    <View style={estilos.lineaNombre}>
                      <Texto style={estilos.nombre} numberOfLines={1}>
                        {fila.nombre}
                      </Texto>
                      {/*
                        Tocar el bicho lleva a su pantalla, a cuidarlo; tocar
                        el resto de la fila, a su marca de arcade, como antes.
                      */}
                      {bichos[fila.uid] && (
                        <Pressable
                          onPress={() => irAMascota(fila.uid)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={
                            fila.uid === uid
                              ? `Tu mascota, ${bichos[fila.uid].nombre}`
                              : `Visitar a ${bichos[fila.uid].nombre}, de ${fila.nombre}`
                          }
                          style={estilos.bichoFila}
                        >
                          {/* Brilla según el puesto, como en el parque. */}
                          <Aura
                            lado={22}
                            nivel={nivelDeBrillo(
                              puestoDe(torneo.id, fila.uid).zona,
                              reluce(
                                estadoAhora(
                                  bichos[fila.uid],
                                  Date.now(),
                                  suerteDe(torneo.id, fila.uid)
                                )
                              )
                            )}
                            desfase={(fila.uid.charCodeAt(0) % 11) / 11}
                          />
                          <SpriteMascota
                            especie={bichos[fila.uid].especie}
                            hechura={hechuraDe(bichos[fila.uid].peso, estaFlaca(bichos[fila.uid]))}
                            edad={edadDe(bichos[fila.uid], Date.now())}
                            accesorios={normalizarAccesorios(bichos[fila.uid].accesorios)}
                            colores={normalizarColores(bichos[fila.uid].colores)}
                            estado="idle"
                            lado={22}
                            ritmo="lento"
                            // Cada una en un fotograma: veinte bichos idénticos
                            // moviéndose a la vez parecen un error de pintado.
                            desfase={(fila.uid.charCodeAt(0) % 11) / 11}
                          />
                        </Pressable>
                      )}
                      {fila.uid === uid && <Texto style={estilos.tu}>TÚ</Texto>}
                      <Copas copas={trofeosDe[fila.uid] ?? 0} />
                      {fila.uid === lider && reglas.penalizacionLider && (
                        <Texto style={estilos.distintivo}>👑</Texto>
                      )}
                      {protegido && <Texto style={estilos.distintivo}>🛡</Texto>}
                      {recibidas > 0 && !protegido && (
                        <Texto style={estilos.distintivo}>🔵×{recibidas}</Texto>
                      )}
                    </View>
                    {/*
                      La pegatina que se ha puesto hoy, con su nombre al lado:
                      el dibujo solo se reconoce cuando ya te lo sabes, y en una
                      tabla de veinte el de al lado es la primera vez que lo ves.

                      Va en su propia línea y no en la del nombre, que ya se
                      reparte entre el bicho, las copas y los distintivos: una
                      etiqueta de "PARTE DEL MOBILIARIO" ahí dentro empujaría el
                      nombre del jugador a un renglón suyo. Quien hoy no se haya
                      puesto ninguna sigue sin dejar hueco, que un sitio vacío
                      reservado para lo que casi nunca está descolocaría la
                      tabla entera.
                    */}
                    {pegatina && (
                      <View style={estilos.pegatinas}>
                        <View style={estilos.pegatina}>
                          <SprayIcono logro={pegatina} lado={LADO_PEGATINA} />
                          <Texto style={estilos.pegatinaTexto} numberOfLines={1}>
                            {pegatina.texto}
                          </Texto>
                        </View>
                      </View>
                    )}
                    <EtiquetaTitulo titulo={tituloDeLaFila(fila)} compacta />
                    <Texto style={estilos.detalle} numberOfLines={1}>
                      {fila.jugadas} jugadas
                      {fila.mediaIntentos !== null &&
                        ` · media ${fila.mediaIntentos.toFixed(1).replace('.', ',')}`}
                      {fila.faltas > 0 &&
                        ` · ${fila.faltas} ${fila.faltas === 1 ? 'falta' : 'faltas'} (${
                          fila.faltas * PUNTOS_POR_FALTA
                        })`}
                    </Texto>
                  </View>
                  <View style={estilos.puntos}>
                    <Texto style={estilos.cifra}>{fila.puntos}</Texto>
                    {hoySuyo ? (
                      <Texto style={estilos.hoy}>+{hoySuyo.puntos} hoy</Texto>
                    ) : (
                      <Texto style={estilos.porJugar}>pts</Texto>
                    )}
                  </View>
                </Pressable>
              );
            })}

            <View style={estilos.leyenda}>
              <View style={estilos.leyendaCopas}>
                <IconoTrofeo color={colores.oro} tamano={13} />
                {/* Las de esta temporada, igual que los rangos: el 1 de enero
                    vuelven a cero. El palmarés entero está en su pestaña. */}
                <Texto style={estilos.leyendaItem}>copas de esta temporada</Texto>
              </View>
              <Texto style={estilos.leyendaItem}>👑 abre con palabra impuesta</Texto>
              <Texto style={estilos.leyendaItem}>🛡 escudo usado</Texto>
            </View>

            <Pressable
              onPress={() => setArsenal(true)}
              accessibilityRole="button"
              accessibilityLabel="Abrir tu arsenal"
              style={estilos.arsenal}
            >
              <Texto style={estilos.arsenalTexto}>🛡 Tu arsenal</Texto>
              <Texto style={estilos.arsenalIr}>Abrir ›</Texto>
            </Pressable>

            {anterior && anterior.ganadores.length > 0 && (
              <Tarjeta>
                <Texto style={estilos.campeon}>
                  🏆 Campeón de {mesLargo(anterior.mes).split(' de ')[0]}:{' '}
                  {anterior.ganadores.map(nombreDe).join(' y ')}
                </Texto>
                <Texto style={estilos.detalle}>
                  Palmarés {anoDe(mes)}
                  {campeonato &&
                    ` · ${campeonato.uids.map(nombreDe).join(', ')} ${campeonato.medallas.oro}`}
                </Texto>
              </Tarjeta>
            )}

            <Texto style={estilos.puntosLeyenda}>
              Puntos:{' '}
              {PUNTOS_POR_INTENTO.map((p, i) => `${i + 1}.º ${p}`).join(' · ')} · fallo 0
            </Texto>
            <Sutil>Toca un nombre para ver su mejor ronda de arcade.</Sutil>
            <Sutil>
              La temporada vuelve a cero el {fechaLarga(primerDiaDelMes(mesSiguiente(mes)))}.
            </Sutil>
          </>
        )}

        {vista === 'hoy' && (
          <Tarjeta>
            <Texto style={estilos.detalle}>
              Jornada {numeroJornada(hoy, torneo.fechaInicio)} · {fechaLarga(hoy)}
            </Texto>
            {torneo.miembros.map((miembro) => {
              const resultado = jornadaHoy?.resultados?.[miembro];
              const ver = Boolean(resultado?.patron) && rejillasVisibles(hoy, hoy, yaJugue);
              return (
                <View key={miembro} style={estilos.filaHoy}>
                  <Avatar
                    avatar={normalizarAvatar(torneo.perfiles?.[miembro]?.avatar)}
                    lado={28}
                  />
                  <Texto style={estilos.nombre} numberOfLines={1}>
                    {nombreDe(miembro)}
                    {miembro === uid ? ' (tú)' : ''}
                  </Texto>
                  {ver && resultado?.patron ? (
                    <RejillaMini patron={resultado.patron} lado={7} />
                  ) : null}
                  <Texto style={resultado ? estilos.resultado : estilos.pendiente}>
                    {resultado
                      ? `${resultado.acertada ? `${resultado.intentos}/6` : 'X/6'} +${resultado.puntos}`
                      : 'pendiente'}
                  </Texto>
                </View>
              );
            })}
            {!yaJugue && (
              <Sutil>Las rejillas de los demás se ven cuando juegues la tuya.</Sutil>
            )}
          </Tarjeta>
        )}

        {vista === 'arcade' && (
          <>
            <Tarjeta>
              <Texto style={estilos.nombre}>Arcade de {mesLargo(mes)}</Texto>
              <Sutil>
                Compite tu mejor ronda del mes. Al cerrarse, el 1.º se lleva{' '}
                {premioDe(1)} de comida, el 2.º {premioDe(2)}, y así hasta el{' '}
                {PLAZAS_CON_PREMIO}.º.
              </Sutil>
              {ladderDelMes.length === 0 ? (
                <Sutil>Este mes todavía no ha jugado nadie.</Sutil>
              ) : (
                ladderDelMes.map((fila) => (
                  <View
                    key={fila.uid}
                    style={[estilos.filaLadder, fila.uid === uid && estilos.filaTu]}
                  >
                    <Texto style={estilos.puestoLadder}>{fila.puesto}.º</Texto>
                    <Avatar
                      avatar={normalizarAvatar(torneo.perfiles?.[fila.uid]?.avatar)}
                      lado={24}
                    />
                    <View style={estilos.quienLadder}>
                      <Texto style={estilos.nombre} numberOfLines={1}>
                        {nombreDe(fila.uid)}
                        {fila.uid === uid ? ' (tú)' : ''}
                      </Texto>
                      <Texto style={estilos.detalle}>
                        {fila.marca.acertadas}/{PALABRAS_POR_RONDA} · {reloj(fila.marca.segundos)}
                      </Texto>
                    </View>
                    <View style={estilos.puntos}>
                      <Texto style={estilos.cifra}>{fila.total}</Texto>
                      {fila.premio > 0 && (
                        <Texto style={estilos.detalle}>🍎 {fila.premio}</Texto>
                      )}
                    </View>
                  </View>
                ))
              )}
            </Tarjeta>

            {ladderAnterior.length > 0 && (
              <Tarjeta>
                <Texto style={estilos.nombre}>{mesLargo(mesAnterior(mes))}</Texto>
                <Sutil>Ya cerrado. La comida está en la despensa de esta liga.</Sutil>
                {ladderAnterior.map((fila) => (
                  <View key={fila.uid} style={estilos.filaLadder}>
                    <Texto style={estilos.puestoLadder}>{fila.puesto}.º</Texto>
                    <View style={estilos.quienLadder}>
                      <Texto style={estilos.nombre} numberOfLines={1}>
                        {nombreDe(fila.uid)}
                        {fila.uid === uid ? ' (tú)' : ''}
                      </Texto>
                    </View>
                    <Texto style={estilos.cifraPequena}>{fila.total}</Texto>
                    {fila.premio > 0 && <Texto style={estilos.detalle}>🍎 {fila.premio}</Texto>}
                  </View>
                ))}
              </Tarjeta>
            )}
          </>
        )}

        {vista === 'palmares' && (
          <>
            {campeonatos.map((suyo) => (
              <CampeonDelAno
                key={suyo.ano}
                campeonato={suyo}
                enCurso={suyo.ano === anoDe(mes)}
                nombreDe={nombreDe}
                puedeDecidir={puedeDecidirCampeon(torneo, uid)}
                decidir={(ganador) => decidirCampeon(torneo.id, suyo.ano, ganador)}
              />
            ))}
            {vitrina.length > 0 && (
              <Tarjeta>
                <Texto style={estilos.nombre}>Vitrina</Texto>
                {vitrina.map((quien) => (
                  <View key={quien} style={estilos.filaVitrina}>
                    <Avatar
                      avatar={normalizarAvatar(torneo.perfiles?.[quien]?.avatar)}
                      lado={24}
                    />
                    <Texto style={estilos.nombreVitrina} numberOfLines={1}>
                      {nombreDe(quien)}
                      {quien === uid ? ' (tú)' : ''}
                    </Texto>
                    <Medallero medallas={medallasDe[quien]} />
                  </View>
                ))}
                <Sutil>
                  La vitrina no se vacía nunca. Las copas de los rangos vuelven a cero
                  cada 1 de enero, pero los meses ganados se quedan aquí para siempre.
                </Sutil>
              </Tarjeta>
            )}
            {podios.length === 0 && <Sutil>Todavía no se ha cerrado ningún mes.</Sutil>}
            {podios.map((podio) => (
              <Tarjeta key={podio.mes}>
                <Texto style={estilos.nombre}>
                  {mesLargo(podio.mes)}
                  {podio.pendiente ? ' · pendiente' : ''}
                </Texto>
                <Podio podio={podio} nombreDe={nombreDe} />
                {podio.pendiente && (
                  <Sutil>
                    {puedeDesempatar(torneo, uid)
                      ? 'Sin decidir. Se resuelve desde la pestaña Mes.'
                      : 'Lo decide quien fundó el torneo.'}
                  </Sutil>
                )}
              </Tarjeta>
            ))}
          </>
        )}
      </ScrollView>

      <HojaInvitar torneoId={torneo.id} visible={invitar} cerrar={() => setInvitar(false)} />
      <HojaArsenal torneoId={torneo.id} visible={arsenal} cerrar={() => setArsenal(false)} />
      <FichaArcade
        uid={mirando}
        nombre={mirando ? nombreDe(mirando) : ''}
        avatar={normalizarAvatar(mirando ? torneo.perfiles?.[mirando]?.avatar : undefined)}
        cerrar={() => setMirando(null)}
      />
    </View>
  );
}

function diasQueQuedan(hoy: string): number {
  const fin = primerDiaDelMes(mesSiguiente(mesDe(hoy)));
  const a = Date.parse(`${hoy}T00:00:00Z`);
  const b = Date.parse(`${fin}T00:00:00Z`);
  // Sin contar hoy: el 26 de un mes de 30 quedan cuatro jornadas por delante.
  return Math.max(0, Math.round((b - a) / 86400000) - 1);
}

const estilos = StyleSheet.create({
  bichoFila: { width: 22, height: 22 },
  filaVitrina: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: 3,
  },
  nombreVitrina: { color: colores.texto, fontSize: escala.normal, flex: 1 },
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaciado.md,
    padding: espaciado.lg,
  },
  tituloVacio: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    textTransform: 'uppercase',
  },
  engranaje: { color: colores.texto, fontSize: 16 },
  segmento: {
    flexDirection: 'row',
    margin: espaciado.md,
    backgroundColor: colores.superficie,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 3,
  },
  segmentoBoton: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  segmentoActivo: { backgroundColor: colores.elevado },
  segmentoTexto: {
    color: colores.textoTenue,
    fontFamily: fuentes.titular,
    fontSize: escala.pequeno,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  segmentoTextoActivo: { color: colores.texto },
  contenido: { padding: espaciado.md, gap: espaciado.sm, paddingBottom: espaciado.xl },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: espaciado.sm,
    paddingHorizontal: espaciado.sm,
    borderRadius: 12,
  },
  filaTu: { backgroundColor: colores.superficie },
  filaLadder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  puestoLadder: {
    color: colores.textoSuave,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
    minWidth: 26,
  },
  quienLadder: { flex: 1 },
  cifraPequena: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
  },
  lineaNombre: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  nombre: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.normal,
    flexShrink: 1,
  },
  tu: {
    color: colores.fondo,
    backgroundColor: colores.acento,
    fontFamily: fuentes.titular,
    fontSize: 10,
    letterSpacing: 0.6,
    paddingHorizontal: 5,
    borderRadius: 4,
    overflow: 'hidden',
  },
  distintivo: { fontSize: 12 },
  /*
    Envuelve a las pegatinas en vez de encogerlas: si algún día alguien pone
    más de una, la segunda baja a su renglón entera y no se parte a medias.
  */
  pegatinas: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 },
  pegatina: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    maxWidth: '100%',
    backgroundColor: colores.elevado,
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 5,
  },
  pegatinaTexto: {
    color: colores.texto,
    fontFamily: fuentes.titular,
    fontSize: 10,
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  detalle: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
    marginTop: 2,
  },
  puntos: { alignItems: 'flex-end' },
  cifra: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
  },
  hoy: {
    color: colores.correcta,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.micro,
  },
  porJugar: {
    color: colores.textoTenue,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  leyendaCopas: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm, marginTop: espaciado.sm },
  arsenal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colores.superficie,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: espaciado.md,
    paddingVertical: 12,
  },
  arsenalTexto: { color: colores.texto, fontFamily: fuentes.cuerpoFuerte, fontSize: escala.medio },
  arsenalIr: { color: colores.acento, fontFamily: fuentes.cuerpoFuerte, fontSize: escala.pequeno },
  leyendaItem: {
    color: colores.textoSuave,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
  },
  campeon: {
    color: colores.oro,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.normal,
  },
  puntosLeyenda: {
    color: colores.textoTenue,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.micro,
    textAlign: 'center',
    marginTop: espaciado.sm,
  },
  filaHoy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingVertical: 8,
  },
  resultado: {
    marginLeft: 'auto',
    color: colores.oro,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.normal,
  },
  pendiente: {
    marginLeft: 'auto',
    color: colores.textoTenue,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  desempate: { gap: espaciado.sm, marginTop: espaciado.sm },
});
