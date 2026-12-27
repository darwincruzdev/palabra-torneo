/**
 * La edad de una mascota: cachorra, joven, adulta y vieja.
 *
 * Sale de `adoptada`, que ya estaba guardada, y no se apunta en ningún sitio:
 * así las que ya existían tienen la que les toca sin tocar nada, y toda la
 * liga ve la misma aunque su dueño lleve días sin entrar. Resucitarla no
 * cambia `adoptada`, así que conserva la edad; jubilarla o empezar con otra
 * sí, y la nueva entra de cachorra.
 *
 * No confundir con `Mascota.etapa`, que es de antes de que crecieran comiendo
 * y sólo se conserva porque las reglas la miran.
 */
export type Edad = 'cachorra' | 'joven' | 'adulta' | 'vieja';

const DIA = 86_400_000;
const HORA = 3_600_000;

/** Desde qué día de vida es cada una, en orden. */
export const ETAPAS: readonly { edad: Edad; desde: number }[] = [
  { edad: 'cachorra', desde: 0 },
  { edad: 'joven', desde: 10 },
  { edad: 'adulta', desde: 18 },
  { edad: 'vieja', desde: 45 },
];

/**
 * Los días que vive como mucho. Null: la vejez no mata.
 *
 * Es el sitio para cuando se quiera, y hoy no lo mira nadie. Quien tendría que
 * mirarlo es `saludHasta` en `mascotas.ts`, que ya devuelve cuándo se murió.
 */
export const DIAS_DE_VIDA: number | null = null;

export const NOMBRE_EDAD: Record<Edad, string> = {
  cachorra: 'Cachorra',
  joven: 'Joven',
  adulta: 'Adulta',
  vieja: 'Vieja',
};

/**
 * Cuánto más deprisa le baja cada barra, y cuánto le cunde recuperar salud.
 * La adulta es la medida de todo.
 */
export type Ritmos = { hambre: number; limpieza: number; felicidad: number; recupera: number };

export const RITMO_EDAD: Record<Edad, Ritmos> = {
  cachorra: { hambre: 1.25, limpieza: 1, felicidad: 1.15, recupera: 1 },
  joven: { hambre: 1, limpieza: 1, felicidad: 1.2, recupera: 1 },
  adulta: { hambre: 1, limpieza: 1, felicidad: 1, recupera: 1 },
  vieja: { hambre: 1.3, limpieza: 1.3, felicidad: 1.3, recupera: 0.7 },
};

type ConFecha = { adoptada: number };

/** Los días enteros que lleva viva. El de la adopción es el 0. */
export function diasDeVida(mascota: ConFecha, ahora: number): number {
  const dias = Math.floor((ahora - mascota.adoptada) / DIA);
  return Number.isFinite(dias) ? Math.max(0, dias) : 0;
}

export function edadDe(mascota: ConFecha, ahora: number): Edad {
  // Sin fecha no hay cuenta que valga: se queda como siempre se ha visto.
  if (!Number.isFinite(mascota.adoptada)) return 'adulta';
  const dias = diasDeVida(mascota, ahora);
  return [...ETAPAS].reverse().find((e) => dias >= e.desde)!.edad;
}

/** Cuándo empieza a ser de esa edad, en ms. */
export function cuandoCumple(mascota: ConFecha, edad: Edad): number {
  return mascota.adoptada + ETAPAS.find((e) => e.edad === edad)!.desde * DIA;
}

/** El próximo cambio, o null si ya es vieja. */
export function proximaEdad(
  mascota: ConFecha,
  ahora: number
): { edad: Edad; cuando: number } | null {
  const sigue = ETAPAS.find((e) => cuandoCumple(mascota, e.edad) > ahora);
  return sigue ? { edad: sigue.edad, cuando: cuandoCumple(mascota, sigue.edad) } : null;
}

