import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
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
  Torneo,
  Ulti,
} from '../tipos';
import { fechaJuego } from '../game/fecha';
import type { Mascota } from '../game/mascotas';
import type { HistorialEstilo } from '../game/estilo';
import { TOPE_VISITAS, type VisitaGuardada } from '../game/visitas';
import { generarSemilla } from '../game/semilla';
import { normalizarAvatar } from '../game/avatares';
import { REGLAS_POR_DEFECTO } from '../game/reglas';
import { baseDatos, hayFirebase } from './cliente';

export { hayFirebase };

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
export async function guardarRangosAvisados(uid: string, copas: number) {
  await setDoc(
    doc(baseDatos(), 'usuarios', uid),
    { rangosAvisados: copas },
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
      /** Hasta cuántas copas se le avisó. Null si nunca. */
      rangosAvisados: number | null;
      /** Las copas que se le contaron la última vez. Caché, no verdad. */
      copas: number | null;
      /** Los logros ya avisados, por liga. */
      logrosAvisados: Record<string, string[]>;
      /** Los míticos ajenos ya avisados, por liga. */
      miticosAvisados: Record<string, string[]>;
    })
  | null
> {
  const documento = await getDoc(doc(baseDatos(), 'usuarios', uid));
  if (!documento.exists()) return null;
  const datos = documento.data();
  const avisadas = Number(datos.rangosAvisados);
  const copas = Number(datos.copas);
  return {
    nombre: String(datos.nombre ?? ''),
    avatar: normalizarAvatar(datos.avatar),
    titulo: typeof datos.titulo === 'string' ? datos.titulo : null,
    configurado: datos.configurado === true,
    letraGrande: datos.letraGrande === true,
    arcade: comoRecordArcade(datos.arcade),
    rangosAvisados: Number.isFinite(avisadas) && avisadas >= 0 ? avisadas : null,
    copas: Number.isFinite(copas) && copas >= 0 ? copas : null,
    logrosAvisados: comoAvisos(datos.logrosAvisados),
    miticosAvisados: comoAvisos(datos.miticosAvisados),
  };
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
export type PartidaEnCurso = {
  intentos: string[];
  estado: 'jugando' | 'ganada' | 'perdida';
};

/** Un documento por torneo y día. La fecha va dentro del id, no en un campo. */
function refPartida(uid: string, torneoId: string, fecha: string) {
  return doc(baseDatos(), 'usuarios', uid, 'partidas', `${torneoId}_${fecha}`);
}

export async function leerPartidaEnCurso(
  uid: string,
  torneoId: string,
  fecha: string
): Promise<PartidaEnCurso | null> {
  const documento = await getDoc(refPartida(uid, torneoId, fecha));
  if (!documento.exists()) return null;
  const datos = documento.data();
  const intentos = Array.isArray(datos.intentos)
    ? datos.intentos.filter((i: unknown): i is string => typeof i === 'string')
    : [];
  const estado = datos.estado;
  return {
    intentos,
    estado: estado === 'ganada' || estado === 'perdida' ? estado : 'jugando',
  };
}

export async function guardarPartidaEnCurso(
  uid: string,
  torneoId: string,
  fecha: string,
  partida: PartidaEnCurso
): Promise<void> {
  await setDoc(refPartida(uid, torneoId, fecha), {
    ...partida,
    actualizada: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ arcade */

/**
 * La marca de arcade que llega del servidor, comprobada campo a campo.
 *
 * Es un documento que escribe cada cual en el suyo, así que puede traer
 * cualquier cosa: sin esto, una marca a medio escribir dejaría la ficha con
 * `undefined` por todas partes.
 */
function comoRecordArcade(bruto: unknown): RecordArcade | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const d = bruto as Record<string, unknown>;
  const numero = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null);
  const puntos = numero(d.puntos);
  const segundos = numero(d.segundos);
  if (puntos === null || segundos === null) return null;
  return {
    puntos,
    segundos,
    acertadas: numero(d.acertadas) ?? 0,
    intentos: numero(d.intentos) ?? 0,
    fecha: typeof d.fecha === 'string' ? d.fecha : '',
  };
}

/** Guarda mi mejor ronda en mi propio documento de usuario. */
export async function guardarRecordArcade(
  uid: string,
  record: RecordArcade
): Promise<void> {
  await setDoc(doc(baseDatos(), 'usuarios', uid), { arcade: record }, { merge: true });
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
    creado: Date.now(),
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

export async function unirseATorneo(
  torneoId: string,
  uid: string,
  nombre: string,
  avatar: Avatar
): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), {
    miembros: arrayUnion(uid),
    [`perfiles.${uid}`]: { nombre, avatar },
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

/**
 * Empieza la competición de cero desde la fecha que se le diga.
 *
 * No se borra nada: se mueve la fecha de fundación, y la clasificación ya
 * ignora todo lo anterior a ella. Los resultados viejos siguen guardados —el
 * historial no miente— y de paso reinicia los ciclos de blueshells y el conteo
 * de faltas, que también cuelgan de esa fecha. Borrar jornadas exigiría
 * permiso de borrado en la base de datos y no habría marcha atrás.
 */
export async function reiniciarTorneo(torneoId: string, fecha: string): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), { fechaInicio: fecha });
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

/** Cambiar las normas de la casa. Sólo lo deja hacer el fundador. */
export async function guardarReglas(torneoId: string, reglas: ReglasTorneo): Promise<void> {
  await updateDoc(doc(baseDatos(), 'torneos', torneoId), { reglas });
}

/* ------------------------------------------------------------ blueshells */

/**
 * Dispara una blueshell contra el líder.
 *
 * Se escribe en el documento de la jornada a la que golpea, que normalmente
 * todavía no existe: por eso va con merge, que lo crea si hace falta y si no
 * añade sólo esta casilla sin tocar los resultados de nadie.
 */
export async function lanzarBlueshell(
  torneoId: string,
  fechaObjetivo: string,
  autor: string,
  blueshell: Blueshell
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'torneos', torneoId, 'dias', fechaObjetivo),
    { fecha: fechaObjetivo, blueshells: { [autor]: blueshell } },
    { merge: true }
  );
}

