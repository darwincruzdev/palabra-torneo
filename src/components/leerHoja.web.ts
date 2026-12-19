// La versión de móvil, y para qué sirve, en `leerHoja.ts`.
import { uriDe } from './precargaHojas.web';

export async function leerHoja(fuente: unknown): Promise<Uint8Array> {
  const uri = uriDe(fuente);
  if (!uri) throw new Error('hoja sin dirección');
  const respuesta = await fetch(uri);
  if (!respuesta.ok) throw new Error(`hoja ${respuesta.status}`);
  return new Uint8Array(await respuesta.arrayBuffer());
}
