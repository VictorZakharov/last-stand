// `npm run pose`: a hero's motion played from a small file on a page with the engine and him alone (stage.ts), or the
// tavern's keeper at a task in his room (keeper.ts), as a strip of pictures in seconds, played again on each save
// (`--watch`), or filmed (`--film`). The studio kept up (`--keep`) answers each command without a page of its own.
// README.md says how. (What a page of its own needs, Vite and a browser's driver, is loaded only for one: a command
// answered by the kept studio waited 4 s for them.)
import { mkdirSync } from 'node:fs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { readArguments } from './arguments.mjs';
import { OUT } from './places.mjs';
import { askKept } from './askKept.mjs';

/** Everything `asked` names played on `studio`: whether any of it failed. */
async function playAll(studio, asked, say = console.log) {
  const { playFile, playKeeper } = await import('./plays.mjs');
  let failed = false;
  const fails = (error) => {
    failed = true;
    say(`FAILED ${[error.message, ...studio.errors].join('\n')}`);
  };
  for (const file of asked.files) await playFile(studio, file, asked, say).catch(fails);
  if (asked.keeper) await playKeeper(studio, asked, say).catch(fails);
  return failed;
}

/** A studio of this command's own, up for it alone, or till it's stopped where it watches. */
async function playAlone(asked) {
  const began = performance.now();
  const { closeStudio, openStudio } = await import('./studio.mjs');
  const studio = await openStudio();
  console.log(`the studio's page in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  const failed = await playAll(studio, asked);
  if (asked.watch) {
    const { watchFiles, watchKeeper } = await import('./watching.mjs');
    if (asked.keeper) watchKeeper(studio, asked);
    else watchFiles(studio, asked);
    return;
  }
  await closeStudio(studio);
  process.exit(failed ? 1 : 0);
}

const words = process.argv.slice(2);
const asked = readArguments(words);
lowerPriority();
mkdirSync(OUT, { recursive: true });
if (asked.stop) {
  if (await askKept({ stop: true }) === null) console.log('no studio is kept up');
} else if (asked.keep) {
  const { keepStudio } = await import('./kept.mjs');
  await keepStudio((studio, sent, say) => playAll(studio, readArguments(sent), say));
} else {
  const ended = asked.watch ? null : await askKept({ words });
  if (ended === null) await playAlone(asked);
  else process.exit(ended);
}
