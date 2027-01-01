// `npm run castle`: Highwarden's ward pictured in seconds, or a clip of its life, on a page with the engine and the
// ward alone (studio.ts). README.md says how; runs.mjs does it, on a server and a browser of its own or on those
// `npm run castle -- serve` keeps up (serve.mjs).
import { mkdirSync } from 'node:fs';
import { useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { paintMaps } from './maps.mjs';
import { OUT, runOnce } from './runs.mjs';
import { broughtUp, forwarded, serve, stopServing } from './serve.mjs';

/** the places it can put up (places.ts), each by a switch of its own, and what each is pictured from where no view is
 *  named */
const PLACES = ['keep', 'high', 'cellars'];
const FIRST_VIEWS = {
  ward: ['top', 'arrive', 'over'], keep: ['top', 'hall'], high: ['floor', 'library'], cellars: ['floor', 'vault'],
};
/** The command line: the views named and its switches (README.md). */
function readArguments(words) {
  const asked = {
    views: [], hour: 10, at: 2, film: 0, stride: 1, empty: false,
    motion: false, culls: false, fewer: false, check: false, pieces: false, count: false, instances: false,
    hero: undefined, talk: undefined, task: undefined, size: [1280, 720], tag: '', place: 'ward',
  };
  const numbers = (text) => text.split(',').map(Number);
  for (let k = 0; k < words.length; k++) {
    if (['--hour', '--at', '--film', '--stride'].includes(words[k])) asked[words[k].slice(2)] = Number(words[++k]);
    else if (words[k] === '--clock') asked.clock = true;
    else if (PLACES.includes(words[k].slice(2))) asked.place = words[k].slice(2);
    else if (words[k] === '--empty') asked.empty = true;
    else if (words[k] === '--him') asked.him = true;
    else if (words[k] === 'motion') asked.motion = true;
    else if (words[k] === 'yardshift') asked.yardshift = true;
    else if (words[k] === 'armour') asked.armour = true;
    else if (words[k] === 'chancery') asked.chancery = true;
    else if (words[k] === 'grooming') asked.grooming = true;
    else if (words[k] === 'hawking') asked.hawking = true;
    else if (words[k] === 'service') asked.service = true;
    else if (words[k] === 'workshop') asked.workshop = true;
    else if (words[k] === 'porters') asked.porters = true;
    else if (words[k] === 'freight') asked.freight = true;
    else if (words[k] === 'delivery') asked.delivery = true;
    else if (words[k] === 'culls') asked.culls = true;
    else if (words[k] === 'fewer') asked.fewer = true;
    else if (words[k] === 'instances') asked.instances = true;
    else if (words[k] === 'check') asked.check = true;
    else if (words[k] === 'pieces') asked.pieces = true;
    else if (words[k] === 'count') asked.count = true;
    else if (words[k] === '--hero') asked.hero = numbers(words[++k]);
    else if (words[k] === '--size') asked.size = numbers(words[++k]);
    else if (['--talk', '--tag', '--task'].includes(words[k])) asked[words[k].slice(2)] = words[++k];
    else if (words[k].startsWith('--')) throw new Error(`castle: no option "${words[k]}" (README.md)`);
    else asked.views.push(words[k]);
  }
  if (!Number.isSafeInteger(asked.stride) || asked.stride < 1 || asked.stride > 30) {
    throw new Error('Give --stride a whole number of simulation steps from 1 to 30');
  }
  // (those who stand on the other floors stand as the keep's guards do, and nobody works there)
  if (asked.motion && !['ward', 'keep'].includes(asked.place)) {
    throw new Error(`castle: nobody works in --${asked.place}: motion is the ward's and --keep's`);
  }
  const alone = asked.pieces || asked.count || asked.culls || asked.workshop
    || asked.freight || asked.delivery || asked.porters;
  if (!asked.views.length && !alone) asked.views = FIRST_VIEWS[asked.place];
  return asked;
}

const words = process.argv.slice(2);
lowerPriority();
mkdirSync(OUT, { recursive: true });
useLocalTemp(OUT);
if (words[0] === 'serve') await serve(readArguments);
else if (words[0] === 'maps') process.exitCode = await paintMaps(words.slice(1), console.log) ? 0 : 1;
else if (words[0] === 'stop') console.log(await stopServing() ? 'castle: stopped' : 'castle: nothing was serving');
else {
  // (read here first, so a mistake in it is said at once)
  const asked = readArguments(words);
  let clean = await forwarded(words, console.log);
  if (clean === null) {
    const up = await broughtUp(false);
    try {
      clean = await runOnce({ asked, ...up, say: console.log });
    } finally {
      await up.browser.close();
      await up.server.close();
    }
  }
  process.exitCode = clean ? 0 : 1;
}
