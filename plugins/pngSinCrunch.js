/**
 * Que la APK lleve las hojas de las mascotas tal cual.
 *
 * Las hojas son PNG indexados, y la app las pinta cambiando su paleta
 * (src/components/hojaPintada.ts). En las builds de release Android pasa los
 * PNG por su "crunch", que los vuelve a comprimir y puede reordenar o fundir
 * la paleta. La app busca cada color por su RGB, así que debería sobrevivir,
 * pero no hay por qué arriesgarse: las hojas ya salen optimizadas del
 * generador y pesan menos que antes.
 *
 * Pone `android.enablePngCrunchInReleaseBuilds=false` en gradle.properties,
 * que es lo que lee el build.gradle de la plantilla de Expo. Es lo mismo que
 * haría la opción de expo-build-properties, sin añadir esa dependencia.
 */
const { withGradleProperties } = require('expo/config-plugins');

const CLAVE = 'android.enablePngCrunchInReleaseBuilds';

module.exports = function pngSinCrunch(config) {
  return withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === CLAVE));
    c.modResults.push({ type: 'property', key: CLAVE, value: 'false' });
    return c;
  });
};
