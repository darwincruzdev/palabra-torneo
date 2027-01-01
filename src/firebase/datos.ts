import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Avatar,
  Blueshell,
  DiaTorneo,
  Invitacion,
  Perfil,
  RecordArcade,
  ReglasTorneo,
  ResultadoDia,
  ResultadoPalabra,
  Torneo,
  Ulti,
} from '../tipos';
import { comidaDePractica, jugadaParaCobro, type CobroPractica } from '../game/practica';
import { esBaremoActual, mejorDelMes } from '../game/arcade';
import { idDeJubilada, type Jubilada } from '../game/residencia';
import { fechaJuego } from '../game/fecha';
import { jornadaSana } from '../game/jornadas';
import { continua, type Jugada } from '../game/partida';
import { ahora, ponerEnHora } from '../game/reloj';
import type { Mascota } from '../game/mascotas';
import type { HistorialEstilo } from '../game/estilo';
import { TOPE_VISITAS, type VisitaGuardada } from '../game/visitas';
import { generarSemilla } from '../game/semilla';
import { normalizarAvatar } from '../game/avatares';
import { REGLAS_POR_DEFECTO } from '../game/reglas';
import { VERSION_CLIENTE } from '../game/constantes';
import { baseDatos, hayFirebase } from './cliente';
import { conRed } from './fallos';

export { hayFirebase };

/* -------------------------------------------------------------------- hora */

/** Lo más que se le achaca a la red en la ida y vuelta de la hora. */
const IDA_Y_VUELTA_MS = 4000;

/**
 * Pregunta la hora al servidor y pone la app en ella.
 *
 * Firestore no la da suelta: se escribe una marca y se lee lo que haya puesto.
 * Entre que la pone y que se sabe pasa la mitad del viaje, y se descuenta.
 */
export async function pedirHora(uid: string): Promise<void> {
  const ref = doc(baseDatos(), 'usuarios', uid, 'reloj', 'hora');
  const salida = performance.now();
  await setDoc(ref, { hora: serverTimestamp() });
  const llegada = performance.now();
  const puesta = (await getDocFromServer(ref)).data()?.hora as Timestamp | undefined;
  if (!puesta) return;
  const viaje = Math.min(llegada - salida, IDA_Y_VUELTA_MS) / 2;
  ponerEnHora(puesta.toMillis() + viaje + (performance.now() - llegada));
}

/* ----------------------------------------------------------------- perfiles */

export async function guardarPerfil(
  uid: string,
  nombre: string,
  avatar: Avatar,
  titulo: string | null = null
) {
  await setDoc(
    doc(baseDatos(), 'usuarios', uid),
    { nombre, avatar, titulo, configurado: true, actualizado: serverTimestamp() },
    { merge: true }
  );
}

/**
 * Hasta cuántas copas se le ha avisado ya de lo que desbloqueaba.
 *
 * Va en su documento y no sólo en el móvil para que el aviso no se repita al
 * entrar desde otro aparato. Es un número y no una lista: lo que se compara es
 * lo que se desbloquea entre dos cifras, así que la octava copa, que no
 * desbloquea nada, no saca ningún aviso.
 */
export async function guardarRangosAvisados(
  uid: string,
  copas: number,
  temporada: string
) {
  await setDoc(
    doc(baseDatos(), 'usuarios', uid),
    { rangosAvisados: copas, temporadaAvisada: temporada },
    { merge: true }
  );
}

/**
 * Las copas que se le contaron la última vez, guardadas para el arranque.
 *
 * Es una **caché**, no la verdad: la verdad es el palmarés, y se recalcula en
 * cuanto hay historial cargado. Existe porque contar copas de verdad pide
 * todos los días de todos sus torneos, y eso no se puede hacer en cada arranque
 * sólo para saber si toca enseñar un aviso.
 *
 * Que sea su propio documento el que la guarda no la hace falseable de más: ya
 * decide él qué título guarda. Lo que no puede hacer es concederse nada que no
 * tenga, porque en cuanto la app carga el historial manda el recuento de
 * verdad, y lo que no le corresponda se le cae.
 */
export async function guardarCopas(uid: string, copas: number) {
  await setDoc(doc(baseDatos(), 'usuarios', uid), { copas }, { merge: true });
}

/**
 * La preferencia de letra grande, que viaja con la cuenta.
 *
 * Podría quedarse sólo en el móvil, pero entonces habría que volver a ponerla
 * en cada aparato, y quien la necesita es justo a quien menos gracia le hace
 * ir buscando el ajuste otra vez.
 */
export async function guardarLetraGrande(uid: string, letraGrande: boolean) {
  await setDoc(doc(baseDatos(), 'usuarios', uid), { letraGrande }, { merge: true });
}

export async function leerPerfil(
  uid: string
): Promise<
  | (Omit<Perfil, 'uid'> & {
      configurado: boolean;
      letraGrande: boolean;
      arcade: RecordArcade | null;
      arcadeAnterior: RecordArcade | null;
      /** Hasta cuántas copas se le avisó. Null si nunca. */
      rangosAvisados: number | null;
      temporadaAvisada: string | null;
      /** Las copas que se le contaron la última vez. Caché, no verdad. */
      copas: number | null;
      /** Los logros ya avisados, por liga. */
      logrosAvisados: Record<string, string[]>;
      /** Los míticos ajenos ya avisados, por liga. */
      miticosAvisados: Record<string, string[]>;
      /** Los años de campeón ya avisados. */
      campeonatosAvisados: string[];
    })
  | null
