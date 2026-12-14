const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * Lo que acompaña a los sprites pero no es la app.
 *
 * En `assets/mascotas/` viven, junto a los PNG, el script que los dibuja y una
 * página para verlos animarse. Son las herramientas con las que se hicieron:
 * útiles en el repositorio, nada que pintar en un móvil.
 *
 * De suyo tampoco entrarían —Metro sólo empaqueta lo que alguien pide con
 * `require`, y ni `.py` ni `.html` cuentan como recurso—, pero eso depende de
 * una lista de extensiones que cualquier día se amplía. Dicho aquí, deja de
 * ser una casualidad afortunada.
 */
config.resolver.blockList = [
  ...[config.resolver.blockList ?? []].flat(),
  /assets[\\/]mascotas[\\/].*[\\/]generar\.py$/,
  /assets[\\/]mascotas[\\/].*[\\/]preview\.html$/,
];

module.exports = config;
