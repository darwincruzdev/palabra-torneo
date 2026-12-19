import { Image, Platform } from 'react-native';
import app from '../../app.json';
import { deBase64 } from '../game/png';

/**
 * Los bytes de una hoja de sprites, para repintar su paleta (`hojaPintada.ts`).
 *
 * Cómo se llega a ellos depende de dónde esté la imagen:
 * - Con el servidor de desarrollo, por http.
 * - En iOS, un `file://` dentro de la app.
 * - En la APK de Android, un recurso `drawable` del que sólo se sabe el
 *   nombre: se pide como `android.resource://paquete/drawable/nombre`.
 *
 * Las dos últimas no son http: `fetch` las lee pidiendo un `blob`, que el
 * módulo de blobs de React Native abre con el `ContentResolver` de Android o
 * el gestor de ficheros de iOS. Del blob a bytes se pasa por `FileReader`,
 * que en React Native sabe dar base64 pero no siempre un `ArrayBuffer`.
 * Nada de esto añade dependencias: es lo que ya trae React Native.
 */
export async function leerHoja(fuente: unknown): Promise<Uint8Array> {
  const uri = Image.resolveAssetSource(fuente as number)?.uri;
  if (!uri) throw new Error('hoja sin dirección');
  const direccion =
    Platform.OS === 'android' && !/^[a-z][a-z0-9+.-]*:/i.test(uri)
      ? `android.resource://${app.expo.android.package}/drawable/${uri}`
      : uri;
  const respuesta = await fetch(direccion);
  const blob = await respuesta.blob();
  const texto = await new Promise<string>((resolver, fallar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => fallar(lector.error ?? new Error('no se ha podido leer la hoja'));
    lector.readAsDataURL(blob);
  });
  return deBase64(texto.slice(texto.indexOf(',') + 1));
}