> {
  const documento = await getDoc(doc(baseDatos(), 'usuarios', uid));
  if (!documento.exists()) return null;
  const datos = documento.data();
  const avisadas = Number(datos.rangosAvisados);
  const temporadaAvisada =
    typeof datos.temporadaAvisada === 'string' ? datos.temporadaAvisada : null;
  const copas = Number(datos.copas);
  return {
    nombre: String(datos.nombre ?? ''),
    avatar: normalizarAvatar(datos.avatar),
    titulo: typeof datos.titulo === 'string' ? datos.titulo : null,
    configurado: datos.configurado === true,
    letraGrande: datos.letraGrande === true,
    arcade: comoRecordArcade(datos.arcade),
    arcadeAnterior: comoRecordArcade(datos.arcadeAnterior),
    rangosAvisados: Number.isFinite(avisadas) && avisadas >= 0 ? avisadas : null,
    temporadaAvisada,
    copas: Number.isFinite(copas) && copas >= 0 ? copas : null,
    logrosAvisados: comoAvisos(datos.logrosAvisados),
    miticosAvisados: comoAvisos(datos.miticosAvisados),
    campeonatosAvisados: comoAnos(datos.campeonatosAvisados),
  };
}

/** Los años guardados, descartando lo que no sea un año de cuatro cifras. */
function comoAnos(crudo: unknown): string[] {
  if (!Array.isArray(crudo)) return [];
  return crudo.filter((x): x is string => typeof x === 'string' && /^\d{4}$/.test(x));
}

/**
 * Los avisos guardados, liga por liga.
 *
 * Se filtra lo que no sea una lista de textos porque aquí llega lo que haya en
 * el documento, y un aviso corrupto no puede impedir leer el perfil entero: lo
 * peor que pasa descartándolo es que se repita un pop-up.
 */
function comoAvisos(crudo: unknown): Record<string, string[]> {
  if (!crudo || typeof crudo !== 'object') return {};
  const limpio: Record<string, string[]> = {};
  for (const [liga, ids] of Object.entries(crudo as Record<string, unknown>)) {
    if (!Array.isArray(ids)) continue;
    limpio[liga] = ids.filter((id): id is string => typeof id === 'string');
  }
  return limpio;
}

/**
 * Apunta lo que ya se le ha contado de una liga.
 *
 * Va en su documento y no sólo en el móvil para que no se le repita al entrar
 * desde otro aparato, que es justo lo que pasaba con las notas del parche.
 */
export async function guardarLogrosAvisados(
  uid: string,
  torneoId: string,
  ids: string[]
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'usuarios', uid),
    { logrosAvisados: { [torneoId]: ids } },
    { merge: true }
  );
}

/**
 * Los años de campeón de los que ya se le avisó.
 *
 * Ganar el año no sale de un número que crece, como las copas, sino de una
 * lista de años, así que no sirve la marca de `rangosAvisados`: hace falta
 * saber de cuáles se le habló. Y no caduca con la temporada, porque el título
 * de campeón tampoco: se luce para siempre.
 */
export async function guardarCampeonatosAvisados(
  uid: string,
  anos: string[]
): Promise<void> {
  await setDoc(doc(baseDatos(), 'usuarios', uid), { campeonatosAvisados: anos }, { merge: true });
}

/** Lo mismo para los míticos de los demás, que avisan a toda la liga. */
export async function guardarMiticosAvisados(
  uid: string,
  torneoId: string,
  claves: string[]
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'usuarios', uid),
    { miticosAvisados: { [torneoId]: claves } },
    { merge: true }
  );
}

/* ----------------------------------------------------------- partida en curso */

/**
 * La partida de hoy, guardada en el servidor mientras se juega.
 *
 * Hasta ahora la partida en curso vivía sólo en el móvil, y eso dejaba una
 * puerta abierta de par en par: abrir el mismo torneo en el ordenador y en el
 * móvil daba **dos tableros independientes**. Se quemaban seis intentos en uno
 * para descubrir la palabra y se acertaba a la primera en el otro, que era el
 * que se publicaba.
 *
 * Va en una subcolección del propio usuario y no en el documento del día
 * porque aquí dentro están **las palabras escritas**, y de ahí se deduce la
 * solución. El día lo lee entero cualquier miembro del torneo; esto no lo lee
 * nadie más que su dueño, y la regla de Firestore lo sostiene.
 */
export type PartidaEnCurso = Jugada;

/** Un documento por torneo y día. La fecha va dentro del id, no en un campo. */
function refPartida(uid: string, torneoId: string, fecha: string) {
  return doc(baseDatos(), 'usuarios', uid, 'partidas', `${torneoId}_${fecha}`);
}

function comoPartida(datos: Record<string, unknown> | undefined): PartidaEnCurso | null {
  if (!datos) return null;
  const intentos = Array.isArray(datos.intentos)
    ? datos.intentos.filter((i: unknown): i is string => typeof i === 'string')
    : [];
  const estado = datos.estado;
  return {
    intentos,
    estado: estado === 'ganada' || estado === 'perdida' ? estado : 'jugando',
  };
}

export async function leerPartidaEnCurso(
  uid: string,
  torneoId: string,
  fecha: string
): Promise<PartidaEnCurso | null> {
  return comoPartida((await getDoc(refPartida(uid, torneoId, fecha))).data());
}

/**
 * La partida, en vivo: lo que se ponga en otro aparato aparece en éste.
 *
 * Si no hay forma de escucharla se sigue con la del móvil, que para mirar vale;
 * para poner un intento hace falta guardarlo, y ahí ya se verá.
 */
export function observarPartida(
  uid: string,
  torneoId: string,
  fecha: string,
  callback: (partida: PartidaEnCurso | null) => void
): Unsubscribe {
  return onSnapshot(
    refPartida(uid, torneoId, fecha),
    (instantanea) => callback(comoPartida(instantanea.data())),
    () => callback(null)
  );
}

