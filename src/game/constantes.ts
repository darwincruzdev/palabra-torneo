/** Longitud de la palabra secreta. Siempre 5. */
export const LONGITUD = 5;

/** Intentos disponibles por jornada. */
export const MAX_INTENTOS = 6;

/**
 * Puntos según en qué intento se acierta.
 * Índice 0 = acertar al primer intento. No acertar = 0 puntos.
 */
export const PUNTOS_POR_INTENTO = [7, 5, 4, 3, 2, 1] as const;

/**
 * Lo que cuesta saltarse una jornada.
 *
 * Sólo cuentan las jornadas ya cerradas: la de hoy no penaliza a nadie hasta
 * que pasa la medianoche, que si no todo el mundo amanecería con un menos uno.
 */
export const PUNTOS_POR_FALTA = -1;

/**
 * Zona horaria que decide cuándo cambia la palabra del día.
 * Fija para todos los jugadores: así nadie ve la palabra antes que los demás.
 */
export const ZONA_HORARIA = 'Europe/Madrid';

/** Primer día del juego. El índice de la palabra se cuenta desde aquí. */
export const FECHA_EPOCA = '2024-01-01';

/**
 * Las cinco palabras con las que está obligado a empezar el líder destacado
 * de un torneo en la jornada siguiente. Todas repiten letras, así que
 * gastan un intento dando poca información: es la penalización por ir primero.
 */
export const PALABRAS_PENALIZACION = [
  'vivir',
  'pelee',
  'amada',
  'cocos',
  'tutus',
] as const;

/**
 * La versión que se anuncia en las notas del parche, y dónde están.
 *
 * Se toca a mano en cada parche: la página es un documento aparte, no se
 * genera desde aquí. Si se queda desactualizada, el botón del perfil manda a
 * las notas de un parche viejo, que es peor que no tener botón.
 */
export const VERSION_PARCHE = '26.14';

/**
 * La versión del programa que firma cada escritura de una mascota.
 *
 * Es un número que sólo sube, y va dentro del documento: las reglas exigen
 * que lo que mueva comida venga firmado con una versión al día. Así una
 * pestaña abierta desde antes de un arreglo no puede seguir comprando y
 * comiendo con los números viejos, por mucho que su pantalla se lo crea.
 *
 * **Sube en cada despliegue de la web.** De aquí sale también el
 * `version.json` que publica el hosting, que es lo que miran las pestañas
 * abiertas para saber que hay algo más nuevo y recargarse solas. Si no sube,
 * nadie se entera del arreglo hasta que cierre la pestaña.
 *
 * El suelo que exigen las reglas (`versionMinima()` en `firestore.rules`) es
 * otra cosa y va aparte: sólo se sube cuando haga falta dejar fuera a los
 * clientes viejos, y siempre **después** de que la web nueva esté publicada.
 * Unas reglas que pidan más de lo que manda la web dejan a todo el mundo sin
 * comprar.
 */
export const VERSION_CLIENTE = 2704;
export const NOTAS_DEL_PARCHE = `${
  (process.env.EXPO_PUBLIC_URL_BASE ?? '').replace(/\/+$/, '')
}/parche.html`;
