import type { DiaTorneo } from '../tipos';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const esMapa = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function sanos(mapa: unknown, vale: (v: Record<string, unknown>) => boolean) {
  if (!esMapa(mapa)) return undefined;
  return Object.fromEntries(Object.entries(mapa).filter(([, v]) => esMapa(v) && vale(v)));
}

/** Con palabra y con día: es lo que hace falta para ordenarlas y resolverlas. */
const lanzable = (v: Record<string, unknown>) =>
  typeof v.palabra === 'string' && typeof v.lanzada === 'string' && FECHA.test(v.lanzada);

/**
 * Una jornada sin lo que venga estropeado, o null si no es ninguna.
 *
 * Las reglas ya no dejan escribir una bala sin fecha ni un día con el nombre
 * cambiado, pero antes sí, y una sola bala mal hecha tumbaba la app de toda la
 * liga. No se borra nada: lo que no se entiende, no se mira.
 */
export function jornadaSana(id: string, crudo: unknown): DiaTorneo | null {
  if (!esMapa(crudo) || crudo.fecha !== id || !FECHA.test(id)) return null;
  const dia = { ...crudo } as DiaTorneo;
  const resultados = sanos(
    crudo.resultados,
    (r) => Number.isFinite(r.puntos) && Number.isFinite(r.intentos)
  );
  const blueshells = sanos(crudo.blueshells, lanzable);
  const ultis = sanos(crudo.ultis, lanzable);
  if ('resultados' in crudo) dia.resultados = (resultados ?? {}) as DiaTorneo['resultados'];
  if ('blueshells' in crudo) dia.blueshells = (blueshells ?? {}) as DiaTorneo['blueshells'];
  if ('ultis' in crudo) dia.ultis = (ultis ?? {}) as DiaTorneo['ultis'];
  return dia;
}