/**
 * Guarda los intentos y devuelve la partida que ha quedado en el servidor.
 *
 * Si no es la que se mandaba es que en otro aparato se ha ido por delante, y
 * entonces no se escribe nada: vale la que hay. Falla sin conexión, a
 * propósito: un intento que no consta no puede enseñar sus colores.
 */
export async function guardarIntentos(
  uid: string,
  torneoId: string,
  fecha: string,
  partida: PartidaEnCurso
): Promise<PartidaEnCurso> {
  const ref = refPartida(uid, torneoId, fecha);
  return conRed((aTiempo) =>
    runTransaction(baseDatos(), async (tx) => {
      const hay = comoPartida((await tx.get(ref)).data());
      if (!continua(hay, partida)) return hay ?? partida;
      aTiempo();
      tx.set(ref, {
        intentos: partida.intentos,
        estado: partida.estado,
        actualizada: serverTimestamp(),
      });
      return partida;
    })
  );
}

/* ------------------------------------------------------------------ arcade */

/**
 * La marca de arcade que llega del servidor, comprobada campo a campo.
 *
 * Es un documento que escribe cada cual en el suyo, así que puede traer
 * cualquier cosa: sin esto, una marca a medio escribir dejaría la ficha con
 * `undefined` por todas partes.
 */
function comoPalabraArcade(bruto: unknown): ResultadoPalabra | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const d = bruto as Record<string, unknown>;
  const numero = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null);
  const intentos = numero(d.intentos);
  if (intentos === null) return null;
  return {
    intentos,
    acertada: d.acertada === true,
    ...(numero(d.segundos) !== null ? { segundos: numero(d.segundos)! } : {}),
    ...(numero(d.multiplicador) !== null ? { multiplicador: numero(d.multiplicador)! } : {}),
    ...(numero(d.puntos) !== null ? { puntos: numero(d.puntos)! } : {}),
  };
}

function comoRecordArcade(bruto: unknown): RecordArcade | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const d = bruto as Record<string, unknown>;
  const numero = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null);
  const puntos = numero(d.puntos);
  const segundos = numero(d.segundos);
  if (puntos === null || segundos === null) return null;
  const palabras = Array.isArray(d.palabras)
    ? d.palabras.map(comoPalabraArcade).filter((p): p is ResultadoPalabra => p !== null)
    : undefined;
  return {
    puntos,
    segundos,
    acertadas: numero(d.acertadas) ?? 0,
    intentos: numero(d.intentos) ?? 0,
    fecha: typeof d.fecha === 'string' ? d.fecha : '',
    ...(numero(d.baremo) !== null ? { baremo: numero(d.baremo)! } : {}),
    ...(numero(d.total) !== null ? { total: numero(d.total)! } : {}),
    ...(palabras && palabras.length ? { palabras } : {}),
  };
}

/**
 * Guarda mi mejor ronda en mi propio documento de usuario.
 *
 * Si la que había era del baremo viejo, se copia a `arcadeAnterior` antes de
 * pisarla: no se borra, pero deja de ser la marca a batir.
 */
export async function guardarRecordArcade(
  uid: string,
  record: RecordArcade
): Promise<void> {
  const ref = doc(baseDatos(), 'usuarios', uid);
  const actual = await getDoc(ref);
  const previa = actual.exists() ? comoRecordArcade(actual.data().arcade) : null;
  const yaGuardada = actual.exists() ? comoRecordArcade(actual.data().arcadeAnterior) : null;
  const cuerpo: Record<string, unknown> = { arcade: record };
  if (previa && !esBaremoActual(previa) && esBaremoActual(record) && !yaGuardada) {
    cuerpo.arcadeAnterior = previa;
  }
  await setDoc(ref, cuerpo, { merge: true });
}

/* ------------------------------------------------------- arcade por meses */

/** Donde vive la mejor ronda de alguien en un mes. */
function refMarcaDelMes(uid: string, mes: string) {
  return doc(baseDatos(), 'usuarios', uid, 'arcadeMeses', mes);
}

/** La mejor ronda que tiene apuntada esa persona en ese mes. */
export async function leerMarcaDelMes(
  uid: string,
  mes: string
): Promise<RecordArcade | null> {
  const documento = await getDoc(refMarcaDelMes(uid, mes));
  if (!documento.exists()) return null;
  return comoRecordArcade(documento.data());
}

/**
 * Apunta una ronda en su mes, si mejora lo que hubiera.
 *
 * Se lee antes de escribir porque la regla sólo deja mejorar: escribir una
 * peor rebotaría, y lo que llega aquí puede venir de otro aparato donde la
 * marca del mes era otra. Devuelve la que queda apuntada.
 *
 * Esto es lo que impide perder un mes. Hasta ahora sólo se guardaba el récord
 * de siempre, así que la mejor ronda de diciembre dejaba de existir en cuanto
 * alguien la batía en enero.
 */
export async function guardarMarcaDelMes(
  uid: string,
  mes: string,
  record: RecordArcade
): Promise<RecordArcade | null> {
  const previa = await leerMarcaDelMes(uid, mes);
  const mejor = mejorDelMes(record, previa);
  if (!mejor) return previa;
  await setDoc(refMarcaDelMes(uid, mes), mejor);
  return mejor;
}

/**
 * Las marcas de un mes de varias personas, para armar el ladder de una liga.
 *
 * Una lectura por miembro y mes. Quien no haya jugado ese mes no sale: no
 * tiene documento, y no tenerlo es la forma de decir que no compitió.
 */
export async function leerMarcasDelMes(
  uids: string[],
  mes: string
): Promise<Record<string, RecordArcade>> {
  const marcas: Record<string, RecordArcade> = {};
  await Promise.all(
    uids.map(async (uid) => {
      const suya = await leerMarcaDelMes(uid, mes).catch(() => null);
      if (suya) marcas[uid] = suya;
    })
  );
  return marcas;
}

