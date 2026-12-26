// `npm run lab -- bothways`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { join } from 'node:path';
import { fixtureFrom, picturePairs, asText, problemsIn, textWithMoments, writeTiles } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** how far off he's seen by default (m): the over-the-shoulder view's */
const DISTANCE = 3;
/** what he wears by default: every piece there is to take off */
const ALL_WORN = ['helm', 'chest', 'hands'];

/** `lab bothways`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'one moment of a hero drawn merged and in his own pieces, and in every triangle of them, from each side: '
    + 'the pixels of him that differ, and which pieces they lie on; then each piece of his gear taken off and put on, '
    + 'the rest of him the same before he\'s merged anew as after (`--why`: each part of how he\'s drawn changed '
    + 'alone; `--canary`: a coarser rung, and him in pieces at the change, each caught)',
  help: 'one moment of a hero merged and in pieces, and the rest of him as his gear changes: his pixels apart',
  options: {
    distance: { kind: 'number', usage: 'm', help: 'how far off he is seen from (3 by default)' },
    why: { kind: 'switch', help: 'each part of how he is drawn changed alone too: which makes the two differ' },
    canary: { kind: 'switch', help: 'plant both faults: each reading must catch its own' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      fixture: { view: 'third', wear: ALL_WORN, ...fixtureFrom(options) },
      distance: options.distance ?? DISTANCE,
      why: Boolean(options.why),
      canary: Boolean(options.canary),
    };
    return side.command('bothWays', command);
  },
  // (a folder a class, its sheet and each picture whole: the sheet shrinks them past seeing a strap)
  async finish(results, options, session) {
    const dir = session.outFor(`bothways-${options.class ?? 'hero'}`);
    const text = await textWithMoments(results, dir, session.browser);
    const whole = join(dir, 'whole');
    return `${text}\npictures whole: ${writeTiles(results, whole).length} in ${whole}`;
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
