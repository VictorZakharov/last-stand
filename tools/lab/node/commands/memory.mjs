// `npm run lab -- memory`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { readSnapshot, weighLines, weighNew } from '../fightHeap.mjs';

/** `lab memory`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'whether the page\'s memory grows wave after wave: a run played from its first wave (its foes killed as '
    + 'they stand, Continue pressed after each), the JavaScript heap after a garbage collection, the DOM\'s nodes '
    + 'and listeners, the kit\'s panels, the engine\'s memory and the scene\'s nodes read at each wave\'s end, the '
    + 'growth a wave past the first three held to a budget each; `--snapshots` names what a leak keeps and who '
    + 'holds it (`--canary` leaks a little a wave); `--frames n` reads the engine\'s memory over frames drawn alone '
    + '(in full: [`commands/memory.md`](commands/memory.md))',
  help: 'a run played from its first wave, its foes killed as they stand and Continue pressed after each, the page\'s '
    + 'memory read at each wave\'s end after a garbage collection; what grows a wave past the first three, past its '
    + 'budget, is a problem (in full in commands/memory.md)',
  options: {
    waves: { kind: 'number', usage: 'n', help: 'how many waves are played (12 by default, 6 at least)' },
    frames: {
      kind: 'number',
      usage: 'n',
      help: 'no waves: the engine\'s own memory over n frames drawn in the village, the browser let go between them '
        + 'and held, held to 2 KB a frame',
    },
    webgl2: { kind: 'switch', help: 'on Bulwark’s WebGL2 backend (with --frames)' },
    canary: { kind: 'switch', help: 'plant a leak the measure must catch: 2 MB and 40 page elements each wave' },
    snapshots: {
      kind: 'switch',
      help: 'the heap written down after the third wave and at the last (out/memory/), and what was made between '
        + 'and kept said by kind, with who holds the first of each: what a leak keeps',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.waves !== undefined && !(options.waves >= 6)) throw labError('memory --waves: at least 6');
  },
  async each(side, options) {
    if (options.frames) {
      const asked = { frames: Math.round(options.frames), canary: Boolean(options.canary) };
      return side.command('memoryFrames', asked);
    }
    const command = {
      waves: options.waves === undefined ? undefined : Math.round(options.waves),
      canary: Boolean(options.canary),
      snapshots: Boolean(options.snapshots),
    };
    const report = await side.command('memoryWaves', command);
    if (!report.snapshots) return report;
    const [before, after] = report.snapshots;
    const weighed = weighNew(readSnapshot(before), readSnapshot(after));
    const lines = weighLines('between the snapshots', weighed);
    return { ...report, text: [report.text, ...lines].join('\n') };
  },
  textOf: asText,
  problemsOf: problemsIn,
};