/**
 * La marca de otra persona.
 *
 * El documento de usuario lo puede leer cualquiera con sesión —ahí sólo están
 * el nombre, el avatar y esto—, que es lo que permite mirar la marca de alguien
 * desde la clasificación sin tocar las reglas.
 */
export async function leerRecordArcade(uid: string): Promise<RecordArcade | null> {
  const documento = await getDoc(doc(baseDatos(), 'usuarios', uid));
  if (!documento.exists()) return null;
  return comoRecordArcade(documento.data().arcade);
}

export async function leerRecordArcadeAnterior(uid: string): Promise<RecordArcade | null> {
  const documento = await getDoc(doc(baseDatos(), 'usuarios', uid));
  if (!documento.exists()) return null;
  return comoRecordArcade(documento.data().arcadeAnterior);
}

/* ---------------------------------------------------------------- práctica */

function comoCobro(fecha: string, bruto: unknown): CobroPractica | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const d = bruto as Record<string, unknown>;
  const intentos = typeof d.intentos === 'number' ? d.intentos : null;
  if (intentos === null) return null;
  const acertada = d.acertada === true;
  const comida =
    typeof d.comida === 'number' && isFinite(d.comida)
      ? d.comida
      : comidaDePractica(intentos, acertada);
  return { fecha, intentos, acertada, comida };
}

function refPractica(uid: string, fecha: string) {
  return doc(baseDatos(), 'usuarios', uid, 'practica', fecha);
}

/** Los cobros de La diaria, en vivo: lo cobrado en otro aparato aparece aquí. */
export function observarPractica(
  uid: string,
  callback: (cobros: Record<string, CobroPractica>) => void
): Unsubscribe {
  return onSnapshot(
    collection(baseDatos(), 'usuarios', uid, 'practica'),
    (instantanea) => {
      const cobros: Record<string, CobroPractica> = {};
      for (const docu of instantanea.docs) {
        const cobro = comoCobro(docu.id, docu.data());
        if (cobro) cobros[docu.id] = cobro;
      }
      callback(cobros);
    },
    () => callback({})
  );
}

/**
 * Cobra la comida de La diaria. Si ese día ya estaba cobrado, devuelve el
 * cobro que había: la escritura es única y el segundo intento rebota.
 */
export async function cobrarPractica(
  uid: string,
  fecha: string,
  intentos: number,
  acertada: boolean
): Promise<CobroPractica> {
  const comida = comidaDePractica(intentos, acertada);
  const ref = refPractica(uid, fecha);
  try {
    await setDoc(ref, {
      intentos,
      acertada,
      comida,
      cobrado: serverTimestamp(),
    });
  } catch (fallo) {
    const ya = comoCobro(fecha, (await getDoc(ref)).data());
    if (ya) return ya;
    throw fallo;
  }
  return { fecha, intentos, acertada, comida };
}

export async function leerCobroPractica(
  uid: string,
  fecha: string
): Promise<CobroPractica | null> {
  return comoCobro(fecha, (await getDoc(refPractica(uid, fecha))).data());
}

/**
 * Deja en el servidor la partida terminada de La diaria, si aún no está.
 *
 * Antes del cobro La diaria no se subía: quien la jugó entonces sólo la tiene
 * en el móvil. Sin este paso las reglas rechazan el cobro, porque no encuentran
 * `partidas/libre_{fecha}`.
 */
export async function asegurarPartidaLibre(
  uid: string,
  fecha: string,
  local: Jugada | null
): Promise<Jugada | null> {
  const servidor = await leerPartidaEnCurso(uid, 'libre', fecha);
  const fuente = jugadaParaCobro(local, servidor);
  if (!fuente) return servidor;
  if (!servidor || continua(servidor, fuente)) {
    return guardarIntentos(uid, 'libre', fecha, fuente);
  }
  return servidor;
}

/**
 * Propaga el nombre y el avatar a todos los torneos de la persona, para que la
 * clasificación no se quede con el nombre viejo.
 */
export async function propagarPerfil(
  uid: string,
  torneoIds: string[],
  nombre: string,
  avatar: Avatar,
  titulo: string | null = null
) {
  await Promise.all(
    torneoIds.map((id) =>
      updateDoc(doc(baseDatos(), 'torneos', id), {
        [`perfiles.${uid}`]: { nombre, avatar, titulo },
      }).catch(() => {})
    )
  );
}

/* ----------------------------------------------------------------- torneos */

// Sin vocales ni caracteres que se confundan al dictarlos (0/O, 1/I/L).
const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generarCodigo(): string {
  let codigo = '';
  for (let i = 0; i < 6; i++) {
    codigo += ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)];
  }
  return codigo;
}

/**
 * Crea el torneo y su invitación.
 *
 * La invitación va en una colección aparte, `codigos`, porque para unirse hay
 * que poder leerla sin ser miembro todavía. En el documento del torneo está la
 * semilla, y ese sólo lo pueden leer los miembros: si cualquiera pudiera leerlo,
 * podría calcular la palabra de todos los días.
 */