/**
 * Gasta la ulti: la palabra que jugará mañana el resto del torneo.
 *
 * Va al documento de la jornada a la que afecta, que normalmente todavía no
 * existe: por eso con merge, igual que las balas.
 */
export async function lanzarUlti(
  torneoId: string,
  fechaObjetivo: string,
  autor: string,
  ulti: Ulti
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'torneos', torneoId, 'dias', fechaObjetivo),
    { fecha: fechaObjetivo, ultis: { [autor]: ulti } },
    { merge: true }
  );
}

/** Gasta la protección de la jornada, que anula todas las balas recibidas. */
export async function activarProteccion(
  torneoId: string,
  fecha: string,
  uid: string
): Promise<void> {
  await setDoc(
    doc(baseDatos(), 'torneos', torneoId, 'dias', fecha),
    { fecha, protecciones: { [uid]: true } },
    { merge: true }
  );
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
      const dias = instantanea.docs.map((d) => comoJornada(d.data()));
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
function comoJornada(crudo: unknown): DiaTorneo {
  const dia = crudo as DiaTorneo;
  if (!dia.resultados) return dia;

  const resultados: Record<string, ResultadoDia> = {};
  for (const [uid, resultado] of Object.entries(dia.resultados)) {
    const marca = (resultado as { publicado?: unknown }).publicado;
    resultados[uid] = { ...resultado, ...comoMilisegundos(marca) };
  }
  return { ...dia, resultados };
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
  const dias = instantanea.docs.map((d) => comoJornada(d.data()));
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
          hora: new Date().getHours(),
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
  await setDoc(doc(baseDatos(), 'torneos', torneoId, 'mascotas', uid), mascota);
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
  lote.set(doc(baseDatos(), 'torneos', torneoId, 'mascotas', duenyo), suya);
  if (mia) lote.set(doc(baseDatos(), 'torneos', torneoId, 'mascotas', yo), mia);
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
