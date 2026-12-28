// `npm run lab -- choreo`: its command line and its run, in the command line's own process (node/commands/AGENTS.md).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from '../paths.mjs';

/** frames a second */
const RATE = 60;
/** how long a cut's keys are fitted for */
const FIT_SECONDS = 40;

/** `lab choreo`, run by the command line itself: the game's motion keys in Node, no page, no server. */
export default {
  summary: 'the Sword\'s chain as a stick figure, drawn in Node from the keys the game plays (no engine, page or '
    + 'armour): strips of moments and a clip at full and quarter speed from the side, behind, front and above, the '
    + 'order his hips, chest, hand and the tip peak in, and any limb short of its spot; `--beside` a motion-capture '
    + 'clip',
  help: 'the Sword\'s chain as a stick figure, to decide how it moves before it is judged in the game',
  options: {
    beside: {
      kind: 'text',
      usage: 'file.bvh@from-to',
      help: 'a motion-capture clip played beside it, from one second to another',
    },
    great: { kind: 'switch', help: 'the chain with a weapon held in both hands' },
    clip: { kind: 'switch', help: 'write the clip too (chain.mp4)' },
    ready: {
      kind: 'choice',
      choices: ['right', 'left', 'overhead', 'poke', 'under', 'all'],
      usage: 'right|left|overhead|poke|under|all',
      help: 'a strike raised from the low carry, held ready and let go, in place of the chain',
    },
    fit: {
      kind: 'number',
      usage: 'link',
      help: 'move cut `link`\'s arm keys (0 to 11: a great weapon\'s from 6) to where his wrist can hold the sword '
        + 'and print them (a row before beat 0 is the last cut\'s, joined on)',
    },
    seconds: { kind: 'number', usage: 's', help: 'how long `--fit` tries for (40)' },
    seed: { kind: 'number', usage: 'n',
      help: 'the tries `--fit` makes: a few run side by side, the lowest cost kept (11)' },
    moments: { kind: 'number', usage: 'n', help: 'moments a strip (12)' },
  },
  async run(options) {
    // (imported as it runs: the command line reads every command's module on each run)
    const { gameModules, skeleton } = await import('../../choreo/skeleton.mjs');
    const { chainFrames, readiedFrames } = await import('../../choreo/chain.mjs');
    const { cutLines, wristLines } = await import('../../choreo/readings.mjs');
    const { strip, clip } = await import('../../choreo/draw.mjs');
    const out = join(OUT, 'choreo');
    mkdirSync(out, { recursive: true });
    const game = await gameModules();
    try {
      const figure = await skeleton(game.load);
      if (options.fit !== undefined) {
        const { fittedKeys, keyLines } = await import('../../choreo/fit.mjs');
        const seconds = options.seconds ?? FIT_SECONDS;
        const { rows, cost, past, short, off } = await fittedKeys(game.load, figure, options.fit, seconds,
          options.seed);
        const { hand, palm } = keyLines(rows, figure.Vec3);
        console.log(`cost ${cost.toFixed(0)}: wrist ${past.toFixed(0)} degrees past at most, hand ${short.toFixed(0)} `
          + `cm short, blade ${off.toFixed(0)} degrees `
          + `off its keys\nHAND\n${hand.join('\n')}\nPALM\n${palm.join('\n')}`);
        return 0;
      }
      const strikes = options.ready === 'all' ? ['right', 'left', 'overhead', 'poke', 'under']
        : options.ready ? [options.ready] : [];
      const takes = strikes.length ? []
        : [{ name: options.great ? 'great' : 'chain', frames:
          await chainFrames(game.load, figure, RATE, options.great) }];
      for (const strike of strikes) takes.push({ name: strike,
        frames: await readiedFrames(game.load, figure, RATE, strike) });
      if (options.beside) {
        const { mocapFrames } = await import('../../choreo/mocap.mjs');
        takes.push({ name: 'recorded', frames: await mocapFrames(game.load, figure, options.beside, RATE) });
      }
      for (const { name, frames } of takes) {
        strip(frames, ['side', 'behind', 'above'], options.moments ?? 12, join(out, `${name}.png`));
        console.log(`${name}: ${frames.length} frames, ${frames.at(-1).time.toFixed(2)} s\n  `
          + `${cutLines(frames).join('\n  ')}`);
      }
      for (const { name, frames } of takes) {
        const past = wristLines(frames);
        if (past.length) console.log(`${name}: the wrist past its range on ${past.length} frames:\n  `
          + `${past.join('\n  ')}`);
        const hops = frames.filter((frame) => frame.hops).map((frame) => frame.time.toFixed(2));
        if (hops.length) console.log(`${name}: both feet off the floor on ${hops.length} frames, at `
          + `${hops.join(', ')} s`);
      }
      if (options.clip) clip(takes, ['side', 'behind', 'front'], RATE,
        join(out, `${strikes.length ? 'ready' : 'chain'}.mp4`));
      console.log(`pictures in ${out}`);
      return 0;
    } finally {
      await game.close();
    }
  },
};
