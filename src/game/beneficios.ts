import { MUEBLES, normalizarCasa, type Gama, type IdMueble, type RanuraCasa } from './casa';

/**
 * Para qué sirve la casa: cada mueble **colocado** frena una barra, y la cama
 * hace que la salud suba antes. Los guardados no cuentan.
 *
 * Es ayuda, no piloto automático: con lo mejor de lo mejor el hambre tarda
 * veintiocho horas en vaciarse en vez de veinticuatro. Ni el veneno ni la
 * manzana se enteran.
 */
export const POR_GAMA: Record<Gama, number> = { humilde: 0.05, media: 0.1, alta: 0.15 };

/** Lo más que frenan la felicidad el fondo y el adorno juntos. */
export const TOPE_FELICIDAD = 0.2;

/**
 * Desde cuándo cuentan los muebles y la envidia: el despliegue.
 *
 * Las barras se calculan desde la última visita; sin esta fecha, lo de antes
 * se recalcularía con reglas que entonces no existían.
 */
export const BENEFICIOS_DESDE = Date.UTC(2026, 11, 27, 11, 15);

export type Beneficios = { hambre: number; limpieza: number; felicidad: number; recupera: number };

const EN_QUE: Record<RanuraCasa, keyof Beneficios> = {
  cama: 'recupera',
  cuenco: 'hambre',
  alfombra: 'limpieza',
  fondo: 'felicidad',
  adorno: 'felicidad',
};

/** Lo que ayuda lo que hay puesto, en tantos por uno. */
export function beneficiosDe(casa: unknown): Beneficios {
  const suma: Beneficios = { hambre: 0, limpieza: 0, felicidad: 0, recupera: 0 };
  for (const id of Object.values(normalizarCasa(casa))) {
    suma[EN_QUE[MUEBLES[id].ranura]] += POR_GAMA[MUEBLES[id].gama];
  }
  suma.felicidad = Math.min(TOPE_FELICIDAD, suma.felicidad);
  return suma;
}

/** Por cuánto multiplica cada ritmo. */
export function factoresDe(casa: unknown): Beneficios {
  const b = beneficiosDe(casa);
  return {
    hambre: 1 - b.hambre,
    limpieza: 1 - b.limpieza,
    felicidad: 1 - b.felicidad,
    recupera: 1 + b.recupera,
  };
}

const EN_CORTO: Record<keyof Beneficios, string> = {
  hambre: 'hambre',
  limpieza: 'suciedad',
  felicidad: 'tristeza',
  recupera: 'recuperación',
};

const conSigno = (cual: keyof Beneficios, cuanto: number) =>
  `${cual === 'recupera' ? '+' : '−'}${Math.round(cuanto * 100)} % ${EN_CORTO[cual]}`;

/** «−10 % hambre». */
export function beneficioDe(id: IdMueble): string {
  return conSigno(EN_QUE[MUEBLES[id].ranura], POR_GAMA[MUEBLES[id].gama]);
}

/** Lo de toda la casa, sin lo que no aporta nada. */
export function beneficiosEnTexto(casa: unknown): string[] {
  const b = beneficiosDe(casa);
  return (Object.keys(EN_CORTO) as (keyof Beneficios)[])
    .filter((cual) => b[cual] > 0)
    .map((cual) => conSigno(cual, b[cual]));
}