export async function crearTorneo(
  nombreTorneo: string,
  uid: string,
  nombre: string,
  avatar: Avatar
): Promise<Torneo> {
  const referencia = doc(collection(baseDatos(), 'torneos'));

  const torneo: Torneo = {
    id: referencia.id,
    nombre: nombreTorneo.trim(),
    codigo: '',
    semilla: generarSemilla(),
    propietario: uid,
    miembros: [uid],
    perfiles: { [uid]: { nombre, avatar } },
    reglas: { ...REGLAS_POR_DEFECTO },
    fechaInicio: fechaJuego(),
    creado: ahora(),
  };

  // El código se reserva en una transacción: si dos personas crean un torneo a
  // la vez y sale el mismo código, una de las dos lo reintenta.
  for (let intento = 0; intento < 6; intento++) {
    const codigo = generarCodigo();
    const refCodigo = doc(baseDatos(), 'codigos', codigo);
    try {
      await runTransaction(baseDatos(), async (tx) => {
        const existente = await tx.get(refCodigo);
        if (existente.exists()) throw new Error('codigo-ocupado');
        tx.set(refCodigo, {
          codigo,
          torneoId: referencia.id,
          nombre: torneo.nombre,
        } satisfies Invitacion);
        tx.set(referencia, { ...torneo, codigo });
      });
      return { ...torneo, codigo };
    } catch (e) {
      if (e instanceof Error && e.message === 'codigo-ocupado') continue;
      throw e;
    }
  }
  throw new Error('No se ha podido generar un código libre. Inténtalo otra vez.');
}

/** Resuelve un código de invitación sin necesidad de ser miembro. */
export async function buscarInvitacion(codigo: string): Promise<Invitacion | null> {
  const limpio = codigo.trim().toUpperCase();
  if (limpio.length !== 6) return null;
  const documento = await getDoc(doc(baseDatos(), 'codigos', limpio));
  if (!documento.exists()) return null;
  return documento.data() as Invitacion;
}

/** Entra en un torneo. El código va con la petición: sin él las reglas no abren. */
export async function unirseATorneo(
  invitacion: Invitacion,
  uid: string,
  nombre: string,
  avatar: Avatar
): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', invitacion.torneoId), {
    miembros: arrayUnion(uid),
    [`perfiles.${uid}`]: { nombre, avatar, codigo: invitacion.codigo },
  });
}

export async function salirDeTorneo(torneoId: string, uid: string): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    miembros: arrayRemove(uid),
  });
}

/**
 * Saca a alguien de un torneo y le borra de paso el nombre y el avatar.
 *
 * Salir a secas deja el perfil puesto, que es lo que se quiere cuando alguien
 * se va de un torneo y puede volver. Al borrar la cuenta no: ahí el nombre es
 * justo lo que hay que quitar.
 */
export async function salirYBorrarPerfil(torneoId: string, uid: string): Promise<void> {
  // La mascota primero: una vez fuera de `miembros` las reglas ya no dejan
  // tocarla, y se quedaría ahí para siempre con el nombre de quien se fue.
  await borrarMascota(torneoId, uid).catch(() => {});
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    miembros: arrayRemove(uid),
    [`perfiles.${uid}`]: deleteField(),
  });
}

/** Sólo el fundador, y se lleva por delante el código de invitación. */
export async function borrarTorneo(torneo: Torneo): Promise<void> {
  await deleteDoc(doc(baseDatos(), 'codigos', torneo.codigo)).catch(() => {});
  await deleteDoc(doc(baseDatos(), 'torneos', torneo.id));
}

/** Mis torneos, en tiempo real. */
export function observarMisTorneos(
  uid: string,
  callback: (torneos: Torneo[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(baseDatos(), 'torneos'), where('miembros', 'array-contains', uid)),
    (instantanea) => {
      const torneos = instantanea.docs.map((d) => ({ ...(d.data() as Torneo), id: d.id }));
      torneos.sort((a, b) => b.creado - a.creado);
      callback(torneos);
    },
    () => callback([])
  );
}

/**
 * Decide quién gana un mes que acabó empatado. Sólo el fundador.
 *
 * Aquí no se comprueba nada: la comprobación de que ese uid empató de verdad
 * vive en el cálculo del palmarés, que es quien reparte los trofeos. Escribir
 * un nombre que no empató no le da nada a nadie.
 */
export async function guardarDesempate(
  torneoId: string,
  mes: string,
  uid: string
): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    [`desempates.${mes}`]: uid,
  });
}

/**
 * Quién gana el campeonato de un año que acabó en empate absoluto.
 *
 * Mismo trato que el desempate de un mes: aquí no se comprueba nada, porque
 * la comprobación de que ese uid empató de verdad vive en `campeonDelAno`.
 * Escribir un nombre que no empató no le da el título a nadie.
 */
export async function guardarCampeon(
  torneoId: string,
  ano: string,
  uid: string
): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    [`campeones.${ano}`]: uid,
  });
}

/**
 * Cambiar las normas de la casa a partir de un día. Sólo lo deja hacer el
 * fundador, y sólo para mañana. Con `null` se quita el cambio pendiente.
 */
export async function guardarReglas(
  torneoId: string,
  desde: string,
  reglas: ReglasTorneo | null
): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    [`cambiosReglas.${desde}`]: reglas ?? deleteField(),
  });
}

/* --------------------------------------------------------------- arsenal */

/** Lo que hace falta saber para gastar algo: de quién, cuándo y cuánto lleva. */
export type Gasto = {
  torneoId: string;
  uid: string;
  /** El mes del que se descuenta. */
  mes: string;
  /** La jornada a la que afecta. */
  para: string;
  /** Las jornadas para las que ya lo ha gastado este mes, según el historial. */
  gastadas: string[];
  /** Cuántos hay al mes. */
  tope: number;
};

/** Ya no quedan, aunque en este aparato todavía no se supiera. */
export class SinMunicion extends Error {}

/**
 * Apunta el gasto en el arsenal del mes y lo pone en la jornada, todo a la vez.
 *
 * El servidor cuenta por el arsenal, que no existía antes de este parche: se
 * estrena con lo que ya conste gastado en el historial, para que nadie recupere
 * munición a mitad de mes.
 */
