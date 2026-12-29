import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { LONGITUD, MAX_INTENTOS } from '../game/constantes';
import {
  MAX_VOCALES_AL_ABRIR,
  cumple,
  demasiadasVocales,
  obligacionEn,
  pistaDe,
  sinBlueshells,
} from '../game/reglas';
import { estadoTeclado, patronCompartible, puntosDe } from '../game/evaluar';
import { msDeGracia, sumarDias } from '../game/fecha';
import { esAceptada, solucionDe } from '../game/palabras';
import { solucionParaMi } from '../game/ulti';
import { borrarEn, escribirEn, filaVacia, rellenarFila, texto } from '../game/fila';
import { normalizar } from '../game/normalizar';
import { anotarEnHistorial, cargarPartida, guardarPartida } from '../almacen/local';
import * as datos from '../firebase/datos';
import { tipoDeFallo } from '../firebase/fallos';
import { continua, hayQueSubirLaPartida, partidaQueManda, type Jugada } from '../game/partida';
import type { Obligacion, PartidaLocal } from '../tipos';
import { comidaDePractica } from '../game/practica';
import { TORNEO_LIBRE, useApp } from './AppContext';
import { useSinRed } from './useSinRed';

const AVISO_MS = 1800;
/** Los que explican por qué no se puede seguir dan tiempo a leerse. */
const AVISO_LARGO_MS = 4500;
/** A partir de aquí se dice que el intento está de camino. */
const TARDA_MS = 1200;
/** Lo que se deja ver el resultado de anoche antes de pasar a la de hoy. */
const RESULTADO_MS = 8000;

function partidaNueva(
  torneoId: string,
  fecha: string,
  obligaciones: Obligacion[],
  sinVocalesAlAbrir: boolean,
  pista: string | null
): PartidaLocal {
  return {
    torneoId,
    fecha,
    intentos: [],
    estado: 'jugando',
    penalizado: obligaciones.some((o) => o.motivo === 'lider'),
    obligaciones,
    sinVocalesAlAbrir,
    pista,
    enviado: false,
  };
}

/** El mensaje que se enseña al intentar saltarse una palabra impuesta. */
function avisoDe(obligacion: Obligacion, autor: string): string {
  if (obligacion.motivo === 'lider') {
    return 'Vas primero: empieza con una de las cinco palabras';
  }
  const orden = obligacion.indice + 1;
  return `Blueshell de ${autor}: la palabra ${orden}.ª tiene que ser ${obligacion.palabras[0].toUpperCase()}`;
}


/**
 * La partida del día en el torneo activo.
 *
 * Se juega una partida por torneo y día: cada torneo tiene su propia palabra,
 * así que quien esté en tres torneos tiene tres palabras que adivinar.
 */
