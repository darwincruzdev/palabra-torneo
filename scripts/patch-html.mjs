/**
 * Retoca el index.html que genera Expo para impedir que el navegador traduzca
 * la página e inyectar la etiqueta de Google Analytics.
 *
 * El juego está lleno de letras sueltas: las casillas del tablero y las teclas.
 * El traductor de Chrome las toma por palabras y las sustituye — una "A" se
 * convierte en "AMETRO", una "N" en "NORTE" — y el juego queda inservible.
 * Encima Expo declara la página como inglesa (`lang="en"`) aunque el contenido
 * esté en español, que es justo lo que dispara la traducción automática.
 *
 * Se ejecuta al final de `npm run build:web`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const destino = path.join(here, '..', 'dist', 'index.html');
const marca = path.join(here, '..', 'dist', 'version.json');
const constantes = path.join(here, '..', 'src', 'game', 'constantes.ts');

const META = '<meta name="google" content="notranslate" />';
const GTAG_ID = 'GTM-M5BJ95HW';
const GTAG = `<script async src="https://www.googletagmanager.com/gtm.js?id=${GTAG_ID}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
    </script>`;

function main() {
  if (!fs.existsSync(destino)) {
    console.error('No encuentro dist/index.html. ¿Se ha ejecutado antes expo export?');
    process.exit(1);
  }

  let html = fs.readFileSync(destino, 'utf8');
  const original = html;

  // 1. El idioma real, y la petición explícita de no traducir.
  html = html.replace(/<html[^>]*>/i, '<html lang="es" translate="no">');

  // 2. La marca que respeta el traductor de Google.
  if (!html.includes('content="notranslate"')) {
    html = html.replace(/<head>/i, `<head>\n    ${META}`);
  }

  // 2b. Etiqueta de Google Analytics (usuarios diarios y sesiones).
  if (!html.includes(GTAG_ID)) {
    html = html.replace(/<head>/i, `<head>\n    ${GTAG}`);
  }

  // 3. Cinturón y tirantes: la clase que también reconoce el traductor.
  html = html.replace(/<body([^>]*)>/i, (todo, atributos) =>
    atributos.includes('notranslate')
      ? todo
      : `<body${atributos} class="notranslate">`
  );

  if (html === original) {
    console.log('index.html ya estaba parcheado.');
    return;
  }

  fs.writeFileSync(destino, html);
  console.log('index.html parcheado: lang="es", translate="no", notranslate, Google Analytics.');
}

/**
 * La chapa con la versión publicada, para que las pestañas abiertas se
 * enteren de que hay una nueva.
 *
 * Es un fichero suelto y diminuto que el hosting sirve sin caché. La app lo
 * mira cada pocos minutos y al volver a la pestaña; si el número es mayor que
 * el suyo, se recarga sola. El número sale de `VERSION_CLIENTE`, el mismo que
 * firma las escrituras: así no hay dos verdades que mantener.
 */
function chapa() {
  const fuente = fs.readFileSync(constantes, 'utf8');
  const encontrado = fuente.match(/VERSION_CLIENTE = (\d+)/);
  if (!encontrado) {
    console.error('No encuentro VERSION_CLIENTE en src/game/constantes.ts');
    process.exit(1);
  }
  fs.writeFileSync(marca, JSON.stringify({ cliente: Number(encontrado[1]) }) + '\n');
  console.log(`version.json escrito: cliente ${encontrado[1]}.`);
}

main();
chapa();
