// `npm run lab -- strides`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

import { fileURLToPath } from 'node:url';
import { SETUP_OPTIONS, SHIELD_OPTION } from '../optionKit.mjs';

/** the runs by name (`page/stride.ts` `RUNS`; its filmed one needs a page) */
const RUNS = [
  'straight', 'aimed', 'shootAhead', 'shootAside', 'shootBack', 'start', 'stop', 'turnAside', 'turnBack', 'startAside',
  'stopAhead', 'stopAside', 'stopAsideLeft', 'shootTurn', 'strafe', 'windAside', 'block', 'curve', 'weave', 'swerve',
];
/** the frames a second of the films (`page/stride.ts` pictures one frame in two) */
const FILM_RATE = 30;
/** where the films go */
const FILMS = fileURLToPath(new URL('../../out/strides', import.meta.url));
const VIEWS = ['front', 'left', 'back', 'right', 'third', 'top'];

/** `lab strides`, run by the command line itself: the heroes built in Node, no page, no server. */
export default {
  summary: '`stride`\'s measure of all three heroes in Node, no browser: every hero\'s run, straight on and attacking '
    + 'ahead, aside and back, in half a minute (`--class`, `--runs`, `--gear`, `--tune`, `--frames`, `--lanes`, '
    + '`--canary`, `--partner`, `--film` to see it; in full in `commands/stride.md`)',
  help: 'every hero\'s run at full speed read as `stride` reads it, without a browser',
  options: {
    class: { kind: 'list', usage: 'mage,ranger', choices: ['mage', 'ranger', 'warrior'], help: 'these heroes alone' },
    runs: { kind: 'list', usage: 'a,b', choices: RUNS, help: 'these runs alone' },
    gear: {
      kind: 'list',
      usage: 'a,b',
      choices: ['oneHanded', 'shield', 'twoHanded', 'dual', 'bare'],
      help: 'the warrior\'s ways of holding his weapons (all by default)',
    },
    weapon: { kind: 'text', usage: 'axe', help: 'the weapon held, by its base' },
    wear: SETUP_OPTIONS.wear,
    offhand: SHIELD_OPTION,
    tune: { kind: 'text', usage: 'name.field=v;...', help: 'the game\'s tunable values (src/core/tuning.ts)' },
    points: {
      kind: 'number',
      usage: 'n',
      help: 'stop and turn him at n points of his stride, evenly over one (1 by default)',
    },
    lanes: {
      kind: 'number',
      usage: 'n',
      help: 'every run in a process of its own, n at a time: its readings then follow no run before it',
    },
    frames: { kind: 'switch', help: 'list every frame\'s legs, arms, chest and head' },
    film: {
      kind: 'switch',
      help: 'draw the runs instead, plainly and in seconds: his left leg blue, his right one red '
        + '(out/strides/film/<run>_<view>.mp4)',
    },
    views: { kind: 'list', usage: 'a,b', choices: VIEWS, help: 'with --film, the views (left and back by default)' },
    later: {
      kind: 'list',
      usage: 'n,m',
      help: 'with --film, stop and turn him n frames on in his stride, as --points names its starts (a film each)',
    },
    beside: { kind: 'text', usage: 'name.field=v;...', help: 'with --film, film each again with these values set' },
    canary: { kind: 'switch', help: 'plant a fault of each kind in the frames, which the measure must catch' },
    partner: { kind: 'switch', help: 'as a partner\'s screen has him, his legs not told where he is steered' },
  },
  async run({ class: classes, tune, beside, wear, runs, lanes: abreast, later, views, ...asked }) {
    const lanes = abreast ?? (asked.film ? 2 : undefined);
    // (imported as it runs: the command line reads every command's module on each run)
    const { strides } = await import('../../headless/strides.mjs');
    const { tunesFrom } = await import('../commandKit.mjs');
    const began = performance.now();
    const { lines, problems, moments } = await strides({
      classes,
      tune: tune && tunesFrom(tune),
      beside: beside && tunesFrom(beside),
      later: later?.map(Number),
      still: asked.film,
      views: views ?? ['left', 'back'],
      wear: wear?.filter((piece) => piece !== 'none'),
      lanes,
      runs: runs ?? (lanes ? RUNS : undefined),
      ...asked,
    });
    if (asked.film) {
      const { filmWritten } = await import('../sceneFilm.mjs');
      lines.push(filmWritten([[{ filePrefix: '' }, { moments }]], FILMS, FILM_RATE));
    }
    console.log(lines.join('\n'));
    if (problems.length) console.log(['FAILED:', ...problems.map((problem) => `  ${problem}`)].join('\n'));
    console.log(`(${((performance.now() - began) / 1000).toFixed(0)} s)`);
    return problems.length ? 1 : 0;
  },
};
