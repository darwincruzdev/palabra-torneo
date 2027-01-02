import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Avatar,
  PartidaHecha,
  ResumenMes,
  DiaTorneo,
  Obligacion,
  ReglasTorneo,
  RecordArcade,
  ResultadoDia,
  Ulti,
  Torneo,
  TorneoActivo,
} from '../tipos';
import {
  clasificacion,
  colistaDestacado,
  liderDestacado,
  resumirMeses,
  copasPorTemporada,
  trofeosDeResumenes,
  trofeosPorJugador,
  aplicarDesempate,
  campeonatosDe,
  puedeDesempatar,
  puedeDecidirCampeon,
} from '../game/clasificacion';
import { misPartidas } from '../game/estadisticas';
import {
  ULTIS_POR_MES,
  impedimentoParaUlti,
  jornadasConUlti,
  problemaConLaPalabra,
  ultiDe,
  ultisQueLeQuedan,
  type UltiLanzada,
} from '../game/ulti';
import { esBaremoActual, esMejor, mejorDelMes, mesDeMarca } from '../game/arcade';
import {
  aLaResidencia,
  cambioDeMimo,
  comoEstaEnLaResidencia,
  idDeJubilada,
  mimar,
  porJubilacion,
  type Jubilada,
  type Mimo,
} from '../game/residencia';
import {
  LADDER_DESDE,
  comidaDelLadder,
  ladder,
  type FilaLadder,
} from '../game/ladder';
import {
  cobroQueManda,
  comidaDePractica,
  conPractica,
  jugadaParaCobro,
  practicaPorDia,
  type CobroPractica,
} from '../game/practica';
import { fechaJuego, sumarDias } from '../game/fecha';
import { esAceptada } from '../game/palabras';
import { normalizar } from '../game/normalizar';
import {
  BLUESHELLS_POR_MES,
  PROTECCIONES_POR_MES,
  balasQueLeQuedan,
  escudosQueLeQuedan,
  estaProtegido,
  jornadasConBala,
  jornadasConEscudo,
  mismasReglas,
  obligacionesDe,
  reglasDelDia,
  todasLasBlueshells,
  type BlueshellLanzada,
} from '../game/reglas';
import {
  balasContra,
  balasDeLaJornada,
  balasEfectivas,
  type BalaResuelta,
} from '../game/balas';
import {
  mesCerrado,
  mesDe,
  mesSiguiente,
  primerDiaDelMes,
  inicioDeTemporada,
  temporadaDe,
  ultimoDiaDelMes,
} from '../game/temporada';
import { avatarInicial, normalizarAvatar } from '../game/avatares';
import {
  avisadasDeLaTemporada,
  avisadasTrasVer,
  copasSonFiables,
  eleccionValida,
  hayQueApuntarCopas,
  mandaMasQue,
  tituloPorId,
} from '../game/rangos';
import {
  avisadosTrasVer,
  claveDeMitico,
  comidaDeLogros,
  indiceDeLiga,
  logrosSinAvisar,
  medirLiga,
  medirLigaTemporada,
  miticosSinAvisar,
  primerosMiticos,
  sprayValido,
  type AvisoMitico,
  type Logro,
  type Medida,
  type PrimerMitico,
} from '../game/logros';
import {
  borrarTodoLoLocal,
  cargarPerfilLocal,
  cargarCobrosPractica,
  cargarPartida,
  cargarMarcasDelMes,
  cargarRecordArcade,
  cargarRecordArcadeAnterior,
  guardarCobrosPractica,
  guardarMarcasDelMes,
  guardarRecordArcadeAnterior,
  guardarRecordArcadeLocal,
  guardarPerfilLocal,
  guardarTorneoActivo,
} from '../almacen/local';
import { borrarMisDuelos } from '../firebase/duelos';
import { useSesionGoogle, type EstadoSesion } from '../firebase/sesion';
import { FACTOR_LETRA_GRANDE, ProveedorEscala } from './escala';
import { useHoraDelServidor } from './useHoraDelServidor';
import { useHoy, useJornadaAbierta } from './useHoy';
import * as datos from '../firebase/datos';
import { tipoDeFallo } from '../firebase/fallos';
import { hayVersionNueva, vigilarVersion } from '../web/versionViva';
import { construirMaqueta, MAQUETA_ACTIVA, UID_MAQUETA } from '../maqueta/datos';
import { asientoDe, type VisitaGuardada } from '../game/visitas';
import { estaDesbloqueada } from '../game/tiers';
import { normalizarColores, type ColoresMascota } from '../game/colores';
import {
  comprarAccesorio,
  conAccesorio,
  desbloqueadosDe,
  type Compra,
  type IdAccesorio,
  type Ranura,
} from '../game/accesorios';
import {
  comprarMueble,
  conMueble,
  mueblesDe,
  type IdMueble,
  type RanuraCasa,
} from '../game/casa';
import { puestoEn, suerteDe as suerteDelPuesto, type Puesto } from '../game/puesto';
import {
  ambienteDe,
  apuntarEstilo,
  realceEn,
  type Ambiente,
  type HistorialEstilo,
} from '../game/estilo';
import {
  COSTE_READOPTAR,
  COSTE_RESUCITAR,
  adoptar,
  alDia,
  cambioPromocional,
  cambiosLibresDe,
  canjearCodigo,
  impedimentoParaJubilar,
  jubilar,
  jubiladasDe,
  estaMuerta,
  impedimentoParaRevivir,
  readoptar,
  resucitar,
  LARGO_NOMBRE,
  mudar,
  cerrarDias,
  despensaDe,
  ganadoPorDia,
  type Accion,
  type Especie,
  sinMascotaViva,
  type Mascota,
  costeDe,
  donar,
  hacer,
  hacerAjena,
  impedimento,
  type Detalle,
  type Suerte,
  puedePintarse,
  RONDA_COLORES,
} from '../game/mascotas';
export const TORNEO_LIBRE: TorneoActivo = {
  tipo: 'libre',
  id: 'libre',
  nombre: 'La diaria',
  semilla: undefined,
};
type Estado = {
  sesion: EstadoSesion;
  hayFirebase: boolean;
  uid: string | null;
  nombre: string;
  avatar: Avatar;
  /** null mientras se averigua; false = hay que pasar por la bienvenida. */
  perfilConfigurado: boolean | null;
  torneos: Torneo[];
  /** Las jornadas de la temporada en curso. Lo anterior va en `resumenes`. */
  jornadas: Record<string, DiaTorneo[]>;
  /** Cómo quedó cada mes cerrado. Se llena al llamar a `cargarResumenes`. */
  resumenes: Record<string, ResumenMes[]>;
  cargarResumenes: (torneoId: string) => Promise<void>;
  /**
   * Mis partidas que constan en el servidor: las del mes en curso más las de
   * los meses que se hayan cargado. Es lo que hace que las estadísticas
   * sobrevivan a cambiar de móvil.
   */
  misPartidasPublicadas: PartidaHecha[];
  /** El torneo cuya palabra se está jugando ahora mismo. */
  activo: TorneoActivo;
  /**
   * El torneo que enseña la cabecera en Inicio, Tabla y Jornadas.
   *
   * La diaria no lo sustituye: jugar sin competir no te cambia de grupo.
   */
  torneoCabecera: Torneo | null;
  elegirTorneo: (torneoId: string) => void;
  /** ¿Lidero en solitario este torneo? Entonces hoy juego con palabra impuesta. */
  penalizadoEn: (torneoId: string) => boolean;
  /**
   * Mi resultado ya publicado en una jornada, si lo hay.
   *
   * Manda sobre lo que haya guardado el móvil: la partida local vive en cada
   * navegador, así que sólo el servidor sabe de verdad si esa jornada está
   * hecha. Es lo que impide repetirla desde otro sitio.
   */
  miResultado: (torneoId: string, fecha: string) => ResultadoDia | null;
  /** ¿Voy último en solitario? Entonces hoy me toca una letra de regalo. */
  ultimoEn: (torneoId: string) => boolean;
  /** La jornada de hoy, según el servidor. */
  hoy: string;
  /** ¿Han llegado ya las jornadas de ese torneo? */
  jornadasListas: (torneoId: string) => boolean;
  /** Las normas de la casa en una jornada. Sin fecha, las de hoy. */
  reglasDe: (torneoId: string, fecha?: string) => ReglasTorneo;
  /** Qué palabras tengo impuestas hoy en ese torneo, y en qué intento. */
  obligacionesHoy: (torneoId: string) => Obligacion[];
  /** Todo lo que hace falta para pintar y usar las blueshells. */
  blueshellsDe: (torneoId: string) => EstadoBlueshell;
  /** Cambia las normas desde mañana. Lo de hoy se juega como empezó. */
  cambiarReglas: (torneoId: string, reglas: ReglasTorneo) => Promise<void>;
  /**
   * Dispara contra quien termine primero hoy. La palabra golpea mañana.
   *
   * No devuelve víctima porque todavía no la hay: se sabrá al cerrar la
   * jornada. Devuelve la palabra, para poder contarlo al grupo.
   */
  lanzarBlueshell: (torneoId: string, palabra: string) => Promise<{ palabra: string }>;
  /** Gasta la protección de hoy: anula todas las balas recibidas. */
  usarProteccion: (torneoId: string) => Promise<void>;
  /** La foto de la ulti de un torneo para quien mira. */
  ultisDe: (torneoId: string) => EstadoUlti;
  /** La ulti que manda en una jornada concreta, si la hay. */
  ultiDelDia: (torneoId: string, fecha: string) => UltiLanzada | null;
  /** Gasta la ulti poniéndole esa palabra al resto del torneo para mañana. */
  lanzarUlti: (torneoId: string, palabra: string) => Promise<void>;
  cambiarPerfil: (
    nombre: string,
    avatar: Avatar,
    titulo?: string | null
  ) => Promise<void>;
  /** El id del título que lleva puesto. Puede no corresponderle: se comprueba al pintarlo. */
  titulo: string | null;
  /** Copas de todos sus torneos juntas. */
  copas: number;
  /** ¿Están todos los historiales cargados? Si no, `copas` se queda corto. */
  copasFiables: boolean;
  /** Hasta cuántas copas se le avisó de lo que desbloqueaba. */
  rangosAvisados: number | null;
  /**
   * Las copas de su mejor temporada cerrada.
   *
   * No desbloquean nada: sólo mantienen puesto lo que ya llevaba puesto cuando
   * la temporada volvió a cero.
   */
  copasDeAntes: number;
  /** La temporada en curso: el año. */
  temporada: string;
  marcarRangosAvisados: () => Promise<void>;
  /**
   * Lo que lleva hecho cada jugador de esa liga, o null si falta el historial.
   *
   * Se calcula en la misma pasada que los resúmenes de meses, así que no cuesta
   * ni una lectura más: lo que hacía falta ya se bajaba.
   */
  logrosDe: (torneoId: string, uid: string) => Map<string, Medida> | null;
  /**
   * Mi medida de siempre en esa liga, la que decide qué logro paga comida.
   * La de `logrosDe` es la de la temporada, que es la que se enseña.
   */
  misLogrosDeSiempreDe: (torneoId: string) => Map<string, Medida> | null;
  /** La última palabra publicada, como "liga:fecha". Null si aún no ha jugado. */
  recienJugado: string | null;
  /** Quién fue el primero de la liga en cada mítico. */
  primerosDe: (torneoId: string) => PrimerMitico[];
  /** El spray que lleva alguien ese día, ya comprobado. Null si no le toca. */
  sprayDe: (torneoId: string, fecha: string, uid: string) => Logro | null;
  /** Se pone o se quita el spray del día. Se puede cambiar mientras dure. */
  elegirSpray: (torneoId: string, fecha: string, spray: string | null) => Promise<void>;
  /** Los logros nuevos de esa liga que todavía no se le han contado. */
  /** Las mascotas de la liga, por uid. Vacío mientras no hayan llegado. */
  mascotasDe: (torneoId: string) => Record<string, Mascota>;
  /** La mía en esa liga, o null si aún no he adoptado ninguna. */
  miMascota: (torneoId: string) => Mascota | null;
  /** La comida que me queda por gastar en esa liga. */
  comidaDe: (torneoId: string) => number;
  /**
   * Cobra la comida de La diaria. Devuelve lo cobrado, o el cobro que ya
   * había si ese día ya se había cobrado.
   */
  cobrarPractica: (
    fecha: string,
    intentos: number,
    acertada: boolean
  ) => Promise<CobroPractica>;
  /**
   * Cobra La diaria de ese día si ya está terminada, aunque se jugara antes
   * de que existiera el cobro. Sube la partida local si el servidor no la tiene.
   */
  saldarPractica: (fecha: string) => Promise<CobroPractica | null>;
  /** Lo ya cobrado de La diaria ese día, si hay algo. */
  cobroPracticaDe: (fecha: string) => CobroPractica | null;
  /**
   * El puesto de alguien en la tabla del mes de esa liga, la misma que se ve
   * en la Tabla. Es lo que hace brillar o ensuciarse a su mascota.
   */
  puestoDe: (torneoId: string, quien: string) => Puesto;
  /** Lo que su puesto le hace hoy a la mascota de alguien: ver `puesto.ts`. */
  suerteDe: (torneoId: string, quien: string) => Suerte;
  /** Cuánto destaca su ropa ahora: de -1 (envidia) a 1 (admirada). */
  realceDe: (torneoId: string, quien: string) => number;
  adoptarMascota: (
    torneoId: string,
    especie: Especie,
    nombre: string,
    colores?: ColoresMascota | null
  ) => Promise<void>;
  /**
   * Pintar una vez la mía, si es de las de antes y aún no tiene colores.
   * Devuelve por qué no se ha podido, o null si quedó pintada.
   */
  pintarMascota: (torneoId: string, colores: ColoresMascota) => Promise<string | null>;
  renombrarMascota: (torneoId: string, nombre: string) => Promise<void>;
  /**
   * Traerla de vuelta por `COSTE_RESUCITAR` puntos. La misma de siempre, sin
   * nada de lo que había logrado. Devuelve por qué no se ha podido, o null.
   */
  resucitarMascota: (torneoId: string) => Promise<string | null>;
  /**
   * Pasar página con otra, por `COSTE_READOPTAR`. Empieza todo de cero, y
   * sólo se puede elegir entre los niveles ya desbloqueados.
   */
  readoptarMascota: (
    torneoId: string,
    especie: Especie,
    nombre: string,
    colores?: ColoresMascota | null
  ) => Promise<string | null>;
  /**
   * Jubilar la mía, que tiene que estar viva y ser adulta, y quedarme con
   * otra de los niveles desbloqueados. Gratis, y sube un nivel.
   */
  /**
   * Hay una versión más nueva publicada y esta pestaña está vieja.
   *
   * Quien lo pinta avisa y recarga: desde aquí no se toca la ventana.
   */
  versionNueva: boolean;
  /** Las jubiladas de una liga, de la última en irse a la primera. */
  residenciaDe: (torneoId: string) => { duenyo: string; jubilada: Jubilada }[];
  /** Trae la residencia de una liga. Se llama al entrar en la pantalla. */
  cargarResidencia: (torneoId: string) => Promise<void>;
  /** Tirarle la pelota a una jubilada, o hacerle una caricia. */
  mimarJubilada: (
    torneoId: string,
    duenyo: string,
    cual: string,
    que: Mimo
  ) => Promise<void>;
  jubilarMascota: (
    torneoId: string,
    especie: Especie,
    nombre: string,
    colores?: ColoresMascota | null
  ) => Promise<string | null>;
  /**
   * Canjear un código promocional en esa liga. Deja un cambio a deber, que se
   * gasta con `cambiarPorCodigo`. Devuelve el motivo si no ha colado.
   */
  canjearCodigoEn: (torneoId: string, codigo: string) => Promise<string | null>;
  /**
   * Gastar un cambio regalado por un código: cualquiera de las doce, sin
   * esperar el mes y sin subir de nivel.
   */
  cambiarPorCodigo: (
    torneoId: string,
    especie: Especie,
    nombre: string,
    colores?: ColoresMascota | null
  ) => Promise<string | null>;
  /** Ponerle o quitarle un accesorio a la mía, sin tocar la otra ranura. */
  ponerAccesorio: (torneoId: string, ranura: Ranura, id: IdAccesorio | null) => Promise<void>;
  /**
   * Comprar un accesorio con puntos de la despensa de esa liga, y ponérselo.
   * Devuelve por qué no se ha podido, o null si se compró.
   */
  comprarAccesorio: (torneoId: string, id: IdAccesorio) => Promise<string | null>;
  /** Poner o quitar un mueble de los comprados, sin tocar las otras ranuras. */
  ponerMueble: (torneoId: string, ranura: RanuraCasa, id: IdMueble | null) => Promise<void>;
  /**
   * Comprar un mueble con puntos de la despensa de esa liga, y ponerlo.
   * Devuelve por qué no se ha podido, o null si se compró.
   */
  comprarMueble: (torneoId: string, id: IdMueble) => Promise<string | null>;
  /** El libro de visitas de mi mascota en esa liga, en vivo. Devuelve cómo dejar de escuchar. */
  escucharVisitas: (torneoId: string, callback: (visitas: VisitaGuardada[]) => void) => () => void;
  /** Hacerle algo. Devuelve por qué no se ha podido, o null si se hizo. */
  cuidar: (torneoId: string, accion: Accion, detalle?: Detalle) => Promise<string | null>;
  /**
   * Hacerle algo a la mascota de otro de la liga. La comida sale de mi
   * despensa. Devuelve por qué no se ha podido, o null si se hizo.
   */
  cuidarAjena: (
    torneoId: string,
    duenyo: string,
    accion: Accion,
    detalle?: Detalle
  ) => Promise<string | null>;
  logrosNuevosDe: (torneoId: string) => Logro[];
  /** Los míticos que han conseguido otros y aún no ha visto. */
  miticosNuevosDe: (torneoId: string) => AvisoMitico[];
  marcarLogrosAvisados: (torneoId: string) => Promise<void>;
  marcarMiticosAvisados: (torneoId: string) => Promise<void>;
  /** Modo de letra grande: agranda todo el texto de la app. */
  letraGrande: boolean;
  cambiarLetraGrande: (valor: boolean) => Promise<void>;
  /** Borra la cuenta entera. Devuelve el aviso si algo ha fallado, o null. */
  borrarCuenta: () => Promise<string | null>;
  /** Mi mejor ronda de arcade, o null si todavía no he hecho ninguna. */
  recordArcade: RecordArcade | null;
  /** La marca del baremo anterior, si la había. No se compara con la nueva. */
  recordArcadeAnterior: RecordArcade | null;
  /** Anota una ronda terminada. Sólo se queda si mejora lo que había. */
  guardarRecordArcade: (marca: RecordArcade) => void;
  /** La marca de otra persona del torneo, para poder mirarla. */
  recordArcadeDe: (uid: string) => Promise<RecordArcade | null>;
  /** Mi mejor ronda de cada mes, mes -> marca. Es lo que puntúa en el ladder. */
  marcasDelMes: Record<string, RecordArcade>;
  /**
   * El ladder de arcade de una liga en un mes, ya ordenado.
   *
   * Se llena al llamar a `cargarResumenes`, igual que los resúmenes: sale de
   * una lectura por miembro y mes, y por eso no se pide en cada pintado.
   */
  ladderDe: (torneoId: string, mes: string) => FilaLadder[];
  crearTorneo: (nombre: string) => Promise<Torneo>;
  unirsePorCodigo: (codigo: string) => Promise<Torneo | null>;
  salir: (torneoId: string) => Promise<void>;
  /** El fundador decide quién gana un año que acabó en empate absoluto. */
  decidirCampeon: (torneoId: string, ano: string, jugador: string) => Promise<void>;
  /**
   * Los años que he ganado, en cualquiera de mis ligas.
   *
   * De aquí sale el título de campeón, que se luce para siempre. Sale de los
   * resúmenes, así que mientras no estén cargados llega corto, igual que las
   * copas.
   */
  campeonatos: string[];
  /** Los años de campeón de los que aún no se le ha avisado. */
  campeonatosSinAvisar: string[];
  /** Da por avisados los campeonatos, para que el aviso no se repita. */
  marcarCampeonatosAvisados: () => Promise<void>;
  /** El fundador decide quién gana un mes empatado. */
  decidirDesempate: (torneoId: string, mes: string, jugador: string) => Promise<void>;
  publicar: (
    torneoId: string,
    fecha: string,
    resultado: Omit<ResultadoDia, 'uid' | 'nombre' | 'avatar'>
  ) => Promise<void>;
};
/** La foto de la ulti de un torneo para la persona que mira. */
export type EstadoUlti = {
  /** La norma está encendida en este torneo. */
  activa: boolean;
  /** La que manda hoy, si la hay. */
  hoy: UltiLanzada | null;
  /** La que ya está puesta para mañana, si alguien se adelantó. */
  manana: UltiLanzada | null;
  /** ¿La de hoy es mía? Entonces juego la palabra normal. */
  esMia: boolean;
  puedoGastar: boolean;
  /** Por qué no puedo, en una frase, o null si sí puedo. */
  impedimento: string | null;
  /** Las que me quedan este mes: cero o una. */
  quedan: number;
  /** Cuándo vuelve: el día 1 del mes que viene. */
  recargaEl: string;
};
/** La foto de las blueshells de un torneo para la persona que mira. */
export type EstadoBlueshell = {
  /** La norma está encendida en este torneo. */
  activas: boolean;
  puedoLanzar: boolean;
  /** Por qué no puedo, en una frase, o null si sí puedo. */
  impedimento: string | null;
  /** Las que me caen hoy a mí, protección aparte. */
  recibidas: BalaResuelta[];
  /** Ya gasté hoy la protección. */
  protegido: boolean;
  puedoProteger: boolean;
  /** Balas y escudos que le quedan a uno este mes. */
  balas: number;
  escudos: number;
  /** Cuándo se recarga todo: el día 1 del mes que viene. */
  recargaEl: string;
  /**
   * Las balas de todo el mundo, para que el grupo se entere.
   *
   * Las de hoy ya han caído y tienen víctima: se lanzaron ayer y la jornada de
   * ayer está cerrada. Las de mañana se lanzaron hoy y están en el aire —
   * todavía no se sabe quién terminará primero—, así que van sin resolver.
   */
  enJuego: { hoy: BalaResuelta[]; manana: BlueshellLanzada[] };
};
const Contexto = createContext<Estado | null>(null);

