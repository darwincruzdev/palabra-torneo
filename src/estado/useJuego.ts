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
import { fechaJuego, msHastaProximaJornada } from '../game/fecha';
import { esAceptada, solucionDe } from '../game/palabras';
import { solucionParaMi } from '../game/ulti';
import { borrarEn, escribirEn, filaVacia, rellenarFila, texto } from '../game/fila';
import { normalizar } from '../game/normalizar';
import { anotarEnHistorial, cargarPartida, guardarPartida } from '../almacen/local';
import * as datos from '../firebase/datos';
import { hayQueSubirLaPartida, partidaQueManda } from '../game/partida';
import type { Obligacion, PartidaLocal } from '../tipos';
import { TORNEO_LIBRE, useApp } from './AppContext';

const AVISO_MS = 1800;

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
    reglasDe,
    ultimoEn,
    ultisDe,
    uid,
  } = useApp();

  const torneoId = activo.id;
  const [fecha, setFecha] = useState(fechaJuego);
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
  const ulti = activo.tipo === 'torneo' ? ultisDe(torneoId).hoy : null;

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
   * La del torneo libre no: no puntúa y no hay nada que defender. Y sin cuenta
   * o sin Firebase tampoco hay dónde ponerla.
   */
  const subirLaPartida =
    datos.hayFirebase &&
    hayQueSubirLaPartida({ uid, torneoId, idLibre: TORNEO_LIBRE.id });

  /**
   * La norma de no abrir con cuatro vocales, que es de torneo.
   *
   * En modo libre no se aplica: ahí no se compite con nadie y no hay ventaja
   * que recortar.
   */
  const sinVocalesAlAbrir =
    activo.tipo === 'torneo' && reglasDe(torneoId).sinVocalesAlAbrir;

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

  const mostrarAviso = useCallback((mensaje: string) => {
    setAviso(mensaje);
    if (relojAviso.current) clearTimeout(relojAviso.current);
    relojAviso.current = setTimeout(() => setAviso(null), AVISO_MS);
  }, []);

  // Recuperar la partida al abrir la app o al cambiar de torneo.
  useEffect(() => {
    let vigente = true;
    setPartida(null);
    setFila({ letras: filaVacia(), cursor: 0 });
    setFilaAnimada(null);
    cargarPartida(torneoId, fecha).then(async (guardada) => {
      if (!vigente) return;
      const enElMovil =
        guardada ?? partidaNueva(torneoId, fecha, impuestas, sinVocalesAlAbrir, pista);

      /**
       * Lo que diga el servidor, si lleva más intentos.
       *
       * Aquí es donde se cierra lo de los dos aparatos: el tablero del
       * ordenador y el del móvil dejan de ser dos partidas distintas. Si falla
       * la red se sigue con la del móvil, que es lo que permite jugar sin
       * cobertura; lo que no puede pasar es que abrir el otro aparato devuelva
       * intentos ya gastados.
       */
      if (!subirLaPartida) {
        setPartida(enElMovil);
        return;
      }
      const enElServidor = await datos
        .leerPartidaEnCurso(uid as string, torneoId, fecha)
        .catch(() => null);
      if (!vigente) return;
      setPartida(partidaQueManda(enElMovil, enElServidor));
    });
    return () => {
      vigente = false;
    };
    // `impuestas` a propósito fuera: llega más tarde, cuando cargan los torneos
    // y sus jornadas, y lo ajusta el efecto siguiente sin reiniciar la partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneoId, fecha]);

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

  // Cambio de jornada con la app abierta: a medianoche entra palabra nueva.
  useEffect(() => {
    const espera = Math.min(msHastaProximaJornada() + 1000, 2 ** 31 - 1);
    const reloj = setTimeout(() => setFecha(fechaJuego()), espera);
    return () => clearTimeout(reloj);
  }, [fecha]);

  // Publicar el resultado en el torneo. Se reintenta si vuelve la conexión.
  useEffect(() => {
    if (!partida || partida.estado === 'jugando' || partida.enviado) return;
    if (partida.torneoId === 'libre') return;
    // Ya hay resultado publicado: el servidor lo rechazaría, y con razón.
    if (publicada) return;

    const acertada = partida.estado === 'ganada';
    const intentos = partida.intentos.length;
    publicar(partida.torneoId, partida.fecha, {
      intentos,
      acertada,
      puntos: puntosDe(intentos, acertada),
      patron: patronCompartible(partida.intentos, solucion),
    })
      .then(() => {
        setPartida((previa) => {
          if (!previa || previa.fecha !== partida.fecha) return previa;
          if (previa.torneoId !== partida.torneoId) return previa;
          const actualizada = { ...previa, enviado: true };
          guardarPartida(actualizada);
          return actualizada;
        });
      })
      .catch(() => {});
  }, [partida, publicar, solucion, publicada]);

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
    if (!partida || partida.estado !== 'jugando') return;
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

    const actualizada: PartidaLocal = { ...partida, intentos, estado };
    setPartida(actualizada);
    setFila({ letras: filaVacia(), cursor: 0 });
    setFilaAnimada(intentos.length - 1);
    guardarPartida(actualizada);
    // Sin esperar: el tablero no se queda parado por la red, y si el envío
    // falla la partida sigue en el móvil. Lo que importa es que el otro
    // aparato no encuentre el tablero en blanco.
    if (subirLaPartida) {
      datos
        .guardarPartidaEnCurso(uid as string, torneoId, fecha, { intentos, estado })
        .catch(() => {});
    }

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
            acertada ? `¡${puntos} puntos!` : `La palabra era ${solucion.toUpperCase()}`
          ),
        LONGITUD * 240
      );
    }
  }, [partida, borrador, solucion, mostrarAviso, nombreDe, publicada]);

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
    await usarProteccion(torneoId);
    setPartida((previa) => {
      if (!previa) return previa;
      const actualizada = { ...previa, obligaciones: sinBlueshells(previa.obligaciones ?? []) };
      guardarPartida(actualizada);
      return actualizada;
    });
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
    puntos: partida ? puntosDe(partida.intentos.length, partida.estado === 'ganada') : 0,
    escribir,
    borrar,
    rellenar,
    enviar,
    mostrarAviso,
  };
}
