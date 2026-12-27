import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useApp } from './AppContext';
import { fechaJuego } from '../game/fecha';
import { estadoAhora, SIN_SUERTE, type Estado } from '../game/mascotas';
import type { VisitaGuardada } from '../game/visitas';
import {
  avisosDe,
  sinLeer,
  visibles,
  type Aviso,
  type Preferencias,
  type TipoAviso,
} from '../game/avisos';
import { agendaDe } from '../game/agenda';
import {
  cargarLeidoHasta,
  guardarLeidoHasta,
  cargarPreferenciasAvisos,
  guardarPreferenciasAvisos,
  PREFERENCIAS_AVISOS,
  type PreferenciasAvisos,
} from '../almacen/local';
import * as dispositivo from '../notificaciones/dispositivo';

/**
 * La campana de una liga.
 *
 * Todo sale de lo que la app ya tiene cargado: las mascotas del torneo, el
 * libro de visitas de la mía y las jornadas. Ni un documento nuevo, ni un
 * contador que mantener, ni una escritura más en Firestore. Lo único que se
 * guarda, y en el aparato, es hasta cuándo se leyó y qué avisos se quieren.
 */

/** Cada cuánto se rehace la cuenta. El hambre no baja más rápido que esto. */
const REFRESCO_MS = 60_000;

export type Campana = {
  avisos: Aviso[];
  /** Los que no se han leído, que son los del número rojo. */
  pendientes: Aviso[];
  marcarLeidos: () => void;
  preferencias: PreferenciasAvisos;
  cambiarPreferencia: (cual: keyof PreferenciasAvisos, valor: boolean) => void;
  /** Lo que pasó al encender el interruptor del aparato, para decirlo. */
  permisoDenegado: boolean;
  /** Si el aparato puede avisar: en un navegador viejo, no. */
  hayDispositivo: boolean;
};

function soloTipos(p: PreferenciasAvisos): Preferencias {
  return { ataque: p.ataque, enfermas: p.enfermas, peligro: p.peligro, edad: p.edad, diaria: p.diaria };
}

