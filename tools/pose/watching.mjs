// `npm run pose -- ... --watch`: a motion's file, or a room's folk's code, played again on each save.
import { watch } from 'node:fs';
import { join } from 'node:path';
import { pictureRoom, playFile, playFolk } from './plays.mjs';
import { ROOT } from './places.mjs';
import { reloadPage } from './studio.mjs';

/** where the keeper's, the scholar's and the rooms' code lies: a save there plays them again (`--watch`) */
const ROOM_CODE = ['src/world', 'src/entities/models', 'src/data', 'tools/pose'];
/** a save comes as a few events: played once they've stopped for this long (ms) */
const SAVED = 120;

/** The keeper or the scholar played again on each save of the game's code. */
export const watchFolk = (studio, asked) => watchCode(studio, asked, playFolk);
/** A house's room pictured again on each. */
export const watchRoom = (studio, asked) => watchCode(studio, asked, pictureRoom);

/** Each save of the game's code played again by `play`, the page loaded anew with it, till the command is stopped. */
function watchCode(studio, asked, play) {
  let busy = Promise.resolve();
  let timer = null;
  const again = () => {
    busy = busy.then(async () => {
      await reloadPage(studio);
      await play(studio, asked);
    }).catch((error) => console.log(`FAILED ${error.message}`));
  };
  for (const folder of ROOM_CODE) {
    watch(join(ROOT, folder), (_, file) => {
      if (!file?.endsWith('.ts')) return;
      clearTimeout(timer);
      timer = setTimeout(again, SAVED);
    });
  }
  console.log('watching the code: each save is played again (Ctrl+C ends it)');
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