/** «Joven · 6 días». */
export function edadEnTexto(mascota: ConFecha, ahora: number): string {
  const dias = diasDeVida(mascota, ahora);
  return `${NOMBRE_EDAD[edadDe(mascota, ahora)]} · ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

/**
 * Desde cuándo cuenta la edad para las barras.
 *
 * Las barras se calculan desde la última visita: sin esta fecha, el día del
 * estreno una vieja descuidada habría pasado hambre de vieja con efecto
 * retroactivo, y alguna habría amanecido muerta sin haber avisado. Lo de
 * antes se le cobra como se le cobraba.
 */
export const ESTRENO = Date.UTC(2026, 11, 28);

/** Un trecho con la misma edad, en horas desde que se midió. */
export type Trecho = { desde: number; hasta: number; ritmos: Ritmos };

/**
 * Las edades por las que pasa desde un momento dado.
 *
 * Las barras se calculan de una vez para todo el tiempo que haya pasado, y en
 * ese tiempo puede haber cumplido años: lo de antes va al ritmo de antes.
 */
export function trechosDesde(mascota: ConFecha, desde: number): Trecho[] {
  if (!Number.isFinite(mascota.adoptada)) {
    return [{ desde: 0, hasta: Infinity, ritmos: RITMO_EDAD.adulta }];
  }
  const horas = (cuando: number) => Math.max(0, (cuando - desde) / HORA);
  const estreno = horas(ESTRENO);
  const trechos = ETAPAS.map((etapa, i) => {
    const sigue = ETAPAS[i + 1];
    return {
      desde: Math.max(estreno, i === 0 ? 0 : horas(cuandoCumple(mascota, etapa.edad))),
      hasta: sigue ? horas(cuandoCumple(mascota, sigue.edad)) : Infinity,
      ritmos: RITMO_EDAD[etapa.edad],
    };
  });
  return [{ desde: 0, hasta: estreno, ritmos: RITMO_EDAD.adulta }, ...trechos].filter(
    (t) => t.hasta > t.desde
  );
}

/** Otra cosa que aprieta o afloja las barras durante un rato, en las mismas horas. */
export type Ajuste = { desde: number; hasta: number; factores: Partial<Ritmos> };

/**
 * Los mismos trechos con unos ajustes encima, que multiplican.
 *
 * Los ajustes van en orden y sin pisarse; donde no llega ninguno, todo sigue
 * como estaba.
 */
export function conAjustes(trechos: Trecho[], ajustes: Ajuste[]): Trecho[] {
  if (ajustes.length === 0) return trechos;
  const salida: Trecho[] = [];
  for (const t of trechos) {
    let x = t.desde;
    for (const a of ajustes) {
      if (a.hasta <= x) continue;
      if (a.desde >= t.hasta) break;
      if (a.desde > x) salida.push({ desde: x, hasta: a.desde, ritmos: t.ritmos });
      const { hambre = 1, limpieza = 1, felicidad = 1, recupera = 1 } = a.factores;
      const hasta = Math.min(t.hasta, a.hasta);
      salida.push({
        desde: Math.max(x, a.desde),
        hasta,
        ritmos: {
          hambre: t.ritmos.hambre * hambre,
          limpieza: t.ritmos.limpieza * limpieza,
          felicidad: t.ritmos.felicidad * felicidad,
          recupera: t.ritmos.recupera * recupera,
        },
      });
      x = hasta;
    }
    if (x < t.hasta) salida.push({ desde: x, hasta: t.hasta, ritmos: t.ritmos });
  }
  return salida;
}

type Barra = 'hambre' | 'limpieza' | 'felicidad';

/** Cuántas horas de adulta equivalen a esas, para esa barra. */
export function horasDeBarra(trechos: Trecho[], barra: Barra, horas: number): number {
  let suma = 0;
  for (const t of trechos) {
    if (horas <= t.desde) break;
    suma += (Math.min(horas, t.hasta) - t.desde) * t.ritmos[barra];
  }
  return suma;
}

/** Al revés: cuándo se cumplen tantas horas de adulta de esa barra. */
export function cuandoLleve(trechos: Trecho[], barra: Barra, deAdulta: number): number {
  let queda = deAdulta;
  for (const t of trechos) {
    const cabe = (t.hasta - t.desde) * t.ritmos[barra];
    if (queda <= cabe) return t.desde + queda / t.ritmos[barra];
    queda -= cabe;
  }
  return Infinity;
}

/** Lo que le cunde recuperar salud a esa hora. */
export function recuperaA(trechos: Trecho[], horas: number): number {
  return (trechos.find((t) => horas < t.hasta) ?? trechos[trechos.length - 1]).ritmos.recupera;
}