async function gastar(
  { torneoId, uid, mes, para, gastadas, tope }: Gasto,
  arma: 'balas' | 'escudos' | 'ultis',
  casilla: Partial<DiaTorneo>
): Promise<void> {
  const refMes: DocumentReference = doc(
    baseDatos(), 'torneos', torneoId, 'arsenal', uid, 'meses', mes
  );
  await conRed((aTiempo) =>
    runTransaction(baseDatos(), async (tx) => {
      const apuntadas = (await tx.get(refMes)).data()?.[arma];
      const van = [...new Set([...(Array.isArray(apuntadas) ? apuntadas : []), ...gastadas])];
      if (van.includes(para) || van.length >= tope) throw new SinMunicion();
      aTiempo();
      tx.set(refMes, { [arma]: [...van, para] }, { merge: true });
      tx.set(
        doc(baseDatos(), 'torneos', torneoId, 'dias', para),
        { fecha: para, ...casilla },
        { merge: true }
      );
    })
  );
}

/**
 * Dispara una blueshell contra el líder.
 *
 * Se escribe en la jornada a la que golpea, que normalmente todavía no existe:
 * por eso va con merge, que la crea si hace falta y si no añade sólo esta
 * casilla sin tocar los resultados de nadie.
 */
export async function lanzarBlueshell(gasto: Gasto, blueshell: Blueshell): Promise<void> {
  await gastar(gasto, 'balas', { blueshells: { [gasto.uid]: blueshell } });
}

/** Gasta la ulti: la palabra que jugará mañana el resto del torneo. */
export async function lanzarUlti(gasto: Gasto, ulti: Ulti): Promise<void> {
  await gastar(gasto, 'ultis', { ultis: { [gasto.uid]: ulti } });
}

/** Gasta la protección de la jornada, que anula todas las balas recibidas. */
export async function activarProteccion(gasto: Gasto): Promise<void> {
  await gastar(gasto, 'escudos', { protecciones: { [gasto.uid]: true } });
}

/* -------------------------------------------------------------- resultados */

/**
 * Las jornadas de la temporada en curso, en tiempo real.
 *
 * Antes esto escuchaba la colección entera: un documento por día y torneo, para
 * siempre, en vivo y en cada móvil. Cada partida de cualquiera despertaba a
 * todos los demás, y la memoria y la factura crecían sin techo. Ahora la
 * escucha viva se queda en el mes, que es lo único que la clasificación
 * necesita; lo anterior se pide suelto y en resumen.
 *
 * La ventana llega hasta mañana aunque se salga del mes: las blueshells se
 * guardan en el día al que golpean, así que la que se dispara el 31 vive ya en
 * el documento del 1 del mes siguiente.
 */
export function observarJornadas(
  torneoId: string,
  desde: string,
  hasta: string,
  callback: (dias: DiaTorneo[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      collection(baseDatos(), 'torneos', torneoId, 'dias'),
      where('fecha', '>=', desde),
      where('fecha', '<=', hasta)
    ),
    (instantanea) => {
      const dias = instantanea.docs.flatMap((d) => comoJornada(d.id, d.data()));
      dias.sort((a, b) => a.fecha.localeCompare(b.fecha));
      callback(dias);
    },
    () => callback([])
  );
}

/**
 * Una jornada tal y como la entiende el resto de la app.
 *
 * Lo único que hace falta traducir es `publicado`: se escribe con la hora del
 * servidor y vuelve como `Timestamp`, mientras que la lógica de logros —que es
 * pura y no sabe nada de Firebase— trabaja con milisegundos.
 *
 * Entre que se escribe y el servidor confirma, la escucha local devuelve ese
 * campo a null. Aquí se queda sin poner, que es justo lo que corresponde: aún no
 * hay hora que valga.
 */
function comoJornada(id: string, crudo: unknown): DiaTorneo[] {
  const dia = jornadaSana(id, crudo);
  if (!dia) return [];
  if (!dia.resultados) return [dia];

  const resultados: Record<string, ResultadoDia> = {};
  for (const [uid, resultado] of Object.entries(dia.resultados)) {
    const marca = (resultado as { publicado?: unknown }).publicado;
    resultados[uid] = { ...resultado, ...comoMilisegundos(marca) };
  }
  return [{ ...dia, resultados }];
}

function comoMilisegundos(marca: unknown): { publicado?: number } {
  if (typeof marca === 'number') return { publicado: marca };
  const sello = marca as { toMillis?: () => number } | null;
  if (sello && typeof sello.toMillis === 'function') {
    return { publicado: sello.toMillis() };
  }
  return {};
}

/**
 * Todo el historial, de una vez y sin dejar escucha abierta.
 *
 * Se pide sólo cuando alguien va a mirar meses cerrados, y quien lo pide lo
 * reduce a resúmenes y tira los días: un mes cerrado ya no cambia nunca, así
 * que guardar sus treinta documentos en memoria no aporta nada.
 */
export async function obtenerJornadas(torneoId: string): Promise<DiaTorneo[]> {
  const instantanea = await getDocs(collection(baseDatos(), 'torneos', torneoId, 'dias'));
  const dias = instantanea.docs.flatMap((d) => comoJornada(d.id, d.data()));
  dias.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return dias;
}

/**
 * Publica el resultado del día en un torneo.
 *
 * Se escribe sólo el campo del jugador dentro del mapa de resultados, así que
 * dos personas terminando a la vez no se pisan la una a la otra.
 */