export function useAvisos(torneoId: string | null): Campana {
  const {
    uid,
    torneos,
    mascotasDe,
    miMascota,
    suerteDe,
    miResultado,
    escucharVisitas,
  } = useApp();

  const [preferencias, setPreferencias] = useState<PreferenciasAvisos>(PREFERENCIAS_AVISOS);
  const [leidoHasta, setLeidoHasta] = useState(0);
  const [visitas, setVisitas] = useState<VisitaGuardada[]>([]);
  const [permisoDenegado, setPermisoDenegado] = useState(false);
  const [, repintar] = useState(0);

  useEffect(() => {
    cargarPreferenciasAvisos().then(setPreferencias);
  }, []);

  useEffect(() => {
    if (!torneoId) return;
    let vivo = true;
    cargarLeidoHasta(torneoId).then((cuando) => {
      if (vivo) setLeidoHasta(cuando);
    });
    return () => {
      vivo = false;
    };
  }, [torneoId]);

  // El libro de visitas de la mía: quién ha entrado y qué le hizo.
  useEffect(() => {
    if (!torneoId) {
      setVisitas([]);
      return;
    }
    return escucharVisitas(torneoId, setVisitas);
  }, [torneoId, escucharVisitas]);

  // El hambre y la salud bajan solas: sin esto el número se quedaría clavado.
  useEffect(() => {
    const reloj = setInterval(() => repintar((n) => n + 1), REFRESCO_MS);
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') repintar((n) => n + 1);
    });
    return () => {
      clearInterval(reloj);
      suscripcion.remove();
    };
  }, []);

  const hoy = fechaJuego();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const mascotas = torneoId ? mascotasDe(torneoId) : {};
  const jugadaHoy = torneoId ? miResultado(torneoId, hoy) !== null : true;

  const estadoDe = useCallback(
    (quien: string): Estado | null => {
      if (!torneoId) return null;
      const mascota = mascotasDe(torneoId)[quien];
      if (!mascota) return null;
      return estadoAhora(mascota, Date.now(), suerteDe(torneoId, quien));
    },
    [torneoId, mascotasDe, suerteDe]
  );

  const avisos = useMemo(() => {
    if (!torneoId || !uid) return [];
    return avisosDe(
      {
        torneoId,
        uid,
        mascotas,
        nombres: Object.fromEntries(
          Object.entries(torneo?.perfiles ?? {}).map(([quien, p]) => [quien, p.nombre])
        ),
        visitas,
        estadoDe,
        jugadaHoy,
        hoy,
        ahora: Date.now(),
      },
      torneo?.nombre ?? 'Tu liga'
    );
    // `mascotas` es un objeto nuevo en cada render; lo que de verdad cambia es
    // lo de dentro, y el reloj de arriba ya fuerza la cuenta cada minuto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneoId, uid, torneo, visitas, estadoDe, jugadaHoy, hoy]);

  const tipos = useMemo(() => soloTipos(preferencias), [preferencias]);
  const aLaVista = useMemo(() => visibles(avisos, tipos), [avisos, tipos]);
  const pendientes = useMemo(
    () => sinLeer(avisos, leidoHasta, tipos),
    [avisos, leidoHasta, tipos]
  );

  const marcarLeidos = useCallback(() => {
    if (!torneoId) return;
    const cuando = Date.now();
    setLeidoHasta(cuando);
    guardarLeidoHasta(torneoId, cuando);
  }, [torneoId]);

  const cambiarPreferencia = useCallback(
    (cual: keyof PreferenciasAvisos, valor: boolean) => {
      setPermisoDenegado(false);
      const aplicar = (nuevas: PreferenciasAvisos) => {
        setPreferencias(nuevas);
        guardarPreferenciasAvisos(nuevas);
      };
      if (cual === 'dispositivo' && valor) {
        /*
          Aquí y sólo aquí se pide el permiso: cuando la persona enciende el
          interruptor. Al arrancar la app no se pide nunca, que es la forma más
          rápida de que te lo denieguen para siempre.
        */
        dispositivo.pedirPermiso().then((dado) => {
          if (dado) aplicar({ ...preferencias, dispositivo: true });
          else setPermisoDenegado(true);
        });
        return;
      }
      aplicar({ ...preferencias, [cual]: valor });
      if (cual === 'dispositivo' && !valor) dispositivo.limpiar();
    },
    [preferencias]
  );

  /*
    Lo que deja puesto el aparato. Se recalcula entero cada vez que cambia el
    estado de la mascota —al cuidarla, al abrir la app, al jugar la palabra— y
    se borra lo anterior: así el recordatorio de la palabra desaparece en
    cuanto se juega y el del hambre se corre solo al darle de comer.
  */
  const mia = torneoId ? miMascota(torneoId) : null;
  const firmaAgenda = mia
    ? `${mia.medida}|${mia.hambre}|${mia.salud}|${mia.veneno ?? 0}|${mia.pelotazos ?? 0}`
    : 'sin';
  const puesta = useRef('');

  useEffect(() => {
    if (!torneoId || !preferencias.dispositivo) return;
    const firma = `${torneoId}|${firmaAgenda}|${jugadaHoy}|${JSON.stringify(tipos)}`;
    if (puesta.current === firma) return;
    puesta.current = firma;
    dispositivo.programar(
      agendaDe({
        mascota: mia,
        suerte: uid ? suerteDe(torneoId, uid) : SIN_SUERTE,
        nombreTorneo: torneo?.nombre ?? 'Tu liga',
        jugadaHoy,
        preferencias: tipos,
        ahora: Date.now(),
      })
    );
    // `mia` entra por su firma, que es lo que de verdad cambia la cuenta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneoId, preferencias.dispositivo, firmaAgenda, jugadaHoy, tipos, uid, torneo?.nombre]);

  /*
    Lo que acaba de pasar, mientras la app está abierta.

    Es lo que hace que en la web sirva de algo el permiso: sin servidor no hay
    push, pero la pestaña abierta sí puede avisar en el momento de que te han
    envenenado la mascota o de que a alguien de la liga se le está muriendo la
    suya. Sólo los dos tipos que piden acudir, y una vez por aviso.
  */
  const soltados = useRef(new Set<string>());
  const arranque = useRef(Date.now());

  useEffect(() => {
    if (!preferencias.dispositivo) return;
    for (const aviso of pendientes) {
      if (aviso.tipo !== 'ataque' && aviso.tipo !== 'enfermas') continue;
      // Lo de antes de abrir la app ya se ve en la campana: no se grita.
      if (aviso.cuando < arranque.current) continue;
      if (soltados.current.has(aviso.id)) continue;
      soltados.current.add(aviso.id);
      dispositivo.avisarAhora(aviso.titulo, aviso.detalle ?? '');
    }
  }, [pendientes, preferencias.dispositivo]);

  return {
    avisos: aLaVista,
    pendientes,
    marcarLeidos,
    preferencias,
    cambiarPreferencia,
    permisoDenegado,
    hayDispositivo: dispositivo.SOPORTADO,
  };
}

export type { Aviso, TipoAviso };
