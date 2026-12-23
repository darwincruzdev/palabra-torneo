/**
 * Las pruebas de `firestore.rules`, contra el emulador.
 *
 * Si ya hay uno en marcha (dentro de `firebase emulators:exec`), sólo lanza
 * las pruebas: arrancar otro chocaría en el mismo puerto. Si no, lo levanta.
 */
import { spawnSync } from 'node:child_process';

const PRUEBAS = 'tsx --test tests/reglas/*.test.ts';
const orden = process.env.FIRESTORE_EMULATOR_HOST
  ? PRUEBAS
  : `npx --yes firebase-tools@14 emulators:exec --only firestore --project palabra-torneo-reglas "${PRUEBAS}"`;

process.exit(spawnSync(orden, { stdio: 'inherit', shell: true }).status ?? 1);