export async function publicarResultado(
  torneoId: string,
  fecha: string,
  resultado: ResultadoDia
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'torneos', torneoId, 'dias', fecha),
    {
      fecha,
      resultados: {
        [resultado.uid]: {
          ...resultado,
          /**
           * La hora la pone el servidor, no el móvil.
           *
           * La regla exige que `publicado` valga exactamente `request.time`, así
           * que esto no es una cortesía: es lo que hace que "el primero de la
           * liga en jugar" signifique algo. Con la hora del teléfono bastaría
           * con atrasar el reloj para ser siempre el primero.
           */
          publicado: serverTimestamp(),
          /**
           * Ésta sí es la del aparato, y se asume.
           *
           * El servidor va en UTC y aquí somos UTC+1 o UTC+2 según el mes: la
           * hora a la que de verdad se jugó sólo la sabe el móvil. Se puede
           * falsear cambiando el reloj, y lo único que se gana con eso es el
           * spray del búho.
           */
          hora: new Date(ahora()).getHours(),
        },
      },
    },
    { merge: true }
  );
}

/**
 * El spray que lleva puesto hoy en esa liga.
 *
 * Va en su propio mapa y no dentro del resultado porque el resultado se escribe
 * una sola vez —es lo que impide repetir la jornada desde otro aparato— y el
 * spray tiene que poder cambiarse mientras dure el día.
 *
 * Con `null` se quita, borrando la casilla en vez de dejarla vacía: así una
 * jornada sin spray se lee igual que las de antes del parche, que no traen el
 * mapa siquiera.
 */
export async function guardarSpray(
  torneoId: string,
  fecha: string,
  uid: string,
  spray: string | null
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'torneos', torneoId, 'dias', fecha),
    { fecha, sprays: { [uid]: spray ?? deleteField() } },
    { merge: true }
  );
}

/* ------------------------------------------------------------------ mascotas */

/**
 * Las mascotas de la liga, todas, en vivo.
 *
 * Se escuchan juntas y no una a una porque el parque las saca a todas a la vez,
 * y porque son pocas: una por miembro. Mientras alguien cuida la suya, los
 * demás la ven cambiar sin recargar nada.
 */
export function observarMascotas(
  torneoId: string,
  callback: (mascotas: Record<string, Mascota>) => void
): Unsubscribe {
  return onSnapshot(
    collection(baseDatos(), 'torneos', torneoId, 'mascotas'),
    (instantanea) => {
      const mascotas: Record<string, Mascota> = {};
      for (const d of instantanea.docs) mascotas[d.id] = d.data() as Mascota;
      callback(mascotas);
    },
    () => callback({})
  );
}

/**
 * Guarda la mascota entera.
 *
 * Va de una pieza y no campo a campo porque sus números están atados entre
 * sí: las barras valen lo que valen *en* `medida`, y escribir una sin la otra
 * dejaría un bicho que ha envejecido de mentira.
 */
export async function guardarMascota(
  torneoId: string,
  uid: string,
  mascota: Mascota
): Promise<void> {
  await setDoc(doc(baseDatos(), 'torneos', torneoId, 'mascotas', uid), firmada(mascota));
}

/**
 * La mascota, firmada con la versión de este programa.
 *
 * Va en la capa de datos y no en el tipo `Mascota` a propósito: al juego no le
 * importa con qué versión se guardó, y así ninguna regla de la lógica tiene
 * que acordarse de arrastrar el campo. Lo que lo mira es el servidor.
 */
function firmada(mascota: Mascota): Mascota & { cliente: number } {
  return { ...mascota, cliente: VERSION_CLIENTE };
}

/* ------------------------------------------------------------ residencia */

const refResidencia = (torneoId: string, duenyo: string) =>
  collection(baseDatos(), 'torneos', torneoId, 'mascotas', duenyo, 'residencia');

/**
 * Mudar una mascota a la residencia.
 *
 * Se escribe **antes** de que entre la nueva, y aparte: si se perdiera la
 * conexión entre una cosa y otra, es mejor una jubilada apuntada dos veces que
 * una que desaparece. Por eso el id es el momento en que se adoptó, que no se
 * repite: reintentar escribe encima y no deja gemelas.
 */
export async function guardarJubilada(
  torneoId: string,
  uid: string,
  jubilada: Jubilada
): Promise<void> {
  await setDoc(doc(refResidencia(torneoId, uid), idDeJubilada(jubilada)), jubilada);
}

/** Las jubiladas de una persona en una liga. */
export async function leerResidenciaDe(
  torneoId: string,
  uid: string
): Promise<Jubilada[]> {
  const copia = await getDocs(refResidencia(torneoId, uid));
  return copia.docs.map((d) => d.data() as Jubilada);
}

/**
 * La residencia entera de una liga: las jubiladas de todos.
 *
 * Una lectura por miembro, en paralelo, igual que el ladder de arcade. Es una
 * pantalla a la que se entra queriendo, no algo que se cargue al abrir la app.
 */
export async function leerResidencia(
  torneoId: string,
  uids: string[]
): Promise<Record<string, Jubilada[]>> {
  const listas = await Promise.all(
    uids.map(async (uid) => [uid, await leerResidenciaDe(torneoId, uid)] as const)
  );
  return Object.fromEntries(listas.filter(([, suyas]) => suyas.length > 0));
}

/**
 * Mimar a una jubilada: sólo sube su contador.
 *
 * No se escribe la mascota entera a propósito. Lo hace cualquiera de la liga,
 * y la regla sólo deja tocar estos dos campos: así una visita no puede
 * cambiarle el nombre ni rejuvenecerla.
 */
export async function mimarJubilada(
  torneoId: string,
  duenyo: string,
  id: string,
  cambio: { pelotazos: number } | { caricias: number }
): Promise<void> {
  await updateDoc(doc(refResidencia(torneoId, duenyo), id), cambio);
}

/**
 * Cuidar la mascota de otro: la suya y, si le has dado de comer, la tuya.
 *
 * Van juntas en un lote porque una sin la otra es trampa o robo: su mascota
 * comida sin que a ti te cueste, o tu comida gastada sin que ella coma.
 */
