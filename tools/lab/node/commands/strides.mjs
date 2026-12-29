// `npm run lab -- strides`: its command line (help, options) and its run, in the command line's own process
// (node/commands/AGENTS.md).

import { SETUP_OPTIONS, SHIELD_OPTION } from '../optionKit.mjs';

/** the runs by name (`page/stride.ts` `RUNS`; its filmed one needs a page) */
const RUNS = [
  'straight', 'aimed', 'shootAhead', 'shootAside', 'shootBack', 'start', 'stop', 'turnAside', 'turnBack', 'startAside',
  'stopAside', 'shootTurn', 'strafe', 'windAside', 'block', 'curve', 'weave', 'swerve',
];

/** `lab strides`, run by the command line itself: the heroes built in Node, no page, no server. */
export default {
  summary: '`stride`\'s measure of all three heroes in Node, no browser: every hero\'s run, straight on and attacking '
    + 'ahead, aside and back, in half a minute (`--class`, `--runs`, `--gear`, `--tune`, `--frames`, `--lanes`, '
    + '`--canary`, `--partner`; in full in `commands/stride.md`)',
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
    canary: { kind: 'switch', help: 'plant a fault of each kind in the frames, which the measure must catch' },
    partner: { kind: 'switch', help: 'as a partner\'s screen has him, his legs not told where he is steered' },
  },
  async run({ class: classes, tune, wear, runs, lanes, ...asked }) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { strides } = await import('../../headless/strides.mjs');
    const { tunesFrom } = await import('../commandKit.mjs');
    const began = performance.now();
    const { lines, problems } = await strides({
      classes,
      tune: tune && tunesFrom(tune),
      wear: wear?.filter((piece) => piece !== 'none'),
      lanes,
      runs: runs ?? (lanes ? RUNS : undefined),
      ...asked,
    });
    console.log(lines.join('\n'));
    if (problems.length) console.log(['FAILED:', ...problems.map((problem) => `  ${problem}`)].join('\n'));
    console.log(`(${((performance.now() - began) / 1000).toFixed(0)} s)`);
    return problems.length ? 1 : 0;
  },
};
