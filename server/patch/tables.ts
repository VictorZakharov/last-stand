// Imported first so the game's modules can take their constants from it. Each createFight gets
// its own objects. The build replaces the empty payload before minifying (packTables.ts).
import { inflateSync } from 'fflate/browser';

const payload = '__PATCH_TABLES__';
export const roomTables = JSON.parse(new TextDecoder().decode(
  inflateSync(Uint8Array.from(atob(payload), c => c.charCodeAt(0))),
));