/**
 * Lo que se hace cuando no se puede guardar una mascota.
 *
 * Se sigue sin romper la pantalla a propósito: el cuidado ya está aplicado en
 * memoria y la mascota se ve bien, así que cortar aquí sólo serviría para
 * asustar. Pero tragárselo del todo fue un error —las mascotas viejas
 * estuvieron rebotando contra las reglas sin que nadie pudiera verlo—, así
 * que al menos queda en la consola, que es donde se mira cuando alguien dice
 * que "no se le guarda nada".
 */
function avisarDelFallo(que: string) {
  return (error: unknown) => {
    console.warn(`[mascotas] no se ha podido guardar ${que}:`, error);
  };
}

/**
 * ¿El servidor ha dicho que no porque este programa está viejo?
 *
 * Las reglas no dejan gastar comida sin la firma de una versión al día, y lo
 * dicen con el mismo «no tienes permiso» que cualquier otro rechazo. Así que
 * ante un rechazo se va a mirar la chapa de la versión: si hay una más nueva
 * publicada, el problema no es lo que se intentaba hacer, es la pestaña.
 */
async function esPorLaVersion(error: unknown): Promise<boolean> {
  if (tipoDeFallo(error) !== 'rechazado') return false;
  return hayVersionNueva();
}
/** Por qué no se ha podido gastar algo, dicho para quien lo intenta. */
function porQueNoSale(e: unknown, textos: { agotado: string; rechazado: string }): string {
  if (e instanceof datos.SinMunicion) return textos.agotado;
  const fallo = tipoDeFallo(e);
  if (fallo === 'sin-red') return 'Sin conexión: no se ha gastado. Prueba cuando vuelva.';
  return textos.rechazado;
}
export function ProveedorApp({ children }: { children: React.ReactNode }) {
  const sesion = useSesionGoogle();
  const uid = sesion.usuario?.uid ?? (MAQUETA_ACTIVA ? UID_MAQUETA : null);
  const [recordArcade, setRecordArcade] = useState<RecordArcade | null>(null);
  const [recordArcadeAnterior, setRecordArcadeAnterior] = useState<RecordArcade | null>(null);
  const [marcasDelMes, setMarcasDelMes] = useState<Record<string, RecordArcade>>({});
  /** liga -> mes -> ladder ya ordenado. */
  const [ladders, setLadders] = useState<Record<string, Record<string, FilaLadder[]>>>({});
  /** Lo que ha pagado el ladder de cada liga, fecha -> comida. */
  const [premiosLadder, setPremiosLadder] = useState<Record<string, Record<string, number>>>({});
  const [cobrosPractica, setCobrosPractica] = useState<Record<string, CobroPractica>>({});
  const [nombre, setNombre] = useState('');
  const [avatar, setAvatar] = useState<Avatar>(() => normalizarAvatar(null));
  const [titulo, setTitulo] = useState<string | null>(null);
  const [rangosAvisados, setRangosAvisados] = useState<number | null>(null);
  /** Los años de campeón de los que ya se le habló. */
  const [campeonatosAvisados, setCampeonatosAvisados] = useState<string[]>([]);
  /** A qué temporada pertenece esa marca: la del año pasado ya no vale. */
  const [temporadaAvisada, setTemporadaAvisada] = useState<string | null>(null);
  const [copasCache, setCopasCache] = useState<number | null>(null);
  /** ¿Ha contestado ya la lista de torneos? Vacía y sin contestar no es lo mismo. */
  const [torneosCargados, setTorneosCargados] = useState(false);
  const [torneos, setTorneos] = useState<Torneo[]>([]);
  const [jornadas, setJornadas] = useState<Record<string, DiaTorneo[]>>({});
  /** Las mascotas de cada liga, por uid. Se escuchan en vivo: el parque las saca juntas. */
  const [mascotas, setMascotas] = useState<Record<string, Record<string, Mascota>>>({});
  /** Cómo ha ido vestida cada una. Sin la liga dentro es que aún no ha llegado. */
  const [estilos, setEstilos] = useState<Record<string, Record<string, HistorialEstilo>>>({});
  const [visitasDeMaqueta, setVisitasDeMaqueta] = useState<Record<string, VisitaGuardada[]>>({});
  /**
   * La comida ganada en los meses ya cerrados de cada liga.
   *
   * Sólo lo viejo. Lo de este mes se suma al vuelo de `jornadas`, que sí está
   * en vivo: si no, la comida del día no aparecería hasta recargar la app.
   */
  const [ganadoViejo, setGanadoViejo] = useState<Record<string, Record<string, number>>>({});
  /**
   * Los meses cerrados, ya reducidos a cómo quedaron.
   *
   * No se cargan al abrir la app: sólo cuando alguien va a mirarlos. Y una vez
   * reducidos se tiran los días, que es lo que evita arrastrar el historial
   * entero en la memoria de cada móvil.
   */
  const [resumenes, setResumenes] = useState<Record<string, ResumenMes[]>>({});
  const cargandoResumenes = useRef<Set<string>>(new Set());
  /**
   * Mis partidas de meses cerrados, sacadas del historial al reducirlo.
   *
   * Se guardan aquí porque las estadísticas personales no pueden depender de la
   * memoria de un móvil: quien se instala la app en otro aparato tenía el
   * perfil a cero aunque llevara meses jugando.
   */
  const [partidasViejas, setPartidasViejas] = useState<Record<string, PartidaHecha[]>>({});
  /**
   * Los logros de cada liga, medidos de una pasada.
   *
   * Se llena a la vez que `resumenes`, en la misma lectura del historial: para
   * saber quién tiene qué hace falta el historial completo, y ya se estaba
   * bajando. Guardar la medición y no los días es lo mismo que se hace con los
   * meses cerrados, por lo mismo.
   */
  const [logrosPorLiga, setLogrosPorLiga] = useState<
    Record<string, { porJugador: Map<string, Map<string, Medida>>; primeros: PrimerMitico[] }>
  >({});
  /**
   * Lo mío medido sin cortes de temporada, para la comida de los logros.
   *
   * Un logro paga una vez en la vida, así que lo que cobra sale de aquí y no
   * de lo medido por temporadas: lo que se reconquista en enero ya se cobró.
   */
  const [misLogrosDeSiempre, setMisLogrosDeSiempre] = useState<
    Record<string, Map<string, Medida>>
  >({});
  /**
   * Las jubiladas de cada liga: liga -> dueño -> sus jubiladas.
   *
   * No se carga al abrir la app: es una pantalla a la que se entra queriendo,
   * y son una lectura por miembro.
   */
  const [residencias, setResidencias] = useState<Record<string, Record<string, Jubilada[]>>>(
    {}
  );
  /**
   * Hay publicada una versión más nueva que ésta.
   *
   * Mientras sea cierto, la pantalla lo dice y se recarga sola. No se guarda
   * nada: lo jugado está en el servidor, y lo que haya a medias en esta
   * pestaña ya no vale, que para eso está vieja.
   */
  const [versionNueva, setVersionNueva] = useState(false);
  /**
   * La última palabra publicada, como "liga:fecha".
   *
   * Es la señal de que acaba de jugar: los avisos se callan hasta el siguiente
   * arranque para no encadenar pop-ups, y esto los vuelve a abrir, que un
   * logro recién caído merece contarse en el momento.
   */
  const [recienJugado, setRecienJugado] = useState<string | null>(null);
  /** Lo ya contado en cada liga, por id de logro. */
  const [logrosAvisados, setLogrosAvisados] = useState<Record<string, string[]>>({});
  /** Los míticos ajenos ya contados, como "uid:logro". */
  const [miticosAvisados, setMiticosAvisados] = useState<Record<string, string[]>>({});
  const [activoId, setActivoId] = useState<string>(TORNEO_LIBRE.id);
  /**
   * El último torneo de verdad que se eligió.
   *
   * `activoId` puede ser La diaria. La cabecera no: si no, jugar una palabra
   * suelta te sacaría del grupo en el que estabas.
   */
  const [cabeceraId, setCabeceraId] = useState<string | null>(null);
  const [configurado, setConfigurado] = useState<boolean | null>(null);
  const [letraGrande, setLetraGrande] = useState(false);
  // Perfil: primero lo que haya en el móvil, para no parpadear, y luego lo que
  // diga el servidor, que es lo que ven los demás.
  useEffect(() => {
    cargarPerfilLocal().then((guardado) => {
      if (MAQUETA_ACTIVA) return;
      if (!guardado) return;
      setNombre(guardado.nombre);
      setAvatar(normalizarAvatar(guardado.avatar));
      setTitulo(guardado.titulo ?? null);
      setRangosAvisados(guardado.rangosAvisados ?? null);
      setTemporadaAvisada(guardado.temporadaAvisada ?? null);
      setLetraGrande(guardado.letraGrande === true);
      if (guardado.configurado) setConfigurado(true);
    });
    // No se recupera el último torneo al abrir: la entrada es la lista, y se
    // entra en uno solo cuando la persona lo elige.
    cargarRecordArcade().then((guardado) => {
      if (!guardado) return;
      if (esBaremoActual(guardado)) {
        setRecordArcade((previa) => (esMejor(guardado, previa) ? guardado : previa));
      } else {
        setRecordArcadeAnterior((previa) => previa ?? guardado);
      }
    });
    cargarRecordArcadeAnterior().then((guardado) => {
      if (guardado) setRecordArcadeAnterior((previa) => previa ?? guardado);
    });
    cargarMarcasDelMes().then((guardadas) => {
      setMarcasDelMes((previas) => ({ ...guardadas, ...previas }));
    });
    cargarCobrosPractica().then((guardados) => {
      setCobrosPractica((previo) => ({ ...guardados, ...previo }));
    });
  }, []);
  useEffect(() => {
    if (!uid || !datos.hayFirebase) return;
    datos
      .leerPerfil(uid)
      .then((perfil) => {
        // La del servidor y la del móvil pueden no coincidir: se juega sin
        // cuenta, o desde dos aparatos. Manda la mejor, no la última en llegar.
        if (perfil?.arcade) {
          const delServidor = perfil.arcade;
          if (esBaremoActual(delServidor)) {
            setRecordArcade((previa) => (esMejor(delServidor, previa) ? delServidor : previa));
          } else {
            setRecordArcadeAnterior((previa) => previa ?? delServidor);
          }
        }
        if (perfil?.arcadeAnterior) {
          setRecordArcadeAnterior((previa) => previa ?? perfil.arcadeAnterior);
        }
        if (perfil?.configurado) {
          setNombre(perfil.nombre);
          setAvatar(perfil.avatar);
          setTitulo(perfil.titulo ?? null);
          // El del servidor manda: es el que sabe si ya se le avisó desde otro
          // aparato. Sin él, lo que hubiera en el móvil.
          setRangosAvisados((previo) => perfil.rangosAvisados ?? previo);
          setTemporadaAvisada((previo) => perfil.temporadaAvisada ?? previo);
          setLogrosAvisados(perfil.logrosAvisados);
          setMiticosAvisados(perfil.miticosAvisados);
          setCampeonatosAvisados(perfil.campeonatosAvisados);
          setCopasCache(perfil.copas);
          setLetraGrande(perfil.letraGrande);
          setConfigurado(true);
          guardarPerfilLocal({ ...perfil, configurado: true });
          return;
        }
        // Primera vez: se propone el nombre de la cuenta de Google y un avatar,
        // pero no se da por bueno hasta que la persona pase por la bienvenida.
        const propuesto =
          perfil?.nombre ||
          sesion.usuario?.displayName?.split(' ')[0]?.slice(0, 20) ||
          'Jugador';
        setNombre(propuesto);
        setAvatar(perfil?.avatar ?? avatarInicial(uid));
        setConfigurado(false);
      })
      /**
       * Si la lectura falla, no se decide nada.
       *
       * Antes aquí se ponía `false`, que es "eres nuevo": un corte de red o un
       * permiso denegado te mandaban a la bienvenida a elegir nombre y avatar
       * otra vez, y encima en cada recarga. Un fallo no es una respuesta. Se
       * deja como estaba —si el móvil ya sabía que tienes perfil, sigue
       * sabiéndolo— y sólo se manda a la bienvenida cuando el servidor contesta
       * de verdad que no hay perfil.
       */
      .catch((fallo) => {
        console.warn('No se ha podido leer el perfil', fallo);
      });
  }, [uid, sesion.usuario]);
  /**
   * Vigilar si se ha publicado una versión más nueva que ésta.
   *
   * Mira cada pocos minutos y, sobre todo, al volver a la pestaña: la que
   * lleva horas de fondo es justo la que está vieja. Sólo hace algo en la web;
   * en el móvil el programa se cambia instalando.
   */
  useEffect(() => vigilarVersion(() => setVersionNueva(true)), []);

  // Datos inventados para las capturas. No tocan Firebase ni salen en una build normal.
  useEffect(() => {
    if (!MAQUETA_ACTIVA || sesion.usuario) return;
    const inventados = construirMaqueta(fechaJuego());
    setNombre(inventados.nombre);
    setAvatar(inventados.avatar);
    setConfigurado(true);
    setTorneos(inventados.torneos);
    setJornadas(inventados.jornadas);
    setMascotas(inventados.mascotas);
    setEstilos(inventados.estilos);
    setVisitasDeMaqueta(inventados.visitas);
    setResidencias(inventados.residencias);
    setResumenes(inventados.resumenes);
    /**
     * Los logros de la maqueta se miden de sus jornadas inventadas.
     *
     * La maqueta no pasa por `cargarResumenes` —no hay servidor del que bajar
     * nada—, así que sin esto las pantallas de logros saldrían vacías justo en
     * el modo que sirve para mirarlas.
     */
    setLogrosPorLiga(
      Object.fromEntries(
        inventados.torneos.map((torneo) => {
          const indice = indiceDeLiga(torneo, inventados.jornadas[torneo.id] ?? [], fechaJuego());
          const porJugador = medirLiga(indice);
          return [torneo.id, { porJugador, primeros: primerosMiticos(indice, porJugador) }];
        })
      )
    );
    setRecordArcade(inventados.record);
    /**
     * Los ladders de la maqueta, armados con la misma función que los de
     * verdad: así lo que se ve en la maqueta es lo que se verá en la app.
     */
    setLadders(
      Object.fromEntries(
        inventados.torneos.map((torneo) => [
          torneo.id,
          Object.fromEntries(
            Object.entries(inventados.marcasArcade[torneo.id] ?? {}).map(([mes, marcas]) => [
              mes,
              ladder(marcas, torneo.miembros),
            ])
          ),
        ])
      )
    );
  }, [sesion.usuario]);
  // Los cobros de La diaria: en el servidor si hay cuenta, y si no en el móvil.
  useEffect(() => {
    if (MAQUETA_ACTIVA && !sesion.usuario) return;
    if (!uid || !datos.hayFirebase) return;
    return datos.observarPractica(uid, (delServidor) => {
      setCobrosPractica((previo) => {
        const junto = { ...previo, ...delServidor };
        guardarCobrosPractica(junto);
        return junto;
      });
    });
  }, [uid, sesion.usuario]);
  const enHora = useHoraDelServidor(datos.hayFirebase ? (sesion.usuario?.uid ?? null) : null);
  // Mis torneos.
  useEffect(() => {
    // La maqueta trae sus propios torneos y no debe pisarlos con la red.
    if (MAQUETA_ACTIVA && !sesion.usuario) return;
    if (!uid || !datos.hayFirebase) {
      setTorneos([]);
      return;
    }
    if (!enHora) return;
    return datos.observarMisTorneos(uid, (mios) => {
      setTorneos(mios);
      setTorneosCargados(true);
    });
  }, [uid, sesion.usuario, enHora]);
  const hoy = useHoy();
  const abierta = useJornadaAbierta();
  /**
   * La temporada en curso: el año.
   *
   * El 1 de enero las copas de los meses y los logros vuelven a cero y hay que
   * ganárselos otra vez. Nada se borra —todo sale del historial—: lo del año
   * pasado se queda en el palmarés, que es donde se luce.
   */
  const temporada = temporadaDe(hoy);
  /**
   * Una escucha por torneo, pero sólo de la temporada en curso.
   *
   * La ventana se estira hasta mañana aunque se salga del mes: las blueshells
   * viven en el día al que golpean, así que la que se dispara el 31 está ya en
   * el documento del 1. Y empieza en el mes de ayer, que el día 1 no es éste:
   * esa bala se resuelve con la tabla con que cerró el mes, y la partida del 31
   * todavía se puede estar publicando.
   */
  useEffect(() => {
    if (!datos.hayFirebase) return;
    if (MAQUETA_ACTIVA && !sesion.usuario) return;
    const mes = mesDe(hoy);
    const desde = primerDiaDelMes(mesDe(sumarDias(hoy, -1)));
    const finDeMes = ultimoDiaDelMes(mes);
    const manana = sumarDias(hoy, 1);
    const hasta = manana > finDeMes ? manana : finDeMes;
    const cancelaciones = torneos.flatMap((torneo) => [
      datos.observarJornadas(torneo.id, desde, hasta, (dias) =>
        setJornadas((previo) => ({ ...previo, [torneo.id]: dias }))
      ),
      datos.observarMascotas(torneo.id, (bichos) =>
        setMascotas((previo) => ({ ...previo, [torneo.id]: bichos }))
      ),
      datos.observarEstilos(torneo.id, (suyos) =>
        setEstilos((previo) => ({ ...previo, [torneo.id]: suyos }))
      ),
    ]);
    return () => cancelaciones.forEach((cancelar) => cancelar());
  }, [torneos, hoy, sesion.usuario]);
  const activo: TorneoActivo = useMemo(() => {
    const torneo = torneos.find((t) => t.id === activoId);
    if (!torneo) return TORNEO_LIBRE;
    return {
      tipo: 'torneo',
      id: torneo.id,
      nombre: torneo.nombre,
      semilla: torneo.semilla,
      torneo,
    };
  }, [torneos, activoId]);
  /**
   * La penalización se calcula con la clasificación cerrada a ayer: quien
   * terminó la jornada anterior primero en solitario abre la de hoy con una de
   * las cinco palabras obligatorias. Es por torneo, porque cada uno lleva su
   * propia clasificación.
   */
  /**
   * Trae el historial de un torneo y lo deja reducido a resúmenes.
   *
   * Se pide una sola vez por torneo y sesión, y sólo desde las pantallas que
   * miran meses pasados. La pantalla de juego y la de modos no lo piden nunca,
   * que es donde más importa no gastar batería ni datos.
   */
  const cargarResumenes = useCallback(
    async (torneoId: string) => {
      if (!datos.hayFirebase) return;
      if (MAQUETA_ACTIVA && !sesion.usuario) return;
      // Una vez por jornada, y no por sesión: al cerrarse la de ayer hay logros
      // que empiezan a contar, y con la app abierta también tienen que llegar.
      const vez = `${torneoId}:${abierta}`;
      if (cargandoResumenes.current.has(vez)) return;
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo) return;
      cargandoResumenes.current.add(vez);
      try {
        const historial = await datos.obtenerJornadas(torneoId);
        setResumenes((previo) => ({
          ...previo,
          [torneoId]: resumirMeses(torneo, historial, hoy),
        }));
        /**
         * Los logros, del mismo historial y antes de tirarlo.
         *
         * Se miden los de todos los miembros y no sólo los míos porque hacen
         * falta para dos cosas: comprobar que el spray que lleva otro le
         * corresponde, y saber quién tiene el #1 de cada mítico.
         */
        /**
         * Lo que dio cada jornada de los meses ya cerrados.
         *
         * Día a día y no en total, porque la despensa tiene tope y hay que
         * recorrerla por días para saber cuánto se perdió por el camino. Se
         * corta por el primer día de este mes porque de ahí en adelante manda
         * la escucha en vivo.
         */
        const desdeEsteMes = primerDiaDelMes(mesDe(hoy));
        if (uid) {
          const viejas = historial.filter((d) => d.fecha < desdeEsteMes);
          setGanadoViejo((previo) => ({
            ...previo,
            [torneoId]: ganadoPorDia(viejas, uid),
          }));
        }
        /**
         * Dos medidas: la de la temporada y la de siempre.
         *
         * Los logros vuelven a cero el 1 de enero, menos los míticos y el
         * INMORTAL, que son la historia de la liga. La pegatina numerada del
         * primero también sale del índice entero: ser el primero de la liga no
         * se pierde porque cambie el calendario.
         *
         * Cuando la liga entera cabe dentro de la temporada no hay dos medidas
         * que hacer: es la misma.
         */
        const indice = indiceDeLiga(torneo, historial, hoy, undefined, abierta);
        const deSiempre = medirLiga(indice);
        const desde = inicioDeTemporada(hoy);
        const empiezaDentro = (historial[0]?.fecha ?? desde) >= desde;
        const porJugador = empiezaDentro
          ? deSiempre
          : medirLigaTemporada(
              medirLiga(indiceDeLiga(torneo, historial, hoy, desde, abierta)),
              deSiempre
            );
        setLogrosPorLiga((previo) => ({
          ...previo,
          [torneoId]: { porJugador, primeros: primerosMiticos(indice, deSiempre) },
        }));
        if (uid) {
          const mios = deSiempre.get(uid);
          if (mios) setMisLogrosDeSiempre((previo) => ({ ...previo, [torneoId]: mios }));
        }
        // De todo el historial sólo se conservan mis partidas: son las que
        // alimentan las estadísticas, y son treinta al mes en vez de todas.
        if (uid) {
          setPartidasViejas((previo) => ({
            ...previo,
            [torneoId]: misPartidas(torneoId, historial, uid),
          }));
        }
        /**
         * Los ladders de arcade de esta liga, y lo que han pagado.
         *
         * Una lectura por miembro y mes, aquí y no en cada pintado: es el
         * mismo trato que el historial, que ya se trae entero una vez.
         *
         * Sólo los meses con ladder (`LADDER_DESDE`): antes de diciembre de
         * 2026 nadie apuntaba su marca por meses y pedir esos documentos sería
         * pedir nada.
         */
        const mesesDelLadder = [
          mesDe(hoy),
          ...resumirMeses(torneo, historial, hoy).map((r) => r.mes),
        ].filter((mes, i, todos) => mes >= LADDER_DESDE && todos.indexOf(mes) === i);
        const suyos: Record<string, FilaLadder[]> = {};
        for (const mes of mesesDelLadder) {
          const marcas = await datos.leerMarcasDelMes(torneo.miembros, mes).catch(() => ({}));
          suyos[mes] = ladder(marcas, torneo.miembros);
        }
        setLadders((previo) => ({ ...previo, [torneoId]: suyos }));
        if (uid) {
          /** Lo que me pagó cada mes ya cerrado, con la fecha del día 1. */
          const pagado: Record<string, number> = {};
          for (const [mes, filas] of Object.entries(suyos)) {
            if (!mesCerrado(mes, hoy)) continue;
            for (const [fecha, comida] of Object.entries(comidaDelLadder(mes, filas, uid))) {
              pagado[fecha] = (pagado[fecha] ?? 0) + comida;
            }
          }
          setPremiosLadder((previo) => ({ ...previo, [torneoId]: pagado }));
        }
      } catch {
        // Sin historial se sigue jugando: la temporada en curso no depende de él.
        cargandoResumenes.current.delete(vez);
      }
    },
    [torneos, hoy, abierta, uid, sesion.usuario]
  );
  /** Lo del mes en curso llega en vivo; lo viejo, de lo que se haya cargado. */
  const misPartidasPublicadas = useMemo(() => {
    if (!uid) return [];
    const delMes = torneos.flatMap((t) => misPartidas(t.id, jornadas[t.id] ?? [], uid));
    return [...Object.values(partidasViejas).flat(), ...delMes];
  }, [torneos, jornadas, partidasViejas, uid]);
  const reglasDe = useCallback(
    (torneoId: string, fecha: string = hoy) =>
      reglasDelDia(torneos.find((t) => t.id === torneoId), fecha),
    [torneos, hoy]
  );
  const jornadasListas = useCallback((torneoId: string) => !!jornadas[torneoId], [jornadas]);
  const penalizadoEn = useCallback(
    (torneoId: string) => {
      if (!uid) return false;
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo) return false;
      if (!reglasDelDia(torneo, hoy).penalizacionLider) return false;
      const filas = clasificacion(torneo, jornadas[torneoId] ?? [], { hasta: hoy });
      return liderDestacado(filas) === uid;
    },
    [torneos, jornadas, uid, hoy]
  );
  const miResultado = useCallback(
    (torneoId: string, fecha: string): ResultadoDia | null => {
      if (!uid) return null;
      const dia = (jornadas[torneoId] ?? []).find((d) => d.fecha === fecha);
      return dia?.resultados?.[uid] ?? null;
    },
    [jornadas, uid]
  );
  /**
   * La ayuda al colista se decide con la clasificación cerrada a ayer, igual
   * que la penalización del líder: si se recalculara con la jornada de hoy,
   * la letra podría aparecer y desaparecer según fueran jugando los demás.
   */
  const ultimoEn = useCallback(
    (torneoId: string) => {
      if (!uid) return false;
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo) return false;
      if (!reglasDelDia(torneo, hoy).ayudaAlUltimo) return false;
      const filas = clasificacion(torneo, jornadas[torneoId] ?? [], { hasta: hoy });
      return colistaDestacado(filas) === uid;
    },
    [torneos, jornadas, uid, hoy]
  );
  const obligacionesHoy = useCallback(
    (torneoId: string): Obligacion[] => {
      if (!uid) return [];
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo) return [];
      const dias = jornadas[torneoId] ?? [];
      return obligacionesDe({
        reglas: reglasDelDia(torneo, hoy),
        liderando: liderDestacado(clasificacion(torneo, dias, { hasta: hoy })) === uid,
        blueshells: balasEfectivas(
          dias.find((d) => d.fecha === hoy),
          torneo,
          dias,
          uid
        ),
      });
    },
    [torneos, jornadas, uid, hoy]
  );
  /**
   * El líder al que se le puede disparar es el que va primero *ahora*, con la
   * jornada de hoy incluida, que es el que se ve arriba en la tabla. No es el
   * mismo cálculo que la penalización, que mira la clasificación cerrada a
   * ayer: ahí se trata de castigar a quien terminó primero la jornada anterior.
   */
  const blueshellsDe = useCallback(
    (torneoId: string): EstadoBlueshell => {
      const torneo = torneos.find((t) => t.id === torneoId);
      const vacio: EstadoBlueshell = {
        activas: false,
        puedoLanzar: false,
        impedimento: null,
        recibidas: [],
        protegido: false,
        puedoProteger: false,
        balas: 0,
        escudos: 0,
        recargaEl: primerDiaDelMes(mesSiguiente(mesDe(hoy))),
        enJuego: { hoy: [], manana: [] },
      };
      if (!torneo || !uid) return vacio;
      const activas = reglasDelDia(torneo, hoy).blueshells;
      const dias = jornadas[torneoId] ?? [];
      const diaHoy = dias.find((d) => d.fecha === hoy);
      const recibidas = balasContra(diaHoy, torneo, dias, uid);
      const protegido = estaProtegido(diaHoy, uid);
      const mes = mesDe(hoy);
      const balas = balasQueLeQuedan(dias, torneo.fechaInicio, mes, uid);
      const escudos = escudosQueLeQuedan(dias, torneo.fechaInicio, mes, uid);
      /**
       * Ya no hace falta que haya un líder para disparar.
       *
       * Antes se exigía uno destacado y que no fueras tú, porque la víctima se
       * elegía en ese instante. Ahora la bala va "al que termine primero hoy",
       * y eso no se sabe todavía: se puede disparar siempre que queden balas.
       */
      const impedimento = !activas
        ? 'Este torneo juega sin blueshells.'
        : !reglasDelDia(torneo, sumarDias(hoy, 1)).blueshells
          ? 'Mañana este torneo ya juega sin blueshells.'
          : balas === 0
            ? 'Te has quedado sin balas este mes.'
            : dias.find((d) => d.fecha === sumarDias(hoy, 1))?.blueshells?.[uid]
              ? 'Ya has disparado hoy.'
              : null;
      return {
        activas,
        puedoLanzar: activas && impedimento === null,
        impedimento,
        recibidas,
        protegido,
        puedoProteger: activas && recibidas.length > 0 && !protegido && escudos > 0,
        balas,
        escudos,
        recargaEl: primerDiaDelMes(mesSiguiente(mes)),
        enJuego: {
          hoy: balasDeLaJornada(diaHoy, torneo, dias),
          manana: todasLasBlueshells(dias.find((d) => d.fecha === sumarDias(hoy, 1))),
        },
      };
    },
    [torneos, jornadas, uid, hoy]
  );
  /**
   * La ulti de un torneo.
   *
   * La de hoy decide a qué palabra juega cada uno; la de mañana sólo sirve para
   * saber si el sitio está cogido y para que el grupo se entere de que viene
   * una — quién la ha puesto se ve, la palabra no.
   */
  const ultisDe = useCallback(
    (torneoId: string): EstadoUlti => {
      const mes = mesDe(hoy);
      const vacio: EstadoUlti = {
        activa: false,
        hoy: null,
        manana: null,
        esMia: false,
        puedoGastar: false,
        impedimento: null,
        quedan: 0,
        recargaEl: primerDiaDelMes(mesSiguiente(mes)),
      };
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo || !uid) return vacio;
      const reglas = reglasDelDia(torneo, hoy);
      const manana = reglasDelDia(torneo, sumarDias(hoy, 1));
      const dias = jornadas[torneoId] ?? [];
      const laDeHoy = ultiDe(dias.find((d) => d.fecha === hoy), reglas);
      const laDeManana = ultiDe(dias.find((d) => d.fecha === sumarDias(hoy, 1)), manana);
      const quedan = ultisQueLeQuedan(dias, torneo.fechaInicio, mes, uid);
      const impedimento = impedimentoParaUlti({
        activa: reglas.ulti && manana.ulti,
        quedan,
        ocupada: laDeManana !== null,
      });
      return {
        activa: reglas.ulti,
        hoy: laDeHoy,
        manana: laDeManana,
        esMia: laDeHoy?.autor === uid,
        puedoGastar: reglas.ulti && impedimento === null,
        impedimento,
        quedan,
        recargaEl: primerDiaDelMes(mesSiguiente(mes)),
      };
    },
    [torneos, jornadas, uid, hoy]
  );
  const ultiDelDia = useCallback(
    (torneoId: string, fecha: string) =>
      ultiDe(
        (jornadas[torneoId] ?? []).find((d) => d.fecha === fecha),
        reglasDe(torneoId, fecha)
      ),
    [jornadas, reglasDe]
  );
  /** Lo común a gastar una bala, un escudo o una ulti en un torneo. */
  const gastoDe = useCallback(
    (
      torneoId: string,
      quien: string,
      para: string,
      jornadasCon: typeof jornadasConBala,
      tope: number
    ): datos.Gasto => {
      const inicio = torneos.find((t) => t.id === torneoId)?.fechaInicio ?? '';
      const mes = mesDe(hoy);
      const gastadas = jornadasCon(jornadas[torneoId] ?? [], inicio, mes, quien);
      return { torneoId, uid: quien, mes, para, gastadas, tope };
    },
    [torneos, jornadas, hoy]
  );
  const lanzarUlti = useCallback(
    async (torneoId: string, palabra: string) => {
      if (!uid) throw new Error('Hay que entrar con Google para gastar la ulti');
      const estado = ultisDe(torneoId);
      if (!estado.puedoGastar) {
        throw new Error(estado.impedimento ?? 'Ahora no puedes gastar la ulti');
      }
      const limpia = normalizar(palabra);
      const problema = problemaConLaPalabra(limpia);
      if (problema) throw new Error(problema);
      const ulti: Ulti = { palabra: limpia, lanzada: hoy };
      try {
        // Afecta a mañana: la jornada de hoy ya la está jugando gente.
        await datos.lanzarUlti(
          gastoDe(torneoId, uid, sumarDias(hoy, 1), jornadasConUlti, ULTIS_POR_MES),
          ulti
        );
      } catch (e) {
        // El servidor no deja dos ultis en la misma jornada. Si dos personas
        // pulsan a la vez, la segunda llega aquí: el permiso denegado es la
        // respuesta correcta, pero contado así no se entiende nada.
        throw new Error(
          porQueNoSale(e, {
            agotado: 'Ya has gastado tu ulti este mes.',
            rechazado: 'Alguien se te ha adelantado: mañana ya tiene palabra puesta.',
          })
        );
      }
    },
    [uid, hoy, ultisDe, gastoDe]
  );
  const cambiarReglas = useCallback(
    async (torneoId: string, reglas: ReglasTorneo) => {
      if (!uid || !datos.hayFirebase) return;
      // Dejarlas como están hoy es arrepentirse: se quita el cambio y ya.
      const comoHoy = mismasReglas(reglas, reglasDe(torneoId));
      await datos.guardarReglas(torneoId, sumarDias(hoy, 1), comoHoy ? null : reglas);
    },
    [uid, hoy, reglasDe]
  );
  const lanzarBlueshell = useCallback(
    async (torneoId: string, palabra: string) => {
      if (!uid) throw new Error('Hay que entrar con Google para disparar');
      const estado = blueshellsDe(torneoId);
      if (!estado.puedoLanzar) {
        throw new Error(estado.impedimento ?? 'Ahora no puedes disparar');
      }
      const limpia = normalizar(palabra);
      if (!esAceptada(limpia)) {
        throw new Error('Esa palabra no está en la lista, elige otra');
      }
      /**
       * Golpea mañana, pero la decide hoy.
       *
       * Va guardada en la jornada de mañana, que es cuando obliga, y lleva
       * apuntado el día en que se disparó: con eso se resuelve contra el líder
       * al cierre de hoy. No se guarda víctima, que todavía no la hay.
       */
      try {
        await datos.lanzarBlueshell(
          gastoDe(torneoId, uid, sumarDias(hoy, 1), jornadasConBala, BLUESHELLS_POR_MES),
          { palabra: limpia, lanzada: hoy, mes: mesDe(hoy) }
        );
      } catch (e) {
        throw new Error(
          porQueNoSale(e, {
            agotado: 'No te quedan balas este mes.',
            rechazado: 'No se ha podido disparar. Recarga y vuelve a probar.',
          })
        );
      }
      return { palabra: limpia };
    },
    [uid, hoy, blueshellsDe, gastoDe]
  );
  const usarProteccion = useCallback(
    async (torneoId: string) => {
      if (!uid) return;
      if (!blueshellsDe(torneoId).puedoProteger) return;
      try {
        await datos.activarProteccion(
          gastoDe(torneoId, uid, hoy, jornadasConEscudo, PROTECCIONES_POR_MES)
        );
      } catch (e) {
        throw new Error(
          porQueNoSale(e, {
            agotado: 'No te quedan escudos este mes.',
            rechazado: 'No se ha podido gastar el escudo. Recarga y vuelve a probar.',
          })
        );
      }
    },
    [uid, hoy, blueshellsDe, gastoDe]
  );
  const elegirTorneo = useCallback((torneoId: string) => {
    setActivoId(torneoId);
    guardarTorneoActivo(torneoId);
    if (torneoId !== TORNEO_LIBRE.id) setCabeceraId(torneoId);
  }, []);
  // Al recuperar el torneo guardado, la cabecera tiene que seguirle.
  useEffect(() => {
    if (activoId !== TORNEO_LIBRE.id) setCabeceraId(activoId);
  }, [activoId]);
  const torneoCabecera = useMemo(() => {
    if (!cabeceraId) return null;
    return torneos.find((t) => t.id === cabeceraId) ?? null;
  }, [torneos, cabeceraId]);
  /**
   * Las copas de todos los torneos juntas, que es de lo que salen los rangos.
   *
   * Sale del palmarés, no de un contador aparte: es el mismo recuento que pinta
   * la tabla, sumado por torneos. Lo que no esté cargado no cuenta, y por eso
   * va acompañado de `copasFiables`.
   */
  const copasCalculadas = useMemo(() => {
    if (!uid) return 0;
    return torneos.reduce(
      (suma, torneo) =>
        suma + (copasPorTemporada(resumenes[torneo.id] ?? [])[temporada]?.[uid] ?? 0),
      0
    );
  }, [torneos, resumenes, uid, temporada]);
  /**
   * Las copas de su mejor temporada ya cerrada.
   *
   * No desbloquean nada: sólo sirven para que lo que llevaba puesto el 31 de
   * diciembre le siga valiendo. El avatar y el título con los que cerró el año
   * son suyos; lo demás vuelve a estar por ganar.
   */
  const copasDeAntes = useMemo(() => {
    if (!uid) return 0;
    const porTemporada: Record<string, number> = {};
    for (const torneo of torneos) {
      const suyas: Record<string, Record<string, number>> = copasPorTemporada(
        resumenes[torneo.id] ?? []
      );
      for (const [suya, cuenta] of Object.entries(suyas)) {
        if (suya >= temporada) continue;
        porTemporada[suya] = (porTemporada[suya] ?? 0) + (cuenta[uid] ?? 0);
      }
    }
    return Math.max(0, ...Object.values(porTemporada));
  }, [torneos, resumenes, uid, temporada]);
  /**
   * Los años que he ganado, en cualquiera de mis ligas.
   *
   * El título de campeón se luce para siempre, así que lo que cuenta es haber
   * ganado un año en algún sitio: no se pierde al salirse de la liga donde se
   * ganó... mientras se siga dentro, que es de donde sale el historial. Es el
   * mismo trato que las copas.
   */
  const campeonatos = useMemo(() => {
    if (!uid) return [];
    const anos = new Set<string>();
    for (const torneo of torneos) {
      for (const ano of campeonatosDe(torneo, resumenes[torneo.id] ?? [], uid, hoy)) {
        anos.add(ano);
      }
    }
    return [...anos].sort();
  }, [torneos, resumenes, uid, hoy]);
  /**
   * El título que se le pinta de verdad, haya elegido uno o no.
   *
   * Si no ha elegido ninguno lleva el más alto que tenga, y los de campeón van
   * por delante de los de copas. Es el mismo cálculo que hace su fila en la
   * tabla; aquí sirve para que las demás ligas se enteren.
   */
  const tituloEfectivo = useMemo(
    () => eleccionValida(copasCalculadas, { avatar, titulo }, campeonatos, copasDeAntes).titulo,
    [copasCalculadas, avatar, titulo, campeonatos, copasDeAntes]
  );
  /**
   * ¿Está el historial de todos sus torneos, o faltan por cargar?
   *
   * Importa más de lo que parece. Mientras falte alguno, `copas` se queda corto,
   * y con un número corto habría que quitarle el título a quien sí lo ha ganado
   * y sacarle un aviso de algo que ya sabía. Con esto en false no se hace ni lo
   * uno ni lo otro: se enseña lo que eligió y se calla.
   */
  const copasFiables = useMemo(
    () =>
      copasSonFiables({
        hayUsuario: !!uid,
        torneosCargados,
        torneoIds: torneos.map((t) => t.id),
        conHistorial: Object.keys(resumenes),
      }),
    [torneos, resumenes, uid, torneosCargados]
  );
  /**
   * Las copas que se dan por buenas ahora mismo.
   *
   * Con el historial cargado, el recuento de verdad. Sin él, lo último que se
   * contó, que viaja en su propio documento y llega en la misma lectura que el
   * nombre: así el aviso puede salir nada más abrir sin pedir un solo
   * documento más, que es lo que costaría contar las copas de verdad.
   */
  const copas = copasFiables ? copasCalculadas : copasCache ?? copasCalculadas;
  /** En cuanto se cuentan de verdad, se deja apuntado para el próximo arranque. */
  useEffect(() => {
    if (!uid || !datos.hayFirebase) return;
    if (
      !hayQueApuntarCopas({
        fiables: copasFiables,
        // Sin perfil guardado no se escribe nada: esto es una caché de algo que
        // ya existe, no un sitio donde crear el documento de alguien.
        perfilGuardado: configurado === true,
        copas: copasCalculadas,
        apuntadas: copasCache,
      })
    ) {
      return;
    }
    setCopasCache(copasCalculadas);
    datos.guardarCopas(uid, copasCalculadas).catch((fallo) => {
      console.warn('No se han podido apuntar las copas', fallo);
    });
  }, [uid, copasFiables, copasCalculadas, copasCache, configurado]);
  /**
   * Que las demás ligas se enteren del título que lleva.
   *
   * La copia del perfil que guarda cada torneo sólo se reescribía al cambiar
   * algo a mano, así que quien ganaba el año lo veía en su propia fila —donde
   * el título se calcula— y en ningún otro sitio: los demás seguían viendo la
   * copia vieja, sin título. Eso pasaba con el campeón de 2026.
   *
   * Basta con que el historial de **alguna** liga esté cargado, que es lo
   * normal: se cargan una a una, al entrar en cada tabla. Esperar a tenerlas
   * todas era esperar a que diera la vuelta a sus ligas, y mientras tanto el
   * campeón del año seguía sin título para los demás.
   *
   * Con el historial a medias el título calculado puede quedarse corto, así
   * que sólo se escribe cuando **manda más** que el guardado: así nunca se
   * pisa un título bueno con uno flojo, y lo que falte se corrige solo en
   * cuanto cargue el resto.
   */
  useEffect(() => {
    if (!uid || !datos.hayFirebase) return;
    if (configurado !== true || !nombre) return;
    if (Object.keys(resumenes).length === 0) return;
    const suyo = tituloEfectivo?.id ?? null;
    const cortas = torneos
      .filter((t) => mandaMasQue(tituloEfectivo, tituloPorId(t.perfiles?.[uid]?.titulo)))
      .map((t) => t.id);
    if (cortas.length === 0) return;
    datos.propagarPerfil(uid, cortas, nombre, avatar, suyo).catch((fallo) => {
      console.warn('No se ha podido propagar el título', fallo);
    });
  }, [uid, configurado, nombre, avatar, tituloEfectivo, torneos, resumenes]);
  const cambiarPerfil = useCallback(
    async (nuevoNombre: string, nuevoAvatar: Avatar, nuevoTitulo?: string | null) => {
      const limpio = nuevoNombre.trim().slice(0, 20);
      const seguro = normalizarAvatar(nuevoAvatar);
      const suTitulo = nuevoTitulo === undefined ? titulo : nuevoTitulo;
      setNombre(limpio);
      setAvatar(seguro);
      setTitulo(suTitulo);
      setConfigurado(true);
      await guardarPerfilLocal({
        nombre: limpio,
        avatar: seguro,
        titulo: suTitulo,
        configurado: true,
        rangosAvisados,
        temporadaAvisada,
      });
      if (!uid || !datos.hayFirebase) return;
      /**
       * Sin `catch`: si esto falla hay que enterarse.
       *
       * Se tragaba el error, así que un perfil que no llegaba a guardarse
       * dejaba a la persona dando vueltas por la bienvenida sin una sola pista
       * de por qué. Quien llama decide qué enseñar.
       */
      await datos.guardarPerfil(uid, limpio, seguro, suTitulo);
      // Que la clasificación de cada torneo se entere del cambio.
      await datos.propagarPerfil(
        uid,
        torneos.map((t) => t.id),
        limpio,
        seguro,
        suTitulo
      );
    },
    [uid, torneos, titulo, rangosAvisados, temporadaAvisada]
  );
  /**
   * Da por avisado lo que lleva ganado, para no repetirle el mismo aviso.
   *
   * Nunca baja: las copas pueden bajar si un mes empatado se decide al revés, y
   * si esto bajara con ellas volvería a avisar de lo mismo al recuperarlas.
   */
  /**
   * Hasta dónde se le avisó **en esta temporada**.
   *
   * Es lo que ve la pantalla: la marca del año pasado no cuenta, porque las
   * copas de entonces tampoco cuentan ya.
   */
  const avisadasEstaTemporada = useMemo(
    () => avisadasDeLaTemporada(rangosAvisados, temporadaAvisada, temporada),
    [rangosAvisados, temporadaAvisada, temporada]
  );
  const marcarRangosAvisados = useCallback(async () => {
    const hasta = avisadasTrasVer(avisadasEstaTemporada, copas);
    setRangosAvisados(hasta);
    setTemporadaAvisada(temporada);
    const perfilLocal = await cargarPerfilLocal();
    await guardarPerfilLocal({
      nombre: perfilLocal?.nombre ?? nombre,
      avatar: perfilLocal?.avatar ?? avatar,
      titulo: perfilLocal?.titulo ?? titulo,
      configurado: perfilLocal?.configurado,
      letraGrande: perfilLocal?.letraGrande,
      rangosAvisados: hasta,
      temporadaAvisada: temporada,
    });
    if (!uid || !datos.hayFirebase) return;
    await datos.guardarRangosAvisados(uid, hasta, temporada).catch(() => {});
  }, [uid, copas, avisadasEstaTemporada, nombre, avatar, titulo, temporada]);
  /**
   * Los años de campeón de los que todavía no se le ha hablado.
   *
   * Ganar el año no sale de un número que crece, así que no lo cubre la marca
   * de las copas: hace falta la lista de años avisados.
   *
   * Aquí no se espera a que las copas sean fiables, a diferencia de los avisos
   * de rango. Un campeonato calculado sobre el historial de su liga es
   * definitivo: haber ganado un año allí no se deshace porque falte por cargar
   * otra liga. Lo que falta sólo puede añadir años, nunca quitarlos.
   */
  const campeonatosSinAvisar = useMemo(
    () => campeonatos.filter((ano) => !campeonatosAvisados.includes(ano)),
    [campeonatos, campeonatosAvisados]
  );
  const marcarCampeonatosAvisados = useCallback(async () => {
    const todos = [...new Set([...campeonatosAvisados, ...campeonatos])].sort();
    setCampeonatosAvisados(todos);
    if (!uid || !datos.hayFirebase) return;
    await datos.guardarCampeonatosAvisados(uid, todos).catch(() => {});
  }, [uid, campeonatos, campeonatosAvisados]);
  const cambiarLetraGrande = useCallback(
    async (valor: boolean) => {
      setLetraGrande(valor);
      const perfilLocal = await cargarPerfilLocal();
      await guardarPerfilLocal({
        nombre: perfilLocal?.nombre ?? nombre,
        avatar: perfilLocal?.avatar ?? avatar,
        configurado: perfilLocal?.configurado,
        letraGrande: valor,
      });
      if (!uid || !datos.hayFirebase) return;
      await datos.guardarLetraGrande(uid, valor).catch(() => {});
    },
    [uid, nombre, avatar]
  );
  /**
   * Borra la cuenta: primero el rastro, después el acceso.
   *
   * Ese orden es obligado. Borrar la cuenta de Google primero dejaría la app
   * sin permiso para tocar nada, y el nombre se quedaría puesto en los torneos
   * para siempre.
   *
   * Si el borrado del acceso falla porque la sesión es vieja, los datos ya se
   * han ido: al volver a entrar no hay nada que ver y basta con repetirlo.
   */
  const borrarCuenta = useCallback(async (): Promise<string | null> => {
    if (!uid) return 'No hay ninguna sesión abierta.';
    if (datos.hayFirebase) {
      await datos.borrarMiRastro(uid, torneos).catch(() => {});
      await borrarMisDuelos(uid).catch(() => {});
    }
    await borrarTodoLoLocal();
    return sesion.borrarAcceso();
  }, [uid, torneos, sesion]);
  /**
   * Anota una ronda de arcade terminada.
   *
   * Sólo se guarda si bate lo anterior, así que una ronda mala no borra la
   * buena. Va al móvil y, si hay cuenta, al documento de usuario, que es de
   * donde lo leen los demás desde la clasificación.
   */
  /**
   * Apunta una ronda en el mes en que se jugó, si mejora la de ese mes.
   *
   * Va aparte del récord porque son dos carreras: una ronda puede ser la mejor
   * de enero sin acercarse al récord del año, y es la del mes la que puntúa en
   * el ladder de la liga. Por eso se llama con **todas** las rondas, no sólo
   * con las que baten el récord.
   *
   * Lo del servidor se lee antes de escribir —lo hace `guardarMarcaDelMes`—,
   * así que abrir desde otro aparato no puede pisar una marca mejor.
   */
  const apuntarEnSuMes = useCallback(
    (marca: RecordArcade) => {
      setMarcasDelMes((previas) => {
        const mes = mesDeMarca(marca);
        const mejor = mejorDelMes(marca, previas[mes] ?? null);
        if (!mejor) return previas;
        const juntas = { ...previas, [mes]: mejor };
        guardarMarcasDelMes(juntas);
        if (uid && datos.hayFirebase) {
          datos.guardarMarcaDelMes(uid, mes, mejor).catch(() => {});
        }
        /**
         * Y en el ladder ya cargado, para no tener que recargar la pantalla.
         *
         * Se rehace con la misma función que lo armó: mi marca cambia, el
         * orden se vuelve a calcular y los puestos de los demás salen solos.
         */
        if (uid) {
          setLadders((antes) => {
            const puestas = { ...antes };
            for (const torneo of torneos) {
              const suyos = puestas[torneo.id];
              if (!suyos || !(mes in suyos)) continue;
              const marcas = Object.fromEntries(suyos[mes].map((f) => [f.uid, f.marca]));
              marcas[uid] = mejor;
              puestas[torneo.id] = { ...suyos, [mes]: ladder(marcas, torneo.miembros) };
            }
            return puestas;
          });
        }
        return juntas;
      });
    },
    [uid, torneos]
  );

  /**
   * El récord de siempre también cuenta para su mes.
   *
   * Es lo que recupera un mes ya jugado: quien hizo su mejor ronda en
   * diciembre y no vuelve a batirla, al abrir la app deja apuntado diciembre
   * sin tener que jugar nada. Pasa por el mismo sitio que una ronda nueva, así
   * que no puede apuntar nada peor de lo que ya hubiera.
   */
  useEffect(() => {
    if (!recordArcade || !esBaremoActual(recordArcade)) return;
    apuntarEnSuMes(recordArcade);
  }, [recordArcade, apuntarEnSuMes]);

  const guardarRecord = useCallback(
    (marca: RecordArcade) => {
      apuntarEnSuMes(marca);
      setRecordArcade((previa) => {
        if (previa && !esBaremoActual(previa) && esBaremoActual(marca)) {
          setRecordArcadeAnterior(previa);
          guardarRecordArcadeAnterior(previa);
        }
        const aBatir = previa && esBaremoActual(previa) ? previa : null;
        if (!esMejor(marca, aBatir)) return previa && esBaremoActual(previa) ? previa : marca;
        guardarRecordArcadeLocal(marca);
        if (uid && datos.hayFirebase) datos.guardarRecordArcade(uid, marca).catch(() => {});
        return marca;
      });
    },
    [uid, apuntarEnSuMes]
  );
  /**
   * El ladder de una liga en un mes.
   *
   * Vacío mientras no se hayan cargado los resúmenes de esa liga, igual que el
   * palmarés: no se pide nada aquí dentro.
   */
  const ladderDe = useCallback(
    (torneoId: string, mes: string) => ladders[torneoId]?.[mes] ?? [],
    [ladders]
  );
  const recordArcadeDe = useCallback(async (otro: string) => {
    if (!datos.hayFirebase) return null;
    return datos.leerRecordArcade(otro).catch(() => null);
  }, []);
  const crearTorneo = useCallback(
    async (nombreTorneo: string) => {
      if (!uid) throw new Error('Hay que entrar con Google para crear un torneo');
      const torneo = await datos.crearTorneo(nombreTorneo, uid, nombre || 'Jugador', avatar);
      elegirTorneo(torneo.id);
      return torneo;
    },
    [uid, nombre, avatar, elegirTorneo]
  );
  const unirsePorCodigo = useCallback(
    async (codigo: string) => {
      if (!uid) throw new Error('Hay que entrar con Google para unirse a un torneo');
      const invitacion = await datos.buscarInvitacion(codigo);
      if (!invitacion) return null;
      await datos.unirseATorneo(invitacion, uid, nombre || 'Jugador', avatar);
      elegirTorneo(invitacion.torneoId);
      return (
        torneos.find((t) => t.id === invitacion.torneoId) ??
        ({ id: invitacion.torneoId, nombre: invitacion.nombre } as Torneo)
      );
    },
    [uid, nombre, avatar, torneos, elegirTorneo]
  );
  const salir = useCallback(
    async (torneoId: string) => {
      if (!uid) return;
      await datos.salirDeTorneo(torneoId, uid);
      if (activoId === torneoId) elegirTorneo(TORNEO_LIBRE.id);
    },
    [uid, activoId, elegirTorneo]
  );
  const decidirDesempate = useCallback(
    async (torneoId: string, mes: string, jugador: string) => {
      if (!uid || !datos.hayFirebase) throw new Error('Hay que entrar con Google');
      const torneo = torneos.find((t) => t.id === torneoId);
      if (torneo && !puedeDesempatar(torneo, uid)) {
        throw new Error('Esto lo decide quien fundó el torneo');
      }
      await datos.guardarDesempate(torneoId, mes, jugador);
      // El palmarés se calculó al traer el historial y el historial ya no está:
      // sin esto, la pantalla seguiría diciendo "pendiente" hasta recargar, y las
      // copas de la tabla tampoco subirían.
      setResumenes((previo) => {
        const lista = previo[torneoId];
        if (!lista) return previo;
        return { ...previo, [torneoId]: aplicarDesempate(lista, mes, jugador) };
      });
    },
    [uid, torneos]
  );
  /**
   * El fundador dice quién gana un año que acabó en empate absoluto.
   *
   * El torneo se guarda entero en memoria y llega por la escucha, así que no
   * hace falta adelantar nada a mano: en cuanto Firestore conteste, el campo
   * `campeones` llega y el campeonato se recalcula solo.
   */
  const decidirCampeon = useCallback(
    async (torneoId: string, ano: string, jugador: string) => {
      if (!uid || !datos.hayFirebase) throw new Error('Hay que entrar con Google');
      const torneo = torneos.find((t) => t.id === torneoId);
      if (torneo && !puedeDecidirCampeon(torneo, uid)) {
        throw new Error('Esto lo decide quien fundó el torneo');
      }
      await datos.guardarCampeon(torneoId, ano, jugador);
    },
    [uid, torneos]
  );
  const publicar = useCallback(
    async (
      torneoId: string,
      fecha: string,
      parcial: Omit<ResultadoDia, 'uid' | 'nombre' | 'avatar'>
    ) => {
      if (!uid || !datos.hayFirebase || torneoId === TORNEO_LIBRE.id) return;
      await datos.publicarResultado(torneoId, fecha, {
        ...parcial,
        uid,
        nombre: nombre || 'Jugador',
        avatar,
      });
      /**
       * Y se vuelven a medir los logros, que es lo que saca el pop-up.
       *
       * Sin esto, el logro que cae al terminar la palabra de hoy no se ve
       * hasta la próxima vez que se abra la app: los logros se miden con el
       * historial, y el historial se trajo antes de jugar. Es una lectura más
       * al día, la de quien acaba de jugar, a cambio de que la alegría llegue
       * cuando toca.
       */
      setRecienJugado(`${torneoId}:${fecha}`);
      await cargarResumenes(torneoId);
    },
    [uid, nombre, avatar, cargarResumenes]
  );
  /* ------------------------------------------------------------ logros */
  const logrosDe = useCallback(
    (torneoId: string, deQuien: string) =>
      logrosPorLiga[torneoId]?.porJugador.get(deQuien) ?? null,
    [logrosPorLiga]
  );
  const primerosDe = useCallback(
    (torneoId: string) => logrosPorLiga[torneoId]?.primeros ?? [],
    [logrosPorLiga]
  );
  /**
   * Mi medida **de siempre** en una liga: la que decide quién cobra.
   *
   * `logrosDe` devuelve la de la temporada, que es la que se enseña: el 1 de
   * enero los logros vuelven a cero y se reconquistan. Pero la comida la paga
   * la de siempre, con la fecha del día en que cayó por primera vez, para que
   * reconquistar en enero lo que ya estaba cobrado no pague dos veces. Quien
   * quiera saber si un logro paga tiene que mirar ésta.
   */
  const misLogrosDeSiempreDe = useCallback(
    (torneoId: string) => misLogrosDeSiempre[torneoId] ?? null,
    [misLogrosDeSiempre]
  );
  /**
   * El spray que de verdad se le pinta a alguien ese día.
   *
   * Se comprueba aquí y no al guardarlo porque el servidor no puede: contar
   * logros pide el historial entero de la liga. Mientras ese historial no esté
   * cargado no se pinta nada, que es preferible a enseñar un spray que luego
   * resulte que no le tocaba.
   */
  const sprayDe = useCallback(
    (torneoId: string, fecha: string, deQuien: string) => {
      const dia = (jornadas[torneoId] ?? []).find((d) => d.fecha === fecha);
      const elegido = dia?.sprays?.[deQuien];
      if (!elegido) return null;
      const medido = logrosPorLiga[torneoId]?.porJugador.get(deQuien);
      return medido ? sprayValido(medido, elegido) : null;
    },
    [jornadas, logrosPorLiga]
  );
  /**
   * Pone o quita el spray del día.
   *
   * La jornada en memoria se parchea a mano porque la escucha del servidor
   * tarda un instante en volver, y una pegatina que tarda en aparecer al
   * elegirla parece que no se ha guardado.
   */
  const elegirSpray = useCallback(
    async (torneoId: string, fecha: string, spray: string | null) => {
      if (!uid) return;
      setJornadas((previo) => {
        const lista = previo[torneoId] ?? [];
        /**
         * La jornada de hoy puede no estar todavía en la lista: se acaba de
         * crear al publicar el resultado y su copia aún no ha llegado. Sin
         * esto, elegir pegatina no se vería hasta que llegara, y parecería que
         * no se ha guardado.
         */
        const estaba = lista.some((dia) => dia.fecha === fecha);
        const conHoy = estaba ? lista : [...lista, { fecha, resultados: {} }];
        return {
          ...previo,
          [torneoId]: conHoy.map((dia) => {
            if (dia.fecha !== fecha) return dia;
            const sprays = { ...(dia.sprays ?? {}) };
            if (spray) sprays[uid] = spray;
            else delete sprays[uid];
            return { ...dia, sprays };
          }),
        };
      });
      if (!datos.hayFirebase) return;
      await datos.guardarSpray(torneoId, fecha, uid, spray).catch(() => {});
    },
    [uid]
  );
  /* ---------------------------------------------------------------- mascotas */
  const mascotasDe = useCallback(
    (torneoId: string) => mascotas[torneoId] ?? {},
    [mascotas]
  );
  /**
   * Mi mascota en esa liga, con los días que hayan pasado ya cerrados.
   *
   * El cierre se hace aquí al leerla y no sólo al escribirla porque si no,
   * una mascota a la que no tocas en una semana enseñaría las barras del
   * último día que la cuidaste: el castigo por no darle de comer tiene que
   * verse al abrir, no la próxima vez que le des de comer.
   */
  const miMascota = useCallback(
    (torneoId: string) => {
      const bicho = uid ? mascotas[torneoId]?.[uid] : null;
      return bicho ? cerrarDias(alDia(bicho, hoy), hoy) : null;
    },
    [mascotas, uid, hoy]
  );
  /**
   * La comida que me queda en esa liga, y sólo en esa.
   *
   * Se recorre desde el día en que se adoptó *esa* mascota, con las jornadas
   * de *esa* liga: ni los puntos de una liga dan de comer en otra, ni el
   * historial anterior a la adopción cuenta para nada. Como se cuenta desde
   * la adopción, ya no hace falta el historial de meses cerrados salvo que la
   * mascota sea más vieja que la temporada en curso.
   */
  const comidaDe = useCallback(
    (torneoId: string) => {
      if (!uid) return 0;
      const bicho = mascotas[torneoId]?.[uid];
      if (!bicho) return 0;
      /**
       * Lo que dieron las jornadas, La diaria y el ladder de arcade.
       *
       * Los premios del ladder van fechados el día 1 del mes siguiente, así
       * que entran en la despensa como una jornada más y pasan por el mismo
       * tope: no son una bolsa aparte que se pueda guardar para siempre.
       */
      const deLasJornadas = {
        ...(ganadoViejo[torneoId] ?? {}),
        ...ganadoPorDia(jornadas[torneoId] ?? [], uid),
      };
      for (const [fecha, comida] of Object.entries(premiosLadder[torneoId] ?? {})) {
        deLasJornadas[fecha] = (deLasJornadas[fecha] ?? 0) + comida;
      }
      /**
       * Y lo que han dado los logros.
       *
       * Cada uno paga una vez, el día que cayó; los de antes de que naciera la
       * mascota se cobran el día en que nació, que es lo primero que puede
       * cobrar. Como todo lo demás, pasa por el tope de la despensa.
       */
      const deLosLogros = comidaDeLogros(misLogrosDeSiempre[torneoId] ?? new Map(), bicho.desde);
      for (const [fecha, comida] of Object.entries(deLosLogros)) {
        deLasJornadas[fecha] = (deLasJornadas[fecha] ?? 0) + comida;
      }
      const ganado = conPractica(
        deLasJornadas,
        practicaPorDia(Object.values(cobrosPractica))
      );
      return despensaDe(ganado, alDia(bicho, hoy), hoy);
    },
    [
      uid,
      mascotas,
      jornadas,
      ganadoViejo,
      premiosLadder,
      misLogrosDeSiempre,
      hoy,
      cobrosPractica,
    ]
  );
  const cobroPracticaDe = useCallback(
    (fecha: string) => cobrosPractica[fecha] ?? null,
    [cobrosPractica]
  );
  const cobrarPractica = useCallback(
    async (fecha: string, intentos: number, acertada: boolean) => {
      const intento: CobroPractica = {
        fecha,
        intentos,
        acertada,
        comida: comidaDePractica(intentos, acertada),
      };
      const previo = cobrosPractica[fecha] ?? null;
      if (previo) return previo;
      let cobrado = intento;
      if (uid && datos.hayFirebase && !(MAQUETA_ACTIVA && !sesion.usuario)) {
        cobrado = await datos.cobrarPractica(uid, fecha, intentos, acertada);
      }
      const queda = cobroQueManda(previo, cobrado);
      setCobrosPractica((actual) => {
        const junto = { ...actual, [fecha]: cobroQueManda(actual[fecha] ?? null, queda) };
        guardarCobrosPractica(junto);
        return junto;
      });
      return queda;
    },
    [cobrosPractica, uid, sesion.usuario]
  );
  const saldarPractica = useCallback(
    async (fecha: string) => {
      const previo = cobrosPractica[fecha] ?? null;
      if (previo) return previo;
      const guardada = await cargarPartida('libre', fecha);
      const local = guardada
        ? { intentos: guardada.intentos, estado: guardada.estado }
        : null;
      let fuente = jugadaParaCobro(local, null);
      if (uid && datos.hayFirebase && !(MAQUETA_ACTIVA && !sesion.usuario)) {
        fuente = await datos.asegurarPartidaLibre(uid, fecha, local);
      }
      if (!fuente || fuente.estado === 'jugando') return null;
      return cobrarPractica(fecha, fuente.intentos.length, fuente.estado === 'ganada');
    },
    [cobrosPractica, uid, sesion.usuario, cobrarPractica]
  );
  // Al abrir, si La diaria de hoy ya está hecha, se cobra aunque se jugara
  // antes del despliegue o el cobro de entonces fallara. Una sola vez.
  useEffect(() => {
    if (!hoy) return;
    saldarPractica(hoy).catch(() => {});
  }, [hoy, uid, saldarPractica]);
  /**
   * La tabla del mes de cada liga, con la jornada de hoy incluida: la misma
   * cuenta que PantallaTabla. Se calcula una vez por cambio de jornadas, no
   * una por mascota pintada.
   */
  const tablasDelMes = useMemo(() => {
    const tablas: Record<string, ReturnType<typeof clasificacion>> = {};
    for (const torneo of torneos) {
      tablas[torneo.id] = clasificacion(torneo, jornadas[torneo.id] ?? [], { hoy });
    }
    return tablas;
  }, [torneos, jornadas, hoy]);
  const puestoDe = useCallback(
    (torneoId: string, quien: string) => puestoEn(tablasDelMes[torneoId] ?? [], quien),
    [tablasDelMes]
  );
  /**
   * Quién envidia a quién en cada liga, a lo largo del tiempo.
   *
   * Se rehace cuando alguien cambia de ropa, adopta, muere o se mueve en la
   * tabla, y sólo la liga en la que ha pasado.
   */
  const ambientesHechos = useRef<Record<string, { con: unknown[]; ambiente: Ambiente }>>({});
  const ambientes = useMemo(() => {
    const hechos: typeof ambientesHechos.current = {};
    for (const [torneoId, bichos] of Object.entries(mascotas)) {
      const con = [bichos, estilos[torneoId], tablasDelMes[torneoId], hoy];
      const antes = ambientesHechos.current[torneoId];
      hechos[torneoId] =
        antes && antes.con.every((x, i) => x === con[i])
          ? antes
          : {
              con,
              ambiente: ambienteDe({
                mascotas: bichos,
                historiales: estilos[torneoId] ?? {},
                suerteDe: (quien) =>
                  suerteDelPuesto(puestoDe(torneoId, quien), torneoId, quien, bichos[quien], hoy),
                ahora: Date.now(),
              }),
            };
    }
    ambientesHechos.current = hechos;
    return hechos;
  }, [mascotas, estilos, tablasDelMes, puestoDe, hoy]);
  const suerteDe = useCallback(
    (torneoId: string, quien: string): Suerte => ({
      ...suerteDelPuesto(
        puestoDe(torneoId, quien),
        torneoId,
        quien,
        mascotas[torneoId]?.[quien] ?? {},
        hoy
      ),
      animo: ambientes[torneoId]?.ambiente.animo[quien],
    }),
    [puestoDe, mascotas, ambientes, hoy]
  );
  const realceDe = useCallback(
    (torneoId: string, quien: string) =>
      realceEn(ambientes[torneoId]?.ambiente, quien, Date.now()),
    [ambientes]
  );
  /** Cuándo murió la mía, si está muerta. */
  const murioLaMia = useCallback(
    (torneoId: string, ahora: number): number | null => {
      const cuando = uid ? ambientes[torneoId]?.ambiente.muertes[uid] : undefined;
      return cuando !== undefined && cuando <= ahora ? cuando : null;
    },
    [ambientes, uid]
  );
  /**
   * Deja apuntado cómo va vestida la mía después de un cambio.
   *
   * Se manda sin esperar a que se guarde la mascota: Firestore escribe por
   * orden, y si aquélla rebota, ésta también.
   */
  const apuntar = useCallback(
    (torneoId: string, antes: Mascota | null, despues: Mascota, ahora: number, murio: number | null = null) => {
      if (!uid || !estilos[torneoId]) return;
      const nuevo = apuntarEstilo(estilos[torneoId][uid], antes, despues, ahora, murio);
      if (!nuevo) return;
      setEstilos((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: nuevo },
      }));
      if (!datos.hayFirebase) return;
      datos.guardarEstilo(torneoId, uid, nuevo).catch(avisarDelFallo('cómo va vestida'));
    },
    [uid, estilos]
  );
  /*
    Lo que falte por apuntar: la primera vez, o si se vistió con una versión
    de la app que no apuntaba. Con un respiro, que el cambio y su apunte llegan
    por separado y no hay que adelantarse.
  */
  useEffect(() => {
    if (!uid || !datos.hayFirebase || (MAQUETA_ACTIVA && !sesion.usuario)) return;
    const reloj = setTimeout(() => {
      for (const torneoId of Object.keys(estilos)) {
        const mia = mascotas[torneoId]?.[uid];
        if (mia && murioLaMia(torneoId, Date.now()) === null) apuntar(torneoId, mia, mia, Date.now());
      }
    }, 5000);
    return () => clearTimeout(reloj);
  }, [uid, sesion.usuario, estilos, mascotas, murioLaMia, apuntar]);
  const adoptarMascota = useCallback(
    async (
      torneoId: string,
      especie: Especie,
      nombre: string,
      colores?: ColoresMascota | null
    ) => {
      if (!uid) return;
      // La primera es siempre de nivel 1: nadie ha jubilado nada todavía.
      if (!estaDesbloqueada(especie, 0)) return;
      const bicho = adoptar(especie, nombre, Date.now(), hoy, colores);
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      const guardada = datos.hayFirebase
        ? datos.guardarMascota(torneoId, uid, bicho)
        : Promise.resolve();
      apuntar(torneoId, null, bicho, bicho.adoptada);
      await guardada.catch(avisarDelFallo('la mascota recién adoptada'));
    },
    [uid, hoy, apuntar]
  );
  const pintarMascota = useCallback(
    async (torneoId: string, colores: ColoresMascota): Promise<string | null> => {
      if (!uid) return 'Hay que entrar para pintarla.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Primero adopta una mascota en esta liga.';
      // Una vez por ronda: con la de ahora ya fijada, la regla tampoco dejaría.
      if (!puedePintarse(crudo)) return 'Ya tiene sus colores.';
      const suyos = normalizarColores(colores);
      if (!suyos) return 'Esos colores no valen.';
      const bicho = { ...alDia(crudo, hoy), colores: suyos, coloresV: RONDA_COLORES };
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      if (!datos.hayFirebase) return null;
      try {
        await datos.guardarMascota(torneoId, uid, bicho);
        return null;
      } catch {
        setMascotas((previo) => ({
          ...previo,
          [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: crudo },
        }));
        return 'No se ha podido guardar. Prueba otra vez.';
      }
    },
    [uid, mascotas, hoy]
  );
  const escucharVisitas = useCallback(
    (torneoId: string, callback: (visitas: VisitaGuardada[]) => void) => {
      if (!uid) {
        callback([]);
        return () => {};
      }
      // La maqueta no tiene servidor: su libro es inventado y no cambia.
      if (MAQUETA_ACTIVA && !sesion.usuario) {
        callback(visitasDeMaqueta[torneoId] ?? []);
        return () => {};
      }
      if (!datos.hayFirebase) {
        callback([]);
        return () => {};
      }
      return datos.observarVisitas(torneoId, uid, callback);
    },
    [uid, sesion.usuario, visitasDeMaqueta]
  );
  /** Cambiarle el nombre. Lo demás se queda como estaba. */
  const renombrarMascota = useCallback(
    async (torneoId: string, nombre: string) => {
      if (!uid) return;
      const crudo = mascotas[torneoId]?.[uid];
      const limpio = nombre.trim().slice(0, LARGO_NOMBRE);
      if (!crudo || !limpio || limpio === crudo.nombre) return;
      const bicho = { ...alDia(crudo, hoy), nombre: limpio };
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      if (!datos.hayFirebase) return;
      await datos
        .guardarMascota(torneoId, uid, bicho)
        .catch(avisarDelFallo('el nombre nuevo'));
    },
    [uid, mascotas, hoy]
  );
  const ponerAccesorio = useCallback(
    async (torneoId: string, ranura: Ranura, id: IdAccesorio | null) => {
      if (!uid) return;
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return;
      // Sólo lo comprado: lo que no lo esté ni se pinta ni lo aceptaría la regla.
      const tiene = desbloqueadosDe(crudo);
      if (id !== null && !tiene.includes(id)) return;
      const accesorios = conAccesorio(crudo.accesorios, ranura, id, tiene);
      const bicho = { ...alDia(crudo, hoy), accesorios };
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      const guardada = datos.hayFirebase
        ? datos.guardarMascota(torneoId, uid, bicho)
        : Promise.resolve();
      const ahora = Date.now();
      if (murioLaMia(torneoId, ahora) === null) apuntar(torneoId, crudo, bicho, ahora);
      await guardada.catch(() => {});
    },
    [uid, mascotas, hoy, apuntar, murioLaMia]
  );
  const ponerMueble = useCallback(
    async (torneoId: string, ranura: RanuraCasa, id: IdMueble | null) => {
      if (!uid) return;
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return;
      const tiene = mueblesDe(crudo);
      if (id !== null && !tiene.includes(id)) return;
      const casa = conMueble(crudo.casa, ranura, id, tiene);
      const ahora = Date.now();
      const antes = alDia(crudo, hoy);
      const bicho = mudar(antes, { ...antes, casa }, ahora, hoy, suerteDe(torneoId, uid));
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      if (!datos.hayFirebase) return;
      await datos.guardarMascota(torneoId, uid, bicho).catch(async (error) => {
        if (await esPorLaVersion(error)) setVersionNueva(true);
        avisarDelFallo('la casa')(error);
      });
    },
    [uid, mascotas, hoy, suerteDe]
  );
  /**
   * Resucitarla o cambiarla por otra. Devuelve por qué no se ha podido.
   *
   * Las dos pasan por aquí porque son lo mismo con otro precio y otra
   * mascota al final: comprobar los puntos, escribir, y deshacer si el
   * servidor dice que no. Separarlas sería tener dos veces el mismo `catch`.
   */
  const volverAEmpezar = useCallback(
    async (
      torneoId: string,
      coste: number,
      nueva: (muerta: Mascota) => Mascota
    ): Promise<string | null> => {
      if (!uid) return 'Hay que entrar para esto.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Primero adopta una mascota en esta liga.';

      const falta = impedimentoParaRevivir(coste, comidaDe(torneoId));
      if (falta) return falta;

      const antes = crudo;
      const bicho = nueva(alDia(crudo, hoy));
      const ahora = Date.now();
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      const guardada = datos.hayFirebase
        ? datos.guardarMascota(torneoId, uid, bicho)
        : Promise.resolve();
      apuntar(torneoId, crudo, bicho, ahora, murioLaMia(torneoId, ahora) ?? ahora);
      try {
        await guardada;
        return null;
      } catch (error) {
        // Si no se ha guardado, no ha pasado: se deja el cadáver donde estaba.
        avisarDelFallo('la mascota nueva')(error);
        setMascotas((previo) => ({
          ...previo,
          [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: antes },
        }));
        return 'No se ha podido. Prueba otra vez.';
      }
    },
    [uid, mascotas, comidaDe, hoy, apuntar, murioLaMia]
  );
  const resucitarMascota = useCallback(
    (torneoId: string) =>
      volverAEmpezar(torneoId, COSTE_RESUCITAR, (muerta) =>
        resucitar(muerta, Date.now(), hoy)
      ),
    [volverAEmpezar, hoy]
  );
  const readoptarMascota = useCallback(
    async (torneoId: string, especie: Especie, nombre: string, colores?: ColoresMascota | null) => {
      // Morirse no desbloquea nada: se elige entre lo que ya tenía.
      const crudo = uid ? mascotas[torneoId]?.[uid] : null;
      if (crudo && !estaDesbloqueada(especie, jubiladasDe(crudo))) {
        return 'Esa mascota todavía no la tienes.';
      }
      return volverAEmpezar(torneoId, COSTE_READOPTAR, (muerta) =>
        readoptar(muerta, especie, nombre, Date.now(), hoy, colores)
      );
    },
    [uid, mascotas, volverAEmpezar, hoy]
  );

  /**
   * Cambiar de mascota sin que sea un castigo: jubilando o con un código.
   *
   * Las dos escriben lo mismo —una vida nueva que se queda el armario— y las
   * dos tienen que deshacerse igual si el servidor dice que no, así que la
   * parte de guardar es una sola y lo que cambia es la comprobación.
   */
  const relevar = useCallback(
    async (
      torneoId: string,
      permiso: (vieja: Mascota, ahora: number) => string | null,
      nueva: (vieja: Mascota, ahora: number) => Mascota,
      /** Si la vieja se muda a la residencia en vez de desaparecer. */
      aLaResi = false
    ): Promise<string | null> => {
      if (!uid) return 'Hay que entrar para esto.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Primero adopta una mascota en esta liga.';

      const ahora = Date.now();
      const vieja = alDia(crudo, hoy);
      const falta = permiso(vieja, ahora);
      if (falta) return falta;

      /**
       * Primero la residencia y luego la nueva, nunca al revés.
       *
       * Son dos escrituras y no un lote a propósito: el documento de la
       * mascota ya va justo de presupuesto de reglas, y meterlas en la misma
       * petición era arriesgarse a que rebotara entera. Si se cae la conexión
       * entre una y otra, lo peor que pasa es que la jubilada quede apuntada
       * sin que haya entrado la nueva; al reintentar se escribe encima, porque
       * el id es el momento en que se adoptó. Al revés sí sería un desastre:
       * la mascota se habría ido sin dejar rastro.
       */
      if (aLaResi && datos.hayFirebase) {
        try {
          await datos.guardarJubilada(torneoId, uid, aLaResidencia(vieja, ahora));
        } catch (error) {
          avisarDelFallo('la residencia')(error);
          return 'No se ha podido. Prueba otra vez.';
        }
      }

      const bicho = nueva(vieja, ahora);
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      const guardada = datos.hayFirebase
        ? datos.guardarMascota(torneoId, uid, bicho)
        : Promise.resolve();
      apuntar(torneoId, crudo, bicho, ahora, murioLaMia(torneoId, ahora));
      try {
        await guardada;
        return null;
      } catch (error) {
        if (await esPorLaVersion(error)) setVersionNueva(true);
        avisarDelFallo('la mascota nueva')(error);
        setMascotas((previo) => ({
          ...previo,
          [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: crudo },
        }));
        return 'No se ha podido. Prueba otra vez.';
      }
    },
    [uid, mascotas, hoy, apuntar, murioLaMia]
  );

  /* -------------------------------------------------------- residencia */

  /**
   * Traer la residencia de una liga.
   *
   * Se pide al entrar en la pantalla y cada vez que se vuelve: las jubiladas
   * no cambian solas, pero sí los mimos que les hayan hecho los demás.
   */
  const cargarResidencia = useCallback(
    async (torneoId: string) => {
      if (!datos.hayFirebase) return;
      const torneo = torneos.find((t) => t.id === torneoId);
      if (!torneo) return;
      const suyas = await datos
        .leerResidencia(torneoId, torneo.miembros ?? [])
        .catch(() => null);
      if (!suyas) return;
      setResidencias((previo) => ({ ...previo, [torneoId]: suyas }));
    },
    [torneos]
  );

  /** Las jubiladas de una liga, de la última en irse a la primera. */
  const residenciaDe = useCallback(
    (torneoId: string): { duenyo: string; jubilada: Jubilada }[] => {
      const suyas = residencias[torneoId] ?? {};
      return porJubilacion(
        Object.values(suyas).flat()
      ).map((jubilada) => ({
        duenyo:
          Object.entries(suyas).find(([, lista]) => lista.includes(jubilada))?.[0] ?? '',
        jubilada: comoEstaEnLaResidencia(jubilada, Date.now()),
      }));
    },
    [residencias]
  );

  /**
   * Tirarle la pelota a una jubilada o hacerle una caricia.
   *
   * Lo puede hacer cualquiera de la liga y no cuesta nada: allí no hay barras
   * que cuidar, sólo alegría que sumar. Se pinta antes de que conteste el
   * servidor, y si falla se deja como estaba.
   */
  const mimarJubilada = useCallback(
    async (torneoId: string, duenyo: string, cual: string, que: Mimo) => {
      const lista = residencias[torneoId]?.[duenyo] ?? [];
      const suya = lista.find((j) => idDeJubilada(j) === cual);
      if (!suya) return;
      const cambiada = mimar(suya, que);
      const poner = (jubilada: Jubilada) =>
        setResidencias((previo) => ({
          ...previo,
          [torneoId]: {
            ...(previo[torneoId] ?? {}),
            [duenyo]: (previo[torneoId]?.[duenyo] ?? []).map((j) =>
              idDeJubilada(j) === cual ? jubilada : j
            ),
          },
        }));
      poner(cambiada);
      if (!datos.hayFirebase) return;
      try {
        await datos.mimarJubilada(torneoId, duenyo, cual, cambioDeMimo(suya, que));
      } catch {
        // Sin aviso: un mimo que no llega no rompe nada, y el siguiente irá.
        poner(suya);
      }
    },
    [residencias]
  );

  const jubilarMascota = useCallback(
    (torneoId: string, especie: Especie, nombre: string, colores?: ColoresMascota | null) =>
      relevar(
        torneoId,
        (vieja, ahora) => {
          const falta = impedimentoParaJubilar(
            vieja,
            ahora,
            hoy,
            uid ? suerteDe(torneoId, uid) : undefined
          );
          if (falta) return falta;
          // Jubilar sube el nivel, así que ya puede elegir del que estrena.
          return estaDesbloqueada(especie, jubiladasDe(vieja) + 1)
            ? null
            : 'Esa mascota todavía no la tienes.';
        },
        (vieja, ahora) => jubilar(vieja, especie, nombre, ahora, hoy, colores),
        // Jubilarse es mudarse, no desaparecer: se va a la residencia.
        true
      ),
    [relevar, hoy, uid, suerteDe]
  );

  const canjearCodigoEn = useCallback(
    async (torneoId: string, codigo: string): Promise<string | null> => {
      if (!uid) return 'Hay que entrar para canjear.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Primero adopta una mascota en esta liga.';

      const canje = canjearCodigo(alDia(crudo, hoy), codigo);
      if (!canje.ok) {
        return canje.motivo === 'ya-usado'
          ? 'Ese código ya lo has canjeado aquí.'
          : 'Ese código no vale.';
      }
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: canje.mascota },
      }));
      if (!datos.hayFirebase) return null;
      try {
        await datos.guardarMascota(torneoId, uid, canje.mascota);
        return null;
      } catch (error) {
        avisarDelFallo('el código canjeado')(error);
        setMascotas((previo) => ({
          ...previo,
          [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: crudo },
        }));
        return 'No se ha podido canjear. Prueba otra vez.';
      }
    },
    [uid, mascotas, hoy]
  );

  const cambiarPorCodigo = useCallback(
    (torneoId: string, especie: Especie, nombre: string, colores?: ColoresMascota | null) =>
      relevar(
        torneoId,
        (vieja) =>
          cambiosLibresDe(vieja) > 0 ? null : 'No te queda ningún cambio de código.',
        (vieja, ahora) => cambioPromocional(vieja, especie, nombre, ahora, hoy, colores)
      ),
    [relevar, hoy]
  );
  /** Comprar en la tienda, sea ropa o un mueble: sólo cambia quién hace la cuenta. */
  const comprarEn = useCallback(
    async (
      torneoId: string,
      comprar: (mascota: Mascota, despensa: number) => Compra
    ): Promise<string | null> => {
      if (!uid) return 'Hay que entrar para comprar.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Primero adopta una mascota en esta liga.';
      // El saldo lo calcula el cliente con el historial de la liga; la regla
      // sólo puede comprobar que lo gastado suba lo que vale.
      const alDiaDeHoy = alDia(crudo, hoy);
      const compra = comprar(alDiaDeHoy, comidaDe(torneoId));
      if (!compra.ok) {
        return compra.motivo === 'sin-puntos'
          ? 'No te llegan los puntos.'
          : compra.motivo === 'ya-comprado'
            ? 'Ya lo tienes.'
            : 'Eso no está en la tienda.';
      }
      const antes = mascotas[torneoId]?.[uid];
      const ahora = Date.now();
      // Un mueble recién comprado se coloca solo: lo de antes, con la casa de antes.
      const bicho = mudar(alDiaDeHoy, compra.mascota, ahora, hoy, suerteDe(torneoId, uid));
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: bicho },
      }));
      const guardada = datos.hayFirebase
        ? datos.guardarMascota(torneoId, uid, bicho)
        : Promise.resolve();
      if (murioLaMia(torneoId, ahora) === null) apuntar(torneoId, crudo, bicho, ahora);
      try {
        await guardada;
        return null;
      } catch {
        // Si no se ha guardado, no se ha comprado: se deshace.
        setMascotas((previo) => ({
          ...previo,
          [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: antes },
        }));
        return 'No se ha podido comprar. Prueba otra vez.';
      }
    },
    [uid, mascotas, hoy, comidaDe, suerteDe, apuntar, murioLaMia]
  );
  const comprarAccesorioDe = useCallback(
    (torneoId: string, id: IdAccesorio) =>
      comprarEn(torneoId, (mascota, despensa) => comprarAccesorio(mascota, id, despensa, hoy)),
    [comprarEn, hoy]
  );
  const comprarMuebleDe = useCallback(
    (torneoId: string, id: IdMueble) =>
      comprarEn(torneoId, (mascota, despensa) => comprarMueble(mascota, id, despensa, hoy)),
    [comprarEn, hoy]
  );
  /**
   * Cuidarla. Devuelve el motivo si no se ha podido, o null si sí.
   *
   * El tope de comida se comprueba aquí porque el servidor no puede: sumar lo
   * ganado pide el historial entero de la liga. Lo que sí impide la regla es
   * que lo gastado baje, que es lo que haría inútil esta comprobación.
   */
  const cuidar = useCallback(
    async (torneoId: string, accion: Accion, detalle: Detalle = {}) => {
      if (!uid) return 'No has entrado.';
      const crudo = mascotas[torneoId]?.[uid];
      if (!crudo) return 'Aún no has adoptado ninguna.';
      const bicho = alDia(crudo, hoy);
      if (estaMuerta(bicho, Date.now(), hoy, suerteDe(torneoId, uid))) {
        return 'Ha muerto. Resucítala o empieza con otra.';
      }
      const motivo = impedimento(accion, comidaDe(torneoId), detalle);
      if (motivo) return motivo;
      const despues = hacer(bicho, accion, Date.now(), hoy, detalle, suerteDe(torneoId, uid));
      // Si no ha cambiado nada —le dio de comer estando llena— no se escribe.
      if (despues === bicho) return null;
      setMascotas((previo) => ({
        ...previo,
        [torneoId]: { ...(previo[torneoId] ?? {}), [uid]: despues },
      }));
      if (datos.hayFirebase) {
        await datos.guardarMascota(torneoId, uid, despues).catch(async (error) => {
          // Si el rechazo es porque esta pestaña está vieja, lo que hay que
          // decir no es «no se ha podido», es «recarga».
          if (await esPorLaVersion(error)) setVersionNueva(true);
          avisarDelFallo('el cuidado')(error);
        });
      }
      return null;
    },
    [uid, mascotas, comidaDe, hoy, suerteDe]
  );
  const cuidarAjena = useCallback(
    async (torneoId: string, duenyo: string, accion: Accion, detalle: Detalle = {}) => {
      if (!uid) return 'No has entrado.';
      if (duenyo === uid) return cuidar(torneoId, accion, detalle);
      const crudo = mascotas[torneoId]?.[duenyo];
      if (crudo && estaMuerta(crudo, Date.now(), hoy, suerteDe(torneoId, duenyo))) {
        return 'Ha muerto.';
      }
      if (!crudo) return 'Esa mascota ya no está.';
      const mia = mascotas[torneoId]?.[uid];
      // Con la tuya muerta no se toca la de nadie. Ni para bien ni para mal:
      // quien ha dejado morir a la suya no anda por el parque dando mimos ni
      // tirando pelotazos hasta que la resucite o empiece con otra. Lo mismo
      // vale sin mascota aquí: en esta liga todavía no pintas nada.
      const falta = sinMascotaViva(mia, Date.now(), hoy, suerteDe(torneoId, uid));
      if (falta) return falta;
      const coste = costeDe(accion, detalle);
      const motivo = impedimento(accion, comidaDe(torneoId), detalle);
      if (motivo) return motivo;

      // Tal cual está guardada, sin ponerla al día: eso es cosa de su dueño, y
      // la regla sólo deja a una visita tocar las barras.
      const suya = crudo;
      const despues = hacerAjena(
        suya,
        accion,
        Date.now(),
        hoy,
        uid,
        detalle,
        suerteDe(torneoId, duenyo)
      );
      // Llena: la escupe, no come ni te cuesta nada.
      if (despues === suya) return null;
      const miaDespues = coste > 0 && mia ? donar(alDia(mia, hoy), hoy, coste) : null;

      setMascotas((previo) => ({
        ...previo,
        [torneoId]: {
          ...(previo[torneoId] ?? {}),
          [duenyo]: despues,
          ...(miaDespues ? { [uid]: miaDespues } : {}),
        },
      }));
      if (datos.hayFirebase) {
        await datos
          .guardarCuidadoAjeno(
            torneoId,
            duenyo,
            despues,
            uid,
            miaDespues,
            asientoDe(despues, detalle.alimento, despues.curadaEl !== suya.curadaEl)
          )
          .catch(async (error) => {
            if (await esPorLaVersion(error)) setVersionNueva(true);
            avisarDelFallo('el cuidado a la mascota de otro')(error);
          });
      }
      return null;
    },
    [uid, mascotas, comidaDe, hoy, cuidar, suerteDe]
  );
  const logrosNuevosDe = useCallback(
    (torneoId: string) => {
      const medido = uid ? logrosPorLiga[torneoId]?.porJugador.get(uid) : null;
      if (!medido) return [];
      return logrosSinAvisar(medido, logrosAvisados[torneoId] ?? [], temporada);
    },
    [uid, logrosPorLiga, logrosAvisados, temporada]
  );
  const miticosNuevosDe = useCallback(
    (torneoId: string) => {
      const liga = logrosPorLiga[torneoId];
      if (!liga || !uid) return [];
      return miticosSinAvisar(liga.porJugador, miticosAvisados[torneoId] ?? [], uid);
    },
    [uid, logrosPorLiga, miticosAvisados]
  );
  /** Da por contado lo de esa liga, para que no se repita en cada arranque. */
  const marcarLogrosAvisados = useCallback(
    async (torneoId: string) => {
      const medido = uid ? logrosPorLiga[torneoId]?.porJugador.get(uid) : null;
      if (!medido) return;
      const hasta = avisadosTrasVer(logrosAvisados[torneoId] ?? [], medido, temporada);
      setLogrosAvisados((previo) => ({ ...previo, [torneoId]: hasta }));
      if (!uid || !datos.hayFirebase) return;
      await datos.guardarLogrosAvisados(uid, torneoId, hasta).catch(() => {});
    },
    [uid, logrosPorLiga, logrosAvisados]
  );
  const marcarMiticosAvisados = useCallback(
    async (torneoId: string) => {
      const nuevos = miticosNuevosDe(torneoId);
      if (nuevos.length === 0) return;
      const hasta = [
        ...new Set([
          ...(miticosAvisados[torneoId] ?? []),
          ...nuevos.map((aviso) => claveDeMitico(aviso.uid, aviso.logro)),
        ]),
      ].sort();
      setMiticosAvisados((previo) => ({ ...previo, [torneoId]: hasta }));
      if (!uid || !datos.hayFirebase) return;
      await datos.guardarMiticosAvisados(uid, torneoId, hasta).catch(() => {});
    },
    [uid, miticosAvisados, miticosNuevosDe]
  );
  const valor: Estado = {
    sesion,
    hayFirebase: datos.hayFirebase,
    uid,
    nombre,
    avatar,
    titulo,
    copas,
    copasDeAntes,
    copasFiables,
    rangosAvisados: avisadasEstaTemporada,
    marcarRangosAvisados,
    temporada,
    perfilConfigurado: configurado,
    torneos,
    jornadas,
    resumenes,
    cargarResumenes,
    misPartidasPublicadas,
    activo,
    torneoCabecera,
    elegirTorneo,
    penalizadoEn,
    ultimoEn,
    miResultado,
    hoy,
    jornadasListas,
    reglasDe,
    obligacionesHoy,
    blueshellsDe,
    cambiarReglas,
    lanzarBlueshell,
    usarProteccion,
    ultisDe,
    ultiDelDia,
    lanzarUlti,
    cambiarPerfil,
    letraGrande,
    cambiarLetraGrande,
    borrarCuenta,
    recordArcade,
    recordArcadeAnterior,
    guardarRecordArcade: guardarRecord,
    recordArcadeDe,
    marcasDelMes,
    ladderDe,
    crearTorneo,
    unirsePorCodigo,
    salir,
    decidirDesempate,
    decidirCampeon,
    campeonatos,
    campeonatosSinAvisar,
    marcarCampeonatosAvisados,
    publicar,
    logrosDe,
    misLogrosDeSiempreDe,
    primerosDe,
    recienJugado,
    sprayDe,
    elegirSpray,
    mascotasDe,
    miMascota,
    comidaDe,
    cobrarPractica,
    saldarPractica,
    cobroPracticaDe,
    puestoDe,
    suerteDe,
    realceDe,
    adoptarMascota,
    pintarMascota,
    renombrarMascota,
    ponerAccesorio,
    resucitarMascota,
    readoptarMascota,
    versionNueva,
    jubilarMascota,
    residenciaDe,
    cargarResidencia,
    mimarJubilada,
    canjearCodigoEn,
    cambiarPorCodigo,
    comprarAccesorio: comprarAccesorioDe,
    ponerMueble,
    comprarMueble: comprarMuebleDe,
    escucharVisitas,
    cuidar,
    cuidarAjena,
    logrosNuevosDe,    miticosNuevosDe,
    marcarLogrosAvisados,
    marcarMiticosAvisados,
  };
  return (
    <Contexto.Provider value={valor}>
      <ProveedorEscala factor={letraGrande ? FACTOR_LETRA_GRANDE : 1}>
        {children}
      </ProveedorEscala>
    </Contexto.Provider>
  );
}
export function useApp(): Estado {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useApp fuera de ProveedorApp');
  return valor;
}