export function useJuego() {
  const {
    activo,
    obligacionesHoy,
    blueshellsDe,
    usarProteccion,
    publicar,
    miResultado,
    hoy,
    jornadasListas,
    reglasDe,
    ultimoEn,
    ultiDelDia,
    uid,
    cobrarPractica,
    cobroPracticaDe,
  } = useApp();

  const torneoId = activo.id;
  const [fecha, setFecha] = useState(hoy);
  const [partida, setPartida] = useState<PartidaLocal | null>(null);
  /**
   * Las letras y el cursor van en un mismo estado a propósito.
   *
   * Escribiendo deprisa con un teclado físico llegan varias pulsaciones antes
   * de que React vuelva a dibujar. Si fueran dos estados separados, cada
   * pulsación leería la fila del render anterior y se perderían letras. Con uno
   * solo, cada actualización parte del valor real y se encadenan bien.
   */
  const [fila, setFila] = useState<{ letras: string[]; cursor: number }>(() => ({
    letras: filaVacia(),
    cursor: 0,
  }));
  const borrador = fila.letras;
  const cursor = fila.cursor;

  const [aviso, setAviso] = useState<string | null>(null);
  const [temblor, setTemblor] = useState(0);
  const [filaAnimada, setFilaAnimada] = useState<number | null>(null);

  /**
   * La ulti que manda hoy en este torneo, si alguien la gastó.
   *
   * En modo libre no existe: ahí no hay torneo al que picar.
   */
  const ulti = activo.tipo === 'torneo' ? ultiDelDia(torneoId, fecha) : null;

  /**
   * La palabra de hoy, que ya no tiene por qué ser la misma para todos.
   *
   * Con una ulti puesta, el torneo entero juega la palabra que eligió quien la
   * gastó — menos esa persona, que juega la normal. Todo lo que hay debajo
   * —el tablero, el teclado, la pista, los puntos— trabaja con ésta y no se
   * entera de nada.
   */
  const solucion = solucionParaMi(solucionDe(fecha, activo.semilla), ulti, uid);
  const impuestas = obligacionesHoy(torneoId);

  /**
   * ¿Esta partida se guarda también en el servidor?
   *
   * Con cuenta, también La diaria: si no, se podría jugar en dos aparatos y
   * cobrar la comida dos veces. Sin cuenta o sin Firebase no hay dónde ponerla.
   */
  const subirLaPartida =
    datos.hayFirebase &&
    hayQueSubirLaPartida({ uid, torneoId, idLibre: TORNEO_LIBRE.id });

  /**
   * ¿Se sabe ya todo lo que decide la partida?
   *
   * Las palabras impuestas y la ulti salen de las jornadas. Sin ellas se
   * estaría jugando otra palabra, y los intentos ya no se pueden borrar.
   */
  const lista = activo.tipo !== 'torneo' || jornadasListas(torneoId);

  /**
   * La norma de no abrir con cuatro vocales, que es de torneo.
   *
   * En modo libre no se aplica: ahí no se compite con nadie y no hay ventaja
   * que recortar.
   */
  const sinVocalesAlAbrir =
    activo.tipo === 'torneo' && reglasDe(torneoId, fecha).sinVocalesAlAbrir;

  /**
   * La letra de regalo para quien va último.
   *
   * La semilla lleva el día, el torneo y la persona, así que sale siempre la
   * misma mientras dure la jornada: recargar la pantalla no da letras nuevas.
   */
  const pista =
    activo.tipo === 'torneo' && ultimoEn(torneoId)
      ? pistaDe(solucion, `${fecha}:${torneoId}:${uid ?? ''}`)
      : null;

  /**
   * Lo que ya consta publicado de esta jornada, que manda sobre el móvil.
   *
   * La partida se guarda en cada navegador por separado, así que entrando con
   * la misma cuenta desde otro sitio el tablero salía en blanco y se podía
   * repetir la jornada y pisar la puntuación. El servidor es el único que sabe
   * si está hecha, y si lo está no hay nada que jugar.
   */
  const publicada = miResultado(torneoId, fecha);
  const relojAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * El nombre de quien puso la ulti de hoy, o null si no se puede saber.
   *
   * Null no es "no hay autor": el autor es la clave del mapa `ultis` y siempre
   * está. Es que al salir de un torneo se borra el perfil, y la ulti sigue
   * viva en la jornada a la que afectó. Ahí se anuncia sin nombre.
   */
  const autorUlti =
    (ulti && activo.tipo === 'torneo' && activo.torneo.perfiles?.[ulti.autor]?.nombre) || null;

  /** El nombre con el que se conoce a alguien dentro de este torneo. */
  const nombreDe = useCallback(
    (uid: string | undefined) =>
      (uid && activo.tipo === 'torneo' && activo.torneo.perfiles?.[uid]?.nombre) || 'alguien',
    [activo]
  );

  const mostrarAviso = useCallback((mensaje: string, ms = AVISO_MS) => {
    setAviso(mensaje);
    if (relojAviso.current) clearTimeout(relojAviso.current);
    relojAviso.current = setTimeout(() => setAviso(null), ms);
  }, []);

  const [sinRed, setSinRed] = useSinRed();

  /**
   * Hay un intento de camino al servidor.
   *
   * Mientras tanto no se admite otro, y lo que llegue por la escucha espera: si
   * no, la fila se destaparía dos veces, una por cada camino.
   */
  const enviando = useRef(false);
  const enElServidor = useRef<Jugada | null>(null);
  const dondeEstoy = useRef('');
  dondeEstoy.current = `${torneoId}:${fecha}`;

  const alDia = useCallback((jugada: Jugada | null) => {
    setPartida((previa) => partidaQueManda(previa, jugada));
  }, []);

  /**
   * Qué jornada se juega: la de hoy, menos el cuarto de hora de medianoche.
   *
   * Quien tuviera la de ayer empezada y sin publicar la sigue viendo hasta
   * terminarla, o hasta que se acabe el plazo. El servidor hace la misma cuenta.
   */
  const yaPublicada = useRef(miResultado);
  yaPublicada.current = miResultado;
  useEffect(() => {
    const queda = msDeGracia();
    if (!subirLaPartida || !lista || queda === 0) {
      setFecha(hoy);
      return;
    }
    let vigente = true;
    const ayer = sumarDias(hoy, -1);
    datos
      .leerPartidaEnCurso(uid as string, torneoId, ayer)
      .catch(() => null)
      .then((deAyer) => {
        if (!vigente) return;
        const aMedias =
          !!deAyer &&
          (torneoId === TORNEO_LIBRE.id
            ? deAyer.estado === 'jugando'
            : !yaPublicada.current(torneoId, ayer));
        setFecha(aMedias ? ayer : hoy);
      });
    const reloj = setTimeout(() => setFecha(hoy), queda);
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [torneoId, hoy, subirLaPartida, lista, uid]);

  // Publicada la de anoche, se deja ver un momento y se pasa a la de hoy.
  const hechaAnoche = fecha < hoy && publicada !== null;
  useEffect(() => {
    if (!hechaAnoche) return;
    const reloj = setTimeout(() => setFecha(hoy), RESULTADO_MS);
    return () => clearTimeout(reloj);
  }, [hechaAnoche, hoy]);

  // Recuperar la partida al abrir la app o al cambiar de torneo.
  useEffect(() => {
    let vigente = true;
    setPartida(null);
    setFila({ letras: filaVacia(), cursor: 0 });
    setFilaAnimada(null);
    enElServidor.current = null;
    if (!lista) return;
    let dejar = () => {};
    cargarPartida(torneoId, fecha).then((guardada) => {
      if (!vigente) return;
      const enElMovil =
        guardada ?? partidaNueva(torneoId, fecha, impuestas, sinVocalesAlAbrir, pista);
      if (!subirLaPartida) {
        setPartida(enElMovil);
        return;
      }

      /**
       * Lo que diga el servidor, ahora y mientras se juega.
       *
       * Aquí es donde se cierra lo de los dos aparatos: el tablero del
       * ordenador y el del móvil son el mismo, y lo que se pone en uno aparece
       * en el otro. No se enseña nada hasta que contesta, para no dar por
       * vacío un tablero que no lo está.
       */
      let primera = true;
      dejar = datos.observarPartida(uid as string, torneoId, fecha, (jugada) => {
        if (!vigente) return;
        enElServidor.current = jugada;
        if (primera) {
          primera = false;
          setPartida(partidaQueManda(enElMovil, jugada));
          // Intentos puestos sin cobertura con la versión anterior: se suben.
          if (continua(jugada, enElMovil)) {
            datos.guardarIntentos(uid as string, torneoId, fecha, enElMovil).catch(() => {});
          }
        } else if (!enviando.current) {
          alDia(jugada);
        }
      });
    });
    return () => {
      vigente = false;
      dejar();
    };
    // `impuestas` a propósito fuera: si cambia, lo ajusta el efecto siguiente
    // sin reiniciar la partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneoId, fecha, lista, subirLaPartida, uid]);

  // Cada paso queda también en el móvil: es lo que guarda las palabras
  // impuestas tal y como estaban al empezar.
  useEffect(() => {
    if (partida && partida.intentos.length > 0) guardarPartida(partida);
  }, [partida]);

  /**
   * Las palabras impuestas se confirman al cargar los torneos, que tarda un
   * momento más que abrir la pantalla. Se comparan en texto porque el cálculo
   * devuelve una lista nueva en cada dibujado aunque el contenido sea el mismo.
   */
  const claveImpuestas = JSON.stringify(impuestas);
  useEffect(() => {
    setPartida((previa) => {
      // Sólo antes del primer intento: una obligación no puede aparecer con la
      // partida ya empezada, ni desaparecer a mitad de camino.
      if (!previa || previa.intentos.length > 0) return previa;
      if (JSON.stringify(previa.obligaciones ?? []) === claveImpuestas) return previa;
      const obligaciones: Obligacion[] = JSON.parse(claveImpuestas);
      return {
        ...previa,
        obligaciones,
        penalizado: obligaciones.some((o) => o.motivo === 'lider'),
      };
    });
  }, [claveImpuestas]);

  // Lo mismo para la norma de las vocales: llega con los torneos, y sólo se
  // aplica si todavía no se ha escrito nada.
  useEffect(() => {
    setPartida((previa) =>
      previa &&
      previa.intentos.length === 0 &&
      previa.sinVocalesAlAbrir !== sinVocalesAlAbrir
        ? { ...previa, sinVocalesAlAbrir }
        : previa
    );
  }, [sinVocalesAlAbrir]);

  // Y la pista, que también llega con los torneos.
  useEffect(() => {
    setPartida((previa) =>
      previa && previa.intentos.length === 0 && previa.pista !== pista
        ? { ...previa, pista }
        : previa
    );
  }, [pista]);

  // El escudo gastado en otro aparato también vale en éste.
  const protegido =
    activo.tipo === 'torneo' && fecha === hoy && blueshellsDe(torneoId).protegido;
  useEffect(() => {
    if (!protegido) return;
    setPartida((previa) =>
      previa?.obligaciones?.some((o) => o.motivo === 'blueshell')
        ? { ...previa, obligaciones: sinBlueshells(previa.obligaciones) }
        : previa
    );
  }, [protegido, partida?.obligaciones]);

  // Cobrar la comida de La diaria. Una vez por día: si ya consta, no se toca.
  useEffect(() => {
    if (!partida || partida.estado === 'jugando') return;
    if (partida.torneoId !== 'libre') return;
    if (cobroPracticaDe(partida.fecha)) return;
    cobrarPractica(
      partida.fecha,
      partida.intentos.length,
      partida.estado === 'ganada'
    ).catch((fallo) => {
      if (tipoDeFallo(fallo) === 'sin-red') setSinRed(true);
    });
  }, [partida, cobrarPractica, cobroPracticaDe, setSinRed]);

  // Publicar el resultado en el torneo. Se reintenta al volver la conexión.
  useEffect(() => {
    if (!partida || partida.estado === 'jugando' || partida.enviado) return;
    if (partida.torneoId === 'libre') return;
    // Ya hay resultado publicado: el servidor lo rechazaría, y con razón.
    if (publicada) return;

    const acertada = partida.estado === 'ganada';
    const intentos = partida.intentos.length;
    // El servidor sólo acepta lo que conste en la partida guardada, así que
    // antes de publicar se asegura de que está.
    const guardada = subirLaPartida
      ? datos.guardarIntentos(uid as string, partida.torneoId, partida.fecha, partida)
      : Promise.resolve(partida);
    guardada
      .then((jugada) => {
        if (jugada.intentos.join() !== partida.intentos.join()) {
          alDia(jugada);
          return false;
        }
        return publicar(partida.torneoId, partida.fecha, {
          intentos,
          acertada,
          puntos: puntosDe(intentos, acertada),
          patron: patronCompartible(partida.intentos, solucion),
        }).then(() => true);
      })
      .then((publicado) => {
        if (!publicado) return;
        setPartida((previa) =>
          previa?.fecha === partida.fecha && previa.torneoId === partida.torneoId
            ? { ...previa, enviado: true }
            : previa
        );
      })
      .catch((fallo) => {
        if (tipoDeFallo(fallo) === 'sin-red') setSinRed(true);
      });
  }, [partida, publicar, solucion, publicada, subirLaPartida, uid, alDia, sinRed, setSinRed]);

  const jugando = partida?.estado === 'jugando';

  /** Mover el cursor a una casilla concreta de la fila en curso. */
  const irACasilla = useCallback(
    (indice: number) => {
      if (!jugando || indice < 0 || indice >= LONGITUD) return;
      setFila((actual) => ({ ...actual, cursor: indice }));
    },
    [jugando]
  );

  const escribir = useCallback(
    (letra: string) => {
      if (!jugando) return;
      setFila((actual) => {
        const resultado = escribirEn(actual.letras, actual.cursor, letra);
        return { letras: resultado.fila, cursor: resultado.cursor };
      });
    },
    [jugando]
  );

  const borrar = useCallback(() => {
    if (!jugando) return;
    setFila((actual) => {
      const resultado = borrarEn(actual.letras, actual.cursor);
      return { letras: resultado.fila, cursor: resultado.cursor };
    });
  }, [jugando]);

  /** Escribe una palabra entera en la fila, sin enviarla. */
  const rellenar = useCallback(
    (palabra: string) => {
      if (!jugando) return;
      const escrito = rellenarFila(normalizar(palabra));
      setFila({ letras: escrito.fila, cursor: escrito.cursor });
    },
    [jugando]
  );

  const enviar = useCallback(async () => {
    if (!partida || partida.estado !== 'jugando' || enviando.current) return;
    if (publicada) {
      mostrarAviso('Esta jornada ya la tienes jugada');
      return;
    }

    // Los huecos sin letra desaparecen al unir, así que una fila incompleta se
    // queda corta y no pasa la comprobación de longitud.
    const intento = normalizar(texto(borrador));

    if (intento.length < LONGITUD) {
      mostrarAviso('Faltan letras');
      setTemblor((n) => n + 1);
      return;
    }

    // Palabras impuestas: la penalización del líder ocupa el primer intento y
    // cada blueshell recibida ocupa uno de los siguientes.
    const obligacion = obligacionEn(partida.obligaciones ?? [], partida.intentos.length);
    if (obligacion && !cumple(obligacion, intento)) {
      mostrarAviso(avisoDe(obligacion, nombreDe(obligacion.autor)));
      setTemblor((n) => n + 1);
      return;
    }

    /**
     * Abrir con cuatro vocales barre medio abecedario de un tirón.
     *
     * Sólo el primer intento, y sólo si nadie le está imponiendo la palabra: el
     * juego no puede obligar a escribir algo y después rechazarlo. Hoy ninguna
     * de las cinco de penalización llega a cuatro vocales, pero el día que se
     * cambie esa lista esto seguirá sin bloquear la partida.
     */
    if (
      !obligacion &&
      partida.sinVocalesAlAbrir &&
      partida.intentos.length === 0 &&
      demasiadasVocales(intento)
    ) {
      mostrarAviso(`Para abrir, como mucho ${MAX_VOCALES_AL_ABRIR} vocales`);
      setTemblor((n) => n + 1);
      return;
    }

    if (!esAceptada(intento)) {
      mostrarAviso('No está en la lista de palabras');
      setTemblor((n) => n + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    const intentos = [...partida.intentos, intento];
    const acertada = intento === solucion;
    const agotados = intentos.length >= MAX_INTENTOS;
    const estado: PartidaLocal['estado'] = acertada
      ? 'ganada'
      : agotados
        ? 'perdida'
        : 'jugando';

    /**
     * En torneo, el intento no cuenta —ni enseña los colores— hasta que consta
     * en el servidor. Sin conexión no se juega: es lo que impide probar
     * palabras a escondidas y publicar luego la partida que interese.
     */
    if (subirLaPartida) {
      const aqui = dondeEstoy.current;
      enviando.current = true;
      let queda: Jugada;
      const tarda = setTimeout(() => mostrarAviso('Enviando el intento…', AVISO_LARGO_MS * 2), TARDA_MS);
      try {
        queda = await datos.guardarIntentos(uid as string, torneoId, fecha, { intentos, estado });
      } catch (fallo) {
        if (dondeEstoy.current !== aqui) return;
        alDia(enElServidor.current);
        setTemblor((n) => n + 1);
        const sinConexion = tipoDeFallo(fallo) === 'sin-red';
        if (sinConexion) setSinRed(true);
        mostrarAviso(
          sinConexion
            ? 'Sin conexión: el intento no se ha enviado'
            : fecha < hoy
              ? 'Se acabó el plazo de la jornada de ayer'
              : 'No se ha podido guardar el intento. Recarga la app',
          AVISO_LARGO_MS
        );
        return;
      } finally {
        clearTimeout(tarda);
        enviando.current = false;
      }
      setAviso(null);
      setSinRed(false);
      if (dondeEstoy.current !== aqui) return;
      if (queda.intentos.join() !== intentos.join()) {
        alDia(queda);
        mostrarAviso('Ya habías seguido en otro aparato', AVISO_LARGO_MS);
        return;
      }
    }

    setPartida({ ...partida, intentos, estado });
    setFila({ letras: filaVacia(), cursor: 0 });
    setFilaAnimada(intentos.length - 1);
    // Por si mientras iba el intento ha llegado otro desde otro aparato.
    if (subirLaPartida) alDia(enElServidor.current);

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    if (estado !== 'jugando') {
      const puntos = puntosDe(intentos.length, acertada);
      anotarEnHistorial({
        torneoId: partida.torneoId,
        fecha: partida.fecha,
        intentos: intentos.length,
        acertada,
        puntos,
        patron: patronCompartible(intentos, solucion),
      });
      // Damos tiempo a que termine de destaparse la fila antes del mensaje.
      setTimeout(
        () =>
          mostrarAviso(
            partida.torneoId === 'libre'
              ? acertada
                ? `+${comidaDePractica(intentos.length, true)} de comida`
                : `La palabra era ${solucion.toUpperCase()}`
              : acertada
                ? `¡${puntos} puntos!`
                : `La palabra era ${solucion.toUpperCase()}`
          ),
        LONGITUD * 240
      );
    }
  }, [
    partida, borrador, solucion, mostrarAviso, nombreDe, publicada,
    subirLaPartida, uid, torneoId, fecha, hoy, alDia, setSinRed,
  ]);

  const intentos = partida?.intentos ?? [];
  const obligaciones = partida?.obligaciones ?? [];
  const obligacion = obligacionEn(obligaciones, intentos.length);

  // Sólo tiene sentido protegerse si queda alguna bala por delante: gastar la
  // protección después de haber escrito la palabra impuesta no sirve de nada.
  const balasPendientes = obligaciones.filter(
    (o) => o.motivo === 'blueshell' && o.indice >= intentos.length
  ).length;

  /**
   * Gasta la protección con la partida en marcha.
   *
   * Además de avisar al servidor, quita las obligaciones de blueshell de la
   * partida guardada: si sólo se avisara, el tablero seguiría exigiendo la
   * palabra hasta que llegara la actualización de la jornada.
   */
  const protegerse = useCallback(async () => {
    try {
      await usarProteccion(torneoId);
    } catch (e) {
      mostrarAviso(e instanceof Error ? e.message : 'No se ha podido gastar el escudo', AVISO_LARGO_MS);
      return;
    }
    setPartida((previa) =>
      previa ? { ...previa, obligaciones: sinBlueshells(previa.obligaciones ?? []) } : previa
    );
    mostrarAviso('Protección gastada: hoy no te obliga ninguna blueshell');
  }, [torneoId, usarProteccion, mostrarAviso]);

  return {
    /** La letra que se le chiva por ir último, si le toca. */
    pista: partida?.pista ?? null,
    /**
     * El resultado que ya consta en el torneo, si la jornada está hecha. La
     * pantalla enseña el resumen en vez del tablero.
     */
    publicada,
    /** La ulti que manda hoy, para poder anunciarla en el tablero. */
    ulti,
    autorUlti,
    obligaciones,
    /** La que toca en el intento en curso, para poder anunciarla. */
    obligacion,
    autorObligacion: nombreDe(obligacion?.autor),
    /** Balas que todavía me van a obligar en esta partida. */
    balasPendientes,
    puedeProtegerse:
      balasPendientes > 0 &&
      partida?.estado === 'jugando' &&
      fecha === hoy &&
      blueshellsDe(torneoId).puedoProteger,
    protegerse,
    fecha,
    solucion,
    partida,
    intentos,
    borrador,
    cursor,
    irACasilla,
    estado: partida?.estado ?? 'jugando',
    penalizado: partida?.penalizado ?? false,
    teclado: estadoTeclado(intentos, solucion),
    filaAnimada,
    temblor,
    aviso,
    /** En torneo no se puede poner nada hasta que vuelva la conexión. */
    sinRed: sinRed && subirLaPartida,
    puntos: partida ? puntosDe(partida.intentos.length, partida.estado === 'ganada') : 0,
    comidaPractica: partida
      ? (cobroPracticaDe(partida.fecha)?.comida ??
        comidaDePractica(partida.intentos.length, partida.estado === 'ganada'))
      : 0,
    practicaCobrada: partida ? cobroPracticaDe(partida.fecha) !== null : false,
    escribir,
    borrar,
    rellenar,
    enviar,
    mostrarAviso,
  };
}