export async function guardarCuidadoAjeno(
  torneoId: string,
  duenyo: string,
  suya: Mascota,
  yo: string,
  mia: Mascota | null,
  asiento: VisitaGuardada
): Promise<void> {
  const lote = writeBatch(baseDatos());
  // Las dos firmadas. La de otro también: el programa la guarda entera y no
  // conoce el campo, así que sin esto cada visita se lo borraría al dueño.
  lote.set(doc(baseDatos(), 'torneos', torneoId, 'mascotas', duenyo), firmada(suya));
  if (mia) lote.set(doc(baseDatos(), 'torneos', torneoId, 'mascotas', yo), firmada(mia));
  // Y apuntado en su libro de visitas, en el mismo lote: la regla no deja
  // cuidarla sin firmar. La hora la pone el servidor.
  const { id, cuando: _, ...resto } = asiento;
  lote.set(doc(baseDatos(), 'torneos', torneoId, 'mascotas', duenyo, 'visitas', id), {
    ...resto,
    cuando: serverTimestamp(),
  });
  await lote.commit();
}

function visitasDe(torneoId: string, duenyo: string) {
  return collection(baseDatos(), 'torneos', torneoId, 'mascotas', duenyo, 'visitas');
}

/**
 * El libro de visitas de mi mascota, en vivo y de la más nueva a la más vieja.
 *
 * Sólo lo puede leer su dueño. Al abrirlo se borran las que pasen del tope:
 * quien visita no puede borrar nada, así que el que recorta es el dueño.
 */
export function observarVisitas(
  torneoId: string,
  duenyo: string,
  callback: (visitas: VisitaGuardada[]) => void
): Unsubscribe {
  void recortarVisitas(torneoId, duenyo).catch(() => {});
  return onSnapshot(
    query(visitasDe(torneoId, duenyo), orderBy('cuando', 'desc'), limit(TOPE_VISITAS)),
    (instantanea) => {
      callback(
        instantanea.docs.map((d) => {
          const datos = d.data();
          const cuando = datos.cuando as Timestamp | null;
          // Recién escrita en este móvil aún no trae la hora del servidor.
          return { ...datos, id: d.id, cuando: cuando?.toMillis() ?? Date.now() } as VisitaGuardada;
        })
      );
    },
    () => callback([])
  );
}

async function recortarVisitas(torneoId: string, duenyo: string): Promise<void> {
  const quedan = await getDocs(
    query(visitasDe(torneoId, duenyo), orderBy('cuando', 'desc'), limit(TOPE_VISITAS))
  );
  if (quedan.size < TOPE_VISITAS) return;
  const sobran = await getDocs(
    query(
      visitasDe(torneoId, duenyo),
      orderBy('cuando', 'desc'),
      startAfter(quedan.docs[quedan.docs.length - 1]),
      limit(400)
    )
  );
  if (sobran.empty) return;
  const lote = writeBatch(baseDatos());
  for (const d of sobran.docs) lote.delete(d.ref);
  await lote.commit();
}

export async function borrarMascota(torneoId: string, uid: string): Promise<void> {
  // Su libro de visitas se va con ella: lleva los nombres de quien la cuidó.
  const libro = await getDocs(query(visitasDe(torneoId, uid), limit(400))).catch(() => null);
  if (libro && !libro.empty) {
    const lote = writeBatch(baseDatos());
    for (const d of libro.docs) lote.delete(d.ref);
    await lote.commit().catch(() => {});
  }
  await deleteDoc(doc(baseDatos(), 'torneos', torneoId, 'estilos', uid)).catch(() => {});
  await deleteDoc(doc(baseDatos(), 'torneos', torneoId, 'mascotas', uid));
}

/* -------------------------------------------------------------------- estilo */

function estilosDe(torneoId: string) {
  return collection(baseDatos(), 'torneos', torneoId, 'estilos');
}

/** Cómo ha ido vestida cada una. Si no se puede leer, no se avisa de nada. */
export function observarEstilos(
  torneoId: string,
  callback: (estilos: Record<string, HistorialEstilo>) => void
): Unsubscribe {
  return onSnapshot(
    estilosDe(torneoId),
    (todos) =>
      callback(Object.fromEntries(todos.docs.map((d) => [d.id, d.data() as HistorialEstilo]))),
    () => {}
  );
}

/**
 * Apunta un cambio de ropa.
 *
 * Va aparte de la mascota y justo detrás: la regla comprueba que lo último que
 * dice es lo que lleva puesto, y si la mascota no se ha guardado, rebota.
 */
export async function guardarEstilo(
  torneoId: string,
  uid: string,
  historial: HistorialEstilo
): Promise<void> {
  await setDoc(doc(estilosDe(torneoId), uid), historial);
}

/* ------------------------------------------------------------ borrar cuenta */

/**
 * Borra de la base de datos todo lo que lleva mi nombre.
 *
 * Lo que no se puede borrar son las puntuaciones de las jornadas ya jugadas:
 * las reglas no dejan tocar un resultado una vez escrito, y es a propósito —es
 * lo que impide que nadie se limpie una mala jornada—. Quedan como puntos de
 * alguien que ya no está, sin nombre y sin avatar, porque el nombre vivía en el
 * torneo y aquí se va.
 *
 * Cada torneo se intenta por separado: que uno falle no puede dejar el resto
 * sin limpiar ni impedir que se borre la cuenta.
 */
export async function borrarMiRastro(uid: string, torneos: Torneo[]): Promise<void> {
  await Promise.all(
    torneos.map((t) => salirYBorrarPerfil(t.id, uid).catch(() => {}))
  );
  await deleteDoc(doc(baseDatos(), 'usuarios', uid)).catch(() => {});
}
