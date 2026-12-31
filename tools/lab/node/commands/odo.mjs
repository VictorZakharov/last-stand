// `npm run lab -- odo`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab odo`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "Odo's day in his shop (the hero walking in on him dusting: the duster set down, his desk reached and the " +
    'hero greeted, looked at; back to work with the hero by the door; each task pictured at its heart, stocking, ' +
    'dusting, the dagger looked over, a coin weighed, the ledger; a glance; close-ups of his face and ears, his ' +
    'elbow, each thing in his hand, the showpieces and the display table; his planted feet never sliding, his ' +
    'arms off ' +
    'the counter and out of his body, the quill and the blade out of his hands, ' +
    "his hands out of his ledger, the jars, the scale and the gems' bowl, the duster's stick out of the " +
    'shelves, his head square on his chest and his fingers wrapped on the jar he holds, no ' +
    "program compiled, the frame's draws and triangles; in full in `commands/odo.md`); `--ledger` his hands against " +
    'his ledger alone; `--tasks` those tasks alone; `--canary` drags his standing feet under him, sinks his hands ' +
    'into the ledger and reads the jars, the scale, the bowl and the shelves wider.',
  help:
    "Odo's day in his shop: the hero walks in on him dusting (the duster set down, his desk reached, the " +
    'hero greeted and looked at), back to work with the hero by the door, each task pictured at its heart ' +
    '(stocking, dusting, the dagger looked over, a coin weighed, the ledger), a glance at the hero; his planted ' +
    'feet never sliding, his arms clear of the counter and himself, what he holds clear ' +
    'of his hands, no program compiled, his update timed',
  options: {
    canary: {
      kind: 'switch',
      help: 'drag his standing feet along under him, sink his hands into his ledger and read the jars, the scale, '
        + 'the bowl and the shelves wider, each of which must be caught',
    },
    ledger: { kind: 'switch', help: 'his hands against his open ledger alone, at his desk (about 1 minute)' },
    motion: {
      kind: 'switch',
      help: 'open on every task and check the first pose, props and wrists through the greeting',
    },
    tasks: {
      kind: 'list',
      usage: 'a,b',
      choices: ['stock', 'dust', 'inspect', 'weigh', 'write'],
      help: 'only these tasks, from the hero by the door: no walk-in, glance or ledger (stock, dust, inspect, weigh, '
        + 'write)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      canary: Boolean(options.canary),
      ledger: Boolean(options.ledger),
      motion: Boolean(options.motion),
      tasks: options.tasks ?? [],
    };
    return side.command('odo', command);
  },
  // (its moments written: each task, the close-ups, the greeting)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('odo'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
