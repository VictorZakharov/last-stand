// `npm run pose -- ... --watch`: a motion's file, or a room's folk's code, played again on each save.
import { watch } from 'node:fs';
import { join } from 'node:path';
import { playFile, playFolk } from './plays.mjs';
import { ROOT } from './places.mjs';
import { reloadPage } from './studio.mjs';

/** where the keeper's and the scholar's code lies: a save there plays him again (`--watch`) */
const FOLK_CODE = ['src/world', 'src/entities/models', 'src/data', 'tools/pose'];
/** a save comes as a few events: played once they've stopped for this long (ms) */
const SAVED = 120;

/** Each save of the game's code played again, the page loaded anew with it, till the command is stopped. */
export function watchFolk(studio, asked) {
  let busy = Promise.resolve();
  let timer = null;
  const again = () => {
    busy = busy.then(async () => {
      await reloadPage(studio);
      await playFolk(studio, asked);
    }).catch((error) => console.log(`FAILED ${error.message}`));
  };
  for (const folder of FOLK_CODE) {
    watch(join(ROOT, folder), (_, file) => {
      if (!file?.endsWith('.ts')) return;
      clearTimeout(timer);
      timer = setTimeout(again, SAVED);
    });
  }
  console.log('watching his code: each save is played again (Ctrl+C ends it)');
}

/** Each save of a motion's file played again, till the command is stopped. */
export function watchFiles(studio, asked) {
  let busy = Promise.resolve();
  for (const file of asked.files) {
    let timer = null;
    const again = () => {
      busy = busy.then(() => playFile(studio, file, asked)).catch((error) => console.log(`FAILED ${error.message}`));
    };
    watch(file, () => {
      clearTimeout(timer);
      timer = setTimeout(again, SAVED);
    });
  }
  console.log('watching: each save is played again (Ctrl+C ends it)');
}
