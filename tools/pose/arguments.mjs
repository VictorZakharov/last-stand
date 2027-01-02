// What `npm run pose` is asked: its command line read (README.md says each switch).
import { resolve } from 'node:path';

/** the switches that take nothing, by the field each sets */
const SWITCHES = {
  '--film': 'film', '--watch': 'watch', '--keep': 'keep', '--stop': 'stop', '--join': 'join', '--where': 'where',
  '--bake': 'bake', '--check': 'check', '--quick': 'quick', '--steps': 'steps', '--fx': 'fx',
  '--told': 'told',
  '--frames': 'frames',
};
/** the ones that take a word, read as the function says, for a play */
const TAKES = {
  '--views': ['views', (word) => word.split(',')],
  '--at': ['moments', (word) => word.split(',').map(Number)],
  '--every': ['every', Number],
  '--fps': ['fps', Number],
  '--high': ['high', Number],
  '--name': ['name', String],
  '--room': ['room', String],
  '--as': ['as', String],
  '--set': ['sets', readSets],
  '--tries': ['tries', readTries],
};
/** the room's folk who are played at a task of theirs, each by a switch of his name */
export const FOLK = ['farm', 'keeper', 'merchant', 'scholar', 'walker'];
/** and the ones for a task of theirs alone */
const FOLK_TAKES = {
  '--from': ['from', String],
  '--weapon': ['weapon', String],
  '--after': ['after', Number],
  '--then': ['then', String],
  '--unseen': ['unseen', Number],
  '--hero': ['hero', Number],
  '--table': ['table', Number],
  '--seconds': ['seconds', Number],
  '--near': ['near', String],
  '--uneven': ['uneven', Number],
};

/** `name.field=1,2;other.field=3` as each path and its numbers. */
export function readSets(text) {
  return text.split(';').filter(Boolean).map((one) => {
    const [path, numbers] = one.split('=').map((part) => part.trim());
    const value = (numbers ?? '').split(',').map(Number);
    if (!path?.includes('.') || value.some(Number.isNaN)) throw new Error(`pose: name.field=number, not "${one}"`);
    return { path, value };
  });
}

/** `name.field=1,2|3,4`: each of the values in turn, a play each; or whole sets of them, `a.b=1;c.d=2|a.b=3`. */
export function readTries(text) {
  const path = text.slice(0, text.indexOf('='));
  return text.split('|').map((one) => readSets(one.split(';', 1)[0].includes('=') ? one : `${path}=${one}`));
}

/** The command line `words`: the motions' files, or one of the rooms' folk's task, and its switches. */
export function readArguments(words) {
  const asked = {
    files: [], views: null, moments: null, film: false, watch: false, keep: false, stop: false,
    join: false, where: false, bake: false, check: false, quick: false, told: false,
    name: null, sets: [], tries: null, farm: null, keeper: null, merchant: null, scholar: null, walker: null,
    room: null, as: 'third',
  };
  const folk = { task: '', from: 'walk', after: 0, seconds: 3 };
  for (let k = 0; k < words.length; k++) {
    const word = words[k];
    if (word === '--shield') folk.shield = true;
    else if (word in SWITCHES) asked[SWITCHES[word]] = true;
    else if (FOLK.some((who) => word === `--${who}`)) asked[word.slice(2)] = Object.assign(folk, { task: words[++k] });
    else if (word in TAKES) {
      const [field, read] = TAKES[word];
      asked[field] = read(words[++k]);
    } else if (word in FOLK_TAKES) {
      const [field, read] = FOLK_TAKES[word];
      folk[field] = read(words[++k]);
    } else if (word.startsWith('--')) throw new Error(`pose: no option ${word} (README.md lists them)`);
    else asked.files.push(resolve(word));
  }
  // (a room's views are its own eyes, every one of them where none is named: roomEyes in the lab)
  if (folk.shield && asked.walker?.task !== 'warrior') throw new Error('pose: --shield needs --walker warrior');
  if (asked.frames && !asked.film) throw new Error('pose: --frames needs --film');
  const film = asked.film && (asked.files.length || asked.walker?.task === 'warrior');
  if (asked.fps !== undefined && (![30, 60].includes(asked.fps) || !(asked.join || film))) {
    throw new Error('pose: --fps 30 or 60 with a motion film, --walker warrior --film or --join');
  }
  if (!asked.room) asked.views ??= ['front', 'left'];
  const whole = FOLK.some((who) => asked[who]) || asked.room || asked.keep || asked.stop || asked.bake || asked.check;
  if (!asked.files.length && !whole) {
    throw new Error('pose: a motion\'s file (tools/pose/motions/fire-one.json)');
  }
  return asked;
}
